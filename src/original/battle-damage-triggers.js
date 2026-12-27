window.BattleDamageTriggers = (api) => {
  const { deps, ctx, damage, directDamage } = api;
  function afterDodged(state, actor, target, card) {
    const b = state.battle, settling = b?.pendingVictory || b?.pendingDefeat || b?.victoryScreen || b?.defeat || b?.testComplete;
    if (!b || actor?.hp <= 0 || settling) return;
    if (!tsStopped(actor) && !tsStopped(target))
    window.WithererSkills?.afterDodged?.(state, actor, target, card);
    if (!tsStopped(target))
    window.ElranaAceNanaliSkills?.afterResponse?.(state, target, actor, { damage, triggerCard: card });
    window.BertisGerlotSkills?.afterDodge?.(state, actor, target, card, { damage });
    window.GuestCharacterSkills?.afterDodge?.(state, actor, target, card, { damage });
    if (!tsStopped(actor) && !tsStopped(target))
    window.RuinsEnemySkills?.afterDodged?.(state, actor, target, card);
    if (!deps.isKillCard(card)) return;
    if (!tsStopped(actor) && ctx.hasSkill(actor, "剪切邪斩")) {
      window.BattleLines?.skill(state, actor, "剪切邪斩", target);
      const drawn = deps.draw?.(actor, 1, state.battle);
      window.BattleLog.add(state, `${actor.name} 触发剪切邪斩，抵消本次杀的闪被剪碎并移入消耗牌堆，${actor.name}${window.BattleDrawFeedback.action(actor, 1, drawn)}。`);
    }
    const repeatedCard = soulBladeCard(actor, card);
    if (!repeatedCard || tsStopped(actor) || !ctx.hasSkill(actor, "追魂之刃") || typeof damage.useCard !== "function") return;
    repeatedCard._soulBladeRepeated = true;
    const replay = window.CardUtils.clean(repeatedCard, {
      virtual: true, _skipHandMove: true, _soulBladeRepeat: true,
      _soulBladeStatKey: window.CardUtils.damageStatKey(actor, repeatedCard),
      skipMvpCardCount: true,
    });
    window.CharacterSkinFX?.soulBlade?.(state, actor, target);
    // 追魂之刃不是「额外结算」：这是原实体【杀】的再次使用，重放牌仍带 virtual
    // 只为跳过手牌移动、避免触发额外结算类技能；伤害后按实体单体杀口径触发锁魂镰刀。
    window.BattleLog.add(state, `${actor.name} 触发追魂之刃，再次使用${repeatedCard.name}。`);
    window.BattleLines?.skill(state, actor, "追魂之刃");
    damage.useCard(state, actor, target, replay);
  }
  function soulBladeCard(actor, card) {
    if (card?._soulBladeRepeat || actor?.hp <= 0) return null;
    const source = card?.virtual ? card._entitySourceCard : card;
    if (!source || source.virtual || source._soulBladeRepeated) return null;
    return source;
  }
  // 时停：被标记角色的技能失效。此处按「效果归属方」逐条判断——只有归属方被时停才跳过，
  // 避免误伤（我方【锁魂镰刀】打被时停的敌人时仍应正常连锁）。时停只标记敌方，
  // 因此纯我方归属的分支无需加判（归属方永远不会被标记），下方不再逐个包裹。
  const tsStopped = unit => !!window.MieryulaTimeStop?.isSkillDisabled?.(unit);
  // 曼妮的武器效果归属「曼妮本人」，只有她被时停才失效。
  const tsStoppedManny = (a, b) => [a, b].some(u => u && u.ref === "manny" && tsStopped(u));
  function afterDamage(state, actor, target, card, hpLoss, blockLoss, cardUser = actor) {
    // 【夏娃重刃】拳斗杀：造成生命值或护甲值伤害后获得等量护甲。
    window.TenriEvaSkills?.afterDamage?.(
      state, actor, target, card, hpLoss, blockLoss);
    // 【魔王军枪炮师杰明】：⭐战地功勋击杀加成 + “射线”标记死亡转移。
    // 放在最前面，避免被后面的锁魂镰刀 return 分支跳过。
    window.TenriJaminSkills?.afterDamage?.(state, actor, target, card, hpLoss);
    if (target?.hp <= 0) window.TenriJaminSkills?.transferRay?.(state, target);
    // directDamage 一并提供：电钻火花改为「追加多段伤害」而非增加结算次数，
    // 需要直接发伤害的接口。
    if (!tsStopped(actor) && !tsStopped(target))
    window.EnemySkills?.afterDamage?.(
      state, actor, target, card, hpLoss, damage, cardUser, directDamage, blockLoss);
    if (!tsStopped(target))
    window.SakuraRisaSkills?.afterDamage?.(state, target, hpLoss, deps.draw);
    if (!tsStoppedManny(actor, target))
    window.MannySkills?.afterDamage?.(state, actor, target, card, hpLoss, damage, directDamage);
    // blockLoss 一并提供：疯狂刺刀改为「造成生命值或护甲值伤害」即触发，
    // 全额被护甲吸收时 hpLoss 为 0，只看 hpLoss 会漏触发。
    if (!tsStopped(actor))
    window.FloraCarlosSkills?.afterSlashDamage?.(
      state, actor, target, card, hpLoss, { damage, directDamage, blockLoss });
    if (!tsStopped(actor) && !tsStopped(target))
    window.EdisSkills?.afterDamage?.(state, actor, target, card, hpLoss, damage, blockLoss);
    // 逐段结算：多段/连击的每一段各自触发一次（杰洛特【复仇反击】）。
    if (!tsStopped(target))
    window.BertisGerlotSkills?.afterDamage?.(state, actor, target, card, hpLoss, { damage });
    // 半魅魔血（星野一）逐段结算：多段/连击的每一段各自摸 3 张并弹一次交牌窗。
    if (!tsStopped(target))
    window.HoshinoSkills?.afterDamage?.(state, actor, target, card, hpLoss, { damage, draw: deps.draw, pushFloat: ctx.pushFloat });
    // 狂战（安洁莉卡）逐段结算：多段/连击的每一段各自获得 1 枚标记。
    // blockLoss 一并提供：护甲全额吸收时 hpLoss=0，只看 hpLoss 会漏发标记
    // （与疯狂刺刀 afterSlashDamage 同一口径）。
    window.AngelicaLukaSkills?.afterDamage?.(state, actor, target, card, hpLoss,
      { damage, draw: deps.draw, pushFloat: ctx.pushFloat, blockLoss });
    window.GuestCharacterSkills?.afterDamage?.(state, actor, target, card, hpLoss, { damage, draw: deps.draw, pushFloat: ctx.pushFloat });
    // 凋零者是敌方单位，会被时停标记；此处不加判会让鲜血之忆/勒脖/长舌头/
    // 镰刀额外回合在被时停时照常触发。
    if (!tsStopped(actor) && !tsStopped(target))
    window.WithererSkills?.afterDamage?.(state, actor, target, card, hpLoss, damage, deps.draw, ctx.pushFloat);
    if (!tsStopped(target))
    window.BondiSkills?.afterDamage?.(state, actor, target, card, hpLoss);
    if (!tsStopped(target))
    window.HitwellSkills?.afterDamage?.(
      state, actor, target, card, hpLoss, { damage, directDamage });
    if (!tsStopped(actor) && !tsStopped(target))
    window.BakarSkills?.afterDamage?.(state, actor, target, card, hpLoss);
    if (!tsStopped(actor) && !tsStopped(target))
    window.RuinsCardSkills?.applyVulnerable?.(state, actor, target, card);
    if (!tsStopped(actor) && !tsStopped(target))
    window.RuinsCardSkills?.stealAfterHit?.(state, actor, target, card);
    // 魔之连杀的连锁不在这里触发：afterDamage 只在命中后跑，被闪/被守护/被锁定
    // 时整条链不执行，额外目标会全部丢失。现改由 battle-damage.js 的伤害出口统一触发。
    window.BertisGerlotSkills?.refreshArrogance?.(state);
    window.BertisGerlotSkills?.afterAnyDeath?.(state);
    // 400【罗曼·准备杀戮】：actor 为伤害来源，敌方真死（非待复活）时觉醒。
    window.RomanSkills?.afterDamage?.(state, actor, target, card, hpLoss);
    // 450 ⭐【尸鬼术血刺】：target 为受击方，实体牌/虚拟牌造成生命值或护甲值
    // 伤害后判定；红判反打魔力值伤害、黑判拆来源手牌（无牌则自摸 2 张）。
    if (!tsStopped(target))
    window.MuzanSkills?.afterDamage?.(state, actor, target, card, hpLoss, blockLoss,
      { damage, directDamage, draw: deps.draw });
    // 450 ↑【尸鬼进化】：任何角色阵亡后逐次成长（按归属方时停守卫在模块内）。
    window.MuzanSkills?.afterAnyDeath?.(state);
    // 633 ⭐【人鱼悲歌】：我方一名角色受到实体牌伤害后按判定花色四选一。
    // 效果归属方是凯西姆（模块内逐条 !stopped(u) 判），外层不按受击方判时停：
    // 时停标记可被逐个消耗 / 被【人鱼圣水】清除，「凯西姆已解除、同阵营受击方
    // 仍带时停」时按 target 判会误挡合法判定（458 文武双全同款纪律）。
    window.DemonCastleKasimSkills?.afterDamage?.(state, actor, target, card,
      hpLoss, blockLoss, { damage, directDamage, draw: deps.draw });
    // 642 ⭐【狂龙之吼】实体受击计数翻面 /【狂野杀】造成伤害后恢复淫气。
    // 按效果归属方（盖伊本人）判时停，与 633 人鱼悲歌同款纪律。
    window.DemonCastleGuySkills?.afterDamage?.(state, actor, target, card,
      hpLoss, blockLoss, { damage, directDamage, draw: deps.draw });
    // 458 ⭐【文武双全】/ ⚔️【文武决斗】：两个钩子都按「效果归属方」判时停，
    // 由模块内用 _ivandiOwnerUid 还原 owner 后调 c.stopped（450 尸鬼进化同范式）。
    // 外层不能按 cardUser || actor 判：决斗拼杀里 cardUser 可能是敌方，按它判会
    // 误挡伊万迪本人的成长与次数重置；只靠外层也不行，归属方被时停而 cardUser
    // 不是归属方时会被绕过。故外层不判、模块内双保险。
    window.IvandiSkills?.afterDamage?.(state, cardUser || actor, target, card, hpLoss, blockLoss);
    // 677【虚龙闪】：累计本回合实体【杀】造成的伤害总量。
    window.VirtualDragonSwordSkills?.afterDamage?.(state, cardUser || actor,
      target, card, hpLoss, blockLoss);
    window.IvandiSkills?.resetDuelOnDamage?.(state, cardUser || actor, target, card, hpLoss, blockLoss);
    // 674 ⭐【淫气改造】：对男性角色造成伤害时的台词挂点（payload 带 noaMaleHit）。
    window.NoaSideEffectSkills?.afterDamage?.(state, actor, target, card, hpLoss, blockLoss);
    // 锁魂镰刀由「实体单体【杀】造成生命伤害」触发：技能生成的虚拟【杀】不触发。
    // 转换杀由手牌实体牌转换而来（convertedFrom，非 virtual），仍算实体牌。
    // 【追魂之刃】重放的杀不是额外结算，是原实体【杀】的再次使用，按同一口径放行；
    // 判据集中在 CardUtils.isSoulScytheTriggerCard（单一真相源）。
    if (!hpLoss || !window.CardUtils?.isSoulScytheTriggerCard?.(card)
      || card.soulScythe || !ctx.hasSkill(actor, "锁魂镰刀")) return;
    triggerSoulScythe(state, actor);
  }
  function triggerSoulScythe(state, actor) {
    const amount = ctx.statOf(actor, "magic");
    if (!amount) return;
    const card = { name: "锁魂镰刀", type: "skill", soulScythe: true,
      magicDamage: true, ignoreBlock: true, skipDamageModify: true };
    const chainActions = (chain, units) => units.map(({ enemy }) =>
      window.BattleReactionQueue?.directDamageAction?.(actor, enemy, amount,
        "锁魂镰刀", { ...card }, chain * 180)).filter(Boolean);
    for (let chain = 0; chain < 4; chain++) {
      const before = state.battle.enemies.filter(e => e.hp > 0).map(e => ({ enemy: e, hp: e.hp }));
      if (!before.length) return;
      window.BattleLines?.skill(state, actor, "锁魂镰刀");
      window.CharacterSkinFX?.soulScythe?.(state, actor, before.map(({ enemy }) => enemy), chain);
      ctx.queueSlashPlay(state, actor, before.map(({ enemy }) => enemy.uid), { name: "锁魂镰刀", type: "slash", virtual: true, targetless: true });
      // 385：每链全体伤害入反应队列；受击方弹窗置 locked 时剩余段留队列，
      // 解锁后补跑，不再被 directDamage 的 locked 分支整段吞成 0。
      const actions = chainActions(chain, before);
      if (actions.length && window.BattleReactionQueue?.enqueue?.(state, actions))
        window.BattleReactionQueue.flush?.(state, { directDamage });
      else before.forEach(({ enemy }) => { if (enemy.hp > 0) directDamage(state, enemy, amount, "锁魂镰刀", actor, chain * 180, { ...card }); });
      if (state.battle?.locked) {
        const rest = [], aliveNow = state.battle.enemies.filter(e => e.hp > 0);
        for (let c = chain + 1; c < 4 && aliveNow.length; c++)
          rest.push(...chainActions(c, aliveNow.map(enemy => ({ enemy }))));
        if (rest.length) window.BattleReactionQueue?.enqueue?.(state, rest);
        return;
      }
      if (!before.some(({ enemy, hp }) => hp > 0 && enemy.hp <= 0)) return;
    }
  }
  return { afterDodged, afterDamage, triggerSoulScythe };
};
