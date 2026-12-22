// 598 复查护栏 REVERT 注入表：纯内存字符串替换，绝不改磁盘文件。
const expected = {
  noRapierTarget: ["A1", "B1"], noEyeTarget: ["A1", "B1"],
  noDrawsTarget: ["A1", "B1"], noGroupTarget: ["A1", "B1"],
  noEinRapierGuard: ["A2", "B2"], noRelicShield: ["A2", "B2"],
  noNormalSkillShield: ["A2", "B2"],
  // 注入让 choose 里的 einMove 变量消失并抛 ReferenceError，B1/B2 属可解释连带。
  noEinMoveFirst: ["A2", "B1", "B2"],
  noLive598: ["A3"], noChecklist: ["A4"],
  // ㈩ / !move.target 在 597 公告段也有，只 A5 的【598】锚点打红。
  noNotice598: ["A5"], noVersion: ["A5"],
  noCatalog: ["A5"], noMemory: ["A5"],
};
const injects = {
  noRapierTarget: f => { f.bossAI = f.bossAI.replace(
    "      target: actor };\n  }\n\n  function aiMove", "    };\n  }\n\n  function aiMove"); },
  noEyeTarget: f => { f.bossAI = f.bossAI.replace(
    '        magicEye: true, targetless: true, noIntentCost: true, icon: "⚔️" },\n        target: actor };',
    '        magicEye: true, targetless: true, noIntentCost: true, icon: "⚔️" } };'); },
  noDrawsTarget: f => { f.bossAI = f.bossAI.replace(
    'if (draws.length) return { card: draws[0], target: actor };',
    'if (draws.length) return { card: draws[0], target: null };'); },
  noGroupTarget: f => { f.bossAI = f.bossAI.replace(
    "target: foes?.find(x => x.hp > 0) || actor };", "target: null };"); },
  noEinRapierGuard: f => { f.choose = f.choose.replace(
    "const einRapier = skill => window.DemonCastleBossAI?.isEin?.(actor)\n      && skill?.card?.queenRapier;",
    "const einRapier = () => false;"); },
  noRelicShield: f => { f.choose = f.choose.replace(
    "if (relicSkill && !einRapier(relicSkill) && !bestaRaid(relicSkill)) return relicSkill;",
    "if (relicSkill) return relicSkill;"); },
  noNormalSkillShield: f => { f.choose = f.choose.replace(
    "if (normalSkill && !einRapier(normalSkill) && !bestaRaid(normalSkill)) return normalSkill;",
    "if (normalSkill) return normalSkill;"); },
  noEinMoveFirst: f => { f.choose = f.choose.replace(
    "const einMove = window.DemonCastleBossAI?.aiMove?.(", "const einMoveX = window.DemonCastleBossAI?.aiMove?.("); },
  noLive598: f => { f.live598 = f.live598.replace(
    "W.BattleAutoEnemy(", "W.BattleAutoEnemyX("); },
  noChecklist: f => { f.agents = f.agents.split("move.target").join("move.Xtarget"); },
  noNotice598: f => { f.notice = f.notice.replace("【628 四项复查 / 公告清理", "【628X 公告清理"); },
  noVersion: f => { f.html = f.html.replace(/20260915-691/g, "20260915-589"); },
  noCatalog: f => { f.catalog = f.catalog.replace(
    '"check-598-heroic-ein-real-battle.js",', '"check-598X.js",'); },
  noMemory: f => { f.agents = f.agents.replace(
    "598 英雄级艾恩真实战斗验收", "598X 验收"); },
};
module.exports = injects;
module.exports.expected = expected;
