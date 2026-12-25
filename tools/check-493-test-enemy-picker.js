// 493 测试战斗选怪 · 静态契约 + VM 真实执行护栏
// 用户「测试战斗里面没有新怪物，选择不了」：488 的 4 只正式普通怪只在
// GameDataDemonCastleEnemies 里供 dungeon-enemies 普通节点使用，没进
// GameDataWorld.enemies 分组，而测试战斗选怪由分组展平得到 → 选不到。
// 用法：node tools/check-493-test-enemy-picker.js [REVERT=<key>]
const fs = require("fs");
const path = require("path");
const vm = require("vm");
const ROOT = path.resolve(__dirname, "..");
const REVERT = process.env.REVERT || "";
const read = f => fs.readFileSync(path.join(ROOT, f), "utf8");
const S = "src/original/";
const f = {
  world: read(S + "data-world.js"),
  enemies: read(S + "dungeon-enemies.js"),
  hall: read(S + "hall-test-actions.js"),
  villa: read(S + "villa-test.js"),
  g481: read("tools/check-481-demon-castle.js"),
  g481i: read("tools/check-481-injects.js"),
  g488: read("tools/check-488-demon-castle-normals.js"),
  live481: read("tools/test-481-demon-castle-live.js"),
  g468: read("tools/check-468-duel-label.js"),
  g492: read("tools/check-492-desktop-zip.js"),
  notice: read(S + "update-notice-recent.js"),
  agents: read(".ohmyagent/AGENTS.md"),
  diary: read("docs/开发日记.md"),
  english: read("docs/original/game-settings.md"),
  catalog: read("tools/qa-test-catalog.js"),
  audit475: read("tools/check-475-memory-test-audit.js"),
  html: read("publish/index.html"),
  pkg: read("electron-entry/package.json"),
};
const INJECTS = require("./check-493-injects.js");
if (REVERT) {
  if (!INJECTS[REVERT]) throw new Error("未知 REVERT=" + REVERT);
  INJECTS[REVERT](f);
}
let pass = 0; const red = [];
const check = (name, ok, detail) => {
  const id = name.slice(0, name.indexOf(" ") + 1).trim();
  if (ok) pass += 1; else red.push(id);
  console.log(`${ok ? "✅" : "❌"} ${name}` + (!ok && detail ? `  ← ${JSON.stringify(detail).slice(0, 220)}` : ""));
};
const has = (s, x) => !!s && s.includes(x);
const NEW_IDS = ["demon_queen_thrall", "elf_ninja", "dragon_swordsman", "succubus_nurse"];

// ---------- A1 自有分组 ----------
check("A1 data-world 把 4 只正式怪登记为 demon_castle 自有分组、且排在最后不冲击既有 index",
  has(f.world, "...(window.GameDataDemonCastleEnemies ? { demon_castle: window.GameDataDemonCastleEnemies.concat(window.GameDataDemonCastleElite || [], window.GameDataDemonCastleBoss || []) } : {}),")
  && has(f.world, "...(window.GameDataFutureEnemies || {}),")
  && f.world.indexOf("...(window.GameDataFutureEnemies || {}),") < f.world.indexOf("{ demon_castle: window.GameDataDemonCastleEnemies.concat")
  && has(f.world, "493：488 的 4 只正式普通怪升级为魔王城自有分组")
  && !f.world.includes("enemies.demon_castle"));

// ---------- A2 选怪单一真相源 ----------
check("A2 testEnemies 仍由 GameDataWorld.enemies 分组展平得到，villa-test 直接渲染它",
  has(f.world, "window.GameDataWorld.testEnemies = Object.values(window.GameDataWorld.enemies)")
  && has(f.world, ".flatMap(group => Array.isArray(group) ? group : [])")
  && has(f.villa, "GameData.testEnemies.map((e, i) => selectable(")
  && has(f.hall, "const enemies = (actionState.testEnemies || []).map(i => GameData.testEnemies[i])"));

// ---------- A3 VM 真实执行 data-world ----------
let worldVm = null, worldDetail = "";
try {
  const ctx = {
    window: {
      GameDataMachineFactoryEnemies: [{ id: "mechanical_goblin", type: "normal" }],
      GameDataUnderwaterTrainEnemies: [{ id: "shark_pirate_crew", type: "normal" }],
      GameDataRuinsSandCityEnemies: [{ id: "noble_soldier", type: "normal" }],
      GameDataTenriInstitute: { enemies: [{ id: "tenri_guard", type: "normal" }] },
      GameDataFutureDungeons: [], GameDataFutureEnemies: { orc_dungeon: [{ id: "orc_king_bondi", type: "boss" }] },
      GameDataDemonCastleEnemies: NEW_IDS.map(id => ({ id, type: "normal" })),
      GameEconomy: { missionRewards: { machine_factory: {}, underwater_train: {} } },
    },
  };
  vm.createContext(ctx); vm.runInContext(f.world, ctx);
  const W = ctx.window.GameDataWorld, keys = Object.keys(W.enemies), ids = W.testEnemies.map(e => e.id);
  worldVm = {
    keys, len: ids.length, tail: ids.slice(-4), dup: ids.length - new Set(ids).size,
    first: ids[0], own: W.enemies.demon_castle.length,
  };
} catch (e) { worldDetail = String(e.message).slice(0, 160); }
check("A3 VM data-world：分组末位 demon_castle / testEnemies 尾部恰 4 只新怪 / 零重复 id / 既有 index 0 不漂移",
  !!worldVm && worldVm.keys[worldVm.keys.length - 1] === "demon_castle"
  && worldVm.own === 4 && worldVm.len === 9 && worldVm.dup === 0
  && worldVm.tail.join() === NEW_IDS.join() && worldVm.first === "mechanical_goblin",
  worldVm || worldDetail);

// ---------- A4 VM 真实执行 dungeon-enemies（自有分组上线后精英/BOSS 不串池） ----------
let dungeonVm = null, dungeonDetail = "";
try {
  const MF = ["mecha_minotaur", "elrana_clone", "krow_doctor", "pursuer_edis"].map((id, i) => ({ id, type: i < 1 ? "normal" : i < 3 ? "elite" : "boss" }));
  const ctx = {
    window: { state: { random: 1 }, RelicSystem: {}, GameDataDemonCastleEnemies: NEW_IDS.map(id => ({ id, type: "normal" })) },
    GameData: {
      difficulties: { normal: { enemyRelics: false } },
      enemies: { machine_factory: MF, demon_castle: NEW_IDS.map(id => ({ id, type: "normal" }))
        .concat(["four_general_preshi", "four_general_mavica", "four_general_kasim"]
          .map(id => ({ id, type: "elite" })))
        .concat(["demon_queen_ein", "breaker_besta"].map(id => ({ id, type: "boss" }))) },
      scaleEnemyStats: (base, diff, type) => ({ ...base, diff, type }),
    },
    GameRandom: { int: (a, b) => a + (ctx.seed++ % (b - a + 1)), sample: arr => arr[ctx.seed++ % arr.length] },
    GameDataDemonCastleElite: [{ id: "four_general_preshi", type: "elite" }],
    GameDataDemonCastleEnemies: NEW_IDS.map(id => ({ id, type: "normal" })),
    GameDataDemonCastleEliteGroup: ["four_general_preshi", "demon_queen_thrall", "demon_queen_thrall", "succubus_nurse"],
    GameDataDemonCastleMavicaGroup: ["elf_ninja", "four_general_mavica", "elf_ninja"],
    GameDataDemonCastleKasimGroup: ["dragon_swordsman", "four_general_kasim", "succubus_nurse"],
    GameDataDemonCastleBestaGroup: ["breaker_besta"],
    GameDataDemonCastleBoss: [{ id: "demon_queen_ein", type: "boss" }],
    GameDataDemonCastleBossGroup: ["demon_queen_ein"],
    seed: 0,
  };
  ctx.window.GameRandom = ctx.GameRandom;
  ["GameDataDemonCastleElite", "GameDataDemonCastleEnemies", "GameDataDemonCastleEliteGroup",
   "GameDataDemonCastleMavicaGroup", "GameDataDemonCastleKasimGroup",
   "GameDataDemonCastleBestaGroup",
   "GameDataDemonCastleBoss", "GameDataDemonCastleBossGroup"]
    .forEach(k => { ctx.window[k] = ctx[k]; });
  vm.createContext(ctx); vm.runInContext(f.enemies, ctx);
  const G = ctx.window.DungeonEnemyGroups, run = { missionId: "demon_castle", difficultyId: "normal" };
  const boss = G.enemiesFor(run, "boss", ctx.window.state).map(e => e.id);
  const elite = G.enemiesFor(run, "elite", ctx.window.state).map(e => e.id);
  const from = G.fromIds(run, "boss", ["demon_queen_ein"], ctx.window.state).map(e => e.id);
  const normal = G.enemiesFor(run, "normal", ctx.window.state).map(e => e.id);
  const mfIds = MF.map(e => e.id);
  // 571/620/633 三组正式精英 + 591/606 两组领主等概率随机；VM seed=0 时命中三组之一，
  // 断言改为「命中任一正式精英组、且组合内 id 全在自有池」，不再绑定单一旧组。
  const eliteGroups = [ctx.GameDataDemonCastleEliteGroup, ctx.GameDataDemonCastleMavicaGroup,
    ctx.GameDataDemonCastleKasimGroup];
  const okElite = eliteGroups.some(g => elite.join() === g.join())
    && elite.every(id => ctx.GameData.enemies.demon_castle.some(e => e.id === id));
  const bossGroups = [ctx.GameDataDemonCastleBossGroup, ctx.GameDataDemonCastleBestaGroup];
  dungeonVm = { boss, elite, from, normal,
    okBoss: bossGroups.some(g => boss.join() === g.join()) && from.join() === "demon_queen_ein"
      && ![...boss, ...from].some(id => mfIds.includes(id)) && okElite,
    okNormal: normal.length >= 1 && normal.length <= 4 && normal.every(id => NEW_IDS.includes(id)) };
} catch (e) { dungeonDetail = String(e.message).slice(0, 160); }
check("A4 VM dungeon-enemies：normal 正式 4 只、573 精英固定组合、591 领主组合、fromIds 只在自有池解析",
  !!dungeonVm && dungeonVm.okBoss && dungeonVm.okNormal
  && has(f.enemies, "const own = GameData.enemies?.[run?.missionId];")
  && !has(f.enemies, "GameData.enemies?.machine_factory || []"), dungeonVm || dungeonDetail);

// ---------- A5 testBattleMissionId 反查 ----------
let hallVm = null, hallDetail = "";
try {
  const ctx = { window: { GameDataWorld: { enemies: { machine_factory: [{ id: "mechanical_goblin" }], demon_castle: NEW_IDS.map(id => ({ id })) } } },
    GameData: { testEnemies: [{ id: "mechanical_goblin" }, ...NEW_IDS.map(id => ({ id }))] } };
  vm.createContext(ctx); vm.runInContext(f.hall, ctx);
  hallVm = { pure: ctx.testBattleMissionId([1, 2, 3, 4]), mixed: ctx.testBattleMissionId([0, 1]) };
} catch (e) { hallDetail = String(e.message).slice(0, 160); }
check("A5 VM testBattleMissionId：纯新怪选 demon_castle、混合回退 machine_factory",
  !!hallVm && hallVm.pure === "demon_castle" && hallVm.mixed === "machine_factory", hallVm || hallDetail);

// ---------- A6 481/488 夹具口径同步 ----------
check("A6 481/488 静态夹具与 481 实机 B2 同步到 592 无临时池口径、REVERT 注入表同步",
  has(f.g481, 'const own = GameData.enemies?.[run?.missionId];')
  && has(f.g488, 'const own = GameData.enemies?.[run?.missionId];')
  && has(f.g481i, 'const own = GameData.enemies?.[run?.missionId];')
  && has(f.live481, 'B.poolKeys.includes("demon_castle")'));

// ---------- A7 公告 ----------
check("A7 公告仍 1 期 1 条（654 新副本内容口径）、468 静态护栏同步 1 条 items",
  (f.notice.match(/title: "/g) || []).length === 1 && has(f.notice, "【新副本内容】")
  && has(f.g468, "let first = []") && has(f.g468, "itemsMatch"));

// ---------- A8 版本戳 ----------
check("A8 版本戳两处互校且 ≥734（轮次无关）",
  (() => { const a = (f.html.match(/20260915-(\d+)/) || [])[1] || '', b = (f.pkg.match(/"version": "26\.0915\.(\d+)"/) || [])[1] || ''; return !!a && a === b && Number(a) >= 734; })());

// ---------- A9 catalog 与计数夹具 ----------
// 664：A9 改轮次无关动态同源口径（catalog 登记 + 475 计数与 catalog 同源 + 492 C2 同步）
check("A9 QA catalog 登记 493 三项、475 计数与 catalog 同源、492 C2 同步（轮次无关）",
  has(f.catalog, '"check-493-test-enemy-picker.js"')
  && has(f.catalog, '"check-493-injects.js"')
  && has(f.catalog, '"test-493-test-enemy-picker-live.js"')
  && (() => { const C = require("./qa-test-catalog.js");
    const m = f.audit475.match(/C\.tests\.length === (\d+)/);
    return m && Number(m[1]) === C.tests.length; })()
  && has(f.g492, '"C.tests.length === " + require("./qa-test-catalog.js").tests.length'));

// ---------- A10 四处记忆与实机登记 ----------
check("A10 AGENTS 493 / 开发日记 §493 / 英文契约 493 canonical / 493 实机已登记",
  has(f.agents, "- **493 测试战斗选怪") && has(f.diary, "## §493 测试战斗选怪")
  && has(f.english, "493 test enemy picker (canonical)")
  && has(f.catalog, '"test-493-test-enemy-picker-live.js"'));

console.log(`\n493 测试战斗选怪护栏  ${pass} / ${pass + red.length}` + (red.length ? `  RED=[${red.join(", ")}]` : ""));
if (REVERT) {
  const want = INJECTS.expected[REVERT];
  const ok = red.length === want.length && want.every(x => red.includes(x));
  console.log(ok ? "PRECISE_OK" : `PRECISE_FAIL want=[${want}] got=[${red}]`);
  if (!ok) process.exitCode = 1;
} else if (red.length) process.exitCode = 1;
