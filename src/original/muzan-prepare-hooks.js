// 450 准备阶段血墙接线：把提示链 / 跳过收口集中在本文件，避免把
// battle-prepare-prompts.js 与 battle-turn-start.js 顶过 189 行硬约束。
// 全部走可选链：模块未装配时只是不弹血墙，不影响既有准备阶段流程。
window.MuzanPrepareHooks = (() => {
  const skill = () => window.MuzanSkills;
  function shouldPrompt(unit, battle) {
    return skill()?.shouldPromptBloodWall?.(unit, battle) === true;
  }
  function open(state, unit, battle, onStep) {
    if (!shouldPrompt(unit, battle)) return false;
    const ok = !!skill()?.openBloodWall?.(state, unit, battle);
    if (ok && onStep) onStep();
    return ok;
  }
  // 准备阶段提示链尾（beginTurn / queueRemainingPrompts / resolveReckless 共用）。
  function queue(state, unit, battle, onStep) {
    return open(state, unit, battle, onStep);
  }
  // skipExtract 分支：发动按钮已结算效果，这里只清挂起并收口；纯跳过才记战报。
  async function settle(state, unit, battle, finishPrepare, onStep, current) {
    if (!battle || battle.awaitingBloodWallUid !== unit?.uid) return false;
    if (battle.bloodWallActivatedUid !== unit.uid) skill()?.skipBloodWall?.(state);
    skill()?.clearBloodWall?.(battle);
    battle.bloodWallActivatedUid = null;
    await finishPrepare(state, unit, onStep, current);
    return true;
  }
  function reset(battle) {
    if (!battle) return;
    battle.awaitingBloodWallUid = null;
    battle.bloodWallPromptedUid = null;
    battle.bloodWallActivatedUid = null;
  }
  return { shouldPrompt, open, queue, settle, reset };
})();
