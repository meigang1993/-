// 466 血墙真实提示链修复：REVERT 注入表（每组精确打红对应断言）。
const P = {
  INPUT: "src/original/battle-turn-input.js",
  CONT: "src/original/battle-manual-continuation.js",
  SHARE: "src/original/battle-share-flow.js",
  SELECT: "src/original/battle-action-selection.js",
  COMMON: "src/original/muzan-common.js",
  NOTICE: "src/original/update-notice-recent.js",
  QA: "tools/qa-test-catalog.js",
};
const LINE = {
  INPUT: "        || state.battle.awaitingBloodWallUid === unit.uid\n",
  CONT: "      || state.battle.awaitingBloodWallUid === unit.uid   // 466 血墙挂起同口径\n",
  SHARE: "      || battle.awaitingBloodWallUid === unit.uid   // 466 血墙挂起同口径\n",
  SELECT: "|| battle.awaitingBloodWallUid\n",
};
const INJECT = {
  noStopKey: { [P.INPUT]: [[LINE.INPUT, ""]] },
  noContinuation: { [P.CONT]: [[LINE.CONT, ""]] },
  noShareFlow: { [P.SHARE]: [[LINE.SHARE, ""]] },
  noPreparePhase: { [P.SELECT]: [[LINE.SELECT, ""]] },
  lostWallHand: { [P.COMMON]: [["  const killCards = unit => wallHand(unit)\n",
    "  const killCards = unit => visibleHand(unit)\n"]] },
  noNotice: { [P.NOTICE]: [["【466 血墙提示链复查】", "【465 三新角色登场台词】"]] },
  noQa: { [P.QA]: [['"check-466-blood-wall-prompt.js"', '"check-465-intro-duel.js"']] },
};
const EXPECTED = {
  noStopKey: ["A1", "B1", "B2", "B3"],
  noContinuation: ["A2"],
  noShareFlow: ["A3"],
  noPreparePhase: ["A4"],
  lostWallHand: ["C1"],
  noNotice: ["D1"],
  noQa: ["D2"],
};
module.exports = { INJECT, EXPECTED };
