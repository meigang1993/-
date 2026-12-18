// 493 测试战斗选怪护栏 REVERT 注入表：纯内存字符串替换，绝不改磁盘文件。
const expected = {
  noGroup: ["A1", "A3"], noGroupLast: ["A1"], noPickerSync: ["A2", "A3"],
  noLegacy: ["A4"], noPoolFor: ["A4"],
  noMissionLookup: ["A5"], noFixtureSync: ["A6"],
  noNotice: ["A7"], noNoticeItems: ["A7"], noVersion: ["A8"],
  noCatalog: ["A9"], noCounts: ["A9"],
  noAgents: ["A10"], noDiary: ["A10"], noEnglish: ["A10"], noLive: ["A10"],
};
const injects = {
  noGroup: f => { f.world = f.world.replace(
    '...(window.GameDataDemonCastleEnemies ? { demon_castle: window.GameDataDemonCastleEnemies.concat(window.GameDataDemonCastleElite || []) } : {}),', ''); },
  noGroupLast: f => { f.world = f.world.replace(
    "493：488 的 4 只正式普通怪升级为魔王城自有分组", "493X：488 的 4 只正式普通怪升级为魔王城自有分组"); },
  noPickerSync: f => { f.world = f.world.replace(
    'Object.values(window.GameDataWorld.enemies)\n  .flatMap(group => Array.isArray(group) ? group : [])',
    'Object.values(window.GameDataWorld.enemies)\n  .flatMap(group => Array.isArray(group) ? group.filter(g => g.id !== "succubus_nurse") : [])'); },
  noLegacy: f => { f.enemies = f.enemies.replace(
    'const legacy = GameData.enemies?.machine_factory || [];',
    'const legacy = GameData.enemies?.demon_castle || [];'); },
  noPoolFor: f => { f.enemies = f.enemies.replace(
    'if (key === "demon_castle") return (window.GameDataDemonCastleElite || []).concat(window.GameDataDemonCastleEnemies || [], GameData.enemies?.machine_factory || []);', ''); },
  noMissionLookup: f => { f.hall = f.hall.replace(
    'const groups = window.GameDataWorld?.enemies || {};', 'const groups = {};'); },
  noFixtureSync: f => { f.g481 = f.g481.replace(
    'if (key === "demon_castle") return (window.GameDataDemonCastleElite || []).concat(window.GameDataDemonCastleEnemies || [], GameData.enemies?.machine_factory || []);', 'return [];'); },
  noNotice: f => { f.notice = f.notice.replace("【493 测试战斗选怪", "【493X 测试战斗选怪"); },
  noNoticeItems: f => { f.g468 = f.g468.replace("first.length === 16", "first.length === 15"); },
  noVersion: f => { f.html = f.html.replace(/20260915-587/g, "20260915-549"); },
  noCatalog: f => { f.catalog = f.catalog.replace(
    '"check-493-test-enemy-picker.js",', '"check-493-test-enemy-pickerX.js",'); },
  noCounts: f => { f.audit475 = f.audit475.replace("C.tests.length === 823", "C.tests.length === 783"); },
  noAgents: f => { f.agents = f.agents.replace("- **493 测试战斗选怪", "- **493X 测试战斗选怪"); },
  noDiary: f => { f.diary = f.diary.replace("## §493 测试战斗选怪", "## §493X 测试战斗选怪"); },
  noEnglish: f => { f.english = f.english.replace(
    "493 test enemy picker (canonical)", "493X test enemy picker"); },
  noLive: f => { f.catalog = f.catalog.replace(
    '"test-493-test-enemy-picker-live.js",', '"test-493-test-enemy-picker-liveX.js",'); },
};
module.exports = injects;
module.exports.expected = expected;
