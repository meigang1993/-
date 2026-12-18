// 576 虚无属性通用效果：回合结束时没使用的虚无牌也会被消耗。
// 既有口径（battle-cards-system.js）：card.void 离开手牌后进消耗牌堆，
// 不参与牌库循环；这里补齐「没打出去也会消失」那一半。
// 状态牌由 BattleStatusCardStorage.endTurn 先按 statusExpiresEndTurn 消耗，
// 本模块随后只扫手牌里仍留着的 void 牌，不会重复处置同一张牌。
window.BattleVoidCards = (() => {
  const isVoid = card => !!card?.void;
  function consumeAtTurnEnd(state, unit) {
    const b = state?.battle;
    if (!b || !unit?.hand) return 0;
    const voids = unit.hand.filter(isVoid);
    if (!voids.length) return 0;
    voids.forEach(card => {
      const index = unit.hand.indexOf(card);
      if (index >= 0) unit.hand.splice(index, 1);
      window.BattleCards?.put(b, unit, card, "consumed");
    });
    // 手牌构成变化后重算「魔力增幅」，与弃牌阶段 discardCards 同口径。
    window.CatherineSkills?.syncMagic?.(state, unit);
    window.BattleLog?.add?.(state,
      `${unit.name} 回合结束，未使用的虚无牌${voids.map(card => card.name).join("、")}被消耗。`);
    return voids.length;
  }
  return { isVoid, consumeAtTurnEnd };
})();
