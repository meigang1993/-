// 576 虚无回合结束消耗护栏 REVERT 注入表：纯内存字符串替换，绝不改磁盘文件。
const expected = {
noSplice: ["A1", "B1"],
noHook: ["A2"],
noStorageNote: ["A3"],
noManifestOrder: ["A4"],
noCatalog: ["A6"],
noAgents: ["A6"],
noDiary: ["A6"],
noEnglish: ["A6"],
};
const injects = {
  noSplice: f => { f.voidMod = f.voidMod.replace("if (index >= 0) unit.hand.splice(index, 1);", ""); },
  noHook: f => { f.endPhase = f.endPhase.replace(
    "    window.BattleVoidCards?.consumeAtTurnEnd?.(state, unit);\n", ""); },
  noStorageNote: f => { f.voidMod = f.voidMod.replace(
    "状态牌由 BattleStatusCardStorage.endTurn 先按 statusExpiresEndTurn 消耗，", "状态牌由其它链路处置，"); },
  noManifestOrder: f => { f.manifest = f.manifest.replace(
    '    "battle-void-cards.js",\n    "battle-end-phase.js"',
    '    "battle-end-phase.js",\n    "battle-void-cards.js"'); },
  noCatalog: f => { f.catalog = f.catalog.replace(
    '"check-576-void-end-turn.js",', '"check-576X.js",'); },
  noAgents: f => { f.agents = f.agents.replace("- **576 虚无属性回合结束消耗", "- **576X 虚无属性回合结束消耗"); },
  noDiary: f => { f.diary = f.diary.replace("## §576", "## §599"); },
  noEnglish: f => { f.english = f.english.replace(
    "576 void cards end-of-turn consumption (canonical)", "576X"); },
};
module.exports = injects;
module.exports.expected = expected;
