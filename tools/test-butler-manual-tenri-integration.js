// 管家手册接入检查：满级线跟随成长模块（631 起 30 级）+ 338 起 5 个正式副本全部纳入
//（研究所入口已开放；devLocked 过滤守卫保留，作为未来占位副本的反向护栏）。
// REVERT=<组> 时撤掉对应源码守卫并重载，要求该组精准打红、无关段保持绿。
const fs = require("fs");
const path = require("path");
const vm = require("vm");

const ROOT = path.resolve(__dirname, "..");
const DIR = path.join(ROOT, "src", "original");
const REVERT = process.env.REVERT || "";
const raw = name => fs.readFileSync(path.join(DIR, name), "utf8");
const REPL = {
  maxlevel: ["butler-manual-progress.js",
    "const maxLevel = () => Math.floor(Number(window.CharacterProgression?.maxLevel)) || 25;",
    "const maxLevel = () => 20;"],
  getter: ["butler-manual-progress.js",
    "get MAX_LEVEL() { return maxLevel(); }", "MAX_LEVEL: 25"],
  devlock: ["data-tenri-institute.js",
    '    requiresFlag: "tenriInstituteUnlocked",',
    '    devLocked: true,\n    requiresFlag: "tenriInstituteUnlocked",'],
  notice: ["update-notice-recent.js",
    "【管家手册】接入新等级上限与副本占位", "【管家手册】占位说明"],
};
const EXPECT_GROUPS = {
  maxlevel: ["A"], getter: ["A", "E"], devlock: ["B", "C", "E"], notice: ["E"],
};
const patched = name => {
  const text = raw(name);
  if (!REVERT || !REPL[REVERT] || REPL[REVERT][0] !== name) return text;
  const [, from, to] = REPL[REVERT];
  if (!text.includes(from)) throw new Error(`REVERT=${REVERT} 目标未命中：${from}`);
  return text.replace(from, to);
};
const source = name => patched(name);
const load = name => vm.runInThisContext(source(name), { filename: name });

global.window = global;
[
  "game-random.js", "economy-config.js", "data-cards.js", "card-utils.js",
  "data-characters-core.js", "data-characters-extra.js", "data-future-characters.js",
  "data-new-characters.js", "data-characters.js",
  "character-progression.js", "character-enhance.js",
  "data-machine-factory-enemies.js", "data-underwater-train-enemies.js",
  "data-ruins-sand-city-enemies.js", "data-ruins-sand-city.js",
  "data-tenri-institute-enemies.js", "data-tenri-institute.js",
  "data-tenri-ghoul-content.js", "data-future-dungeons.js",
  "data-future-orc-enemies.js", "data-bakar-enemy.js", "data-future-enemies.js",
  "data-orc-bondi.js", "data-guard-kelly.js", "data-sakura-risa.js",
  "data-world.js", "data.js", "butler-manual-feats.js", "butler-manual-progress.js",
].forEach(load);

const P = window.ButlerManualProgress;
const PROG = window.CharacterProgression;
const GD = window.GameData;
const T = window.GameDataTenriInstitute;
const state = () => ({ butlerFeats: [], chars: [], flags: {}, defeatedElites: [] });
const results = [];
const check = (group, name, ok) => results.push({ group, name, ok: !!ok });
const has = (name, text) => source(name).includes(text);

// ---------- A. 满级线接入 30 级（631 口径） ----------
const heroState = level => ({
  butlerFeats: [], flags: {},
  chars: [{ id: "lokar", level, locked: false }],
});
check("A", "成长模块等级上限 30 / 成长 1.4", PROG.maxLevel === 30 && PROG.growthScale === 1.4);
check("A", "手册 MAX_LEVEL 跟随成长模块", P.MAX_LEVEL === PROG.maxLevel && P.MAX_LEVEL === 30);
check("A", "30 级判满级", P.heroList(heroState(30))[0].maxed === true);
check("A", "29 级不判满级", P.heroList(heroState(29))[0].maxed === false);
check("A", "20 级不再误判满级（旧 BUG）", P.heroList(heroState(20))[0].maxed === false);
const saved = PROG.maxLevel;
PROG.maxLevel = 31;
const dynamic = P.MAX_LEVEL === 31 && P.heroList(heroState(31))[0].maxed === true;
PROG.maxLevel = saved;
check("A", "MAX_LEVEL 为动态 getter 而非写死常量", dynamic && P.MAX_LEVEL === 30);
check("A", "UI 等级文案读 P.MAX_LEVEL", raw("butler-manual.js").includes("${P.MAX_LEVEL}"));

// ---------- B. 338 起 5 个正式副本全部纳入手册 ----------
const allMissions = (GD.missions || []).filter(m => m?.kind === "dungeon");
const tenri = allMissions.find(m => m.id === "tenri_institute");
check("B", "真实 GameData.missions 含 5 个正式副本（研究所已开放）",
  allMissions.length === 5 && !!tenri && !tenri.devLocked && !tenri.devHint);
const listed = P.missions();
check("B", "手册列出 5 个可完成副本（含研究所）",
  listed.length === 5 && listed.some(m => m.id === "tenri_institute"));
const st = state();
const explore = P.exploreList(st);
check("B", "探索目标 = 1 引导 + 5 副本", explore.length === 6
  && explore.some(m => m.id === "tenri_institute"));
check("B", "探索格子总数 26", P.overall(st).explore.total === 26);
const bosses = P.bossGroups(st), elites = P.eliteGroups(st);
const bossIds = bosses.flatMap(g => g.list.map(e => e.id));
const eliteIds = elites.flatMap(g => g.list.map(e => e.id));
check("B", "首领 10 名且无重名（含夏娃重刃 / 被合体的食尸鬼少女们）",
  bossIds.length === 10 && new Set(bossIds).size === 10
  && bossIds.includes("tenri_eva") && bossIds.includes("tenri_merged_ghouls"));
check("B", "精英 14 名且无重名（含杰明 / 帕琦琦）",
  eliteIds.length === 14 && new Set(eliteIds).size === 14
  && eliteIds.includes("tenri_jamin") && eliteIds.includes("tenri_pakiki"));
check("B", "讨伐 / 精英分组均含研究所，废墟沙城分组不变",
  bosses.some(g => g.id === "tenri_institute") && elites.some(g => g.id === "tenri_institute")
  && bosses.find(g => g.id === "ruins_sand_city")?.list.length === 2
  && elites.find(g => g.id === "ruins_sand_city")?.list.length === 3);
check("B", "魅魔分母仍为 34", P.overall(st).heroes.total === 34);
const battleState = state();
const added = P.recordBattle(battleState, [...bossIds, ...eliteIds], "normal");
check("B", "真实结算按 5 副本记 24 条（10 首领 + 14 精英）", added === 24 && battleState.butlerFeats.length === 24);

// ---------- C. 反向：注入 devLocked 后自动退出手册 + 两池隔离 ----------
tenri.devLocked = true;
const closed = P.missions();
const closedTotal = P.overall(state()).explore.total;
delete tenri.devLocked;
check("C", "注入 devLocked 后手册自动退回 4 副本 21 格", closed.length === 4
  && !closed.some(m => m.id === "tenri_institute") && closedTotal === 21);
check("C", "恢复开放后回到 5 副本 26 格 / 首领 10 名", P.missions().length === 5
  && P.overall(state()).explore.total === 26
  && P.bossGroups(state()).flatMap(g => g.list.map(e => e.id)).length === 10);
const ruinIds = (GD.enemies.ruins_sand_city || []).map(e => e.id);
const tenriIds = (GD.enemies.tenri_institute || []).map(e => e.id);
check("C", "研究所自有 8 只怪 / 废墟沙城 9 只怪、两池零重叠",
  ruinIds.length === 9 && tenriIds.length === 8
  && ruinIds.every(id => !tenriIds.includes(id))
  && tenriIds.every(id => String(id).startsWith("tenri_")));

// ---------- D. 解锁剧情仍可读取手册通关记录 ----------
const legacyState = state();
P.recordClear(legacyState, "ruins_sand_city", "adventure");
check("D", "老档通关记录可被解锁剧情采纳", T.clearedRuinsAdventure(legacyState, {}) === true);
check("D", "无记录时不误触发", T.clearedRuinsAdventure(state(), {}) === false);
check("D", "本次 run 通关仍可触发", T.clearedRuinsAdventure(state(),
  { missionId: "ruins_sand_city", difficultyId: "adventure", complete: true }) === true);

// ---------- E. 静态接线与公告 ----------
check("E", "手册源码 ≤180 行", source("butler-manual-progress.js").split("\n").length <= 180);
check("E", "动态 getter 与 devLocked 守卫在位",
  has("butler-manual-progress.js", "get MAX_LEVEL()")
  && has("butler-manual-progress.js", "!m?.devLocked"));
const manifest = JSON.parse(fs.readFileSync(path.join(ROOT, "tools/publish-bundles.json"), "utf8"));
check("E", "成长模块先于手册模块装配",
  manifest.startup.includes("character-progression.js")
  && manifest.hall.includes("butler-manual-progress.js"));
check("E", "公告写明管家手册接入口径",
  source("update-notice-recent.js").includes("【管家手册】接入新等级上限与副本占位"));
check("E", "QA 目录已登记本检查",
  fs.readFileSync(path.join(ROOT, "tools/qa-test-catalog.js"), "utf8")
    .includes("test-butler-manual-tenri-integration.js"));

const bad = results.filter(r => !r.ok);
if (REVERT) {
  const own = bad.filter(r => (EXPECT_GROUPS[REVERT] || []).includes(r.group));
  const other = bad.filter(r => !own.includes(r));
  const ok = own.length > 0 && other.length === 0;
  console.log(`REVERT=${REVERT} ${ok ? "OK" : "FAILED"} own=${own.length} other=${other.length} [${other.map(r => r.group + ":" + r.name).join(" | ")}]`);
  process.exit(ok ? 0 : 1);
}
console.log(`管家手册接入检查 通过 ${results.length - bad.length} / ${results.length}（A~E 五组）`);
bad.forEach(r => console.log(`  ❌ ${r.group} ${r.name}`));
process.exit(bad.length ? 1 : 0);
