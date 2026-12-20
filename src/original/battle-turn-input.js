window.BattleTurnInput = ({
  combat, draw, record, waitEffects, isCurrentState, runEnemyPlayPhase,
  getFinishTurn, beginTurn,
}) => {
  const finishTurn = (...args) => getFinishTurn()(...args);

  async function advanceToInput(state, onStep, actionCurrent = null) {
    const runtimeCurrent = actionCurrent
      || window.AppRuntimeErrors?.guard?.(state) || (() => true);
    const current = () => runtimeCurrent() && isCurrentState(state);
    let guard = 0;
    while (current() && state.battle && guard++ < 12) {
      const unit = beginTurn(state);
      if (!unit || !state.battle) return;
      onStep?.();
      if (state.battle.locked) return;
      await waitEffects();
      if (!current() || !state.battle || state.battle.locked) return;
      if (unit.faceDownTurnSkipped) {
        delete unit.faceDownTurnSkipped;
        onStep?.();
        continue;
      }
      if (state.battle.activeUid !== unit.uid) return;
      if (unit.hp <= 0) {
        onStep?.();
        continue;
      }
      if (state.battle.awaitingExtractUid === unit.uid
        || state.battle.awaitingMimicUid === unit.uid
        || state.battle.awaitingSpeedAssaultUid === unit.uid
        || state.battle.awaitingQueenDecreeUid === unit.uid
        // 466：血墙挂起键必须纳入停止条件。此前漏挂导致 beginTurn 弹出血墙后
        // while 继续推进回合、phase 被推到 4，UI 的 phase===1 判据不再成立，
        // 发动/跳过按钮根本不渲染（463 的 _pendingDraw 判据修复因此实机不可见）。
        || state.battle.awaitingBloodWallUid === unit.uid
        || state.battle.awaitingFusedGirlSwoopUid === unit.uid) {
        onStep?.();
        return;
      }
      if (unit.skipPlayPhase) {
        record(state, `${unit.name} 因${unit.skipPlayReason || "状态牌"}跳过出牌阶段。`);
        const done = finishTurn(state);
        combat.checkEnd(state);
        onStep?.();
        await waitEffects();
        if (!done) return;
        continue;
      }
      // 【淫气改造】只在出牌阶段生效：所有进入出牌阶段的路径统一走
      // NoaCharmSkills.enterPlayPhase（设 phase=4 + 手牌平衡 + 溢出挂起 +
      // 狂暴 skipPlayPhase 拦截），避免旁路把狂暴回合又开成可出牌。
      if (!window.NoaCharmSkills?.enterPlayPhase?.(state, unit, draw, onStep)) return;
      window.SakuraRisaSkills?.playPhaseStart?.(state, unit); window.RuinsEnemySkills?.landmineRps?.playPhaseStart?.(state, unit);
    window.RomanSkills?.playPhaseStart?.(state, unit);
      // 606【暗影奇袭】X = 出牌阶段开始时的黑色牌数。
      window.DemonCastleBestaSkills?.playPhaseStart?.(state, unit);
      record(state, `${unit.name} 可以出牌。`);
      onStep?.();
      if (unit.side === "ally") return;
      if (!await runEnemyPlayPhase(state, unit, onStep, true, current)
        || !current()) return;
      finishTurn(state);
      combat.checkEnd(state);
      onStep?.();
      await waitEffects();
      if (!current()) return;
    }
  }

  return { advanceToInput };
};
