// 494 怪物数据源纪律 · 长期口径锚点 + VM 真实执行 + REVERT 反向矩阵
// 用户「为了避免再次发生这种事，记下来」：把 493 的漏接线教训固化为
// 「GameDataWorld.enemies 单一真相源 + 出包前真实浏览器点名核对」的长期纪律，
// 并用静态锚点与 VM 断言守住，防止下一版新怪再次只进独立全局、不进选怪列表。
// 用法：node tools/check-494-enemy-data-discipline.js [REVERT=<key>]
const fs = require("fs");
const path = require("path");
const vm = require("vm");
const ROOT = path.resolve(__dirname, "..");
const REVERT = process.env.REVERT || "";
const read = f => fs.readFileSync(f, "utf8");
const R = p => read(path.join(ROOT, p));
const f = {
  agents: R(".ohmyagent/AGENTS.md"),
  diary: R("docs/开发日记.md"),
  english: R("docs/original/game-settings.md"),
  discipline: read("/data/workspace/ops/package/PACKAGING_DISCIPLINE.md"),
  catalog: R("tools/qa-test-catalog.js"),
  audit475: R("tools/check-475-memory-test-audit.js"),
  guard493: R("tools/check-493-test-enemy-picker.js"),
  world: R("src/original/data-world.js"),
  villa: R("src/original/villa-test.js"),
  hall: R("src/original/hall-test-actions.js"),
  notice: R("src/original/update-notice-recent.js"),
  g468: R("tools/check-468-duel-label.js"),
  html: R("publish/index.html"),
  pkg: R("electron-entry/package.json"),
};
const INJECTS = require("./check-494-injects.js");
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

// ---------- A1 四处同步 ----------
check("A1 494 长期纪律写入 AGENTS / 开发日记 §494 / 英文契约 494 canonical / 出包纪律 494 章节",
  has(f.agents, "- **494 长期纪律") && has(f.diary, "## §494")
  && has(f.english, "494 enemy data discipline (canonical)")
  && has(f.discipline, "## 494 怪物数据源纪律"));

// ---------- A2 纪律核心句 ----------
check("A2 核心六句：单一真相源 / 分组末尾追加 / 481 旧禁令解除条件 / 真实浏览器点名核对 / 出包前专项 / 护栏 REVERT",
  ["GameDataWorld.enemies` 是怪物数据唯一真相源",
   "分组一律追加在最后",
   "481 骨架期临时禁令已在 493 明确解除",
   "真实 publish 浏览器打开「准备启程 → 测试战斗」逐一点名核对",
   "出包专项校验必须新增一条",
   "REVERT 反向矩阵"].every(k => has(f.agents, k))
  && has(f.agents, "违反即护栏打红，不可出包、不可推送"));

// ---------- A3 出包纪律承接 492 ----------
check("A3 出包纪律 492 口径一字未动、494 章节写明 550 起出包前必检与专项断言",
  has(f.discipline, "# 出包长期口径（492 起")
  && has(f.discipline, "3 个文件、3 个各自独立可解压的 `.zip`")
  && has(f.discipline, "550 起每次出包前必检")
  && has(f.discipline, "测试战斗选怪列表含本版全部新怪"));

// ---------- A4 VM 真实执行 data-world（代码化守护 493 修复） ----------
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
  worldVm = { last: keys[keys.length - 1], tail: ids.slice(-4), dup: ids.length - new Set(ids).size, first: ids[0], n: ids.length };
} catch (e) { worldDetail = String(e.message).slice(0, 160); }
check("A4 VM data-world：分组末位 demon_castle / testEnemies 尾部恰 4 只新怪 / 零重复 / index 0 不漂移",
  !!worldVm && worldVm.last === "demon_castle" && worldVm.tail.join() === NEW_IDS.join()
  && worldVm.dup === 0 && worldVm.first === "mechanical_goblin" && worldVm.n === 9,
  worldVm || worldDetail);
check("A5 选怪与反查仍以分组展平为单一路径（villa-test / hall-test-actions 一字未改）",
  has(f.villa, "GameData.testEnemies.map((e, i) => selectable(")
  && has(f.hall, "const groups = window.GameDataWorld?.enemies || {}")
  && has(f.world, "Object.values(window.GameDataWorld.enemies)"));

// ---------- A6 夹具与守护 ----------
check("A6 493 护栏与注入表在位、494 两项登记 catalog、475 计数 981、468 首期 1 条（628 公告清理口径）",
  has(f.guard493, "493 测试战斗选怪护栏") && fs.existsSync(path.join(ROOT, "tools/check-493-injects.js"))
  && has(f.catalog, '"check-494-enemy-data-discipline.js"')
  && has(f.catalog, '"check-494-injects.js"')
  && has(f.audit475, "C.tests.length === " + require("./qa-test-catalog.js").tests.length)
  && has(f.g468, "let first = []"));

// ---------- A7 版本戳与公告 ----------
check("A7 版本戳两处互校且 ≥734（轮次无关）/ 公告仍 1 期 1 条含【新副本内容】（654 口径）",
  (() => { const a = (f.html.match(/20260915-(\d+)/) || [])[1] || '', b = (f.pkg.match(/"version": "26\.0915\.(\d+)"/) || [])[1] || ''; return !!a && a === b && Number(a) >= 734; })()
  && (f.notice.match(/title: "/g) || []).length === 1 && has(f.notice, "【新副本内容】"));

console.log(`\n494 怪物数据源纪律护栏  ${pass} / ${pass + red.length}` + (red.length ? `  RED=[${red.join(", ")}]` : ""));
if (REVERT) {
  const want = INJECTS.expected[REVERT];
  const ok = red.length === want.length && want.every(x => red.includes(x));
  console.log(ok ? "PRECISE_OK" : `PRECISE_FAIL want=[${want}] got=[${red}]`);
  if (!ok) process.exitCode = 1;
} else if (red.length) process.exitCode = 1;
