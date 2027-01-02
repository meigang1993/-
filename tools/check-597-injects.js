// 597 复查护栏 REVERT 注入表：纯内存字符串替换，绝不改磁盘文件。
const expected = {
noBossBgm: ["A1"], noBgmWhitelist: ["A1"],
noConsumablesOf: ["A2", "B1"], noPendingFilter: ["A2", "B1"],
noPlayabilityGuard: ["A2"],
noEinMoveFirst: ["A3"], noIsEinExport: ["A3"],
noRapierIntentGuard: ["A3", "B1"],
noLive597: ["A4"],
};
const injects = {
  noBossBgm: f => { f.boss = f.boss.replace(
    'bgm: "./assets/new-bgm/demon-queen-ein.2f1656b6.ogg",', ''); },
  noBgmWhitelist: f => { f.budget = f.budget.replace(
    '"assets/new-bgm/demon-queen-ein.2f1656b6.ogg":', '"assets/new-bgm/X.ogg":'); },
  noConsumablesOf: f => { f.effects = f.effects.replace(
    "const consumables = consumablesOf(actor);",
    'const consumables = (actor.hand || []).filter(c => c && c.type === "consume");'); },
  noPendingFilter: f => { f.effects = f.effects.replace(
    '!c._pendingDraw && c.type === "consume"', 'c.type === "consume"'); },
  noPlayabilityGuard: f => { f.playability = f.playability.replace(
    "window.DemonCastleBossCardEffects.consumablesOf(actor).length", "1"); },
  // 606 新增【妈妈母乳】后 activeRelicOf 末段延长，注入目标同步到新串。
  noEinMoveFirst: f => { f.choose = f.choose.replace(
    "const einMove = window.DemonCastleBossAI?.aiMove?.(", "const einMoveX = null && window.DemonCastleBossAI?.aiMove?.("); },
  // 598：choose 的屏蔽收成 einRapier 单一判据，注入同步到新写法。
  noIsEinExport: f => { f.bossAI = f.bossAI.replace(
    "return { aiMove, rapierMove, isEin };", "return { aiMove, rapierMove };"); },
  noRapierIntentGuard: f => { f.bossAI = f.bossAI.replace(
    "if (actor?.intent > 0 || !ctx) return null;", "if (!ctx) return null;"); },
  noLive597: f => { f.live597 = f.live597.replace(
    "A8 通用 AI 已接入", "A8X 通用 AI 已接入"); },
};
module.exports = injects;
module.exports.expected = expected;
