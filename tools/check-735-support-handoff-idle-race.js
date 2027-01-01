// 735 护栏：支援挂起态「选牌 / 不交」竞态修复静态清点 + 实机矩阵 + REVERT 精准打红。
const fs = require("fs"), path = require("path");
const ROOT = path.resolve(__dirname, "..");
const R = process.env.REVERT;
const F = {};
const SRC = path.join(ROOT, "src", "original");
for (const fn of fs.readdirSync(SRC).filter(x => x.endsWith(".js")))
  F[fn] = fs.readFileSync(path.join(SRC, fn), "utf8");
for (const fn of ["test-735-support-handoff-idle-race-live.js", "qa-test-catalog.js"])
  F[fn] = fs.readFileSync(path.join(ROOT, "tools", fn), "utf8");
F["diary"] = fs.readFileSync(path.join(ROOT, "docs", "开发日记.md"), "utf8");
F["agents"] = fs.readFileSync(path.join(ROOT, ".ohmyagent", "AGENTS.md"), "utf8");
F["settings"] = fs.readFileSync(path.join(ROOT, "docs", "original", "game-settings.md"), "utf8");
F["diagList"] = fs.readdirSync(path.join(ROOT, "tools"))
  .filter(x => /^_diag_735/.test(x)).join(",");
const INJECTS = {
  noCardIdleOptions: f => { f["battle-action-hand-visibility.js"] = f["battle-action-hand-visibility.js"].replace(
    "function queuePromptCard(label, key, cardNode, task, idleOptions = {})", "function queuePromptCard(label, key, cardNode, task)");
    f["battle-action-hand-visibility.js"] = f["battle-action-hand-visibility.js"].replace("      ...idleOptions,\n", ""); },
  noCardSkip: f => { f["battle-action-hand-bindings.js"] = f["battle-action-hand-bindings.js"].replace(
    "        { skipBattleEffectsIdle: true },\n", ""); },
  noPromptIdleOptions: f => { f["battle-action-prompt-bindings.js"] = f["battle-action-prompt-bindings.js"].replace(
    "function queuePrompt(event, label, key, task, idleOptions = {})", "function queuePrompt(event, label, key, task)");
    f["battle-action-prompt-bindings.js"] = f["battle-action-prompt-bindings.js"].replace("      ...idleOptions,\n", ""); },
  noSkipPrompt: f => { f["battle-action-prompt-bindings.js"] = f["battle-action-prompt-bindings.js"].replace(
    "        { skipBattleEffectsIdle: true },\n", ""); },
  no728TargetSkip: f => { f["battle-action-target-bindings.js"] = f["battle-action-target-bindings.js"].replace(
    "              skipBattleEffectsIdle: true,\n", ""); },
  noS2: f => { f["test-735-support-handoff-idle-race-live.js"] =
    f["test-735-support-handoff-idle-race-live.js"].replace('ck("S2 修复组竞态', 'void 0; ck("X2'); },
  noS3: f => { f["test-735-support-handoff-idle-race-live.js"] =
    f["test-735-support-handoff-idle-race-live.js"].replace('ck("S3 对照组', 'void 0; ck("X3'); },
  noS4: f => { f["test-735-support-handoff-idle-race-live.js"] =
    f["test-735-support-handoff-idle-race-live.js"].replace('ck("S4 无竞态基线', 'void 0; ck("X4'); },
  noCatalog: f => { f["qa-test-catalog.js"] = f["qa-test-catalog.js"].replace(
    '"test-735-support-handoff-idle-race-live.js",', '"test-735-x-live.js",'); },
  noCheckCatalog: f => { f["qa-test-catalog.js"] = f["qa-test-catalog.js"].replace(
    '"check-735-support-handoff-idle-race.js",', '"check-735-x.js",'); },
  noTimeout: f => { f["qa-test-catalog.js"] = f["qa-test-catalog.js"].replace(
    '"test-735-support-handoff-idle-race-live.js": 600,', '"test-735-x-live.js": 600,'); },
  noDiary: f => { f["diary"] = f["diary"].replace("## §735 支援挂起竞态", "## §734 补记"); },
  diagLeft: f => { f["diagList"] = "_diag_735_probe.js"; },
};
const EXPECTED = {
  noCardIdleOptions: ["A1"], noCardSkip: ["A1"],
  noPromptIdleOptions: ["A1"], noSkipPrompt: ["A1"], no728TargetSkip: ["A1"],
  noS2: ["A2"], noS3: ["A2"], noS4: ["A2"],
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
const H = S("battle-action-hand-bindings.js"), P = S("battle-action-prompt-bindings.js");
const V = S("battle-action-hand-visibility.js"), T = S("battle-action-target-bindings.js");
check("A1 支援挂起态两入口透传 skipBattleEffectsIdle、728 点目标修复未动、runWhenIdle 选项保留",
  has(V, "function queuePromptCard(label, key, cardNode, task, idleOptions = {})")
  && has(V, "...idleOptions")
  && has(H, "{ skipBattleEffectsIdle: true }")
  && has(P, "function queuePrompt(event, label, key, task, idleOptions = {})")
  && has(P, "...idleOptions")
  && has(P, '{ skipBattleEffectsIdle: true }')
  && has(T, "skipBattleEffectsIdle: true,")
  && has(S("battle-action-guard.js"), "if (!options.skipBattleEffectsIdle) await window.BattleEffects?.whenIdle?.();"),
  { vis: has(V, "...idleOptions"), hand: has(H, "{ skipBattleEffectsIdle: true }"),
    prompt: has(P, "...idleOptions"), target: has(T, "skipBattleEffectsIdle: true,") });
const L = S("test-735-support-handoff-idle-race-live.js");
check("A2 735 实机 7 例矩阵（3 入口 × 修复/对照 + 无竞态基线）与 S1~S5 断言齐全",
  has(L, 'for (const entry of ["选牌", "不交", "队友"])')
  && has(L, 'for (const revert of [false, true])')
  && has(L, 'cases.push({ id: "选牌/无竞态基线"')
  && has(L, "W.BattleEffects.whenIdle = () => new Promise(() => {})")
  && has(L, "/支援(选牌|交牌)失败/.test(label)")
  && ['ck("S1 7 例真实 DOM 链', 'ck("S2 修复组竞态', 'ck("S3 对照组',
      'ck("S4 无竞态基线', 'ck("S5 全程零 JS 错误'].every(x => has(L, x)),
  { s2: has(L, 'ck("S2 修复组竞态'), s3: has(L, 'ck("S3 对照组') });
check("A3 catalog 登记两项与 timeout、开发日记 §735、AGENTS/英文契约回执、无 735 临时诊断残留",
  has(S("qa-test-catalog.js"), '"test-735-support-handoff-idle-race-live.js",')
  && has(S("qa-test-catalog.js"), '"check-735-support-handoff-idle-race.js",')
  && has(S("qa-test-catalog.js"), '"test-735-support-handoff-idle-race-live.js": 600')
  && has(F.diary, "## §735 支援挂起竞态")
  && has(F.agents, "735 支援")
  && has(F.settings, "735 support")
  && !F.diagList,
  { catalog: has(S("qa-test-catalog.js"), '"check-735-support-handoff-idle-race.js",'),
    diary: has(F.diary, "## §735 支援挂起竞态"), diag: F.diagList });
console.log(`\n735 支援挂起竞态修复护栏  ${pass} / ${pass + red.length}` + (red.length ? `  RED=[${red.join(", ")}]` : ""));
if (R) {
  const want = EXPECTED[R];
  const ok = red.length === 1 && red[0] === want[0];
  console.log(ok ? "PRECISE_OK" : `PRECISE_FAIL want=[${want}]`);
  if (!ok) process.exitCode = 1;
} else if (red.length) process.exitCode = 1;
