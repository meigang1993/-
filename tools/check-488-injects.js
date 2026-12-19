// 488 护栏 REVERT 注入表：纯内存字符串替换/对象改写，绝不改磁盘文件。
const expected = {
  noDataTable: ["A1"], noStats: ["A1"], noText: ["A2"], noAiLogic: ["A2"],
  noArt: ["A3"], noAssembly: ["A4"], noHooks: ["A5"], noPool: ["A6"],
  noBudgetDelete: ["A7"], noCounts: ["A8"], noNotice: ["A9"], noVm: ["B1"],
};
const injects = {
  noDataTable: f => { f.data = f.data.replace('id: "demon_queen_thrall"', 'id: "demon_queen_thrall_x"'); },
  noStats: f => { f.data = f.data.replace('hp: 400, attack: 62', 'hp: 401, attack: 62'); },
  noText: f => { f.data = f.data.replace('非锁定技，当我方其他角色消耗淫气后', '当我方其他角色消耗淫气后'); },
  noAiLogic: f => { f.data = f.data.replace('女性角色存活时不会对男性发动此技能。', '总是发动。'); },
  noArt: f => { f.arts['thrall.10eb604d.webp'] = ''; },
  noAssembly: f => { f.bundles.startup = f.bundles.startup.filter(x => x !== 'data-demon-castle-enemies.js'); },
  noHooks: f => { f.flow = f.flow.replace("DemonCastleSkills?.afterIntentSpend", "DemonCastleSkillsX?.afterIntentSpend"); },
  noPool: f => { f.enemies = f.enemies.replace('const own = GameData.enemies?.[run?.missionId];',
    'const own = GameData.enemies?.[run?.missionId];\n    if (run?.missionId === "demon_castle") return (window.GameDataDemonCastleElite || []).concat(window.GameDataDemonCastleEnemies || [], GameData.enemies?.machine_factory || []);'); },
  noBudgetDelete: f => { f.budget += '\nif (total > limits.publishAssetsTotal) { failures.push("x"); }\n'; },
  noCounts: f => { f.g399 = f.g399.replace('dataFiles.length === 40 && skills.length === 198', 'dataFiles.length === 33 && skills.length === 187'); },
  noNotice: f => { f.notice = f.notice.replace('【488 魔王城 4 只普通怪', '【488X 魔王城 4 只普通怪'); },
  noVm: f => { f.skills = f.skills.replace('function afterIntentSpend(state, actor, spent, intentMax) {', 'function afterIntentSpend(state, actor, spent) { return;'); },
};
module.exports = injects;
module.exports.expected = expected;
