// 598 复查护栏 REVERT 注入表：纯内存字符串替换，绝不改磁盘文件。
const expected = {
noEyeTarget: ["A1", "B1"],
noDrawsTarget: ["A1", "B1"], noGroupTarget: ["A1", "B1"],
noEinRapierGuard: ["A2", "B2"],
// 注入让 choose 里的 einMove 变量消失并抛 ReferenceError，B1/B2 属可解释连带。
noEinMoveFirst: ["A2", "B1", "B2"],
// ㈩ / !move.target 在 597 公告段也有，只 A5 的【598】锚点打红。
};
const injects = {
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
  noEinMoveFirst: f => { f.choose = f.choose.replace(
    "const einMove = window.DemonCastleBossAI?.aiMove?.(", "const einMoveX = window.DemonCastleBossAI?.aiMove?.("); },
};
module.exports = injects;
module.exports.expected = expected;
