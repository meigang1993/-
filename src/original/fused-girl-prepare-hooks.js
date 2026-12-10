// 453 准备阶段接线：与 MuzanPrepareHooks 同范式，集中挂起 / 收口 / reset，
// 避免 battle-prepare-prompts.js 顶过 189 行硬约束。缺模块时只是不弹。
window.FusedGirlPrepareHooks = (() => {
  const S = () => window.FusedGirlSkills;
  function shouldPrompt(unit, battle) {
    return S()?.shouldPromptSwoop?.(unit, battle) === true;
  }
  function open(state, unit, battle, onStep) {
    if (!shouldPrompt(unit, battle)) return false;
    const ok = !!S()?.openSwoop?.(state, unit, battle);
    if (ok && onStep) onStep();
    return ok;
  }
  function queue(state, unit, battle, onStep) { return open(state, unit, battle, onStep); }
  // 发动 / 跳过统一由 skipPrepareSkill 入口收口；判据失效也要清挂起，
  // 否则准备阶段永远停在 phase 1（450 血墙同款真 BUG）。
  async function settle(state, unit, battle, finishPrepare, onStep, current) {
    if (!battle || battle.awaitingFusedGirlSwoopUid !== unit?.uid) return false;
    if (battle.fusedGirlSwoopActivatedUid !== unit.uid) S()?.skipSwoop?.(state, battle);
    S()?.clearSwoop?.(battle);
    await finishPrepare(state, unit, onStep, current);
    return true;
  }
  function reset(battle) { S()?.clearSwoop?.(battle); }
  return { shouldPrompt, open, queue, settle, reset };
})();
