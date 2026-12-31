window.BattleTurnCompletion = ({
  active,
  allUnits,
  canDiscardAny,
  canDiscardCard,
  discardNeed,
  handLimit,
  visibleHand,
  combat,
  draw,
  record,
  waitEffects,
  isCurrentState,
  runEnemyPlayPhase,
  advanceToInput,
  continuePreparedTurn,
}) => {
  function finishTurn(state) {
    const battle = state.battle;
    const unit = active(battle);
    if (!unit || battle.locked) return true;
    battle.phase = 5;
    battle.selectedCardIndex = null;
    battle.selectedCostCardIndex = null;
    battle.selectedSkillCard = null;
    battle.selectedBagIndexes = null;
    battle.pendingTargetUid = null;
    battle.discardPick = null;
    window.SakuraRisaSkills?.playPhaseEnd?.(state, unit);
    window.BattleRelicTurns.finishPlay(state, unit, record);
    return enterDiscardOrEnd(state, unit);
  }

  async function endPlay(state, onStep) {
    if (state.battle?.locked || state.battle.phase !== 4) return;
    const done = finishTurn(state);
    combat.checkEnd(state);
    onStep?.();
    if (done && state.battle && !state.battle.locked) {
      await advanceToInput(state, onStep);
    }
  }

  const manualFlow = window.BattleManualFlow({
    active,
    allUnits,
    combat,
    finishTurn,
    advanceToInput,
    runEnemyPlayPhase,
    waitEffects,
    continuePreparedTurn,
    record,
  });
  const discardTools = window.BattleDiscardOverflow({
    visibleHand,
    handLimit,
  });
  const endPhase = window.BattleEndPhase({ allUnits, combat, draw });
  // 720：结束阶段被命运邪眼挂起时 endPhase.run 保留 endPhaseStep 并 return false，
  // 这里登记专用续跑闭包（与 717 敌方出牌阶段同形），由 flushPhaseResume 收口后
  // 从当前步骤重入；跑完再驱动回合推进，不重跑准备/摸牌/出牌。
  const enterEndPhase = (state, unit) => {
    const b = state.battle;
    const done = endPhase.run(state, unit);
    if (b?.fateEyePrompt && !b._fateEyeEndPhaseResume) {
      b._fateEyeEndPhaseResume = async () => {
        if (state.battle !== b || b.locked) return;
        const ok = endPhase.run(state, unit);
        if (ok && state.battle && !state.battle.locked)
          await advanceToInput(state, () => window.render?.());
      };
    }
    return done;
  };
  async function resumeEndSpeedAssault(state, onStep) {
    const battle = state?.battle;
    const unit = battle && active(battle);
    if (!battle || battle.locked || battle.phase !== 6
      || battle.awaitingSpeedAssaultUid !== unit?.uid) return false;
    battle.awaitingSpeedAssaultUid = null;
    const done = enterEndPhase(state, unit);
    onStep?.();
    if (done && state.battle && !state.battle.locked) {
      await advanceToInput(state, onStep);
    }
    return true;
  }
  const discardFlow = window.BattleDiscardFlow({
    active,
    visibleHand,
    handLimit,
    canDiscardCard,
    canDiscardAny,
    discardNeed,
    discardOverflow: discardTools.discardOverflow,
    enterEndPhase,
    draw,
    combat,
    record,
    advanceToInput,
    manualFlow,
  });
  const {
    enterDiscardOrEnd,
    completeDiscardPhase,
    confirmDiscard,
    discardCard,
    discardCards,
    toggleMillerShareCard,
  } = discardFlow;
  const shareFlow = window.BattleShareFlow({
    active,
    enterEndPhase,
    advanceToInput,
    draw,
    waitEffects,
    isCurrentState,
    manualFlow,
    combat,
    continuePreparedTurn,
    finishTurn,
    runEnemyPlayPhase,
    record,
    canDiscardCard,
    discardCards,
    completeDiscardPhase,
  });

  // 728【敌方状态牌判定 × 命运邪眼】：flushPhaseResume 走 phaseResume +
  // prepareResume 收口时，resumePrepare 只把 phase 推到 4 写「可以出牌」，
  // 而正常驱动敌方 AI 的 advanceToInput 循环已在挂起时 return，改判/不发动
  // 后敌方单位永久卡在出牌阶段。这里补一条与 717 捕获闭包同口径的续跑入口。
  async function resumeEnemyPlayAfterFateEye(state, onStep) {
    const battle = state?.battle;
    if (!battle || battle.locked || battle.phase !== 4 || battle.thinkingUid) return false;
    const unit = active(battle);
    if (!unit || unit.side !== "enemy") return false;
    const ok = await runEnemyPlayPhase(state, unit, onStep, true);
    if (!ok || state.battle !== battle || battle.locked) return false;
    await endPlay(state, onStep);
    return true;
  }

  function toggleKaiichiShareCard(state, cardIndex) {
    return window.HoshinoSkills?.toggleShareCard?.(state, cardIndex) || false;
  }

  function toggleNewMoonCard(state, cardIndex) {
    return window.NonokaLokiSkills?.toggleNewMoonCard?.(state, cardIndex) || false;
  }

  return {
    finishTurn,
    endPlay,
    resumeEnemyPlayAfterFateEye,
    resumeEndSpeedAssault,
    confirmDiscard,
    discardCard,
    toggleMillerShareCard,
    toggleKaiichiShareCard,
    toggleNewMoonCard,
    resolveNewMoonShare: shareFlow.resolveNewMoonShare,
    resolveGerdaComfort: shareFlow.resolveGerdaComfort,
    resolveKaiichiShare: shareFlow.resolveKaiichiShare,
    resolveMillerShare: shareFlow.resolveMillerShare,
    manualFlow,
  };
};
