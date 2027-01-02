// 596 复查护栏 REVERT 注入表：纯内存字符串替换，绝不改磁盘文件。
const expected = {
noSlashScore: ["A1", "B1"],
noDupPenalty: ["A1", "B1"],
noTopByCall: ["A1"],
// noExport 让同一 VM 上下文的 gainValue 缺失，B1 属可解释连带。
noExport: ["A1", "B1"],
noThornLive: ["A2"],
noThornHook: ["A2"],
noHeroicLive: ["A3"],
noRapierGuard: ["A3"],
};
const injects = {
  noSlashScore: f => { f.helpers = f.helpers.replace(
    "value += planner.slashScore(actor, card, targetByPolicy(foes, true));", ""); },
  noDupPenalty: f => { f.helpers = f.helpers.replace(
    "return value - sameName * 12 - Math.min(3, sameKey) * 2;", "return value;"); },
  noTopByCall: f => { f.pakiki = f.pakiki.replace(
    "H.topBy(shown, c => H.gainValue(c, actor))", "shown[0]"); },
  noExport: f => { f.helpers = f.helpers.replace("keepValue, gainValue, keyCount",
    "keepValue, keyCount"); },
  noThornLive: f => { f.live595 = f.live595.replace(
    'ck("B6 血刺也是受击类', 'ck("B6X 血刺也是受击类'); },
  noThornHook: f => { f.triggers = f.triggers.replace(
    "MuzanSkills?.afterDamage?.(", "MuzanSkills?.afterDamageX?.("); },
  noHeroicLive: f => { f.live596 = f.live596.split("霸王色抗性").join("抗性X"); },
  noRapierGuard: f => { f.bossAI = f.bossAI.replace(
    "if (actor?.intent > 0 || !ctx) return null;", "if (!ctx) return null;"); },
};
module.exports = injects;
module.exports.expected = expected;
