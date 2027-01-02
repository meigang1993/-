// 592 临时池移除与四张卡图护栏 REVERT 注入表：纯内存字符串替换，绝不改磁盘文件。
const expected = {
tempPoolBack: ["A1", "B1"], noOwnPool: ["A1", "B1"],
noBossGroup: ["A1", "B1"], noEliteGroup: ["B1"], noNormalPool: ["B1"],
noArtDuel: ["A3", "B2"], noArtParty: ["A3", "B2"], noArtSpeed: ["A3", "B2"], noArtBox: ["A3", "B2"],
noArtFallback: ["A3", "B2"], noWorldGroup: ["A2"],
noBundleGroup: ["A6"],
};
const OWN = "const own = GameData.enemies?.[run?.missionId];";
const TEMP = "GameData.enemies?.machine_factory||[]";
const injects = {
  tempPoolBack: f => { f.dungeon = f.dungeon.replace(OWN,
    OWN + '\n    if (run?.missionId === "demon_castle") return (window.GameDataDemonCastleElite || []).concat(window.GameDataDemonCastleBoss || [], window.GameDataDemonCastleEnemies || [], GameData.enemies?.machine_factory || []);'); },
  noOwnPool: f => { f.dungeon = f.dungeon.replace(OWN, "const own = [];"); },
  noBossGroup: f => { f.dungeon = f.dungeon.replace(
    "window.GameDataDemonCastleBestaGroup], state)",
    "fixedGroup(pool, diff, type, [], state)"); },
  // 当前精英随机已改成 sample 四组，赏金走下方 map；旧 fixedGroup 锚点不再存在。
  noEliteGroup: f => { f.dungeon = f.dungeon.replace(
    "four_general_preshi: window.GameDataDemonCastleEliteGroup,",
    "four_general_preshi: [],"); },
  noNormalPool: f => { f.dungeon = f.dungeon.replace(
    'normalPool = (window.GameDataDemonCastleEnemies || []).filter(e => e.type === "normal")',
    "normalPool = []"); },
  noArtDuel: f => { f.art = f.art.replace('"淫斗": "./assets/generated/cards/card-art-pleasure-duel.b282fece.webp",', ''); },
  noArtParty: f => { f.art = f.art.replace('"淫肉派对": "./assets/generated/cards/card-art-pleasure-party.afc971ac.webp",', ''); },
  noArtSpeed: f => { f.art = f.art.replace('"速杀": "./assets/generated/cards/card-art-speed-kill.8a405472.webp",', ''); },
  noArtBox: f => { f.art = f.art.replace('"整理箱": "./assets/generated/cards/card-art-organize-box.cd9e4514.webp",', ''); },
  noArtFallback: f => { f.art = f.art.replace('"淫斗":', '"淫斗X":'); },
  noWorldGroup: f => { f.world = f.world.replace(
    "demon_castle: window.GameDataDemonCastleEnemies.concat(window.GameDataDemonCastleElite || [], window.GameDataDemonCastleBoss || [])",
    "demon_castle: window.GameDataDemonCastleEnemies"); },
  noBundleGroup: f => { f.dungeonBundle = f.dungeonBundle.split("GameDataDemonCastleBossGroup").join("BossGroupDisabled"); },
};
module.exports = injects;
module.exports.expected = expected;
