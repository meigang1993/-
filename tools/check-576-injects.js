// 576 虚无回合结束消耗护栏 REVERT 注入表：纯内存字符串替换，绝不改磁盘文件。
const expected = {
  noModule: ["A1", "A3", "B1"],
  noSplice: ["A1", "B1"],
  noHook: ["A2"],
  noStorageNote: ["A3"],
  noManifestOrder: ["A4"],
  noRelicText: ["A5"],
  noNotice: ["A5"],
  noCatalog: ["A6"],
  noCounts: ["A6"],
  noAgents: ["A6"],
  noDiary: ["A6"],
  noEnglish: ["A6"],
  noVersion: ["A6"],
};
const injects = {
  noModule: f => { f.voidMod = "// 576 模块缺失\n"; },
  noSplice: f => { f.voidMod = f.voidMod.replace("if (index >= 0) unit.hand.splice(index, 1);", ""); },
  noHook: f => { f.endPhase = f.endPhase.replace(
    "    window.BattleVoidCards?.consumeAtTurnEnd?.(state, unit);\n", ""); },
  noStorageNote: f => { f.voidMod = f.voidMod.replace(
    "状态牌由 BattleStatusCardStorage.endTurn 先按 statusExpiresEndTurn 消耗，", "状态牌由其它链路处置，"); },
  noManifestOrder: f => { f.manifest = f.manifest.replace(
    '    "battle-void-cards.js",\n    "battle-end-phase.js"',
    '    "battle-end-phase.js",\n    "battle-void-cards.js"'); },
  noRelicText: f => { f.relics = f.relics.replace("，回合结束时未使用的虚无牌也会被消耗", ""); },
  noNotice: f => { f.notice = f.notice.replace("【628 四项复查 / 公告清理", "【628X 公告清理"); },
  noCatalog: f => { f.catalog = f.catalog.replace(
    '"check-576-void-end-turn.js",', '"check-576X.js",'); },
  noCounts: f => { f.audit475 = f.audit475.replace("C.tests.length === 931", "C.tests.length === 820"); },
  noAgents: f => { f.agents = f.agents.replace("- **576 虚无属性回合结束消耗", "- **576X 虚无属性回合结束消耗"); },
  noDiary: f => { f.diary = f.diary.replace("## §576", "## §599"); },
  noEnglish: f => { f.english = f.english.replace(
    "576 void cards end-of-turn consumption (canonical)", "576X"); },
  noVersion: f => { f.html = f.html.replace(/20260915-691/g, "20260915-539"); },
};
module.exports = injects;
module.exports.expected = expected;
