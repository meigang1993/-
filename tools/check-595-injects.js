// 595 艾恩链断续复查护栏 REVERT 注入表：纯内存字符串替换，绝不改磁盘文件。
const expected = {
  noAnchor: ["A1", "B1"],
  noSpendClear: ["A1"],
  noTurnClear: ["A1"],
  noQueueBase: ["A2", "B1"],
  noQueueShare: ["A2", "B1"],
  noDodgeFlags: ["A2", "B1"],
  noGuardFlags: ["A2"],
  noGroupGroup: ["A3"],
  noNotice595: ["A4"], noVersion: ["A4"], noCatalog: ["A4"],
  noMemory: ["A4"], noLive: ["A4"],
};
const injects = {
  noAnchor: f => { f.bossSkills = f.bossSkills.replace(
    "battle.einPlayFlags = { ...(battle.einPlayFlags || {}), _tyrantApplied: true }",
    "battle.einPlayFlagsX = { _tyrantApplied: true }"); },
  noSpendClear: f => { f.flow = f.flow.replace("delete state.battle.einPlayFlags;", ""); },
  noTurnClear: f => { f.turnState = f.turnState.replace("delete b.einPlayFlags;", ""); },
  noQueueBase: f => { f.queue = f.queue.replace(
    "card: { ...card, ...(battle.einPlayFlags || {}) },", "card: { ...card },"); },
  noQueueShare: f => { f.queue = f.queue.replace(
    "{ ...card, ...(battle.einPlayFlags || {}) }));", "{ ...card }));"); },
  noDodgeFlags: f => { f.dodgeResume = f.dodgeResume.replace(
    "battle.manualDodgeResume = { ...pending, card: { ...pending.card, ...playFlags } }",
    "battle.manualDodgeResume = { ...pending }"); },
  noGuardFlags: f => { f.guard = f.guard.replace(
    "card: { ...p.card, ...playFlags },", "card: p.card,"); },
  noGroupGroup: f => { f.specials = f.specials.replace(
    "const group = { card: sweepCard, targetUids, nextTargetIndex: ti + 1 };",
    "const group = null;"); },
  noNotice595: f => { f.notice = f.notice.replace("【628 四项复查 / 公告清理", "【628X 公告清理"); },
  noVersion: f => { f.html = f.html.replace(/20260915-685/g, "20260915-589"); },
  noCatalog: f => { f.catalog = f.catalog.replace('"check-595-ein-continuation.js",',
    '"check-595X.js",'); },
  noMemory: f => { f.agents = f.agents.replace("595 艾恩链断续复查", "595X 断续复查"); },
  noLive: f => { f.live = f.live.split("595 艾恩链断续复查实机").join("595X 实机"); },
};
module.exports = injects;
module.exports.expected = expected;
