// 597 复查护栏 REVERT 注入表：纯内存字符串替换，绝不改磁盘文件。
const expected = {
  noBossArt: ["A1"], noBossBgm: ["A1"], noBgmWhitelist: ["A1"],
  noConsumablesOf: ["A2", "B1"], noPendingFilter: ["A2", "B1"],
  noPlayabilityGuard: ["A2"], noRelicEquipGuard: ["A2"],
  noEinMoveFirst: ["A3"], noRelicSkillShield: ["A3"], noIsEinExport: ["A3"],
  noRapierIntentGuard: ["A3", "B1"],
  noLive597: ["A4"], noNotice597: ["A5"], noVersion: ["A5"],
  noCatalog: ["A5"], noMemory: ["A5"],
};
const injects = {
  noBossArt: f => { f.boss = f.boss.replace(
    'art: "./assets/demon-castle-enemies/demon-queen-ein.3b5f358c.webp"', 'art: "",'); },
  noBossBgm: f => { f.boss = f.boss.replace(
    'bgm: "./assets/new-bgm/demon-queen-ein.01391996.ogg",', ''); },
  noBgmWhitelist: f => { f.budget = f.budget.replace(
    '"assets/new-bgm/demon-queen-ein.01391996.ogg":', '"assets/new-bgm/X.ogg":'); },
  noConsumablesOf: f => { f.effects = f.effects.replace(
    "const consumables = consumablesOf(actor);",
    'const consumables = (actor.hand || []).filter(c => c && c.type === "consume");'); },
  noPendingFilter: f => { f.effects = f.effects.replace(
    '!c._pendingDraw && c.type === "consume"', 'c.type === "consume"'); },
  noPlayabilityGuard: f => { f.playability = f.playability.replace(
    "window.DemonCastleBossCardEffects.consumablesOf(actor).length", "1"); },
  // 606 新增【妈妈母乳】后 activeRelicOf 末段延长，注入目标同步到新串。
  noRelicEquipGuard: f => { f.playability = f.playability.replace(
    'card?.queenRapier ? "魔后刺剑" : card?.motherMilk ? "妈妈母乳" : null',
    'card?.motherMilk ? "妈妈母乳" : null'); },
  noEinMoveFirst: f => { f.choose = f.choose.replace(
    "const einMove = window.DemonCastleBossAI?.aiMove?.(", "const einMoveX = null && window.DemonCastleBossAI?.aiMove?.("); },
  // 598：choose 的屏蔽收成 einRapier 单一判据，注入同步到新写法。
  noRelicSkillShield: f => { f.choose = f.choose.replace(
    "if (relicSkill && !einRapier(relicSkill) && !bestaRaid(relicSkill)) return relicSkill;",
    "if (relicSkill) return relicSkill;"); },
  noIsEinExport: f => { f.bossAI = f.bossAI.replace(
    "return { aiMove, rapierMove, isEin };", "return { aiMove, rapierMove };"); },
  noRapierIntentGuard: f => { f.bossAI = f.bossAI.replace(
    "if (actor?.intent > 0 || !ctx) return null;", "if (!ctx) return null;"); },
  noLive597: f => { f.live597 = f.live597.replace(
    "A8 通用 AI 已接入", "A8X 通用 AI 已接入"); },
  noNotice597: f => { f.notice = f.notice.replace("【628 四项复查 / 公告清理", "【628X 公告清理"); },
  noVersion: f => { f.html = f.html.replace(/20260915-668/g, "20260915-589"); },
  noCatalog: f => { f.catalog = f.catalog.replace(
    '"check-597-ein-art-bgm-and-rapier-ai.js",', '"check-597X.js",'); },
  noMemory: f => { f.agents = f.agents.split(
    "597 艾恩立绘/BGM 与刺剑空转修复").join("597X 修复"); },
};
module.exports = injects;
module.exports.expected = expected;
