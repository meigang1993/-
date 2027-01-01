window.BattleSystem = (() => {
  let nextAnim = 1;
  let combat = null;
  let turnFlow = null;
  const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
  const waitEffects = async () => {
    const safe = window.BattleActionGuard?.whenIdleSafe;
    if (safe) await safe(); else await window.BattleEffects?.whenIdle?.();
  };
  const isCurrentState = state => !window.state || window.state === state;
  const reactionPending = battle => !!(
    window.BattleReactionQueue?.pending?.(battle)
    || battle?.manualDodgeResume
    || battle?.demonInvasionResume
    || battle?.groupHealResume
    || battle?.counterTrigger
    || battle?.counterTriggerQueue?.length
    || battle?.cardResumeQueue?.length
    || battle?.comboAttackResume
    || battle?.greenGatlingResume
  );
  const runtime = window.BattleRuntimeHelpers();
  const {
    active, allUnits, canDiscardAny, canDiscardCard, discardNeed, handLimit,
    hidePlayed, initialDrawCount, intentMax, isKillCard, nextRoundUnit, order,
    revealPending, revealPlayed, shiftAnim, tempAttack, turnDrawCount, visibleHand, realHand,
  } = runtime;
  const clearBattleLog = state =>
    window.BattleLog?.clear?.(state) || (state.battleLog = []);
  const record = (state, text) => window.BattleLog?.add?.(state, text);
  const setup = window.BattleSetup();
  const session = window.BattleSession({
    setup,
    cleanupBattlePrompts: window.BattleTurnState.cleanupPrompts,
    clearBattleLog,
    record,
    wait,
    waitEffects,
    isCurrentState,
    initialDrawCount,
    revealPending,
    nextAnim: () => nextAnim++,
    getCombat: () => combat,
    getAdvanceToInput: () => turnFlow.advanceToInput,
  });

  function triggerReckless(unit, card, battle) {
    return turnFlow.triggerReckless(unit, card, battle);
  }

  combat = window.BattleCombat({
    active,
    draw: session.draw,
    finishBattle: session.finishBattle,
    isKillCard,
    intentMax,
    tempAttack,
    triggerReckless,
    nextAnim: () => nextAnim++,
  });
  const outcomes = window.BattleOutcomes({
    clearBattleLog,
    finishBattle: session.finishBattle,
    combat,
  });
  turnFlow = window.BattleTurnFlow({
    active,
    allUnits,
    canDiscardAny,
    canDiscardCard,
    discardNeed,
    handLimit,
    intentMax,
    isKillCard,
    nextRoundUnit,
    tempAttack,
    turnDrawCount,
    visibleHand,
    realHand,
    combat,
    draw: session.draw,
    finishBattle: session.finishBattle,
    record,
    wait,
    waitEffects,
    isCurrentState,
    reactionPending,
    nextAnim: () => nextAnim++,
  });
  const resolution = window.BattleResolutionActions({
    active,
    allUnits,
    combat,
    manualFlow: turnFlow.manualFlow,
    waitEffects,
    isCurrentState,
  });

  function triggerBattleCourage(state, event) {
    return combat.triggerBattleCourage(state, event);
  }

  return {
    start: session.start,
    retryAssets: setup.retryAssets,
    endPlay: turnFlow.endPlay,
    resumeEnemyPlayAfterFateEye: turnFlow.resumeEnemyPlayAfterFateEye,
    discardCard: turnFlow.discardCard,
    confirmDiscard: turnFlow.confirmDiscard,
    toggleMillerShareCard: turnFlow.toggleMillerShareCard,
    toggleNewMoonCard: turnFlow.toggleNewMoonCard,
    resolveNewMoonShare: turnFlow.resolveNewMoonShare,
    resolveGerdaComfort: turnFlow.resolveGerdaComfort,
    toggleKaiichiShareCard: turnFlow.toggleKaiichiShareCard,
    resolveKaiichiShare: turnFlow.resolveKaiichiShare,
    resolveMillerShare: turnFlow.resolveMillerShare,
    cancelThunderHammer: turnFlow.manualFlow.cancelThunderHammer,
    // 走 manualFlow：解锁后需要续跑被中断的残留段（格林机枪等）。
    storeKarunaBubble: turnFlow.manualFlow.storeKarunaBubble,
    skipKarunaBubble: turnFlow.manualFlow.skipKarunaBubble,
    selectKarunaBubble: combat.selectKarunaBubble,
    resolveManualDodge: turnFlow.manualFlow.resolveManualDodge,
    confirmDeflectResult: turnFlow.manualFlow.confirmDeflectResult,
    resolveManualCounter: turnFlow.manualFlow.resolveManualCounter,
    continueAfterCadicisResponsibility:
      turnFlow.manualFlow.continueAfterCadicisResponsibility,
    ...resolution,
    // 支援 / 零头小利 / 战斗演练提示解锁后统一续跑卡牌收尾钩子与克罗研究记录。
    resumeInterruptedActions: turnFlow.manualFlow.resumeInterruptedActions,
    resolveReckless: turnFlow.resolveReckless,
    skipExtract: turnFlow.skipExtract,
    resolveQueenDecree: turnFlow.resolveQueenDecree,
    skipPrepareSkill: turnFlow.skipTimedSkill,
    playActiveCard: combat.playActiveCard,
    useCard: combat.useCard,
    // window.BattleCombat 是工厂函数本身、不是实例，历史调用点写的
    // window.BattleCombat.useVirtualKill 恒为 undefined，导致虚拟杀全部静默失效。
    // 真实实例由此暴露。
    useVirtualKill: combat.useVirtualKill,
    selectCard: combat.selectCard,
    selectSkill: combat.selectSkill,
    selectExtract: combat.selectExtract,
    selectMimic: combat.selectMimic,
    selectPrepareSkill: combat.selectPrepareSkill,
    chooseTarget: combat.chooseTarget,
    cancelSelection: combat.cancelSelection,
    playSelectedCard: combat.playSelectedCard,
    canSelectHandCost: combat.canSelectHandCost,
    canPlay: combat.canPlay,
    active,
    finishBattle: session.finishBattle,
    continueVictory: outcomes.continueVictory,
    retreat: outcomes.retreat,
    backToTestConfig: outcomes.backToTestConfig,
    returnHall: outcomes.returnHall,
    checkDefeat: combat.checkDefeat,
    checkEnd: combat.checkEnd,
    order,
    revealPlayed,
    hidePlayed,
    triggerBattleCourage,
    triggerReckless,
    settlePending: outcomes.settlePending,
    shiftAnim,
    holdVisual: combat.holdVisual,
    pushFloat: combat.pushFloat,
    draw: session.draw,
    turnDrawCount,
    finishDrawPhase: turnFlow.finishDrawPhase,
    // 710：准备阶段判定挂起收口后需要重新驱动回合推进（与 finishDrawPhase 同层）。
    advanceToInput: turnFlow.advanceToInput,
    continuePreparedTurn: turnFlow.continuePreparedTurn,
    damage: combat.damage,
  };
})();
