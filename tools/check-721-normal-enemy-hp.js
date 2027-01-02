// 721 护栏：全副本普通怪物生命值 -20%（只动 type normal 的 hp），可玩角色一字不动。
// 静态全量锚点 + 角色模板 SHA256 基线 + REVERT 注入精准打红。
const fs = require("fs"), path = require("path"), crypto = require("crypto");
const ROOT = path.resolve(__dirname, "..");
const R = process.env.REVERT;
const F = {};
const read = p => fs.readFileSync(path.join(ROOT, p), "utf8");
const ENEMY_FILES = ["data-demon-castle-enemies.js", "data-future-orc-enemies.js",
  "data-machine-factory-enemies.js", "data-ruins-sand-city-enemies.js",
  "data-tenri-institute-enemies.js", "data-underwater-train-enemies.js"];
for (const fn of ENEMY_FILES) F[fn] = read("src/original/" + fn);
F["qa-test-catalog.js"] = read("tools/qa-test-catalog.js");
F["diary"] = read("docs/开发日记.md");
F["data-world.js"] = read("src/original/data-world.js");
F["html"] = read("publish/index.html");
F["pkg"] = read("electron-entry/package.json");
const CHAR_FILES = ["data-characters-core.js", "data-characters-extra.js",
  "data-chelsea.js", "data-dargalis.js", "data-emil.js", "data-fused-girl.js",
  "data-future-characters.js", "data-ivandi.js", "data-muzan.js",
  "data-new-characters.js", "data-roman.js", "data-virtual-dragon-sword.js",
  "character-progression.js"];
for (const fn of CHAR_FILES) F[fn] = read("src/original/" + fn);
// 24 只普通怪旧基础 HP（改动前单一真相源），新值 = Math.round(旧值 × 0.8)。
const OLD = {
  demon_queen_thrall: 400, elf_ninja: 340, dragon_swordsman: 440, succubus_nurse: 310,
  suicide_drone: 72, demon_beast_unit: 108, demon_witch: 68, demon_mecha_cerberus: 156,
  mechanical_goblin: 40, machine_succubus: 36, skeleton_patrol: 42, mecha_minotaur: 60,
  noble_soldier: 136, noble_sniper: 120, merca_tank: 184, attack_drone: 104,
  tenri_assault: 235, tenri_guard: 270, tenri_railgun: 200, tenri_ghoul: 180,
  terror_slime: 88, shark_pirate_crew: 88, shark_pirate_raider: 104, shark_pirate_submarine: 144,
};
const NEW = Object.fromEntries(Object.entries(OLD).map(([k, v]) => [k, Math.round(v * 0.8)]));
// 角色模板与成长表 SHA256 前 16 位基线（721 形态；744 偶像之吻 / 745 模仿之音 /
// 746 新月之歌描述口径改动后仅 data-characters-core.js 同步；749 魔刀阿波罗括号描述
// 删除后 data-characters-extra.js 同步，其余可玩角色模板仍一字不动）。
const CHAR_SHA = {
  "data-characters-core.js": "564c786f4288ac20", "data-characters-extra.js": "84ed776fe79aea30",
  "data-chelsea.js": "7d1a5c294446fbf9", "data-dargalis.js": "4cedadf6a5826ad7",
  "data-emil.js": "f7df5134bec736f3", "data-fused-girl.js": "6ed869d253656f63",
  "data-future-characters.js": "ac6ebad121913d4e", "data-ivandi.js": "3c6880c900ddbec3",
  "data-muzan.js": "4b81a31787713aad", "data-new-characters.js": "a41c1cc4775f34dd",
  "data-roman.js": "b432e8d68e13012b", "data-virtual-dragon-sword.js": "06d5380955de63c3",
  "character-progression.js": "c21d37f7ff5c6b38",
};
const sha16 = s => crypto.createHash("sha256").update(s, "utf8").digest("hex").slice(0, 16);
// 从文件里按 id 抓 hp（单行/多行条目同口径）。
function hpOf(src, id) {
  const lines = src.split("\n");
  for (let i = 0; i < lines.length; i++) {
    if (!lines[i].includes('id: "' + id + '"')) continue;
    const m = /(?:^|[^\w])hp: (\d+)/.exec(lines[i]);
    if (m) return Number(m[1]);
    for (let j = i + 1; j < Math.min(i + 80, lines.length); j++) {
      if (lines[j].includes('id: "')) break;
      const h = /(?:^|[^\w])hp: (\d+)/.exec(lines[j]);
      if (h) return Number(h[1]);
    }
  }
  return null;
}
const where = {};
for (const fn of ENEMY_FILES) for (const id of Object.keys(OLD)) {
  if (hpOf(F[fn], id) !== null) (where[id] ||= []).push(fn);
}
const INJECTS = {};
for (const fn of ENEMY_FILES) {
  const id = Object.keys(OLD).find(k => where[k]?.[0] === fn);
  INJECTS["noHp_" + fn.replace(/^data-|\.js$/g, "").replace(/-/g, "_")] = f => {
    f[fn] = f[fn].replace(/(?:^|[^\w])hp: (\d+)/.exec(f[fn]) && new RegExp("hp: " + NEW[id]),
      "hp: " + OLD[id]);
  };
}
Object.assign(INJECTS, {
  noEliteHp: f => { f["data-tenri-institute-enemies.js"] = f["data-tenri-institute-enemies.js"]
    .replace("hp: 630", "hp: 631"); },
  noCharBaseline: f => { f["data-characters-core.js"] = f["data-characters-core.js"]
    .replace("maxHp: 124", "maxHp: 125"); },
  noScale: f => { f["data-world.js"] = f["data-world.js"].replace("enemy: { normal: { hp: 100",
    "enemy: { normal: { hp: 101"); },
  noCatalog: f => { f["qa-test-catalog.js"] = f["qa-test-catalog.js"].replace(
    '"check-721-normal-enemy-hp.js",', '"check-721-x.js",'); },
  noCheckCatalog: f => { f["qa-test-catalog.js"] = f["qa-test-catalog.js"].replace(
    '"check-721-blood-thorn-context.js",', '"check-721-y.js",'); },
  noDiary: f => { f["diary"] = f["diary"].replace("## §721 普通怪生命值与血刺上下文专项",
    "## §720 补记"); },
});
const EXPECTED = {};
for (const k of Object.keys(INJECTS)) EXPECTED[k] =
  k === "noEliteHp" ? ["A2"] : k === "noCharBaseline" ? ["A3"] : k === "noScale" ? ["A5"]
    : ["noCatalog", "noCheckCatalog", "noDiary"].includes(k) ? ["A4"] : ["A1"];
if (R) { if (!INJECTS[R]) throw new Error("未知 REVERT=" + R); INJECTS[R](F); }
const has = (s, x) => s.includes(x);
let pass = 0; const red = [];
const check = (name, ok) => { if (ok) pass += 1; else red.push(name.slice(0, name.indexOf(" "))); };
check("A1 6 副本 24 只普通怪 hp 恰为旧值 -20%（Math.round(旧×0.8)），其余属性与条目不动",
  Object.keys(OLD).length === 24 && Object.keys(OLD).every(id =>
    where[id]?.length === 1 && hpOf(F[where[id][0]], id) === NEW[id])
  && ENEMY_FILES.every(fn => Object.keys(OLD).filter(id => where[id]?.[0] === fn).length === 4)
  && ENEMY_FILES.every(fn => F[fn].split("\n").length <= 189));
// 非普通怪（精英/BOSS）hp 基线：只记录精英/BOSS 文件当前锚点，不允许本轮顺带改数值。
// 17 个精英/BOSS 条目（4 个敌人表内）hp 基线：本轮只减普通怪，不得顺带改精英/BOSS。
const ELITE_HP = {
  elrana_clone: 180, krow_doctor: 180, invader_chiyo: 200, mechanical_bull_king: 270,
  pursuer_edis: 440, mech_ai_dragon: 860, witherer_1312: 900, hilde: 520,
  attack_helicopter: 480, armored_carrier: 500, tenri_jamin: 630, tenri_eva: 800,
  tenri_pakiki: 540, raff_assassin: 300, abe_mike: 320, shark_captain_mordio: 660,
  mona_eagle_captain: 670,
};
check("A2 非普通怪不动：17 个精英/BOSS 条目 hp 与基线逐项一致",
  Object.keys(ELITE_HP).length === 17 && Object.entries(ELITE_HP).every(([id, hp]) =>
    ENEMY_FILES.some(fn => hpOf(F[fn], id) === hp)));
check("A3 可玩角色一字不动：13 个角色模板与成长表 SHA256 基线全一致",
  Object.entries(CHAR_SHA).every(([fn, sha]) => sha16(F[fn]) === sha));
check("A4 721 登记 catalog / 日记 §721、版本戳 html 与 electron 同源",
  has(F["qa-test-catalog.js"], '"test-721-blood-thorn-context-live.js",')
  && has(F["qa-test-catalog.js"], '"check-721-blood-thorn-context.js",')
  && has(F["qa-test-catalog.js"], '"check-721-normal-enemy-hp.js",')
  && has(F["diary"], "## §721 普通怪生命值与血刺上下文专项")
  && (() => {
    const h = (F.html.match(/20260915-(\d+)/) || [])[1] || "";
    const p = (F.pkg.match(/"version": "26\.0915\.(\d+)"/) || [])[1] || "";
    return !!h && h === p;
  })());
check("A5 难度缩放未动：五档 enemy hp 倍率仍为 100/150/200/250/300",
  ["100", "150", "200", "250", "300"].every(v => has(F["data-world.js"], "enemy: { normal: { hp: " + v))
  && has(F["data-world.js"], "scaleEnemyStats"));
console.log(`721 全副本普通怪生命值 -20% / 角色不动护栏  ${pass} / 5`);
if (R) {
  const want = EXPECTED[R] || [];
  const own = red.filter(x => want.includes(x)).length;
  const other = red.filter(x => !want.includes(x));
  console.log(`REVERT=${R} ${own >= 1 && !other.length ? "PRECISE_OK" : "IMPRECISE"} own=${own} other=${other.join(",")}`);
} else {
  console.log(`RED=${JSON.stringify(red)}`);
  if (red.length) process.exitCode = 1;
}
