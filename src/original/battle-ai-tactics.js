window.BattleAITactics = (() => {
  const HEAL_THRESHOLD = .7;
  window.BattleAIConfig = { ...(window.BattleAIConfig || {}), HEAL_THRESHOLD };
  const statusHolder = (units, actor) => units.find(unit =>
    unit.uid !== actor.uid && unit.hp > 0
      && (unit.hand || []).some(card =>
        !card._pendingDraw && window.BattleStatusCards?.isStatus?.(card)));
  const statusTarget = (units, card) => units.find(unit =>
    unit.hp > 0 && !window.BattleStatusCards?.has?.(unit, card.statusKey));
  // 720【拆解】只打有非状态牌手牌的对手：只有状态牌时 pickIndex 会移除消耗状态牌（反向帮忙）；与 statusHolder 严格区分。
  const realHandFoe = (ctx, foes) => ctx.withHand(ctx.alive(foes).filter(u =>
    (u.hand || []).some(c => !c._pendingDraw && !window.BattleStatusCards?.isStatus?.(c))));
  // 647【人鱼圣水】可净化目标：与 633 专属 AI / canPlay 置灰同款
  // （负面标记、状态徽章或手中的状态牌），评分与目标两处共用这一份。
  const purifyTarget = (team) => (team || []).find(unit => unit && unit.hp > 0
    && (window.DemonCastleKasimCommon?.hasNegativeMark?.(unit)
      || (unit.statuses || []).length > 0
      || (unit.hand || []).some(card => card && !card._pendingDraw
        && (window.BattleStatusCardRegistry?.isStatus?.(card)
          || window.BattleStatusCards?.isStatus?.(card))))) || null;
  function hybridDamageScore(ctx, actor, card, aliveFoes) {
    const count = (aliveFoes || []).length;
    if (!count) return 0;
    const damage = (card.power || 0) + ctx.stat(actor, "attack") + ctx.stat(actor, "magic");
    if (damage <= 0) return 0;
    return 58 + damage * count * 2;
  }
  function tacticScore(ctx, actor, card, team, foes, aliveFoes, ensureSlash) {
    const { alive, hpPct, visible, handLimit, healTarget, lowHandAllies, withHand, hasDodge, keyCount, stat, slashScore, slashTarget, magicBulletTarget, borrowPartner, otherAlly, comboPartner } = ctx;
    if (!["tactic", "consume", "obstacle"].includes(card.type)) return 0;
    if (card.statusKey) return statusTarget(aliveFoes, card) ? 86 : 0;
    // 【嘲讽】只认「有手牌」的敌人：空手目标必须给 0 分整步放弃，不退化到"弃 1 张牌"的 48 分。
    if (card.taunt) {
      const holder = aliveFoes.find(unit => (unit.hand || []).some(item =>
        item && !item._pendingDraw));
      if (!holder) return 0;
      const armed = aliveFoes.find(unit => (unit.hand || []).some(item =>
        item && !item._pendingDraw && window.CardUtils?.isEntitySingleKill?.(item)));
      return armed ? 92 : 72;
    }
    // 【支援】把最不值钱的一张牌交给缺手牌的队友；没有队友或没牌可交直接 0 分。
    // 基础分 72 必须踩过主流程 tacticMove 的 70 门槛，否则等于"补了分支却不会用"。
    if (card.support) {
      const partner = otherAlly(actor, team);
      if (!partner) return 0;
      const spare = (actor.hand || []).filter(item => item && !item._pendingDraw && item !== card);
      if (!spare.length) return 0;
      return 72 + Math.max(0, handLimit(partner) - visible(partner)) * 6;
    }
    if (card.teamHealPct) { const hurt = alive(team).filter(u => hpPct(u) < HEAL_THRESHOLD); if (!hurt.length) return 0; const critical = hurt.some(u => hpPct(u) < .3), lowest = Math.min(...hurt.map(hpPct)); return hurt.length >= 2 || critical ? 88 + hurt.length * 8 + (critical ? 18 : 0) : lowest < .55 ? 72 : 0; }
    if (card.heal || card.healPct) { const low = healTarget(team); return low ? (low.uid === actor.uid ? 76 : 88) : 0; }
    if (card.drawTeam) { const low = lowHandAllies(team); return low.length ? 74 + low.length * 10 : 24; }
    if (card.discardTarget) { const own = statusHolder(team, actor), t = own || realHandFoe(ctx, foes); return t ? (own ? 112 : 82 + (hasDodge(t) && ensureSlash?.() ? 18 : 0)) : 0; }
    if (card.stealCard) { const own = statusHolder(team, actor), t = own || withHand(foes); return t ? (own ? 108 : 78 + keyCount(t) * 5) : 0; }
    if (card.magicBullet) return magicBulletTarget(actor, foes, card) ? 84 : 0;
    if (card.magicDuel) return magicDuelTarget(ctx, foes, card) ? 76 : 0;
    if (card.duel) return duelTarget(ctx, actor, foes, card) ? 92 : 0;
    if (card.soulChain) { const slash = ensureSlash?.(true), fresh = aliveFoes.filter(u => !u.soulChain); return aliveFoes.length >= 2 && fresh.length && slash && (actor.intent || 0) >= 1 ? 82 + slashScore(actor, slash, slashTarget(actor, foes, actor.hand || [], true)) / 4 : 0; }
    if (card.borrowSlash) { const partner = borrowPartner(actor, team); return partner && aliveFoes.length ? (partner.hand.some(ctx.singleKill) ? 82 : 48) : 0; }
    if (card.demonInvasion) return aliveFoes.length >= 2 ? 118 : aliveFoes.length ? 72 : 0;
    if (card.comboAttack) { const partner = (comboPartner || otherAlly)(actor, team), t = ctx.targetByPolicy(foes, true); return partner && t ? 64 + Math.min(36, (stat(actor, "attack") + stat(partner, "attack")) * 3) + (hasDodge(t) ? 8 : 0) - (actor.intent > 0 && ensureSlash?.(true) ? 10 : 0) : 0; }
    if (card.charge) { const slash = ensureSlash?.(true); return (actor.intent || 0) >= 1 && slash ? 68 + slashScore(actor, slash, slashTarget(actor, foes, actor.hand || [], true)) / 3 : 0; }
    if (card.drawCards) return 66 + Math.max(0, handLimit(actor) - visible(actor));
    // 【零头小利】：展示 3 选 1，缺牌越多收益越高；基础 74 跨过主流程 70 门槛。
    if (card.smallProfit) return 74 + 6 * Math.max(0, handLimit(actor) - visible(actor));
    // 【淫技技师手套】：有红色牌可当【淫杀】才用，否则 0 分不消耗限一次。
    if (card.pakikiGlove) {
      const red = (actor.hand || []).some(item => item && !item._pendingDraw
        && ["♥", "♦"].includes(item.suit) && item !== card);
      return red && aliveFoes.length ? 84 : 0;
    }
    if (card.bloodletting) { const intentCap = Math.min(99, Math.max(1, (actor.stats?.bloodlust || 1) + (actor.intentMaxBonus || 0) + (window.NoaSideEffectSkills?.intentMaxBonus?.(actor) || 0))), needsIntent = (actor.intent || 0) < intentCap && ((actor.intent || 0) <= 0 || actor.playedSlashThisTurn); return actor.hp > Math.max(1, Math.floor(actor.maxHp * .25)) && needsIntent ? 72 : 0; }
    if (card.armSelf) return (actor.block || 0) < stat(actor, "attack") ? 70 : 24;
    if (card.warHorn) { const intentCap = Math.min(99, Math.max(1, (actor.stats?.bloodlust || 1) + (actor.intentMaxBonus || 0) + (window.NoaSideEffectSkills?.intentMaxBonus?.(actor) || 0))), spent = Math.max(0, intentCap - (actor.intent || 0)), size = alive(team).length; return spent > 0 ? 78 + spent * 6 + size * 6 : size >= 2 ? 46 : 0; }
    // 614 魔王城掉落牌补 AI 评分（571/591/606 漏在覆盖审计之外）：淫斗/淫肉派对/
    // 整理箱/冰哈酒四张牌都跨过主流程 70 门槛。
    if (card.pleasureDuel) return duelTarget(ctx, actor, foes) ? 82 : 24;
    if (card.pleasureParty) return aliveFoes.length >= 2 ? 96 : aliveFoes.length ? 76 : 0;
    if (card.organizeBox) return visible(actor) >= 2 ? 74 : 24;
    // 618：冰哈酒评分与 canPlay 单一真相源对齐。此前只读 actor.hand 的
    // type==="slash" && !noIntentCost，不看免淫气判据 / 冰哈酒态 / 其它置灰，
    // 无收益还给 24 分，会在 fallbackTactic（minScore=1）里抢在 ensureSlash
    // 之前白喝。现只认「现在打不出、给 1 点淫气就打得出」的杀牌（正是冰哈酒
    // 能解锁的牌）：淫气 0、态未开、非冰冻杀守卫，86 分跨主流程 70 门槛；
    // 其余一律 0 分整步放弃，杜绝免淫气杀牌 / 淫气充足 / 空手时的白喝。
    if (card.iceHaLiquor) {
      if ((actor.intent || 0) > 0 || actor.iceHaNoIntent || actor.frozenSlash
        || !ctx.canPlay) return 0;
      const unlockable = (actor.hand || []).some(c => c && c.type === "slash"
        && !ctx.canPlay(actor, c) && ctx.canPlay({ ...actor, intent: 1 }, c));
      return unlockable ? 86 : 0;
    }
    // 620 【花妖秘药】：仅当我方有已死亡的其他角色时才有价值，避免白用。
    if (card.flowerElixir)
      return (team || []).some(u => u && u.hp <= 0 && u.uid !== actor.uid) ? 88 : 0;
    // 647 魔王城 633/642 三张掉落牌补 AI 评分（614 同款缺口）：人鱼圣水净化、
    // 人鱼肉残血吃、远古记忆有可翻倍战术牌才蓄力；三者跨过 70 门槛，无收益
    // 一律 0 分整步放弃（618 冰哈酒纪律，绝不 fallback 白用）。
    if (card.mermaidHolyWater) return purifyTarget(team) ? 86 : 0;
    if (card.mermaidFlesh) return hpPct(actor) < .6 ? 82 : 0;
    // 651：【媚药】研究所掉落消耗牌，本场战斗淫气上限 +1，targetless 对自己用。
    // 此前 tacticScore 无该分支 → 评分恒 0，通用 AI 永远整步放弃（647 三张牌同族）。
    // 上限已封顶时收益为 0，与 charge 的淫气守卫同口径；72 分跨过主流程门槛、不抢伤害战术牌。
    if (card.ghoulAphrodisiac) {
      const cap = Math.min(99, Math.max(1, (actor.stats?.bloodlust || 1) + (actor.intentMaxBonus || 0) + (window.NoaSideEffectSkills?.intentMaxBonus?.(actor) || 0)));
      return cap < 99 ? 72 : 0;
    }
    // 648：蓄力分数必须压过手里那张「将吃到翻倍」的伤害战术牌本身，
    // 否则分数更高的牌（如【魔王军入侵】118 分）会先打出，远古记忆随后
    // 因手里再无可翻倍战术牌变 0 分而永远轮不到。直接复用同一 tacticScore
    // 给候选牌打分，返回 max(100, 最高候选分 + 1)，与专属 AI ② 同口径；
    // 候选已排除 ancientMemory 自身，递归只落到普通评分分支，不会自调用。
    if (card.ancientMemory) {
      const candidates = (actor.hand || []).filter(c => c && !c._pendingDraw
        && c !== card && window.DemonCastleGuyCommon?.damageTactic?.(c));
      if (!candidates.length) return 0;
      const best = candidates.reduce((top, c) => Math.max(top,
        tacticScore(ctx, actor, c, team, foes, aliveFoes, ensureSlash)), 0);
      return Math.max(100, best + 1);
    }
    if (card.hybridAttack) return hybridDamageScore(ctx, actor, card, aliveFoes);
    return 0;
  }
  // 668 决斗目标判据与结算链 CardDuelSlash 同源；无决斗牌载荷时保留旧 hasBasicKill/hasMagicKill 启发式。
  const canClash = (ctx, u, card, old) => window.CardDuelSlash?.duelSlashNeed?.(card) ? (u?.hand || []).some(c => window.CardDuelSlash.isDuelSlash(c, card)) : old(u);
  function duelTarget(ctx, actor, foes, card) { const can = u => canClash(ctx, u, card, ctx.hasBasicKill); return ctx.topBy(ctx.alive(foes).filter(u => !can(u) || can(actor)), u => (can(u) ? -20 : 20) - ctx.visible(u)); }
  function magicDuelTarget(ctx, foes, card) { const can = u => canClash(ctx, u, card, ctx.hasMagicKill); return ctx.topBy(ctx.alive(foes).filter(u => !can(u)), u => -ctx.visible(u)); }
  function tacticMove(ctx, actor, team, foes, hand, ensureSlash, minScore = 1) {
    const aliveFoes = ctx.alive(foes);
    const bias = window.RuinsWithererSkills?.aiTacticBonus?.(actor) || 0;
    const best = hand.filter(c => ["tactic", "consume", "obstacle"].includes(c.type)).reduce((r, card) => { const raw = tacticScore(ctx, actor, card, team, foes, aliveFoes, ensureSlash); const score = raw > 0 ? raw + bias : 0; return score > r.score ? { card, score } : r; }, { card: null, score: 0 });
    if (!best.card || best.score < minScore) return null;
    const card = best.card, target = tacticTarget(ctx, actor, card, team, foes);
    if (card.soulChain) { const fresh = aliveFoes.filter(u => !u.soulChain), first = ctx.targetByPolicy(fresh) || fresh[0], list = [first, ...fresh.filter(u => u.uid !== first?.uid)].filter(Boolean).slice(0, 2); card._targetUids = list.map(u => u.uid); return list.length ? { card, target: list[0] } : null; }
    if (card.borrowSlash) { const partner = ctx.borrowPartner(actor, team), t = ctx.targetByPolicy(foes); return partner && t ? { card, target: t, partnerUid: partner.uid } : null; }
    if (card.comboAttack) { const partner = (ctx.comboPartner || ctx.otherAlly)(actor, team), t = ctx.targetByPolicy(foes); return partner && t ? { card, target: t, partnerUid: partner.uid } : null; }
    // 【支援】AI 也要遵守「任意 1 张」：优先交非杀牌、其次低威力牌，
    // 挂到牌对象上，结算时 TenriJaminCombat.useSupport 直接取。
    if (card.support) {
      const spare = (actor.hand || []).filter(item => item && !item._pendingDraw && item !== card);
      if (!spare.length) return null;
      const weak = spare.slice().sort((a, b) =>
        (window.CardUtils?.isKillCard?.(a) ? 1 : 0) - (window.CardUtils?.isKillCard?.(b) ? 1 : 0)
        || (a.power || 0) - (b.power || 0))[0];
      card._supportCard = weak;
      card._aiSupport = true;
    }
    return target ? { card, target, score: best.score } : null;
  }
  function tacticTarget(ctx, actor, card, team, foes) {
    if (card.taunt) {
      const aliveFoes = ctx.alive(foes);
      const armed = aliveFoes.find(unit => (unit.hand || []).some(item =>
        item && !item._pendingDraw && window.CardUtils?.isEntitySingleKill?.(item)));
      const holder = aliveFoes.find(unit => (unit.hand || []).some(item =>
        item && !item._pendingDraw));
      // 绝不 fallback 到空手敌人或自己：没有有牌敌人时返回 null，整步放弃。
      return armed || holder || null;
    }
    // 【支援】必须交给「其他」存活队友，没有就返回 null（整步放弃，不退化给自己）。
    if (card.support) return ctx.otherAlly(actor, team) || null;
    // 【零头小利】是 targetless 展示选 1，目标传自己即可，别退化成敌方。
    if (card.smallProfit) return actor;
    // aliveFoes 只在 taunt 分支局部声明，这里必须走 ctx.alive(foes)，
    // 否则 targetByPolicy 落空时直接 ReferenceError（护栏字符串断言查不出的真 BUG）。
    if (card.pakikiGlove) return ctx.targetByPolicy(foes) || ctx.alive(foes).slice(0, 1)[0] || actor;
    if (card.pleasureDuel) return duelTarget(ctx, actor, foes) || ctx.targetByPolicy(foes) || actor;
    if (card.pleasureParty || card.organizeBox || card.iceHaLiquor) return actor;
    // 647：三张新牌都自带合法目标，别退化到「点敌方角色」的通用分支。
    if (card.mermaidHolyWater) return purifyTarget(team) || actor;
    if (card.mermaidFlesh || card.ancientMemory || card.ghoulAphrodisiac) return actor;
    if (card.flowerElixir)
      return (team || []).find(u => u && u.hp <= 0 && u.uid !== actor.uid) || null;
    if (card.allyTarget && card.excludeSelf) return ctx.otherAlly(actor, team) || actor;
    if (card.heal || card.healPct || card.teamHealPct || card.drawTeam || card.drawCards || card.charge || card.bloodletting || card.armSelf || card.warHorn || card.demonInvasion) return (card.heal || card.healPct) ? (ctx.healTarget(team) || actor) : actor;
    if (card.statusKey) return statusTarget(ctx.alive(foes), card);
    if (card.discardTarget) return statusHolder(team, actor) || realHandFoe(ctx, foes);
    if (card.stealCard) return statusHolder(team, actor) || ctx.withHand(foes);
    if (card.magicBullet) return ctx.magicBulletTarget(actor, foes, card);
    if (card.magicDuel) return magicDuelTarget(ctx, foes, card);
    if (card.duel) return duelTarget(ctx, actor, foes, card);
    // XX型凋零者1312号：优先对男性角色造成伤害（AI逻辑）。
    const withererTarget = window.RuinsWithererSkills?.aiTacticTarget?.(ctx, actor, foes);
    if (withererTarget) return withererTarget;
    return ctx.targetByPolicy(foes) || actor;
  }
  return { tacticMove };
})();
