// 606 破灭者贝丝妲专用结算：暗影奇袭 / 妈妈母乳 / 冰哈酒
// 主模块 demon-castle-besta-skills.js 必须先加载；本文件把导出合并回同一对象，
// 供 BattleCombatSkillHooks.handleSkillCard 单一转发（347「包装既有 API」口径）。
// 虚无【暗杀】走 581/593 同款：cloneEntity 取实体模板 + void + noIntentCost，
// 一条 gainCards 事件整批起飞，离手按 battle-cards-system 口径进消耗牌堆。
if (!window.DemonCastleBestaSkills)
  throw new Error("[demon-castle-besta-card-effects] 主模块未装配：demon-castle-besta-skills.js 必须先加载");
(() => {
  const S = window.DemonCastleBestaSkills;
  const { visible, black, line, log, equipped, canShadowRaid } = S;

  // 「可以使用闪抵消」：按全库 canRespondTo 判据自动打出一张【闪】，本次技能无效。
  function dodged(state, actor, target) {
    if (target.noResponse || !window.CardUtils?.canRespondTo) return false;
    const card = visible(target).find(c =>
      window.CardUtils.canRespondTo({ singleKill: true }, c));
    if (!card) return false;
    target.hand.splice(target.hand.indexOf(card), 1);
    // 612 用户口径校正：打出手中仅有的一张【闪】也算「失去最后手牌」，
    // 【深渊之手】按真实手牌数判定触发是设计内效果，不是 BUG。611 第五轮
    // 曾按「响应打出牌不算令其失去手牌」误加 skipAfterHandLost，现撤销；
    // 响应打出牌与主动弃牌共用 afterHandLost 单一挂点，零例外分支。
    window.BattleCards?.put?.(state.battle, target, card, "discard",
      { showDiscard: true });
    log(state, `${target.name} 打出${card.suit || ""}${card.name}，抵消${actor.name}的暗影奇袭。`);
    return true;
  }

  // ⚔️【暗影奇袭】：弃 1 张黑色牌（不消耗淫气），弃置目标 2 张牌；可被【闪】抵消。
  // 676 用户稿校正：出牌阶段无限发动、没有黑牌发动不了；uses 只作战报逐次计数，
  // 不再是限次闸门；代价牌必须按花色筛，与 raidReady 同源。
  function shadowRaid(state, actor, target, card) {
    if (!canShadowRaid(state, actor, target)) return false;
    const cost = visible(actor).find(black);
    // 609 用户稿校正：本技能不消耗淫气；既不扣 intent 也不触发消耗淫气钩子
    // （489【精华喷射】等联动），卡面 noIntentCost 与描述一致。
    actor.hand.splice(actor.hand.indexOf(cost), 1);
    window.BattleCards?.put?.(state.battle, actor, cost, "discard", { showDiscard: true });
    actor.shadowRaidUses = (actor.shadowRaidUses || 0) + 1;
    line(state, actor, "暗影奇袭", target);
    log(state, `${actor.name} 发动暗影奇袭，弃置1张黑色牌，不消耗淫气（本回合第${actor.shadowRaidUses}次）。`);
    if (dodged(state, actor, target)) return true;
    const taken = [];
    for (let i = 0; i < 2; i++) {
      const h = visible(target);
      if (!h.length) break;
      const c = h[0];
      target.hand.splice(target.hand.indexOf(c), 1);
      taken.push(c);
    }
    if (taken.length) {
      window.BattleCards?.putMany?.(state.battle, target, taken, "discard", { showDiscard: true });
      log(state, `${actor.name} 的暗影奇袭弃置${target.name}${taken.length}张牌：${taken.map(c => (c.suit || "") + c.name).join("、")}。`);
    }
    return true;
  }

  // ⚔️【妈妈母乳】：出牌阶段限一次，生成 2 张虚无【暗杀】，此杀不消耗淫气。
  function motherMilk(state, actor) {
    // 610 第四轮复查：400「时停按技能归属方禁用全部技能」，守卫不能只挂在
    // 专属 AI 的自己回合入口；弹窗挂起 / 续算链可能直接走到专用结算。
    if (S.stopped(actor) || actor.usedMotherMilk
      || !equipped(state, actor, "妈妈母乳")) return false;
    actor.usedMotherMilk = true;
    line(state, actor, "妈妈母乳");
    const gained = [];
    for (let i = 0; i < 2; i++) {
      const c = window.CardUtils.cloneEntity("暗杀",
        { void: true, noIntentCost: true, suit: "♠" });
      if (state.battle.animQueue) c._pendingDraw = true;
      actor.hand.push(c); gained.push(c);
    }
    state.battle.animQueue?.push({ type: "gainCards", uid: actor.uid,
      side: actor.side, count: gained.length, cards: gained, stagger: 0 });
    log(state, `${actor.name} 发动妈妈母乳，生成2张虚无【暗杀】（不消耗淫气）。`);
    return true;
  }

  // 【冰哈酒】：本回合使用【杀】牌不再消耗淫气（hasNoIntentCost 同源判据）。
  function iceHa(state, actor) {
    // 610 第四轮复查：同上，时停期间不得发动饰品技能。
    if (S.stopped(actor)) return false;
    actor.iceHaNoIntent = true;
    line(state, actor, "冰哈酒");
    log(state, `${actor.name} 使用冰哈酒，本回合使用【杀】牌不再消耗淫气。`);
    return true;
  }

  function handleSkillCard(state, actor, target, card) {
    if (card.shadowRaid) return shadowRaid(state, actor, target, card);
    if (card.motherMilk) return motherMilk(state, actor);
    if (card.iceHaLiquor) return iceHa(state, actor);
    return false;
  }
  Object.assign(S, { handleSkillCard, shadowRaid, motherMilk, iceHa, dodged });
})();
