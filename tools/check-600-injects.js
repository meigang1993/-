// 600 复查护栏 REVERT 注入表：纯内存字符串替换，绝不改磁盘文件。
const expected = {
noBlockLossParam: ["A1", "A2", "B1", "B2", "B3"],
noBlockLossGuard: ["A1", "B1", "B3"], noEntityGuard: ["A1", "B2"],
noSuitCheck: ["A1", "B2"], noHitPass: ["A1"],
noResumeCard: ["A2"], noLive600: ["A3"], noSettleAwait: ["A3"],
noLeakGuard: ["A3"],
noVersion: ["A5"], noCatalog: ["A5"],
};
const injects = {
  noBlockLossParam: f => { f.skills = f.skills.replace(
    "function afterDamageTaken(state, actor, target, card, hpLoss, blockLoss = 0)",
    "function afterDamageTaken(state, actor, target, card, hpLoss)"); },
  noBlockLossGuard: f => { f.skills = f.skills.replace(
    "!(hpLoss > 0 || blockLoss > 0)", "!(hpLoss > 0)"); },
  noEntityGuard: f => { f.skills = f.skills.replace(
    "if (!entity(card) ||", "if (false ||"); },
  noSuitCheck: f => { f.skills = f.skills.replace(
    "|| card.suit !== owner.magicEyeSuit) return;", ") return;"); },
  noHitPass: f => { f.hit = f.hit.replace(
    "state, effectiveActor, target, card, hpLoss, blocked, actor)",
    "state, effectiveActor, target, card, hpLoss, 0, actor)"); },
  noResumeCard: f => { f.resume = f.resume.replace(
    "const hitCard = { ...pending.card };", "const hitCard = { ...pending.card, suit: undefined };"); },
  noLive600: f => { f.live600 = f.live600.split(
    "W.BattleSystem.useCard").join("W.NO_USE_CARD"); },
  noSettleAwait: f => { f.live600 = f.live600.replace(
    "await W.BattleSystem.resumeInterruptedActions(st)", "W.BattleSystem.resumeInterruptedActions(st)"); },
  noLeakGuard: f => { f.live600 = f.live600.replace(
    "b.victoryScreen = null; b.pendingVictory = null; b.pendingDefeat = null;",
    "// fixture leak guard removed"); },
  noVersion: f => { f.pkg = f.pkg.replace(/"version": "26\.0915\.\d+"/, '"version": "26.0915.001"'); },
  noCatalog: f => { f.catalog = f.catalog.replace(
    '"check-600-magic-eye-multihit.js",', '"check-600X.js",'); },
};
module.exports = injects;
module.exports.expected = expected;
