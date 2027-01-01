// 737 护栏：类似卡牌挂起态竞态普查静态清点 + 实机矩阵 + REVERT 精准打红。
const fs = require("fs"), path = require("path");
const ROOT = path.resolve(__dirname, "..");
const R = process.env.REVERT;
const F = {};
const SRC = path.join(ROOT, "src", "original");
for (const fn of fs.readdirSync(SRC).filter(x => x.endsWith(".js")))
  F[fn] = fs.readFileSync(path.join(SRC, fn), "utf8");
for (const fn of ["test-737-hang-card-idle-race-audit-live.js", "qa-test-catalog.js"])
  F[fn] = fs.readFileSync(path.join(ROOT, "tools", fn), "utf8");
F["diary"] = fs.readFileSync(path.join(ROOT, "docs", "开发日记.md"), "utf8");
F["agents"] = fs.readFileSync(path.join(ROOT, ".ohmyagent", "AGENTS.md"), "utf8");
F["settings"] = fs.readFileSync(path.join(ROOT, "docs", "original", "game-settings.md"), "utf8");
F["diagList"] = fs.readdirSync(path.join(ROOT, "tools"))
  .filter(x => /^_diag_737/.test(x)).join(",");
const INJECTS = {
  noCardDefault: f => { f["battle-action-hand-visibility.js"] = f["battle-action-hand-visibility.js"].replace(
    "      skipBattleEffectsIdle: true,\n", ""); },
  noPromptDefault: f => { f["battle-action-prompt-bindings.js"] = f["battle-action-prompt-bindings.js"].replace(
    "      skipBattleEffectsIdle: true,\n", ""); },
  noCardIdleOptions: f => { f["battle-action-hand-visibility.js"] = f["battle-action-hand-visibility.js"].replace(
    "      ...idleOptions,\n", ""); },
  noPromptIdleOptions: f => { f["battle-action-prompt-bindings.js"] = f["battle-action-prompt-bindings.js"].replace(
    "      ...idleOptions,\n", ""); },
  noResponsibilityMerge: f => { f["battle-action-hand-bindings.js"] = f["battle-action-hand-bindings.js"].replace(
    '"责任担当处理失败", "cadicisResponsibility", cardNode,', '"责任担当处理失败", "wrongKey", cardNode,'); },
  no735HandSkip: f => { f["battle-action-hand-bindings.js"] = f["battle-action-hand-bindings.js"].replace(
    "        { skipBattleEffectsIdle: true },\n", ""); },
  no735SkipPrompt: f => { f["battle-action-prompt-bindings.js"] = f["battle-action-prompt-bindings.js"].replace(
    "        { skipBattleEffectsIdle: true },\n", ""); },
  no728TargetSkip: f => { f["battle-action-target-bindings.js"] = f["battle-action-target-bindings.js"].replace(
    "              skipBattleEffectsIdle: true,\n", ""); },
  noGuardOption: f => { f["battle-action-guard.js"] = f["battle-action-guard.js"].replace(
    "if (!options.skipBattleEffectsIdle) await window.BattleEffects?.whenIdle?.();",
    "await window.BattleEffects?.whenIdle?.();"); },
  noS2: f => { f["test-737-hang-card-idle-race-audit-live.js"] =
    f["test-737-hang-card-idle-race-audit-live.js"].replace('ck("S2 修复组', 'void 0; ck("X2'); },
  noS3: f => { f["test-737-hang-card-idle-race-audit-live.js"] =
    f["test-737-hang-card-idle-race-audit-live.js"].replace('ck("S3 对照+竞态', 'void 0; ck("X3'); },
  noS5: f => { f["test-737-hang-card-idle-race-audit-live.js"] =
    f["test-737-hang-card-idle-race-audit-live.js"].replace('ck("S5 运行时排队实参', 'void 0; ck("X5'); },
  noCatalog: f => { f["qa-test-catalog.js"] = f["qa-test-catalog.js"].replace(
    '"test-737-hang-card-idle-race-audit-live.js",', '"test-737-x-live.js",'); },
  noCheckCatalog: f => { f["qa-test-catalog.js"] = f["qa-test-catalog.js"].replace(
    '"check-737-hang-card-idle-race-audit.js",', '"check-737-x.js",'); },
  noTimeout: f => { f["qa-test-catalog.js"] = f["qa-test-catalog.js"].replace(
    '"test-737-hang-card-idle-race-audit-live.js": 600,', '"test-737-x-live.js": 600,'); },
  noDiary: f => { f["diary"] = f["diary"].replace("## §737 类似卡牌", "## §736 补记"); },
  diagLeft: f => { f["diagList"] = "_diag_737_probe.js"; },
};
const EXPECTED = {
  noCardDefault: ["A1"], noPromptDefault: ["A1"], noCardIdleOptions: ["A1"],
  noPromptIdleOptions: ["A1"], noResponsibilityMerge: ["A1"],
  no735HandSkip: ["A1"], no735SkipPrompt: ["A1"], no728TargetSkip: ["A1"],
  noGuardOption: ["A1"],
  noS2: ["A2"], noS3: ["A2"], noS5: ["A2"],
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
const V = S("battle-action-hand-visibility.js"), P = S("battle-action-prompt-bindings.js");
const H = S("battle-action-hand-bindings.js"), T = S("battle-action-target-bindings.js");
check("A1 挂起态排队两封装默认 skipBattleEffectsIdle 且可覆盖、责任担当并入封装、728/735 三处修复与守卫全在",
  has(V, "function queuePromptCard(label, key, cardNode, task, idleOptions = {})")
  && has(V, "      skipBattleEffectsIdle: true,\n      ...idleOptions,")
  && has(P, "function queuePrompt(event, label, key, task, idleOptions = {})")
  && has(P, "      skipBattleEffectsIdle: true,\n      ...idleOptions,")
  && has(H, '"责任担当处理失败", "cadicisResponsibility", cardNode,')
  && has(H, "{ skipBattleEffectsIdle: true }")
  && has(P, "{ skipBattleEffectsIdle: true }")
  && has(T, "skipBattleEffectsIdle: true,")
  && has(S("battle-action-guard.js"), "if (!options.skipBattleEffectsIdle) await window.BattleEffects?.whenIdle?.();"),
  { vis: has(V, "      skipBattleEffectsIdle: true,\n      ...idleOptions,"),
    prompt: has(P, "      skipBattleEffectsIdle: true,\n      ...idleOptions,"),
    responsibility: has(H, '"责任担当处理失败", "cadicisResponsibility", cardNode,'),
    target: has(T, "skipBattleEffectsIdle: true,") });
const L = S("test-737-hang-card-idle-race-audit-live.js");
check("A2 737 实机 8 类类似挂起态 × 3 组 24 轮矩阵、深拷贝快照、运行时 skip 实参记录与 S1~S6 断言齐全",
  ["次元转移", "半魅魔血", "新月之歌", "收获分享", "指挥官责任",
    "萌虎慰劳", "血之狂暴", "支援(735基准)"].every(x => has(L, `id: "${x}"`))
  && has(L, 'const MODES = ["修复组", "对照+竞态", "对照+无竞态"]')
  && has(L, "JSON.parse(JSON.stringify(c.prompt))")
  && has(L, "idleOpts.push({ label, skip:")
  && ['ck("S1 8 类类似挂起态', 'ck("S2 修复组', 'ck("S3 对照+竞态',
      'ck("S4 对照+无竞态', 'ck("S5 运行时排队实参', 'ck("S6 全程零 JS 错误']
    .every(x => has(L, x)),
  { modes: has(L, 'const MODES = ["修复组", "对照+竞态", "对照+无竞态"]'),
    snapshot: has(L, "JSON.parse(JSON.stringify(c.prompt))"), s3: has(L, 'ck("S3 对照+竞态') });
check("A3 catalog 登记两项与 timeout、开发日记 §737、AGENTS/英文契约回执、无 737 临时诊断残留",
  has(S("qa-test-catalog.js"), '"test-737-hang-card-idle-race-audit-live.js",')
  && has(S("qa-test-catalog.js"), '"check-737-hang-card-idle-race-audit.js",')
  && has(S("qa-test-catalog.js"), '"test-737-hang-card-idle-race-audit-live.js": 600')
  && has(F.diary, "## §737 类似卡牌")
  && has(F.agents, "737 类似卡牌")
  && has(F.settings, "737 hang-card")
  && !F.diagList,
  { catalog: has(S("qa-test-catalog.js"), '"check-737-hang-card-idle-race-audit.js",'),
    diary: has(F.diary, "## §737 类似卡牌"), diag: F.diagList });
console.log(`\n737 类似卡牌挂起态竞态普查护栏  ${pass} / ${pass + red.length}` + (red.length ? `  RED=[${red.join(", ")}]` : ""));
if (R) {
  const want = EXPECTED[R];
  const ok = red.length === 1 && red[0] === want[0];
  console.log(ok ? "PRECISE_OK" : `PRECISE_FAIL want=[${want}]`);
  if (!ok) process.exitCode = 1;
} else if (red.length) process.exitCode = 1;
