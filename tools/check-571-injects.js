// 571 精英怪护栏 REVERT 注入表：纯内存字符串替换，绝不改磁盘文件。
const expected = {
  noEliteData: ["A3"],
  noEliteGroup: ["A6"],
  noEliteBranch: ["A6"],
  noHooks: ["A7"],
  noCards: ["A5", "B2"],
  noRelics: ["A5", "B2"],
  noGlobals: ["A1"],
  noBundles: ["A1"],
  noDialogue: ["A4", "B1"],
  noNotice: ["A7"], noCatalog: ["A7"], noAgents: ["A7"], noDiary: ["A7"], noEnglish: ["A7"],
  oldTerm: ["A5"], oldSkillTerm: ["A5"],
  noRefFix: ["A8"], noDrainCard: ["A8", "B3"],
  noHandLimit: ["A8", "B3"], noMilkReset: ["A8"],
};
const injects = {
  noEliteData: f => { f.elite = f.elite.replace("hp: 820", "hp: 1"); },
  noEliteGroup: f => { f.world = f.world.replace(
    "GameDataDemonCastleEnemies.concat(window.GameDataDemonCastleElite || [])",
    "GameDataDemonCastleEnemies"); },
  noEliteBranch: f => { f.dungeon = f.dungeon.replace(
    "window.GameDataDemonCastleEliteGroup, state)", '["elrana_clone"], state)'); },
  noHooks: f => { f.combat = f.combat.replace(
    "queenTraining || card.pleasureDuel || card.pleasureParty || card.queenMilk", "queenTrainingX");
    f.hooks = f.hooks.replace("afterTrainingDamage", "afterTrainingDamageX"); },
  noCards: f => { f.cards = f.cards.replace('"淫斗"', '"欲斗"'); },
  noRelics: f => { f.relics = f.relics.replace('"魅魔女王鞭": {', '"魅魔女王鞭X": {'); },
  noGlobals: f => { f.globals = f.globals.replace('"GameDataDemonCastleElite", ', ""); },
  noBundles: f => { f.bundles.startup = f.bundles.startup.filter(n => n !== "data-demon-castle-elite.js"); },
  noDialogue: f => { f.elite = f.elite.replace(/      \["普雷希", "姐姐[^\n]*\n/, ''); },
  noNotice: f => { f.notice = f.notice.replace("【628 四项复查 / 公告清理", "【628X 公告清理"); },
  noCatalog: f => { f.catalog = f.catalog.replace('"check-571-demon-castle-elite.js",', '"check-571X.js",'); },
  noAgents: f => { f.agents = f.agents.replace("571 魔王城精英怪", "571X"); },
  noDiary: f => { f.diary = f.diary.replace("## §571", "## §599"); },
  noEnglish: f => { f.english = f.english.replace("571 elite (canonical)", "571X"); },
  // 模拟未来更新技能把「欲」字牌名 / 「杀意」旧称带回来。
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
