// 736 护栏：希尔德「被放入多个每种」判定状态牌施加链 + 735 支援竞态复查静态清点 + REVERT 精准打红。
const fs = require("fs"), path = require("path");
const ROOT = path.resolve(__dirname, "..");
const R = process.env.REVERT;
const F = {};
const SRC = path.join(ROOT, "src", "original");
for (const fn of fs.readdirSync(SRC).filter(x => x.endsWith(".js")))
  F[fn] = fs.readFileSync(path.join(SRC, fn), "utf8");
for (const fn of ["test-736-hilde-applied-statuses-and-support-recheck-live.js", "qa-test-catalog.js"])
  F[fn] = fs.readFileSync(path.join(ROOT, "tools", fn), "utf8");
F["diary"] = fs.readFileSync(path.join(ROOT, "docs", "开发日记.md"), "utf8");
F["agents"] = fs.readFileSync(path.join(ROOT, ".ohmyagent", "AGENTS.md"), "utf8");
F["settings"] = fs.readFileSync(path.join(ROOT, "docs", "original", "game-settings.md"), "utf8");
F["diagList"] = fs.readdirSync(path.join(ROOT, "tools"))
  .filter(x => /^_diag_736/.test(x)).join(",");
const INJECTS = {
  noCanReceive: f => { f["battle-status-card-registry.js"] = f["battle-status-card-registry.js"].replace(
    "return !isStatus(card) || !has(unit, card);", "return true;"); },
  noApply: f => { f["battle-status-cards.js"] = f["battle-status-cards.js"].replace(
    "return add(state, target, status, `${actor.name} 使用${sourceCard.name}，`);", "return false;"); },
  noApplyResolve: f => { f["battle-combat-card-effects.js"] = f["battle-combat-card-effects.js"].replace(
    "window.BattleStatusCards?.apply?.(state, actor, target, card);", "void 0;"); },
  no735HandSkip: f => { f["battle-action-hand-bindings.js"] = f["battle-action-hand-bindings.js"].replace(
    "        { skipBattleEffectsIdle: true },\n", ""); },
  no735SkipPrompt: f => { f["battle-action-prompt-bindings.js"] = f["battle-action-prompt-bindings.js"].replace(
    "        { skipBattleEffectsIdle: true },\n", ""); },
  noS3: f => { f["test-736-hilde-applied-statuses-and-support-recheck-live.js"] =
    f["test-736-hilde-applied-statuses-and-support-recheck-live.js"].replace('ck("S3 5 类判定状态牌', 'void 0; ck("X3'); },
  noS10: f => { f["test-736-hilde-applied-statuses-and-support-recheck-live.js"] =
    f["test-736-hilde-applied-statuses-and-support-recheck-live.js"].replace('ck("S10 「被放入多个每种」', 'void 0; ck("X10'); },
  noS11: f => { f["test-736-hilde-applied-statuses-and-support-recheck-live.js"] =
    f["test-736-hilde-applied-statuses-and-support-recheck-live.js"].replace('ck("S11 735 支援竞态修复复查', 'void 0; ck("X11'); },
  noCatalog: f => { f["qa-test-catalog.js"] = f["qa-test-catalog.js"].replace(
    '"test-736-hilde-applied-statuses-and-support-recheck-live.js",', '"test-736-x-live.js",'); },
  noCheckCatalog: f => { f["qa-test-catalog.js"] = f["qa-test-catalog.js"].replace(
    '"check-736-applied-statuses-and-support-recheck.js",', '"check-736-x.js",'); },
  noTimeout: f => { f["qa-test-catalog.js"] = f["qa-test-catalog.js"].replace(
    '"test-736-hilde-applied-statuses-and-support-recheck-live.js": 1200,', '"test-736-x-live.js": 1200,'); },
  noDiary: f => { f["diary"] = f["diary"].replace("## §736 希尔德被放入", "## §735 补记"); },
  diagLeft: f => { f["diagList"] = "_diag_736_probe.js"; },
};
const EXPECTED = {
  noCanReceive: ["A1"], noApply: ["A1"], noApplyResolve: ["A1"],
  no735HandSkip: ["A1"], no735SkipPrompt: ["A1"],
  noS3: ["A2"], noS10: ["A2"], noS11: ["A2"],
  noCatalog: ["A3"], noCheckCatalog: ["A3"], noTimeout: ["A3"],
  noDiary: ["A3"], diagLeft: ["A3"],
};
if (R) { if (!INJECTS[R]) throw new Error("未知 REVERT=" + R); INJECTS[R](F); }
const has = (s, x) => s.includes(x);
let pass = 0; const red = [];
const check = (name, ok, detail) => {
  const id = name.slice(0, name.indexOf(" ")).trim();
  if (ok) pass++; else red.push(id);
  console.log(`${ok ? "✅" : "❌"} ${name}` + (!ok && detail ? `  ← ${JSON.stringify(detail).slice(0, 240)}` : ""));
};
const S = f => F[f] || "";
const T = S("test-736-hilde-applied-statuses-and-support-recheck-live.js");
check("A1 真实施加链与同类不叠加单一真相源、735 两处支援竞态修复均在位",
  has(S("battle-status-card-registry.js"), "return !isStatus(card) || !has(unit, card);")
  && has(S("battle-status-card-storage.js"), "不能再次获得同类状态牌")
  && has(S("battle-status-cards.js"), "return add(state, target, status, `${actor.name} 使用${sourceCard.name}，`);")
  && has(S("battle-combat-card-effects.js"), "window.BattleStatusCards?.apply?.(state, actor, target, card);")
  && has(S("battle-action-hand-bindings.js"), "{ skipBattleEffectsIdle: true }")
  && has(S("battle-action-prompt-bindings.js"), "{ skipBattleEffectsIdle: true }"),
  { canReceive: has(S("battle-status-card-registry.js"), "return !isStatus(card) || !has(unit, card);"),
    hand: has(S("battle-action-hand-bindings.js"), "{ skipBattleEffectsIdle: true }") });
check("A2 736 实机 14 例矩阵 + 每类 3 次施加 + S10 施加口径 + S11 支援 12 轮复查断言齐全",
  has(T, "for (const resist of [true, false]) for (const path of [\"改判\", \"不发动\"])")
  && has(T, "for (const k of ALL_STATUS) for (const path of [\"改判\", \"不发动\"])")
  && has(T, 'ck("S3 5 类判定状态牌')
  && has(T, "W.BattleStatusCards.apply(st, src, A,")
  && has(T, "tries: 3")
  && has(T, 'ck("S10 「被放入多个每种」')
  && has(T, 'ck("S11 735 支援竞态修复复查')
  && has(T, "for (let n = 0; n < 12; n++)")
  && has(T, 'ck("S12 含支援压力复查页在内全程零 JS 错误'),
  { apply: has(T, "W.BattleStatusCards.apply(st, src, A,"),
    s10: has(T, 'ck("S10 「被放入多个每种」'), s11: has(T, 'ck("S11 735 支援竞态修复复查') });
check("A3 catalog 登记两项与 timeout、开发日记 §736、AGENTS/英文契约回执、无 736 临时诊断残留",
  has(S("qa-test-catalog.js"), '"test-736-hilde-applied-statuses-and-support-recheck-live.js",')
  && has(S("qa-test-catalog.js"), '"check-736-applied-statuses-and-support-recheck.js",')
  && has(S("qa-test-catalog.js"), '"test-736-hilde-applied-statuses-and-support-recheck-live.js": 1200')
  && has(F.diary, "## §736 希尔德被放入")
  && has(F.agents, "736 希尔德")
  && has(F.settings, "736 hilde")
  && !F.diagList,
  { catalog: has(S("qa-test-catalog.js"), '"check-736-applied-statuses-and-support-recheck.js",'),
    diary: has(F.diary, "## §736 希尔德被放入"), diag: F.diagList });
console.log(`\n736 希尔德被放入状态牌 × 支援复查护栏  ${pass} / ${pass + red.length}` + (red.length ? `  RED=[${red.join(", ")}]` : ""));
if (R) {
  const want = EXPECTED[R];
  const ok = red.length === 1 && red[0] === want[0];
  console.log(ok ? "PRECISE_OK" : `PRECISE_FAIL want=[${want}]`);
  if (!ok) process.exitCode = 1;
} else if (red.length) process.exitCode = 1;
