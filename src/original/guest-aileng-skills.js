window.GuestAilengSkills = (() => {
  const alive = unit => unit && unit.hp > 0;
  const visible = unit => (unit?.hand || []).filter(card => !card._pendingDraw);
  const isSlash = card => card?.type === "slash" || /杀(?:（[^）]*）)?$/.test(card?.name || "");
  const hasSkill = (unit, name) => (unit?.skills || []).some(skill => skill.name === name);
  const stat = (unit, key) => (unit.stats?.[key] || 0) + (key === "attack" ? (unit.tempAttack || 0) : key === "magic" ? (unit.tempMagic || 0) : 0);
  const line = (state, unit, name, target) => window.BattleLines?.skill(state, unit, name, target);
  const isEntityCard = card => !!(window.CardUtils?.isEntityCard?.(card)
    ?? (card && card.type !== "skill" && !card.generatedBySkill && !card.virtual
      && (!card._skill || !!card._entityConversion))) && !card?._pendingDraw;
  const chargeFallbackText = "出牌阶段限一次，你可以指定一名友方女性角色，你弃置所有红桃牌，令其摸等量牌。若目标为贝丝妲，改为你弃置所有手牌，令贝丝妲摸等量牌，然后你受到等同于贝丝妲魔力的伤害；若你仍存活，你翻面并跳过下一个完整回合。若目标为七位姐姐之一且其对应儿子存活，该儿子获得1枚“绿帽”标记；若目标为娜娜莉或贝丝妲且罗卡尔存活，罗卡尔获得1枚“绿帽”标记。每名角色至多拥有5枚“绿帽”，每枚令手牌上限、淫气上限各+1，攻击力+30%。";

  function chargeSkill() {
    const text = GameData.characters?.find(character => character.id === "aileng")?.skills?.find(skill => skill.name === "征服欲望")?.derivedSkills?.find(skill => skill.name === "充能精华")?.text || chargeFallbackText;
    return { name: "充能精华", type: "active", icon: "⚔️", text, card: { name: "充能精华", type: "tactic", allyTarget: true, ailengCharge: true, icon: "⚔️", text } };
  }
  function normalizeSkills(unit, baseSkills = unit?.skills) {
    if (unit?.ref !== "aileng" || !Array.isArray(baseSkills)) return baseSkills;
    return baseSkills.map(skill => skill?.name === "充能精华" ? chargeSkill() : skill);
  }
  function skills(unit) {
    if (unit?.ref !== "aileng" || hasSkill(unit, "征服欲望") || hasSkill(unit, "充能精华")) return [];
    return [chargeSkill()];
  }
  function endTurn(state, unit) {
    if (unit?.ref === "aileng") unit.ailengDamageHits = 0;
  }
  function handleSpecialCard(state, actor, target, card, deps, ctx) {
    if (card.ailengBet) return ailengBet(state, actor, card, deps, ctx);
    if (card.ailengCharge) return ailengCharge(state, actor, target, deps, ctx);
    return false;
  }
  function ailengBet(state, actor, card, deps, ctx) {
    if (actor.usedAilengBet) return true;
    const indexes = [...new Set(card?._bagIndexes || state.battle.selectedBagIndexes || [])].filter(index => actor.hand[index] && !actor.hand[index]._pendingDraw).sort((a, b) => b - a);
    if (!indexes.length) { window.BattleLog.add(state, `${actor.name} 发动计算下注失败：至少需要选择一张手牌弃置。`); return false; }
    const all = indexes.length === visible(actor).length;
    actor.usedAilengBet = true;
    const cards = indexes.map(index => actor.hand.splice(index, 1)[0]);
    ctx.putMany(state, actor, cards, "discard", { showDiscard: true });
    const count = indexes.length + (all ? 1 : 0);
    // 一次性摸等量牌：默认摸牌动画逐张错峰起飞，弃得越多拖得越久
    // （10 张要连飞 10 段）。改为把整批收进同一条动画同时起飞。
    const batches = [];
    const drawn = deps.draw(actor, count, state.battle, batches);
    batches.forEach(batch => state.battle?.animQueue?.push({ ...batch, stagger: 0 }));
    if (all) actor.intent = deps.intentMax(actor);
    line(state, actor, "计算下注"); window.BattleLog.add(state, `${actor.name} 发动计算下注，弃置${indexes.length}张牌并${window.BattleDrawFeedback.action(actor, count, drawn)}${all ? "，重置淫气" : ""}。`);
    return true;
  }
  function ailengCharge(state, actor, target, deps, ctx) {
    if (actor.usedAilengCharge || !target || target.side !== actor.side || target.gender !== "female") return false;
    actor.usedAilengCharge = true; line(state, actor, "充能精华", target);
    const cards = target.ref === "besta" ? visible(actor).slice() : visible(actor).filter(card => card.suit === "♥");
    cards.forEach(card => actor.hand.splice(actor.hand.indexOf(card), 1));
    ctx.putMany(state, actor, cards, "discard", { showDiscard: true }); const drawn = deps.draw(target, cards.length, state.battle); applyGreenHat(state, target);
    if (target.ref === "besta") {
      deps.damage(state, actor, stat(target, "magic"), "充能精华", target, { name: "充能精华", type: "skill", magicDamage: true, ignoreResponse: true, skipDamageModify: true });
      window.GuardKellySkills?.markFaceDown?.(state, actor);
    }
    window.BattleLog.add(state, `${actor.name} 对${target.name}发动充能精华，自身弃置${cards.length}张牌并令${target.name}${window.BattleDrawFeedback.action(target, cards.length, drawn)}。`);
    return true;
  }
  function applyGreenHat(state, target) {
    const map = { angelica: "luka", nonoka: "loki", elrana: "ace", manny: "miller", wendy: "cadicis", flora: "carlos", bertis: "gerlot", nanali: "lokar", besta: "lokar" };
    const id = map[target.ref], unit = state.battle.allies.find(item => item.ref === id && alive(item)); if (!window.GreenHat.grant(unit)) return;
    window.BattleLog.add(state, `${unit.name} 因${target.name}获得绿帽标记${unit.greenHat}/5，手牌上限、淫气上限各+1，攻击力+30%。`);
  }
  function afterCardPlayed(state, actor, card) {
    if (actor?.ref === "aileng") battleDrill(state, actor, card);
  }
  // 496/498 移动原牌：找出这张牌当前所在的堆（同阵营共享 pileStats 会重复引用，
  // 取第一个命中即可；归属固化后的敌方牌可能已回到敌方共享堆）。
  // 498：deck 也必须查——挂起期间若发生洗牌，转换原牌会从 discard 被洗回摸牌堆，
  // 只查 hand/discard/consumed 会走「找不到原牌→放弃发动」，提示交牌却交不出。
  // 从 deck 就地 splice 出来交给队友仍是移动同一对象、牌堆总数守恒、绝不复制。
  function pileOf(battle, card) {
    const seen = new Set();
    for (const unit of (battle?.allies || []).concat(battle?.enemies || [])) {
      for (const pile of [unit?.hand, unit?.discard, unit?.consumed, unit?.deck]) {
        if (Array.isArray(pile) && !seen.has(pile)) {
          seen.add(pile);
          if (pile.includes(card)) return pile;
        }
      }
    }
    return null;
  }
  function battleDrill(state, actor, card) {
    // 战斗演练只接管玩家真正使用的实体牌：妖刀村雨等虚拟杀、技能生成牌、
    // 技能卡与非牌伤害载荷都不弹交牌提示，尤其避免在准备阶段把 battle.locked 挂死。
    // 497：【克罗研究记录】额外结算的 _repeat 展开副本虽被 isEntityCard 放行（248 纪律、
    // 供看破/后空翻抵消），但它不是玩家打出的实体牌、也永远不在任何堆里；
    // 若挂起交牌提示，点队友只会走「找不到原牌→放弃发动」，等于提示要交牌却交不出。
    // 直接在入口排除，与原注释「只接管玩家真正使用的实体牌」口径一致。
    if (!hasSkill(actor, "战斗演练") || card?._repeat || !isEntityCard(card)
      || (!isSlash(card) && card.type !== "tactic")) return;
    const receivers = state.battle.allies.filter(unit => unit.uid !== actor.uid && alive(unit));
    if (!receivers.length) return;
    // 496 转换手牌交出的是「被转换的实体原牌」：convertAs 打出时转换的产物
    // 带 convertedFrom / _entitySourceCard、原牌已按归属进入弃牌堆，产物从未入堆。
    // 覆盖 6 类入口：刺客胶衣→刺杀、魅魔钢叉→魅杀、鬼王扑克→魔法对决/魔弹特攻、
    // 淫技技师手套→淫杀、疯狂射击→机枪扫杀、终焉鬼影斩→魔杀。
    // 挂起时就改指向原牌，提示条与战报的牌名一并变回原牌名（如【刺杀】→【杀（普攻）】）。
    // 只有原牌确实在某个堆里才替换，避免 _repeat 等展开副本的 _entitySourceCard 误伤。
    const source = card?._entitySourceCard;
    const shareCard = source && source !== card && !!card.convertedFrom && !card.virtual
      && pileOf(state.battle, source) ? source : card;
    // 非锁定技：挂起「不交」提示时不播台词/字幕；确认交牌由 resolveBattleDrill 播放。
    if (actor.side === "ally") { state.battle.ailengDrillPicker = { actorUid: actor.uid, card: shareCard }; state.battle.locked = true; return; }
    resolveBattleDrill(state, receivers.sort((a, b) => visible(a).length - visible(b).length)[0].uid);
  }
  function resolveBattleDrill(state, targetUid) {
    const battle = state.battle, picker = battle?.ailengDrillPicker;
    const actor = picker && battle.allies.concat(battle.enemies).find(unit => unit.uid === picker.actorUid);
    const receiver = picker && battle.allies.find(unit => unit.uid === targetUid && unit.uid !== picker.actorUid && alive(unit));
    if (!picker || !actor) return false;
    if (!targetUid) { battle.ailengDrillPicker = null; battle.locked = false; window.BattleLog.add(state, `${actor.name} 放弃发动战斗演练。`); return true; }
    if (!receiver) return false;
    // 496 只移动、绝不复制：牌在手牌或任意弃牌/消耗堆里，就地 splice 出来交给队友。
    // 495 的 copyPlayable 兜底会凭空新建一张牌（牌堆净 +1），与英文契约
    // "it must never duplicate that card" 冲突，已删除；找不到时按放弃发动收口解锁。
    const card = picker.card, pile = pileOf(battle, card);
    if (!pile || !card?.name) {
      battle.ailengDrillPicker = null; battle.locked = false;
      window.BattleLog.add(state, `${actor.name} 的战斗演练未能交出${card?.name || "卡牌"}：该牌已不在牌堆。`);
      return true;
    }
    pile.splice(pile.indexOf(card), 1);
    if (battle.animQueue) card._pendingDraw = true;
    // 移动的就是原牌自身，归属天然随牌走：已有 stolenFromUid / originSide 一律保留，
    // 无归属才按「借」标记艾伦格为原主（敌方偷来的牌不会洗成我方资源）。
    if (!card.stolenFromUid && !card.originSide) card.stolenFromUid = actor.uid;
    receiver.hand.push(card); window.NoaCharmSkills?.onHandGained?.(window.state, receiver, actor, [card]); battle.animQueue?.push({ type: "giveCards", fromUid: actor.uid, fromSide: actor.side, toUid: receiver.uid, toSide: receiver.side, count: 1, cards: [card] });
    battle.ailengDrillPicker = null; battle.locked = false; line(state, actor, "战斗演练", receiver); window.BattleLog.add(state, `${actor.name} 发动战斗演练，将${card.name}交给${receiver.name}。`);
    return true;
  }
  function afterDamage(state, actor, hpLoss, api) {
    if (!(actor?.ref === "aileng" && hpLoss && hasSkill(actor, "征服欲望"))) return;
    const award = () => conquerHit(state, actor);
    if (!(api?.damage?.delayUntilHitSettled?.(state, award)
      || window.BattleDamageLifecycle?.delayUntilHitSettled?.(state, award))) award();
  }
  function conquerHit(state, actor) {
    actor.ailengDamageHits = (actor.ailengDamageHits || 0) + 1;
    if (actor.ailengDamageHits <= 7 || !hasSkill(actor, "征服欲望")) return;
    replaceSkill(actor, ["征服欲望"], { name: "战斗之勇", type: "passive", icon: "⭐", text: "锁定技，当你使用实体【杀】或使用【与我一战】时，你从摸牌堆摸一张牌。若以此法摸到【杀】或【与我一战】，你恢复1点淫气。" });
    // 699：觉醒态标记随战斗单位落盘，读档由 StoreMergedSkillsRepair 按标记跳过
    // 模板补全，避免【征服欲望】被补回、衍生技能一直存在（只改战斗单位，绝不写 chars）。
    actor.ailengAwakened = "success";
    line(state, actor, "征服欲望成功"); window.BattleLog.add(state, `${actor.name} 征服欲望成功，获得战斗之勇。`);
  }
  function onDeath(state) {
    state.battle.allies.filter(unit => unit.ref === "aileng" && alive(unit) && hasSkill(unit, "征服欲望")).forEach(unit => failConquer(state, unit));
  }
  function failConquer(state, actor) {
    replaceSkill(actor, ["征服欲望", "计算下注"], skills({ ref: "aileng", skills: [] })[0]);
    actor.ailengAwakened = "fail";  // 699 同口径：读档按标记保留失败态技能组。
    line(state, actor, "征服欲望失败"); window.BattleLog.add(state, `${actor.name} 征服欲望失败，获得充能精华。`);
  }
  // 觉醒只改战斗单位，绝不回写 state.chars。
  // state.chars 是持久化角色模板（local-core-utils syncScopes 里 chars: true），
  // battle-setup.js 又用 `skills: c.skills` 直接初始化下一局的单位，
  // 一旦回写，觉醒就会跨局残留——艾伦格永久失去【计算下注】、开局即觉醒态。
  function replaceSkill(actor, removeNames, addSkill) {
    const apply = unit => { unit.skills = (unit.skills || []).filter(skill => !removeNames.includes(skill.name)); if (addSkill && !hasSkill(unit, addSkill.name)) unit.skills.push(addSkill); };
    apply(actor);
  }
  return { skills, chargeSkill, normalizeSkills, endTurn, handleSpecialCard, afterCardPlayed, afterDamage, onDeath, resolveBattleDrill };
})();
