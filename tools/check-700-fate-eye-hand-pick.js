// 700 护栏：命运邪眼「手牌区选已有卡牌」而非遮罩弹窗 / 全判定类状态牌覆盖 /
// 挂起态清单与退出解锁。支持 REVERT 注入精准打红。
const fs = require("fs"), path = require("path");
const ROOT = path.resolve(__dirname, "..");
const R = process.env.REVERT;
const F = {};
const read = p => fs.readFileSync(path.join(ROOT, p), "utf8");
Object.entries({
  eyeUi: "src/original/emil-fate-eye-ui.js",
  overlays: "src/original/ui-battle-overlays.js",
  controls: "src/original/ui-hand-controls.js",
  handState: "src/original/ui-hand-state.js",
  handView: "src/original/ui-hand-view.js",
  bindings: "src/original/battle-action-hand-bindings.js",
  fatePick: "src/original/battle-action-fate-eye-pick.js",
  bundles: "tools/publish-bundles.json",
  relations: "tools/validate-relations.js",
  visibility: "src/original/battle-action-hand-visibility.js",
  scene: "src/original/ui-battle-scene.js",
  eye: "src/original/emil-fate-eye.js",
  appBindings: "src/original/app-battle-bindings.js",
  triggers: "src/original/battle-status-card-triggers.js",
  registry: "src/original/battle-status-card-registry.js",
  turnState: "src/original/battle-turn-state.js",
  compact: "src/original/store-compact.js",
  checkpoint: "src/original/battle-save-checkpoint-validation.js",
  recovery: "src/original/app-runtime-recovery.js",
  catalog: "tools/qa-test-catalog.js",
  diary: "docs/开发日记.md",
  html: "publish/index.html",
  pkg: "electron-entry/package.json",
}).forEach(([k, v]) => F[k] = read(v));
const INJECTS = {
  // 恢复遮罩弹窗 → A1 红
  noOverlayEmpty: f => { f.eyeUi = f.eyeUi.replace('function prompt() { return ""; }', 'function prompt() { return "<div class=\\"manual-dodge-overlay\\"></div>"; }'); },
  noControls: f => { f.controls = f.controls.replace("if (modes.fateEye) {", "if (false) {"); },
  noHandMode: f => { f.handState = f.handState.replace("      fateEye: battle.fateEyePrompt?.emilUid === actor.uid,\n", ""); },
  noPickable: f => { f.handView = f.handView.replace('fateEyePickable ? "fate-eye-pickable" : ""', '""'); },
  // 摘掉手牌点击分流 / owner / 场景放行 / 换算 → A2 红
  noBinding: f => { f.bindings = f.bindings.replace("if (battle?.fateEyePrompt) {", "if (false) {"); },
  noPickFromHand: f => { f.fatePick = f.fatePick.replace("window.EmilFateEye?.pickFromHand?.(actionState, index);", "void index;"); },
  noSplitAssembly: f => { f.bundles = f.bundles.replace('    "battle-action-fate-eye-pick.js",\n', ""); },
  noOwner: f => { f.visibility = f.visibility.replace("      || battle?.fateEyePrompt?.emilUid\n", ""); },
  noSharing: f => { f.scene = f.scene.replace("      || !!battle.fateEyePrompt;", "      || false;"); },
  noConvert: f => { f.eye = f.eye.replace("function pickFromHand(state, rawIndex) {", "function pickFromHandRemoved(state, rawIndex) {"); },
  noSkip: f => { f.appBindings = f.appBindings.replace('document.querySelector("[data-fate-eye-skip]")', 'document.querySelector("[data-fate-eye-skip-x]")'); },
  // 状态牌白名单 / 判据 → A3 红
  noStatusKeys: f => { f.triggers = f.triggers.replace('["stun", "seal", "paralysis", "confusion", "freeze"].includes(key)', '["stun", "seal"].includes(key)'); },
  noJudgeOf: f => { f.triggers = f.triggers.replace("function judgeOfKey(key) {", "function judgeOfKeyRemoved(key) {"); },
  // 挂起态清理 / 落盘 → A4 红
  noTurnUnlock: f => { f.turnState = f.turnState.replace(" || hadFateEye)", ")"); },
  noCompact: f => { f.compact = f.compact.replace('"fateEyePrompt", "mannyArmoryPicker"', '"mannyArmoryPicker"'); },
  noCheckpoint: f => { f.checkpoint = f.checkpoint.replace('"fateEyePrompt", "mannyArmoryPicker"', '"mannyArmoryPicker"'); },
  noRecovery: f => { f.recovery = f.recovery.replace('"chelseaPhantomChoice", "fateEyePrompt"', '"chelseaPhantomChoice"'); },
  // 登记 → A5 红
  noCatalog: f => { f.catalog = f.catalog.replace('"test-700-fate-eye-hand-pick-live.js",', '"test-700-x-live.js",'); },
  noCheckCatalog: f => { f.catalog = f.catalog.replace('"check-700-fate-eye-hand-pick.js",', '"check-700-x.js",'); },
  noDiary: f => { f.diary = f.diary.replace("## §700 命运邪眼改判改走手牌区选已有卡牌", "## §699 补记"); },
};
const EXPECTED = {
  noOverlayEmpty: ["A1"], noControls: ["A1"], noHandMode: ["A1"], noPickable: ["A1"],
  noBinding: ["A2"], noPickFromHand: ["A2"], noSplitAssembly: ["A2"], noOwner: ["A2"], noSharing: ["A2"],
  noConvert: ["A2"], noSkip: ["A2"],
  noStatusKeys: ["A3"], noJudgeOf: ["A3"],
  noTurnUnlock: ["A4"], noCompact: ["A4"], noCheckpoint: ["A4"], noRecovery: ["A4"],
  noCatalog: ["A5"], noCheckCatalog: ["A5"], noDiary: ["A5"],
};
if (R) { if (!INJECTS[R]) throw new Error("未知 REVERT=" + R); INJECTS[R](F); }
const has = (s, x) => s.includes(x);
let pass = 0; const red = [];
const check = (name, ok) => { if (ok) pass += 1; else red.push(name.slice(0, name.indexOf(" "))); };
check("A1 无遮罩弹窗：overlay 链显式空实现；手牌区提示条 / 模式 / 可点标记 / 相位标签同源",
  has(F.eyeUi, 'function prompt() { return ""; }') && !has(F.eyeUi, "manual-dodge-overlay")
  && has(F.overlays, "EmilFateEyeUI?.prompt")
  && has(F.controls, "if (modes.fateEye) {") && has(F.controls, "data-fate-eye-skip")
  && has(F.handState, "fateEye: battle.fateEyePrompt?.emilUid === actor.uid")
  && has(F.handState, "|| modes.fateEye") && has(F.handState, "battle.fateEyePrompt?.emilUid")
  && has(F.handView, "fate-eye-pickable") && has(F.handView, "!modes.fateEye")
  && has(F.handView, 'if (modes.fateEye) return "命运邪眼"'));
check("A2 手牌区点击链：locked 早退前分流 / pickFromHand 原始下标换算 / owner / hand-sharing / 不发动",
  has(F.bindings, "if (battle?.fateEyePrompt) {")
  && has(F.bindings, "window.BattleActionFateEyePick?.handle?.(state, index, cardNode, render, persist)")
  && has(F.fatePick, "window.EmilFateEye?.pickFromHand?.(actionState, index);")
  && has(F.bundles, '"battle-action-fate-eye-pick.js"')
  && has(F.relations, '"battle-action-fate-eye-pick.js"')
  && has(F.bindings, "|| battle?.fateEyePrompt")
  && has(F.eye, "function pickFromHand(state, rawIndex)")
  && has(F.eye, "c.visible(emil).indexOf(card)")
  && has(F.visibility, "|| battle?.fateEyePrompt?.emilUid")
  && has(F.scene, "|| !!battle.fateEyePrompt;")
  && has(F.appBindings, 'document.querySelector("[data-fate-eye-skip]")')
  && !has(F.appBindings, "data-fate-eye-pick"));
check("A3 全部判定类状态牌：5 类白名单与注册表同源、判据单一真相源、生效前 offer",
  has(F.triggers, '["stun", "seal", "paralysis", "confusion", "freeze"].includes(key)')
  && has(F.triggers, "function judgeOfKey(key)")
  && has(F.triggers, "window.EmilFateEye?.offer?.(state, unit, status, key)")
  && has(F.triggers, "drawJudge(state, unit, status.name, judgeOfKey(key)")
  && ["stun:", "seal:", "paralysis:", "confusion:", "freeze:"].every(k => has(F.registry, k))
  && has(F.registry, "landmine:") && has(F.registry, "slime:") && has(F.registry, "poop:"));
check("A4 挂起态：回合流转释放 locked、压缩/检查点/报错恢复三张清单同源",
  has(F.turnState, "const hadFateEye = !!b.fateEyePrompt;")
  && has(F.turnState, "|| hadFateEye)")
  && has(F.compact, '"fateEyePrompt"') && has(F.compact, "if (eyePrompt || hadChelseaPrompt) battle.locked = false;")
  && has(F.checkpoint, '"fateEyePrompt"') && has(F.recovery, '"fateEyePrompt"'));
check("A5 700 实机与护栏登记 catalog / 开发日记 §700 / 版本戳 html 与 electron 同源",
  has(F.catalog, "test-700-fate-eye-hand-pick-live.js")
  && has(F.catalog, "check-700-fate-eye-hand-pick.js")
  && has(F.diary, "## §700 命运邪眼改判改走手牌区选已有卡牌")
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
  console.log(`700 手牌区选牌 / 全判定状态牌护栏  ${pass} / 5`);
  if (red.length) { console.log("RED=" + red.join()); process.exit(1); }
}
