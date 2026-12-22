// 600 复查护栏 REVERT 注入表：纯内存字符串替换，绝不改磁盘文件。
const expected = {
  noBlockLossPass: ["A1", "B3"], noBlockLossParam: ["A1", "A2", "B1", "B2", "B3"],
  noBlockLossGuard: ["A1", "B1", "B3"], noEntityGuard: ["A1", "B2"],
  noSuitCheck: ["A1", "B2"], noHitPass: ["A1"], noQueueAnchor: ["A2"],
  noResumeCard: ["A2"], noLive600: ["A3"], noSettleAwait: ["A3"],
  noLeakGuard: ["A3"], noChecklist: ["A4"], noNotice600: ["A4"],
  noVersion: ["A5"], noCatalog: ["A5"], noMemory: ["A4", "A5"],
};
const injects = {
  noBlockLossPass: f => { f.hooks = f.hooks.replace(
    "state, actor, target, card, hpLoss, blockLoss)", "state, actor, target, card, hpLoss)"); },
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
  noQueueAnchor: f => { f.queue = f.queue.replace(
    "card: { ...card, ...(battle.einPlayFlags || {}) }", "card: { ...card }"); },
  noResumeCard: f => { f.resume = f.resume.replace(
    "const hitCard = { ...pending.card };", "const hitCard = { ...pending.card, suit: undefined };"); },
  noLive600: f => { f.live600 = f.live600.split(
    "W.BattleSystem.useCard").join("W.NO_USE_CARD"); },
  noSettleAwait: f => { f.live600 = f.live600.replace(
    "await W.BattleSystem.resumeInterruptedActions(st)", "W.BattleSystem.resumeInterruptedActions(st)"); },
  noLeakGuard: f => { f.live600 = f.live600.replace(
    "b.victoryScreen = null; b.pendingVictory = null; b.pendingDefeat = null;",
    "// fixture leak guard removed"); },
  noChecklist: f => { f.agents = f.agents.split("㈫").join("(X)"); },
  noNotice600: f => { f.notice = f.notice.replace("【628 四项复查 / 公告清理", "【628X 公告清理"); },
  noVersion: f => { f.pkg = f.pkg.replace(/"version": "26\.0915\.\d+"/, '"version": "26.0915.001"'); },
  noCatalog: f => { f.catalog = f.catalog.replace(
    '"check-600-magic-eye-multihit.js",', '"check-600X.js",'); },
  noMemory: f => { f.agents = f.agents.replace(
    "600 回归魔眼实际效果与多段断续复查", "600X 验收"); },
};
module.exports = injects;
module.exports.expected = expected;
