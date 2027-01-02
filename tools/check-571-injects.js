// 571 精英怪护栏 REVERT 注入表：纯内存字符串替换，绝不改磁盘文件。
const expected = {
noCards: ["A5", "B2"],
noRelics: ["A5", "B2"],
noGlobals: ["A1"],
noBundles: ["A1"],
noDialogue: ["A4", "B1"],
oldTerm: ["A5"], oldSkillTerm: ["A5"],
noRefFix: ["A8"], noDrainCard: ["A8", "B3"],
noHandLimit: ["A8", "B3"], noMilkReset: ["A8"],
};
const injects = {
  noCards: f => { f.cards = f.cards.replace('"淫斗"', '"欲斗"'); },
  noRelics: f => { f.relics = f.relics.replace('"魅魔女王鞭": {', '"魅魔女王鞭X": {'); },
  noGlobals: f => { f.globals = f.globals.replace('"GameDataDemonCastleElite", ', ""); },
  noBundles: f => { f.bundles.startup = f.bundles.startup.filter(n => n !== "data-demon-castle-elite.js"); },
  noDialogue: f => { f.elite = f.elite.replace(/      \["普雷希", "姐姐[^\n]*\n/, ''); },
  oldTerm: f => { f.effects = f.effects.replace('【淫杀】', '【欲杀】'); },
  oldSkillTerm: f => { f.elite = f.elite.replace("恢复1点淫气", "恢复1点杀意"); },
  // 571 检查轮修复链：模拟未来更新把任一修复点回退。
  noRefFix: f => { f.setup = f.setup.replace("ref: e.ref || e.id", "ref: e.id"); },
  noDrainCard: f => { f.elite = f.elite.replace("preshiDrain: true", "preshiDrainX: true"); },
  noHandLimit: f => { f.skills = f.skills.replace(
    "source.stats.handLimit = (source.stats.handLimit || 0) + 1;",
    "source.stats.handLimitX = (source.stats.handLimit || 0) + 1;"); },
  noMilkReset: f => { f.turnstate = f.turnstate.replace("unit.usedQueenMilk = false;", "unit.usedQueenMilkX = false;"); },
};
module.exports = injects;
module.exports.expected = expected;
