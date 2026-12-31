// 709 安全拆分（189 行硬约束）：battle-prepare-prompts.js 的「判定/摸牌之后」
// 阶段收口段。命运邪眼在状态牌判定前挂起时，finishPrepare 会把本函数登记成
// battle._fateEyePrepareResume，由拦截层 flushPhaseResume 在解除挂起后驱动。
// 只搬执行块、逐字保留语义；装配顺序登记在 publish-bundles.json。
window.BattlePrepareResume = ({ waitEffects, record, finishTurn, advanceToInput }) => {
  async function resumePrepare(state, unit, onStep, current = () => true, afterFateEye = false) {
    const battleAtStart = state.battle;
    if (battleAtStart) delete battleAtStart._fateEyePrepareResume;
    if (onStep) onStep();
    await waitEffects();
    // 709：等动画期间若已换局 / 又挂起 / 换了回合单位，旧收口不再推进阶段。
    if (!current() || !state.battle || state.battle !== battleAtStart
      || state.battle.locked || state.battle.fateEyePrompt
      || state.battle.activeUid !== unit.uid) return true;
    if (unit.skipPlayPhase) {
      record(state, `${unit.name} 因${unit.skipPlayReason || "状态牌"}跳过出牌阶段。`);
      const done = finishTurn(state);
      if (onStep) onStep();
      if (!done) return true;
      await advanceToInput(state, onStep, current);
      return true;
    }
    if (!window.NoaCharmSkills?.enterPlayPhase?.(state, unit, undefined, onStep)) return true;
    window.SakuraRisaSkills?.playPhaseStart?.(state, unit);
    window.RomanSkills?.playPhaseStart?.(state, unit);
    // 606【暗影奇袭】X = 出牌阶段开始时黑色牌数（400 四条旁路纪律）。
    window.DemonCastleBestaSkills?.playPhaseStart?.(state, unit);
    window.RuinsEnemySkills?.landmineRps?.playPhaseStart?.(state, unit);
    record(state, `${unit.name} 可以出牌。`);
    if (onStep) onStep();
    // 728【所有状态牌 × 命运邪眼改判/不发动：敌方单位卡住不动】：
    // 本函数把 phase 推到 4 就返回，正常路径由 advanceToInput 循环接着调
    // runEnemyPlayPhase；但命运收口时那个循环已在挂起瞬间 return，敌方单位
    // 只留下「可以出牌」日志却永远不出牌、turn 不推进。仅收口链补驱一次，
    // thinkingUid / actingBattles 由 runEnemyPlayPhase 内部继续守卫去重。
    if (afterFateEye && unit.side === "enemy" && !battleAtStart.thinkingUid)
      window.BattleSystem?.resumeEnemyPlayAfterFateEye?.(state, onStep);
    return true;
  }
  return { resumePrepare };
};
