// 494 怪物数据源纪律护栏 REVERT 注入表：纯内存字符串替换，绝不改磁盘文件。
const expected = {
noDiary494: ["A1"], noEnglish494: ["A1"], noPackageSection: ["A1"],
noCoreSentences: ["A2"], noPackage550: ["A3"], noPackageAssert: ["A3"],
noWorldGroup: ["A4"], noPickPath: ["A5"],
noVersion552: ["A7"],
};
const injects = {
  noDiary494: f => { f.diary = f.diary.replace("## §494", "## §495"); },
  noEnglish494: f => { f.english = f.english.replace(
    "494 enemy data discipline (canonical)", "494X enemy data discipline"); },
  noPackageSection: f => { f.discipline = f.discipline.replace("## 494 怪物数据源纪律", "## 494X 怪物数据源纪律"); },
  noCoreSentences: f => { f.agents = f.agents.replace(
    "GameDataWorld.enemies` 是怪物数据唯一真相源", "GameDataWorld.enemies` 只是分组之一"); },
  noPackage550: f => { f.discipline = f.discipline.replace("550 起每次出包前必检", "出包前可选检查"); },
  noPackageAssert: f => { f.discipline = f.discipline.replace(
    /测试战斗选怪列表含本版全部新怪/g, "测试战斗选怪列表不作要求"); },
  noWorldGroup: f => { f.world = f.world.replace(
    "...(window.GameDataDemonCastleEnemies ? { demon_castle: window.GameDataDemonCastleEnemies.concat(window.GameDataDemonCastleElite || [], window.GameDataDemonCastleBoss || []) } : {}),", ""); },
  noPickPath: f => { f.villa = f.villa.replace(
    "GameData.testEnemies.map((e, i) => selectable(", "GameDataDemonCastleEnemies.map((e, i) => selectable("); },
  noVersion552: f => { f.html = f.html.replace(/20260915-\d+/g, "20260915-549"); },
};
module.exports = injects;
module.exports.expected = expected;
