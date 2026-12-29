// 709 安全拆分（189 行硬约束）：battle-turn-start.js 的「判定阶段之后」段。
// 命运邪眼在状态牌判定前挂起时，回合开始链必须整体暂停；改判 / 不发动
// 收口后由 EmilFateEyeIntercept.flushPhaseResume 驱动这里返回的闭包续跑。
// 只搬执行块，不改任何阶段语义；装配顺序登记在 publish-bundles.json。
window.BattleTurnStartDrawPhase = ({ draw, turnDrawCount, record }) => {
  function proceed(state, unit, repeated) {
    const battle = state.battle;
    battle.phase = 3; window.NewCharacter677Core?.beginTurn?.(state, unit, repeated);
    if (!repeated && window.ChelseaDrawPhase?.queue?.(state, unit)) return;  // 687 张辽突袭口径：先问发动/跳过，finishDrawPhase 收口。
    if (unit.skipDrawPhase) record(state, `${unit.name} 因封魔跳过摸牌阶段。`);
    else if (!repeated) draw(unit, turnDrawCount(unit), battle);
    window.CatherineSkills?.syncMagic?.(state, unit);
    // 【淫气改造】只在 phase 4 生效；出牌入口由 battle-turn-input.js 统一 balanceHand。
    if (!repeated) window.NoaSideEffectSkills?.beginPlayPhase?.(state, unit);
  }
  function pause(state, unit, repeated) {
    const battle = state.battle;
    return () => {
      delete battle._fateEyePhaseResume;
      if (state.battle === battle && !battle.locked) proceed(state, unit, repeated);
    };
  }
  return { proceed, pause };
};
