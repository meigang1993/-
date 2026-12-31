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
    // 732【影舞步 × 多状态牌卡住】：挂起若由 flushPhaseResume 驱动的
    // 准备阶段续跑链产生（最外层 advanceToInput 循环当时已 return），
    // advanceToInput 不会来登记 _fateEyeAdvanceResume；等所有状态牌判定
    // 收口、phaseResume 把 phase 推到 3 后，敌方 AI / 出牌阶段无人驱动，
    // 回合停在摸牌阶段。这里补登记同一口径的续跑闭包，从本 unit 重入。
    if (!battle._fateEyeAdvanceResume && !battle._fateEyeTurnResume
      && !battle._fateEyePrepareResume && !battle._fateEyeEnemyPlayResume
      && !battle._fateEyeEndPhaseResume)
      battle._fateEyeAdvanceResume = () =>
        window.BattleSystem?.advanceToInput?.(state, () => window.render?.(), null, unit);
    return () => {
      delete battle._fateEyePhaseResume;
      if (state.battle === battle && !battle.locked) proceed(state, unit, repeated);
    };
  }
  return { proceed, pause };
};
