// 700【命运邪眼】手牌区点牌分流：从 battle-action-hand-bindings.js 拆出，
// 保持主文件在 189 行硬约束内（316 安全拆分同纪律）。
// 挂起时 battle.locked 为真，必须在 locked 早退之前分流；点牌不能落到
// selectCard / quickPlayTargetless，否则会把改判牌当普通牌出掉。
window.BattleActionFateEyePick = (() => {
  function handle(state, index, cardNode, render, persist) {
    return BattleActionGuard.run("命运邪眼改判失败", ({ state: actionState, isCurrent }) => {
      window.EmilFateEye?.pickFromHand?.(actionState, index);
      render();
      if (!isCurrent()) return false;
      persist({ battleOperation: true });
    }, { control: cardNode });
  }
  return { handle };
})();
