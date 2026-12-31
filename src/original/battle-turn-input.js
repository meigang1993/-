window.BattleTurnInput = ({
  combat, draw, record, waitEffects, isCurrentState, runEnemyPlayPhase,
  getFinishTurn, beginTurn,
}) => {
  const finishTurn = (...args) => getFinishTurn()(...args);

  // 710：resumeUnit 非空时表示「命运邪眼挂起收口后重入」——跳过 beginTurn
  // （它已经跑过，重跑会重置淫气 / prepareStep / 再挂一次），从当前 unit
  // 的循环体续跑，之后 while 照常推进下一回合单位。
  async function advanceToInput(state, onStep, actionCurrent = null, resumeUnit = null) {
    const runtimeCurrent = actionCurrent
      || window.AppRuntimeErrors?.guard?.(state) || (() => true);
    const current = () => runtimeCurrent() && isCurrentState(state);
    let guard = 0;
    let pendingUnit = resumeUnit;
    while (current() && state.battle && guard++ < 12) {
      const unit = pendingUnit || beginTurn(state);
      pendingUnit = null;
      if (!unit || !state.battle) return;
      onStep?.();
      if (state.battle.locked) {
        // 710【同类 BUG】：准备阶段技能判定（鬼牌狂欢 / 影舞步 / 吞食 …）
        // 在 continuePreparedTurn 里挂起命运邪眼时，709 的两个专用续跑闭包
        // 都还没登记，改判 / 不发动收口后无人推进回合，永远停在准备阶段。
        // 这类挂起由最外层回合推进循环登记续跑，收口后从本 unit 重入。
        if (state.battle.fateEyePrompt && !state.battle._fateEyePhaseResume
          && !state.battle._fateEyePrepareResume && !state.battle._fateEyeTurnResume)
          state.battle._fateEyeTurnResume = () => {
            // 先补跑「准备阶段剩余 step + 判定/摸牌链」，再从本 unit 的
            // 回合推进循环重入；都不重新 beginTurn，不重置淫气与回合标记。
            if (state.battle && !state.battle.locked)
              window.BattleSystem?.continuePreparedTurn?.(state, unit);
            return advanceToInput(state, onStep, current, unit);
          };
        // 726【判定阶段同类卡住】：状态牌判定在 continueStartPhase 挂起时只
        // 登记了 _fateEyePhaseResume，而它恢复后只把 phase 推到 3（摸牌阶段）。
        // 我方单位随后靠最外层回合推进循环进入出牌阶段，但循环已在挂起时
        // return，于是改判/不发动后停在 phase 3：「结束出牌」被 endPlay 的
        // phase!==4 守卫吞掉，回合卡死（敌方路径由 runEnemyPlayPhase 兜住）。
        // 这里登记最外层续跑闭包，由 flushPhaseResume 在专用闭包跑完后驱动。
        if (state.battle.fateEyePrompt && !state.battle._fateEyeAdvanceResume
          && !state.battle._fateEyeEndPhaseResume && !state.battle._fateEyeEnemyPlayResume)
          state.battle._fateEyeAdvanceResume = () =>
            advanceToInput(state, onStep, current, unit);
        return;
      }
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
      window.BattlePlayPhaseHooks.hooks(state, unit);
      window.RomanSkills?.playPhaseStart?.(state, unit);
      // 606【暗影奇袭】playPhaseStart：每回合清零 uses 与 616 铺垫态（676 无限发动）。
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
