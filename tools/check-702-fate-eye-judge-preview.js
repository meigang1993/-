// 702 护栏：命运邪眼挂起时判定牌弹窗必须翻开原判定牌供玩家确认（展示≠生效）。
// 支持 REVERT 注入精准打红，按 695/700/701 矩阵同口径。
const fs = require("fs"), path = require("path");
const ROOT = path.resolve(__dirname, "..");
const R = process.env.REVERT;
const F = {};
const read = p => fs.readFileSync(path.join(ROOT, p), "utf8");
Object.entries({
  intercept: "src/original/emil-fate-eye-intercept.js",
  // 719 安全拆分：判定牌预览态三函数搬到独立模块，护栏断言与 REVERT 同步。
  preview: "src/original/emil-fate-eye-preview.js",
  eye: "src/original/emil-fate-eye.js",
  triggers: "src/original/battle-status-card-triggers.js",
  overlays: "src/original/ui-battle-overlays.js",
  controls: "src/original/ui-hand-controls.js",
  scene: "src/original/ui-battle-scene.js",
  compact: "src/original/store-compact.js",
  css: "publish/battle-overlays.css",
  catalog: "tools/qa-test-catalog.js",
  diary: "docs/开发日记.md",
  html: "publish/index.html",
  pkg: "electron-entry/package.json",
}).forEach(([k, v]) => F[k] = read(v));
const INJECTS = {
  noPreview: f => { f.preview = f.preview.replace("function previewCard(", "function previewCardRemoved("); },
  noPreviewCall: f => { f.intercept = f.intercept.replace("    previewCard(state, unit, skill);", "    void skill;"); },
  noOfferPreview: f => { f.eye = f.eye.replace("window.EmilFateEyeIntercept?.previewCard?.(state, unit, status.name);", "void status;"); },
  noPendingLabel: f => { f.overlays = f.overlays.replace('const outcome = pending ? "<span>待命运邪眼确认</span>"', 'const outcome = pending ? ""'); },
  noPendingClass: f => { f.overlays = f.overlays.replace('${pending ? " fate-eye-pending" : ""}', '""'); },
  noTipCard: f => { f.controls = f.controls.replace('? `当前判定牌 ${U.esc(j.suit || "")}${U.esc(j.name || "")}，` : ""', '? "" : ""'); },
  noCss: f => { f.css = f.css.replace(".judgement-popup.fate-eye-pending b span", ".judgement-popup.fate-eye-pending-x b span"); },
  noPeek: f => { f.preview = f.preview.replace("const card = unit.deck?.[unit.deck.length - 1]", "const card = unit.deck?.pop()"); },
  noDismiss: f => { f.intercept = f.intercept.replace("    dismissPreview(state);\n    if (chosen) {", "    if (chosen) {"); },
  noPickDismiss: f => { f.eye = f.eye.replace("    window.EmilFateEyeIntercept?.dismissPreview?.(state);\n    const success = judgeOf", "    const success = judgeOf"); },
  noCancelDismiss: f => { f.eye = f.eye.replace("    window.EmilFateEyeIntercept?.dismissPreview?.(state);\n    // 696", "    // 696"); },
  noOriginalPop: f => { f.intercept = f.intercept.replace(/      const original = unit\.deck\?\.pop\(\);[\s\S]{0,300}?skipAfterHandLost: true \}\);/, "      void forced;"); },
  noCompactClear: f => { f.compact = f.compact.replace("if (eyePrompt && battle.judgement?.fateEyePending) battle.judgement = null;", "void eyePrompt;"); },
  noHeadshotGuard: f => { f.scene = f.scene.replace("    const headshotPending = !battle.judgement?.fateEyePending\n      && ", "    const headshotPending = "); },
  noCatalog: f => { f.catalog = f.catalog.replace('"test-702-fate-eye-judge-preview-live.js",', '"test-702-x-live.js",'); },
  noCheckCatalog: f => { f.catalog = f.catalog.replace('"check-702-fate-eye-judge-preview.js",', '"check-702-x.js",'); },
  noDiary: f => { f.diary = f.diary.replace("## §702 判定牌预览", "## §701 补记"); },
};
const EXPECTED = {
  noPreview: ["A1"], noPreviewCall: ["A1"], noOfferPreview: ["A1"],
  noPendingLabel: ["A1"], noPendingClass: ["A1"], noTipCard: ["A1"], noCss: ["A1"],
  noPeek: ["A2"], noDismiss: ["A3"], noPickDismiss: ["A3"], noCancelDismiss: ["A3"],
  noOriginalPop: ["A2"], noCompactClear: ["A4"], noHeadshotGuard: ["A4"],
  noCatalog: ["A5"], noCheckCatalog: ["A5"], noDiary: ["A5"],
};
if (R) { if (!INJECTS[R]) throw new Error("未知 REVERT=" + R); INJECTS[R](F); }
const has = (s, x) => s.includes(x);
let pass = 0; const red = [];
const check = (name, ok) => { if (ok) pass += 1; else red.push(name.slice(0, name.indexOf(" "))); };
check("A1 判定牌弹窗预览：拦截层提供 preview / UI 标「待命运邪眼确认」/ 提示条点名判定牌 / CSS 标签",
  has(F.preview, "function previewCard(") && has(F.preview, "fateEyePending: true")
  && has(F.intercept, "    previewCard(state, unit, skill);")
  && has(F.eye, "previewCard?.(state, unit, status.name)")
  && has(F.overlays, 'const pending = !!result.fateEyePending')
  && has(F.overlays, '"<span>待命运邪眼确认</span>"')
  && has(F.overlays, 'fate-eye-pending')
  && has(F.controls, "当前判定牌 ")
  && has(F.css, ".judgement-popup.fate-eye-pending b span"));
check("A2 展示≠生效：预览只 peek 牌堆顶不 pop、无判定事件 / success 结算；改判时原牌恰好取下一次归堆",
  has(F.preview, "const card = unit.deck?.[unit.deck.length - 1]")
  && !/previewCard[\s\S]{0,500}animQueue\?\.push/.test(F.preview)
  && has(F.intercept, "if (forced) {")
  && has(F.intercept, "const original = unit.deck?.pop();")
  && has(F.intercept, "if (original && !original._pendingDraw) window.BattleCards?.put?.(b, unit, original,")
  && has(F.intercept, '"discard", { skipAnim: true, skipAfterHandLost: true });')
  && has(F.triggers, "const card = forced || unit.deck.pop()")
  && has(F.triggers, "const success = successOf(card);"));
check("A3 status/chain 两分支同源：挂起时预览、pick/settle/cancel 解除挂起时撤预览",
  has(F.preview, "function dismissPreview(")
  && has(F.preview, "b?.judgement?.fateEyePending")
  && has(F.intercept, "    dismissPreview(state);")
  // status 分支的 pick 与 cancel 各自都要撤预览（两处），缺一不可。
  && (F.eye.match(/window\.EmilFateEyeIntercept\?\.dismissPreview\?\.\(state\)/g) || []).length === 2
  && has(F.eye, 'p.kind === "chain"'));
check("A4 挂起态清理：落盘撤预览并释放 locked、预览态不触发 headshot-pending 背景放行",
  has(F.compact, "if (eyePrompt || hadChelseaPrompt) battle.locked = false;")
  && has(F.compact, "if (eyePrompt && battle.judgement?.fateEyePending) battle.judgement = null;")
  && has(F.scene, "const headshotPending = !battle.judgement?.fateEyePending"));
check("A5 702 实机与护栏登记 catalog / 开发日记 §702 / 版本戳 html 与 electron 同源",
  has(F.catalog, "test-702-fate-eye-judge-preview-live.js")
  && has(F.catalog, "check-702-fate-eye-judge-preview.js")
  && has(F.diary, "## §702 判定牌预览")
  && (() => {
    const h = (F.html.match(/20260915-(\d+)/) || [])[1] || "";
    const p = (F.pkg.match(/"version": "26\.0915\.(\d+)"/) || [])[1] || "";
    return !!h && h === p;
  })());
const want = R && EXPECTED[R];
if (R) {
  const ok = want && red.length === want.length && want.every((x, i) => red[i] === x);
  console.log(ok ? "PRECISE_OK" : `PRECISE_FAIL want=[${want}] got=[${red}]`);
  if (!ok) process.exit(1);
} else {
  console.log(`702 判定牌预览挂起可确认护栏  ${pass} / 5`);
  if (red.length) { console.log("RED=" + red.join()); process.exit(1); }
}
