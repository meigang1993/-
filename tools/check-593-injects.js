// 593 一次性动画护栏 REVERT 注入表：纯内存字符串替换，绝不改磁盘文件。
const expected = {
noBoxSilent: ["A1", "B1"], noBoxHandClear: ["A1", "B1"],
noBoxDraw: ["A1", "B1"], noDiscardTruth: ["A1"], noStaggerHandlers: ["A1"],
noRunnerBranches: ["A1", "A2"], noMilkBatch: ["A2", "B2"],
noMilkOneEvent: ["A2", "B2"], noMilkStagger: ["A2", "B2"],
noEventStaggerTruth: ["A2"], noPendingTruth: ["A2"], noGainHook: ["A2"],
};
const injects = {
  noBoxSilent: f => { f.box = f.box.replace("silent.forEach(c => put(b, actor, c));", ""); },
  noBoxHandClear: f => { f.box = f.box.replace("actor.hand.length = 0;", ""); },
  noBoxDraw: f => { f.box = f.box.replace("if (hand.length) window.BattleSystem?.draw?.(actor, hand.length, b);", ""); },
  noDiscardTruth: f => { f.cardsSystem = f.cardsSystem.replace(
    "pushDiscardBatch(\n        b, holder, discardCards",
    "pushDiscardBatch(\n        b, holder, []"); },
  noStaggerHandlers: f => { f.transfers = f.transfers.split("stagger: 0").join("stagger: 100"); },
  noRunnerBranches: f => { f.runner = f.runner.split('event.type === "discardBatch"').join('event.type === "discardBatchX"')
    .split('event.type === "gainCards"').join('event.type === "gainCardsX"'); },
  noMilkBatch: f => { f.milk = f.milk.replace("count: gained.length, cards: gained, stagger: 0",
    "count: 1, cards: [], stagger: 100"); },
  noMilkOneEvent: f => { f.milk = f.milk.replace("      gained.push(c);",
    '      gained.push(c);\n      state.battle.animQueue?.push({ type: "gainCards", uid: actor.uid, side: actor.side, count: 1, cards: [c] });'); },
  noMilkStagger: f => { f.milk = f.milk.replace("count: gained.length, cards: gained, stagger: 0",
    "count: gained.length, cards: gained"); },
  noEventStaggerTruth: f => { f.motion = f.motion.replace("options.stagger ?? event.stagger", "STAGGER_MS"); },
  noPendingTruth: f => { f.motion = f.motion.replace(
    "(event.cards || []).forEach(card => { delete card._pendingDraw; });", ""); },
  noGainHook: f => { f.transfers = f.transfers.split("onArrive: () => syncIncomingHand(event)").join(""); },
};
module.exports = injects;
module.exports.expected = expected;
