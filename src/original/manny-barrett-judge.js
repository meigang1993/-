// 695 安全拆分：巴特雷（记录花色判定）从 manny-skills.js 拆出，避免主文件超 189 行硬约束。
// 命运邪眼改判挂起同样走 EmilFateEyeIntercept.guardDraw，与全库判定链同源。
window.MannyBarrettJudge = (() => {
  function run(state, actor) {
    if (actor.usedBarrett) return;
    const I = window.EmilFateEyeIntercept;
    const reveal = forced => {
      if (!forced) window.BattlePileStats?.reshuffle(actor);
      const card = forced || actor.deck.pop() || { suit: "♠", name: "判定" };
      if (!forced) actor.discard.push(card);
      actor.mannyBarrettSuit = card.suit;
      state.battle.animQueue?.push({ type: "judgement", id: `mb${Date.now()}`,
        skill: "巴特雷", suit: card.suit, name: card.name, card,
        discardTo: actor.discard, success: true });
      return card;
    };
    const card = I?.guardDraw
      ? I.guardDraw(state, actor, "巴特雷", () => run(state, actor), reveal)
      : reveal(null);
    if (!card) return;  // 命运邪眼挂起中，等 pick 续跑
    actor.usedBarrett = true;
    window.BattleLines?.skill(state, actor, "巴特雷");
    window.MannyGunSkinFX?.barrettJudge?.(state, actor);
    window.BattleLog.add(state, `${actor.name} 架起巴特雷，记录花色${card.suit}。`);
  }
  return { run };
})();
