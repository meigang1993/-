// 595 艾恩链断续复查护栏 REVERT 注入表：纯内存字符串替换，绝不改磁盘文件。
const expected = {
noSpendClear: ["A1"],
noTurnClear: ["A1"],
noQueueShare: ["A2", "B1"],
noDodgeFlags: ["A2", "B1"],
noGuardFlags: ["A2"],
noGroupGroup: ["A3"],
};
const injects = {
  noSpendClear: f => { f.flow = f.flow.replace("delete state.battle.einPlayFlags;", ""); },
  noTurnClear: f => { f.turnState = f.turnState.replace("delete b.einPlayFlags;", ""); },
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
};
module.exports = injects;
module.exports.expected = expected;
