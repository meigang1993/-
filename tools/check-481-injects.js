// 481 魔王城骨架护栏 REVERT 注入表：纯内存字符串替换，绝不改磁盘文件。
const expected = {
  noMission: ["A1"], noDevLocked: ["A1"], noLayers18: ["A1"],
  noTempPool: ["A2", "B1"], noEnemyBranch: ["A2", "B1"], noNoEnemyKey: ["A2"],
  noExp6: ["A3"], noGlobalUntouched: ["A3"],
  noEventIds: ["A4"], noEventBranch: ["A4"], noModalView: ["A4"], noXComplete: ["A4"],
  noNotice481: ["A5"], noVersion540: ["A5"],
  noAgents481: ["A6"], noDiary481: ["A6"], noSkeleton481: ["A6"], noQaCatalog: ["A6"],
  noClearLive: ["A6"],
};
const injects = {
  noMission: f => { f.future = f.future.replace('id: "demon_castle"', 'id: "demon_castle_x"'); },
  noDevLocked: f => { f.future = f.future.replace("573 正式开放", "573X 正式开放"); },
  noLayers18: f => { f.future = f.future.replace("layers: 18, rest: [17], boss: [18]", "layers: 14, rest: [13], boss: [14]"); },
  noTempPool: f => { f.enemies = f.enemies.replace(
    'const own = GameData.enemies?.[run?.missionId];',
    'const own = GameData.enemies?.[run?.missionId];\n    if (run?.missionId === "demon_castle") return (window.GameDataDemonCastleElite || []).concat(window.GameDataDemonCastleBoss || [], window.GameDataDemonCastleEnemies || [], GameData.enemies?.machine_factory || []);'); },
  noEnemyBranch: f => { f.enemies = f.enemies.replace(
    'if (run.missionId === "demon_castle") return demonCastleEnemies(pool, diff, type, state);', ""); },
  noNoEnemyKey: f => { f.world = f.world + '\nwindow.GameDataWorld.enemies.demon_castle = window.GameDataMachineFactoryEnemies;\n'; },
  noExp6: f => { f.prog = f.prog.replace("demon_castle: 6,", "demon_castle: 5,"); },
  noGlobalUntouched: f => { f.prog = f.prog.replace("const maxLevel = 30;", "const maxLevel = 25;"); },
  noEventIds: f => { f.progress = f.progress.replace('    "demon_castle",  // 481', '    "demon_castle_x",  // 481'); },
  noEventBranch: f => { f.core = f.core.replace(
    'else if (id === "demon_castle" && core.flags.demonCastleUnlockPending)',
    'else if (id === "demon_castle_x" && core.flags.demonCastleUnlockPending)'); },
  noModalView: f => { f.villa = f.villa.replace(
    'demonCastleUnlock: state => window.DemonCastleUnlockEvents?.demonCastleUnlock?.(state) || "",', ""); },
  noXComplete: f => { f.modal = f.modal.replace(
    "demonCastleUnlock: window.DemonCastleUnlockEvents?.complete,", ""); },
  noNotice481: f => { f.notice = f.notice.replace("【628 四项复查 / 公告清理", "【628X 公告清理"); },
  noVersion540: f => { f.html = f.html.replace(/20260915-670/g, "20260915-538"); },
  noAgents481: f => { f.agents = f.agents.replace("- **481 魔王城副本骨架落地", "- **481X 魔王城副本骨架落地"); },
  noDiary481: f => { f.diary = f.diary.replace("## §481 魔王城副本骨架落地", "## §481X 魔王城副本骨架落地"); },
  noSkeleton481: f => { f.skeleton = f.skeleton.replace("## 481 骨架落地状态", "## 481X 骨架落地状态"); },
  noQaCatalog: f => { f.catalog = f.catalog.replace('"check-481-demon-castle.js",', '"check-481-demon-castle-x.js",'); },
  noClearLive: f => { f.catalog = f.catalog.replace('"test-481-demon-castle-clear-live.js",', '"test-481-demon-castle-clear-live-x.js",'); },
};
module.exports = injects;
module.exports.expected = expected;
