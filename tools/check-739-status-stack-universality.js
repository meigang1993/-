// 739 护栏：736 验收通用性静态清点 + 跨角色/怪物实机矩阵 + REVERT 精准打红。
const fs = require("fs"), path = require("path");
const ROOT = path.resolve(__dirname, "..");
const R = process.env.REVERT;
const F = {};
const SRC = path.join(ROOT, "src", "original");
for (const fn of fs.readdirSync(SRC).filter(x => x.endsWith(".js")))
  F[fn] = fs.readFileSync(path.join(SRC, fn), "utf8");
for (const fn of ["test-739-status-stack-universality-live.js",
  "test-736-hilde-applied-statuses-and-support-recheck-live.js", "qa-test-catalog.js"])
  F[fn] = fs.readFileSync(path.join(ROOT, "tools", fn), "utf8");
F["diary"] = fs.readFileSync(path.join(ROOT, "docs", "开发日记.md"), "utf8");
F["agents"] = fs.readFileSync(path.join(ROOT, ".ohmyagent", "AGENTS.md"), "utf8");
F["settings"] = fs.readFileSync(path.join(ROOT, "docs", "original", "game-settings.md"), "utf8");
F["diagList"] = fs.readdirSync(path.join(ROOT, "tools"))
  .filter(x => /^_diag_739/.test(x)).join(",");
const INJECTS = {
  noSixMissions: f => { f["test-739-status-stack-universality-live.js"] =
    f["test-739-status-stack-universality-live.js"].replace(
      '{ missionId: "demon_castle", enemyId:', '{ missionId: "ruins_sand_city", enemyId:'); },
  noAllySide: f => { f["test-739-status-stack-universality-live.js"] =
    f["test-739-status-stack-universality-live.js"].replace(/targetSide: "ally"/g,
      'targetSide: "enemy"'); },
  noBossOrElite: f => { f["test-739-status-stack-universality-live.js"] =
    f["test-739-status-stack-universality-live.js"].replace(
      '      { missionId: "machine_factory", enemyId: "mechanical_bull_king", targetSide: "enemy", allyIds: ["emil", "lokar"] },\n', ""); },
  noApplyChain: f => { f["test-739-status-stack-universality-live.js"] =
    f["test-739-status-stack-universality-live.js"].replace(
      "const ok = W.BattleStatusCards.apply(st, src, A,",
      "const ok = false && W.BattleStatusCards.apply(st, src, A,"); },
  noDualPath: f => { f["test-739-status-stack-universality-live.js"] =
    f["test-739-status-stack-universality-live.js"].replace(
      'for (const p of ["改判", "不发动"])', 'for (const p of ["改判"])'); },
  noS3: f => { f["test-739-status-stack-universality-live.js"] =
    f["test-739-status-stack-universality-live.js"].replace('ck("S3 通用性核心', 'void 0; ck("X3'); },
  noS5: f => { f["test-739-status-stack-universality-live.js"] =
    f["test-739-status-stack-universality-live.js"].replace('ck("S5 收口后', 'void 0; ck("X5'); },
  noS6: f => { f["test-739-status-stack-universality-live.js"] =
    f["test-739-status-stack-universality-live.js"].replace('ck("S6 霸王色抗性', 'void 0; ck("X6'); },
  noCatalog: f => { f["qa-test-catalog.js"] = f["qa-test-catalog.js"].replace(
    '"test-739-status-stack-universality-live.js",', '"test-739-x-live.js",'); },
  noCheckCatalog: f => { f["qa-test-catalog.js"] = f["qa-test-catalog.js"].replace(
    '"check-739-status-stack-universality.js",', '"check-739-x.js",'); },
  noTimeout: f => { f["qa-test-catalog.js"] = f["qa-test-catalog.js"].replace(
    '"test-739-status-stack-universality-live.js": 1500,', '"test-739-x-live.js": 1200,'); },
  noDiary: f => { f["diary"] = f["diary"].replace("## §739 状态牌全量验收通用性", "## §738 补记"); },
  diagLeft: f => { f["diagList"] = "_diag_739_probe.js"; },
};
const EXPECTED = {
  noSixMissions: ["A1"], noAllySide: ["A1"], noBossOrElite: ["A1"],
  noApplyChain: ["A1"], noDualPath: ["A1"],
  noS3: ["A1"], noS5: ["A1"], noS6: ["A1"],
  noCatalog: ["A3"], noCheckCatalog: ["A3"], noTimeout: ["A3"],
  noDiary: ["A3"], diagLeft: ["A3"],
};
if (R) { if (!INJECTS[R]) throw new Error("未知 REVERT=" + R); INJECTS[R](F); }
const has = (s, x) => s.includes(x);
let pass = 0; const red = [];
const check = (name, ok, detail) => {
  const id = name.slice(0, name.indexOf(" ")).trim();
  if (ok) pass++; else red.push(id);
  console.log(`${ok ? "✅" : "❌"} ${name}` + (!ok && detail ? `  ← ${JSON.stringify(detail).slice(0, 260)}` : ""));
};
const S = f => F[f] || "";
const L = S("test-739-status-stack-universality-live.js"), L736 = S("test-736-hilde-applied-statuses-and-support-recheck-live.js");
check("A1 739 实机为真实通用性矩阵：6 副本、三档、敌我两侧、4 可玩角色、28 例双路径、每例真实 create + apply 真实施加链、S1~S7 断言齐全",
  ['ruins_sand_city', 'machine_factory', 'underwater_train', 'tenri_institute',
    'demon_castle', 'orc_dungeon'].every(m => has(L, `missionId: "${m}"`))
  && (L.match(/targetSide: "ally"/g) || []).length >= 4
  && (L.match(/targetSide: "enemy"/g) || []).length >= 8
  && ['armored_carrier', 'mechanical_bull_king', 'hilde', 'shark_pirate_crew', 'chelsea', 'mieryula', 'emil']
    .every(x => has(L, x))
  && has(L, 'for (const p of ["改判", "不发动"])')
  && has(L, "await W.BattleSetup().create(st, o.missionId")
  && has(L, "const ok = W.BattleStatusCards.apply(st, src, A,")
  && has(L, "b.roundIndex = 0;")
  && ['ck("S1 28 例', 'ck("S2 每例 5 类', 'ck("S3 通用性核心',
      'ck("S4 改判/不发动', 'ck("S5 收口后', 'ck("S6 霸王色抗性', 'ck("S7 全程零 JS 错误']
    .every(x => has(L, x)),
  { missions: ['ruins_sand_city','machine_factory','underwater_train','tenri_institute','demon_castle','orc_dungeon']
      .filter(m => !has(L, `missionId: "${m}"`)),
    ally: (L.match(/targetSide: "ally"/g) || []).length,
    create: has(L, "await W.BattleSetup().create(st, o.missionId"),
    apply: has(L, "const ok = W.BattleStatusCards.apply(st, src, A,"), s3: has(L, 'ck("S3 通用性核心') });
check("A2 产品链静态清点：状态牌判定/命运挂起无 side/ref/type 分支，736 只构造希尔德 elite 一种组合；霸王色抗性仅 elite/boss 且需 2 张代价",
  has(S("battle-status-card-triggers.js"),
    "for (const status of visible(unit).filter(isStatus))")
  && has(S("battle-status-card-triggers.js"),
    'if (!["stun", "seal", "paralysis", "confusion", "freeze"].includes(key)) continue;')
  && has(S("battle-status-card-triggers.js"),
    'if (window.EmilFateEye?.offer?.(state, unit, status, key)) return;')
  && has(S("battle-status-card-triggers.js"),
    'if (!["elite", "boss"].includes(unit?.type)) return false;')
  && has(S("battle-status-card-triggers.js"),
    "if (cost.length < 2) return false;")
  && has(S("emil-fate-eye.js"), "if (!b || !unit || !status || !emil || b[d.EYE_PROMPT]) return false;")
  && has(S("emil-core.js"), '(u.ref === "emil" || u.id === "emil") && u.hp > 0 && has(u, "命运邪眼")')
  && has(S("battle-status-card-storage.js"), "if (!canReceive(target, card))")
  && has(L736, 'const tpl = (W.GameDataRuinsSandCityEnemies || []).find(e => e.id === "hilde");')
  && has(L736, 'A.id = "hilde"; A.ref = "hilde"; A.type = "elite"; A.ai = "ruins_hilde";'),
  { judgement: has(S("battle-status-card-triggers.js"), "for (const status of visible(unit).filter(isStatus))"),
    resistance: has(S("battle-status-card-triggers.js"), 'if (!["elite", "boss"].includes(unit?.type)) return false;'),
    hilde736: has(L736, 'A.id = "hilde"; A.ref = "hilde"; A.type = "elite"; A.ai = "ruins_hilde";') });
check("A3 catalog 登记两项与 timeout、开发日记 §739、AGENTS/英文契约回执、无 739 临时诊断残留",
  has(S("qa-test-catalog.js"), '"test-739-status-stack-universality-live.js",')
  && has(S("qa-test-catalog.js"), '"check-739-status-stack-universality.js",')
  && has(S("qa-test-catalog.js"), '"test-739-status-stack-universality-live.js": 1500')
  && has(F.diary, "## §739 状态牌全量验收通用性")
  && has(F.agents, "739 状态牌全量验收通用性")
  && has(F.settings, "739 status-stack universality")
  && !F.diagList,
  { catalog: has(S("qa-test-catalog.js"), '"check-739-status-stack-universality.js",'),
    diary: has(F.diary, "## §739 状态牌全量验收通用性"), diag: F.diagList });
console.log(`\n739 状态牌全量验收通用性护栏  ${pass} / ${pass + red.length}` + (red.length ? `  RED=[${red.join(", ")}]` : ""));
if (R) {
  const want = EXPECTED[R];
  const ok = red.length === 1 && red[0] === want[0];
  console.log(ok ? "PRECISE_OK" : `PRECISE_FAIL want=[${want}]`);
  if (!ok) process.exitCode = 1;
} else if (red.length) process.exitCode = 1;
