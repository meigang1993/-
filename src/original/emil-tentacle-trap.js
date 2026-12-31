// 686【触手陷阱】：出牌阶段限一次，将一张红色牌当做【束缚陷阱】使用。
// 归属要点（用户「注意转换敌方卡牌归属问题」）：红牌可能是从敌方偷来的，
// convertAs 产物经 CardOwnership.inheritOwnership 继承 stolenFromUid/originSide，
// 代价牌与产物的落堆都由 BattleCards.put → CardOwnership.destination 判阵营，
// 绝不把敌方牌洗成我方资源（634/635/681/682 同一真相源）。
window.EmilTrap = (() => {
  const C = () => window.EmilCore;
  function costCard(state, actor, card) {
    const b = state?.battle;
    const idx = card?._bagIndexes?.[0] ?? card?._costIndex ?? b?.selectedCardIndex;
    const chosen = actor?.hand?.[idx];
    return chosen && !chosen._pendingDraw && C().red(chosen) ? chosen : null;
  }
  function handleSkillCard(state, actor, target, card, api) {
    const c = C(), d = c.D();
    if (!card?.[d.TRAP_FLAG] || !state?.battle || !actor || !target) return false;
    if (actor.side !== "ally" || target.side === actor.side || target.hp <= 0) return false;
    if (actor.usedEmilTentacleTrap) return false;
    const cost = costCard(state, actor, card);
    if (!cost || !c.visible(actor).includes(cost)) return false;
    if (window.BattleStatusCards?.has?.(target, "stun")) return false;
    const b = state.battle;
    actor.hand.splice(actor.hand.indexOf(cost), 1);
    // 727【原牌飞牌动画】：原先静默 skipAnim 入堆，玩家看不到那张红色代价牌
    // 从手牌飞走，只看到日志与转换产物。改为与同类转换饰品（魅魔钢叉 /
    // 刺客胶衣 / 无脑冲撞）同源的 showDiscard：put 会推 discardBatch 飞牌事件
    // 并写 b.played 弃置快照，去向仍由 CardOwnership.destination 判阵营
    // （敌方来源牌归还敌方堆），归属守恒与出牌区转换产物显示均不动。
    window.BattleCards?.put?.(b, actor, cost, "discard", { showDiscard: true });
    const trap = window.CardUtils?.convertAs?.(d.COST_CARD, cost,
      { _entityConversion: true, emilTentacleTrap: true, noIntentCost: true });
    if (!trap) return false;
    c.line(state, actor, "触手陷阱");
    c.record(state, `${actor.name} 发动触手陷阱，将${cost.suit}${cost.name}当做【束缚陷阱】使用。`);
    // 726：转换产物是「当做【束缚陷阱】使用」的实体牌，必须在公共出牌区显示
    // 牌面（带「转换自」标签），此前只写日志、出牌区看不到转换牌。
    // revealPlayed 只写 shownPlayed 快照，不额外入堆，归属守恒不变。
    window.BattleSystem?.revealPlayed?.(b, trap, { uid: actor.uid });
    const applied = window.BattleStatusCards?.apply?.(state, actor, target, trap);
    if (applied !== false) actor.usedEmilTentacleTrap = true;
    // 产物作为「视为使用」的实体牌，用后按归属落堆（634/635 口径）
    window.BattleCards?.put?.(b, actor, trap, "discard", { skipAnim: true });
    api?.checkDefeat?.(state); api?.checkEnd?.(state);
    return true;
  }
  return { handleSkillCard, costCard };
})();
