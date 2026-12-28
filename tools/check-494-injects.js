// 494 怪物数据源纪律护栏 REVERT 注入表：纯内存字符串替换，绝不改磁盘文件。
const expected = {
  noAgents494: ["A1"], noDiary494: ["A1"], noEnglish494: ["A1"], noPackageSection: ["A1"],
  noCoreSentences: ["A2"], noPackage550: ["A3"], noPackageAssert: ["A3"],
  noWorldGroup: ["A4"], noPickPath: ["A5"], noGuard493: ["A6"],
  noCatalog494: ["A6"], noCounts788: ["A6"],
  noVersion552: ["A7"], noNotice150: ["A7"],
};
const injects = {
  noAgents494: f => { f.agents = f.agents.replace("- **494 长期纪律", "- **494X 长期纪律"); },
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
  noGuard493: f => { f.guard493 = f.guard493.replace("493 测试战斗选怪护栏", "493X 测试战斗选怪护栏"); },
  noCatalog494: f => { f.catalog = f.catalog.replace(
    '"check-494-enemy-data-discipline.js",', '"check-494-enemy-data-disciplineX.js",'); },
  noCounts788: f => { f.audit475 = f.audit475.replace("C.tests.length === groupFiles.size", "C.tests.length === 786"); },
  noVersion552: f => { f.html = f.html.replace(/20260915-\d+/g, "20260915-549"); },
  noNotice150: f => { f.notice = f.notice.replace("【新角色·达尔格力斯】", "【708X 公告清理"); },
};
module.exports = injects;
module.exports.expected = expected;
