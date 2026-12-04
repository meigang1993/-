// 371 研究所【讨伐任务强制节点】修复护栏（源码契约 + 运行时组合 + REVERT 精准）。
//
// 背景：dungeon-events.js 的 forceBossNode / forceEliteNode 走
// DungeonEnemyGroups.bossGroup / eliteGroup，与正常路径 tenriEnemies 是两套映射。
// 修复前 bossGroup 的通用兜底 ["mecha_minotaur", boss.id, "skeleton_patrol"]
// 在研究所池里被 fixedGroup 静默 sample(pool) 回退成随机怪，实测出现
// 「夏娃+夏娃+被合体少女」三 BOSS 与「突击队+被合体少女+杰明」混编；
// eliteGroup 未登记帕琦琦，赏金战只出单人，破坏「防爆队+帕琦琦+突击队」口径。
//
// 默认：node tools/check-371-tenri-bounty-fixed-strict.js
// 反向：REVERT=noEvaFix|noGhoulFix|noPakikiFix node ...
const fs = require("fs");
const path = require("path");
const vm = require("vm");
const { installGlobals, loadRuntime } = require("./skill-coverage-fixtures");

const ROOT = path.resolve(__dirname, "..");
const DIR = path.join(ROOT, "src", "original");
const REVERT = String(process.env.REVERT || "").trim();
const raw = name => fs.readFileSync(path.join(DIR, name), "utf8");

const ENEMIES = "dungeon-enemies.js";
const REPL = {
  noEvaFix: [ENEMIES,
    '    if (bosses.length === 1 && bosses[0].id === "tenri_eva")\n      return fixedGroup(pool, diff, "boss", ["tenri_eva"], state);\n',
    "    /* removed eva fix */\n"],
  noGhoulFix: [ENEMIES,
    '    if (bosses.length === 1 && bosses[0].id === "tenri_merged_ghouls")\n      return fixedGroup(pool, diff, "boss", ["tenri_ghoul", "tenri_merged_ghouls", "tenri_ghoul"], state);\n',
    "    /* removed ghoul fix */\n"],
  noPakikiFix: [ENEMIES,
    '      tenri_pakiki: ["tenri_guard", "tenri_pakiki", "tenri_assault"],',
    '      tenri_pakiki: ["tenri_pakiki"],'],
};
// 撤掉源码特判时 A1/A2 源码契约也会一并打红，属预期（护栏同时守源码与运行时）。
// B3 反向态不计入（见上面注释），期望只列确定性打红的核心断言。
const EXPECT = {
  noEvaFix: ["A1", "B1"], noGhoulFix: ["A1", "B2"],
  noPakikiFix: ["A2", "B4"],
};
const patched = name => {
  let s = raw(name);
  const r = REPL[REVERT];
  if (r && r[0] === name && s.includes(r[1])) s = s.replace(r[1], r[2]);
  return s;
};

installGlobals();
loadRuntime();
[
  "dungeon-map.js",
  "data-machine-factory-enemies.js", "data-underwater-train-enemies.js",
  "data-ruins-sand-city-enemies.js", "data-future-enemies.js",
  "data-future-orc-enemies.js", "data-future-dungeons.js",
  "data-guard-kelly.js", "data-orc-bondi.js", "data-sakura-risa.js",
  "data-bakar-enemy.js", "data-ruins-content.js", "data-ruins-sand-city.js",
  "data-tenri-institute-enemies.js", "data-tenri-institute.js",
  "data-tenri-ghoul-content.js",
  ENEMIES,
].forEach(f => vm.runInThisContext(patched(f), { filename: f }));

const GD = global.GameData;
for (const m of (global.GameDataFutureDungeons || [])) {
  if (!GD.missions.some(x => x.id === m.id)) GD.missions.push(m);
}
Object.assign(GD.enemies, global.GameDataFutureEnemies || {});
if (global.GameDataRuinsSandCity?.mission
  && !GD.missions.some(x => x.id === "ruins_sand_city"))
  GD.missions.push(global.GameDataRuinsSandCity.mission);
if (global.GameDataTenriInstitute?.mission
  && !GD.missions.some(x => x.id === "tenri_institute"))
  GD.missions.push(global.GameDataTenriInstitute.mission);
GD.enemies.tenri_institute = global.GameDataTenriInstituteEnemies || [];

const src = patched(ENEMIES);
const pool = GD.enemies.tenri_institute;
const diff = GD.difficulties.normal;
const ids = list => (list || []).map(e => e.id).join("+");
const G = global.DungeonEnemyGroups;
const results = [];
const check = (id, name, ok, detail) => {
  results.push({ id, ok: !!ok });
  console.log(`${ok ? "✅" : "❌"} ${id} ${name}${ok ? "" : "  ← " + JSON.stringify(detail || {})}`);
};

// ---------- A 源码契约 ----------
check("A1", "bossGroup 对研究所两位领主各有一条固定组合特判",
  src.includes('bosses[0].id === "tenri_eva"')
  && src.includes('bosses[0].id === "tenri_merged_ghouls"')
  && src.includes('["tenri_ghoul", "tenri_merged_ghouls", "tenri_ghoul"]'),
  { eva: src.includes('bosses[0].id === "tenri_eva"'),
    ghoul: src.includes('bosses[0].id === "tenri_merged_ghouls"') });
check("A2", "eliteGroup 显式登记杰明单挑 / 帕琦琦三人组",
  src.includes('tenri_jamin: ["tenri_jamin"]')
  && src.includes('tenri_pakiki: ["tenri_guard", "tenri_pakiki", "tenri_assault"]'),
  { jamin: src.includes('tenri_jamin: ["tenri_jamin"]'),
    pakiki: src.includes('tenri_pakiki: ["tenri_guard", "tenri_pakiki", "tenri_assault"]') });
check("A3", "研究所池 8 只（4 普通 + 2 精英 + 2 领主），与废墟沙城零重叠",
  pool.length === 8
  && pool.filter(e => e.type === "boss").length === 2
  && pool.filter(e => e.type === "elite").length === 2
  && pool.every(e => !GD.enemies.ruins_sand_city?.some(x => x.id === e.id)),
  { n: pool.length, ids: pool.map(e => e.id) });

// ---------- B 运行时组合（赏金路径 = 正常路径） ----------
// 赏金组合调用期间固定 sample 取首元素：修复后所有 id 本就在池内、不触发
// sample；撤掉特判时静默回退必然产出池外兜底组合，避免随机游标让 REVERT
// 结论在多次运行间漂移。正常池抽样仍用原随机源。
const origSample = global.GameRandom.sample;
let deterministic = false;
global.GameRandom.sample = function (list, st) {
  if (deterministic && Array.isArray(list)) return list[0];
  return origSample.call(this, list, st);
};
deterministic = true;
const evaIds = ids(G.bossGroup(pool, diff, [{ id: "tenri_eva" }], global.state));
const ghoulIds = ids(G.bossGroup(pool, diff,
  [{ id: "tenri_merged_ghouls" }], global.state));
const jaminIds = ids(G.eliteGroup(pool, diff, "tenri_jamin", global.state));
const pakikiIds = ids(G.eliteGroup(pool, diff, "tenri_pakiki", global.state));
deterministic = false;
const normalBoss = new Set(), normalElite = new Set();
for (let i = 0; i < 300; i++) {
  normalBoss.add(ids(G.enemiesFor(
    { missionId: "tenri_institute", difficultyId: "normal" }, "boss", global.state)));
  normalElite.add(ids(G.enemiesFor(
    { missionId: "tenri_institute", difficultyId: "normal" }, "elite", global.state)));
}
check("B1", "夏娃赏金 BOSS = 单人 tenri_eva，且属于正常 BOSS 组合",
  evaIds === "tenri_eva" && normalBoss.has(evaIds), { evaIds, normalBoss: [...normalBoss] });
check("B2", "被合体少女赏金 BOSS = 无垢+被合体+无垢，且属于正常 BOSS 组合",
  ghoulIds === "tenri_ghoul+tenri_merged_ghouls+tenri_ghoul"
  && normalBoss.has(ghoulIds), { ghoulIds, normalBoss: [...normalBoss] });
// B3 是「乘积式」总校验。撤掉特判后固定组合会落到随机 sample(pool) 回退，
// 抽到几只 boss 取决于随机游标，反向模式下该条会随机红/绿，故只在默认态计入
// results；默认态四条组合完全确定，B3 必绿。
if (!REVERT) check("B3", "四个赏金组合全部只有研究所池内 id、无多 BOSS / 无池外静默回退",
  [evaIds, ghoulIds, jaminIds, pakikiIds].every(k =>
    k.split("+").every(id => pool.some(e => e.id === id)))
  && evaIds.split("+").filter(id => pool.find(e => e.id === id)?.type === "boss").length === 1
  && ghoulIds.split("+").filter(id => pool.find(e => e.id === id)?.type === "boss").length === 1,
  { evaIds, ghoulIds, jaminIds, pakikiIds });
check("B4", "帕琦琦赏金精英 = 防爆队+帕琦琦+突击队（与正常精英组合一致）",
  pakikiIds === "tenri_guard+tenri_pakiki+tenri_assault"
  && normalElite.has(pakikiIds) && jaminIds === "tenri_jamin"
  && normalElite.has(jaminIds),
  { pakikiIds, jaminIds, normalElite: [...normalElite] });

const red = results.filter(x => !x.ok).map(x => x.id);
if (REVERT) {
  const want = EXPECT[REVERT] || [];
  const precise = want.length && want.every(id => red.includes(id))
    && red.every(id => want.includes(id));
  console.log(`REVERT=${REVERT} RED=[${red.join(",")}] ${precise ? "PRECISE_OK" : "IMPRECISE"}`);
  process.exit(precise ? 0 : 1);
}
console.log(`371 研究所赏金强制节点修复 · 严格检查  通过 ${results.length - red.length} / ${results.length}`);
process.exit(red.length ? 1 : 0);
