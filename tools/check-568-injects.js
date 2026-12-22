// 568 玩家可见术语统一护栏 REVERT 注入表：纯内存字符串替换，绝不改磁盘文件。
const expected = {
  oldText: ["A1", "A2", "B1"],
  oldLog: ["A1", "A3", "B2"],
  oldNotice: ["A1", "A4"],
  oldBundle: ["A1", "A8"],
  restoreWhitelist: ["A5"],
  oldCombatNote: ["A1", "A3"],
  noAgents: ["A7"], noDiary: ["A7"], noEnglish: ["A7"],
  noCatalog: ["A7"], noAudit475: ["A7"],
  noVersion: ["A8"], noNoticeLines: ["A4"],
  // 570 武将→角色补充：模拟未来新技能 / 新公告 / 新 bundle 把旧称带回来。
  oldGuardText: ["A1", "A9"],
  oldGuardNotice: ["A1", "A9"],
  oldGuardBundle: ["A1", "A8", "A9"],
};
const injects = {
  // 退回 488 用户稿逐字落地：技能描述写「消耗杀意 / 恢复1点杀意」。
  oldText: f => { f.data = f.data.replace(
    '非锁定技，当我方其他角色消耗淫气后，你可以弃置一张牌，使该角色恢复1点淫气。',
    '非锁定技，当我方其他角色消耗杀意后，你可以弃置一张牌，使该角色恢复1点杀意。'); },
  // 退回 488 战报文案。
  oldLog: f => { f.skills = f.skills.replace(
    '恢复1点淫气（${before}→${actor.intent}）。',
    '恢复1点杀意（${before}→${actor.intent}）。'); },
  // 公告 488 条目复述旧称。
  oldNotice: f => { f.notice = f.notice.replace(
    '消耗淫气后弃一张牌使其恢复1点淫气',
    '消耗杀意后弃一张牌使其恢复1点杀意'); },
  // 未来某次 bundle 构建把旧称带进产物。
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
  noVersion: f => { f.html = f.html.replace(/20260915-685/g, "20260915-567"); },
  noNoticeLines: f => { f.notice = f.notice.replace("【628 四项复查 / 公告清理", "【628X 公告清理"); },
  oldGuardText: f => {
    f.kelly = f.kelly.replace("你将角色牌翻面", "你将武将牌翻面");
    f.docs05 = f.docs05.replace("你将角色牌翻面", "你将武将牌翻面");
  },
  oldGuardNotice: f => { f.notice = f.notice.replace(
    "从自己角色牌起线一致", "从自己武将牌起线一致"); },
  oldGuardBundle: f => { f.bundles.push('window.X="置于武将牌上";'); },
};
module.exports = injects;
module.exports.expected = expected;
