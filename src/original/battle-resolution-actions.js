window.BattleResolutionActions = ({
  active,
  allUnits,
  combat,
  manualFlow,
  waitEffects,
  isCurrentState,
}) => {
  const actionGuard = state => window.BattleActionGuard?.guard?.(state)
    || window.AppRuntimeErrors?.guard?.(state)
    || (() => isCurrentState(state));
  async function resolveHandReveal(state, index, onStep) {
    const current = actionGuard(state);
    const prompt = state.battle?.handReveal;
    const actor = prompt && allUnits(state.battle)
      .find(unit => unit.uid === prompt.actorUid);
    const ok = combat.resolveHandReveal(state, index);
    const resolved = ok && state.battle?.handReveal !== prompt;
    if (!resolved) return ok;
    onStep?.();
    await waitEffects();
    if (actor?.side === "enemy" && current()
      && state.battle && !state.battle.locked) {
      await manualFlow.resumeAfterManualResponse(state, onStep, current);
    }
    return ok;
  }

  async function resolveOpheliaGuard(state, uid, onStep) {
    const current = actionGuard(state);
    const wasEnemy = active(state.battle)?.side === "enemy";
    if (!combat.resolveOpheliaGuard(state, uid)) return false;
    onStep?.();
    await waitEffects();
    if (current() && wasEnemy && state.battle && !state.battle.locked) {
      await manualFlow.resumeAfterManualResponse(state, onStep, current);
    }
    return true;
  }

  async function resolveDimensionTransfer(state, uid, onStep) {
    const current = actionGuard(state);
    const wasEnemy = active(state.battle)?.side === "enemy";
    if (!combat.resolveDimensionTransfer(state, uid)) return false;
    onStep?.();
    await waitEffects();
    if (!current() || !state.battle || state.battle.locked) return true;
    if (wasEnemy) {
      await manualFlow.resumeInterruptedActions(state, onStep, current);
      if (current() && state.battle && !state.battle.locked) {
        await manualFlow.continueAfterInterruptedActions(state, onStep, current);
      }
    } else await manualFlow.resumeInterruptedActions(state, onStep, current);
    return true;
  }

  async function resolveCounterTrigger(state, use, onStep) {
    const current = actionGuard(state);
    const wasEnemy = active(state.battle)?.side === "enemy";
    if (!combat.resolveCounterTrigger(state, use)) return false;
    onStep?.();
    await window.BattleEffects?.drain?.(state, onStep);
    await waitEffects();
    if (!current() || !state.battle || state.battle.locked) return true;
    if (wasEnemy) {
      await manualFlow.resumeAfterManualResponse(state, onStep, current);
    } else {
      await manualFlow.resumeInterruptedActions(state, onStep, current);
    }
    if (current() && state.battle && !state.battle.locked) {
      onStep?.();
      await waitEffects();
    }
    return true;
  }

  // 【零头小利】玩家选牌：解锁后只续跑残留段，玩家仍在自己的出牌阶段继续出牌。
  async function resolvePakikiProfit(state, index, onStep) {
    const current = actionGuard(state);
    const ok = window.TenriPakikiSkills?.resolvePakikiProfit?.(state, index);
    if (!ok) return false;
    onStep?.();
    await waitEffects();
    if (current() && state.battle && !state.battle.locked) {
      // 先补跑被挂起暂存的卡牌收尾钩子（知识吸收 / 战斗演练）与克罗研究记录，
      // 再按敌方回合口径恢复 AI；否则零头小利的额外结算会被整段吞掉。
      await manualFlow.resumeInterruptedActions(state, onStep, current);
      if (current() && state.battle && !state.battle.locked
        && active(state.battle)?.side === "enemy") {
        await manualFlow.resumeAfterManualResponse(state, onStep, current);
      }
    }
    return true;
  }

  // 【贪食之梦】玩家指定目标 / 跳过：结束阶段挂起后必须重入 endPhase.run 从
  // endPhaseStep 续跑（与 310 火龙火箭筒同口径），否则 cleanupTurn 永远不执行。
  async function resolvePakikiGluttony(state, targetUid, onStep) {
    const current = actionGuard(state);
    const ok = window.TenriPakikiSkills?.resolvePakikiGluttony?.(state, targetUid);
    if (!ok) return false;
    onStep?.();
    await waitEffects();
    if (current() && state.battle && !state.battle.locked) {
      await manualFlow.continueAfterInterruptedActions(state, onStep, current);
    }
    return true;
  }

  function resolveRisaEye(state, choice, onStep) {
    const ok = window.SakuraRisaSkills?.resolveEyeChoice?.(state, choice) || false;
    if (ok) onStep?.();
    return ok;
  }

  function confirmRisaEye(state, onStep) {
    const ok = window.SakuraRisaSkills?.confirmEyeResult?.(state) || false;
    if (ok) onStep?.();
    return ok;
  }

  return {
    resolveHandReveal,
    resolveOpheliaGuard,
    resolveDimensionTransfer,
    resolveCounterTrigger,
    resolveRisaEye,
    confirmRisaEye,
    resolvePakikiProfit,
    resolvePakikiGluttony,
  };
};
