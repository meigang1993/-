// 573 魔王城正式开放护栏 REVERT 注入表：纯内存字符串替换，绝不改磁盘文件。
const expected = {
  noOpen: ["A1"], noLockModule: ["A2", "B1"], noCoreLock: ["A2"],
  noClientUnlock: ["A2"], noServerUnlock: ["A2"], noMigration: ["A2"],
  noGlobals: ["A2"], noAssembly: ["A2"], noGroupTruth: ["A4"],
  noEliteBranch: ["A4", "B2"], noEliteGroup: ["A4", "B2"], noPoolNormals: ["A4", "B2"],
  noKeepProgress: ["A3", "B1"], noUnlockCond: ["A3"],
  noNotice: ["A5"], noCatalog: ["A5"], noAgents: ["A5"], noDiary: ["A5"], noEnglish: ["A5"],
};
const injects = {
  noOpen: f => { f.future = f.future.replace("573 正式开放", "573X 正式开放"); },
  noLockModule: f => { f.lock = f.lock.replace("function lockOnOpen(state) {", "function lockOnOpenX(state) {"); },
  noCoreLock: f => { f.core = f.core.replace("window.DemonCastlePreshiLock?.lockOnOpen?.(core);", ""); },
  noClientUnlock: f => { f.actions = f.actions.replace(
    'if (id === "four_general_preshi") window.DemonCastlePreshiLock?.unlockAfterElite?.(state);', ""); },
  noServerUnlock: f => { f.settle = f.settle.replace(
    'if (id === "four_general_preshi") window.DemonCastlePreshiLock?.unlockAfterElite?.(core, text => notices.push(text));', ""); },
  noMigration: f => { f.migr = f.migr.replace('"syncDemonCastlePreshiLock", "syncNewCharacterUnlocks",', '"syncNewCharacterUnlocks",'); },
  noGlobals: f => { f.globals = f.globals.replace('"DemonCastlePreshiLock", ', ""); },
  noAssembly: f => { f.bundles.startup = f.bundles.startup.filter(n => n !== "demon-castle-preshi-lock.js"); },
  noGroupTruth: f => { f.elite = f.elite.replace(
    '"four_general_preshi", "demon_queen_thrall", "demon_queen_thrall", "succubus_nurse",',
    '"four_general_preshi", "elf_ninja", "elf_ninja", "succubus_nurse",'); },
  noEliteBranch: f => { f.dungeon = f.dungeon.replace(
    "diff, type, window.GameDataDemonCastleEliteGroup, state)", 'diff, type, ["four_general_preshi"], state)'); },
  noEliteGroup: f => { f.dungeon = f.dungeon.replace(
    "four_general_preshi: window.GameDataDemonCastleEliteGroup,", "four_general_preshi: [\"four_general_preshi\"],"); },
  noPoolNormals: f => { f.dungeon = f.dungeon.replace(
    "concat(window.GameDataDemonCastleEnemies || [], GameData.enemies?.machine_factory || [])",
    "concat(GameData.enemies?.machine_factory || [])"); },
  noKeepProgress: f => { f.lock = f.lock.replace("c.locked = true;", "c.locked = true; c.level = 0; c.exp = 0; c.stats = {};"); },
  noUnlockCond: f => { f.lock = f.lock.replace("if (!state?.flags?.[LOCK_FLAG]) return false;", ""); },
  noNotice: f => { f.notice = f.notice.replace("【573 魔王城正式开放】", "【573X】"); },
  noCatalog: f => { f.catalog = f.catalog.replace('"check-573-demon-castle-open.js",', '"check-573X.js",'); },
  noAgents: f => { f.agents = f.agents.replace("- **573 魔王城正式开放", "- **573X 魔王城正式开放"); },
  noDiary: f => { f.diary = f.diary.replace("## §573", "## §599"); },
  noEnglish: f => { f.english = f.english.replace("573 open (canonical)", "573X"); },
};
module.exports = injects;
module.exports.expected = expected;
