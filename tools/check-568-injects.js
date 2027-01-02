// 568 玩家可见术语统一护栏 REVERT 注入表：纯内存字符串替换，绝不改磁盘文件。
const expected = {
oldText: ["A2", "B1"],
oldBundle: ["A8"],
restoreWhitelist: ["A5"],
oldCombatNote: ["A3"],
noAgents: ["A7"], noDiary: ["A7"], noEnglish: ["A7"],
noCatalog: ["A7"], noAudit475: ["A7"],
// 570 武将→角色补充：模拟未来新技能 / 新公告 / 新 bundle 把旧称带回来。
oldGuardBundle: ["A8"],
};
const injects = {
  oldText: f => { f.data = f.data.replace(
    '非锁定技，当我方其他角色消耗淫气后，你可以弃置一张牌，使该角色恢复1点淫气。',
    '非锁定技，当我方其他角色消耗杀意后，你可以弃置一张牌，使该角色恢复1点杀意。'); },
  // 退回 488 战报文案。
  oldBundle: f => { f.bundles.push('window.X="恢复1点杀意";'); },
  // 仓库外 codeload 脚本恢复 491/500 的精确短语豁免。
  restoreWhitelist: f => { f.codeload = f.codeload.replace(
    "# 568 术语统一 + 570 补充：", "ALLOWED_OLD_TERM = ('消耗杀意',)\n# 568 术语统一："); },
  oldCombatNote: f => { f.combat = f.combat.replace('「消耗淫气」的真实路径', '「消耗杀意」的真实路径'); },
  noAgents: f => { f.agents = f.agents.replace("568 玩家可见术语统一", "568X"); },
  noDiary: f => { f.diary = f.diary.replace(/## §568/g, "## §599"); },
  noEnglish: f => { f.english = f.english.replace("568 player-visible terminology (canonical)", "568X"); },
  noCatalog: f => { f.catalog = f.catalog.replace('"check-568-term-unification.js",', '"check-568X.js",'); },
  noAudit475: f => { f.audit475 = f.audit475.replace(/805→808/g, "805→807"); },
  oldGuardBundle: f => { f.bundles.push('window.X="置于武将牌上";'); },
};
module.exports = injects;
module.exports.expected = expected;
