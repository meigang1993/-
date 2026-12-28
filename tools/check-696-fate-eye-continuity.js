// 696 命运邪眼「断续」修复护栏：挂起期判定排队 / 改判后补跑 / 放弃改判也补跑 /
// 队列不落盘 / 判定弹窗与玩家选牌口径。支持 REVERT 注入精准打红。
const fs = require("fs"), path = require("path");
const ROOT = path.resolve(__dirname, "..");
const R = process.env.REVERT;
const F = {};
const read = p => fs.readFileSync(path.join(ROOT, p), "utf8");
Object.entries({
  intercept: "src/original/emil-fate-eye-intercept.js",
  eye: "src/original/emil-fate-eye.js",
  compact: "src/original/store-compact.js",
  overlays: "src/original/ui-battle-overlays.js",
  eyeUi: "src/original/emil-fate-eye-ui.js",
  controls: "src/original/ui-hand-controls.js",
  bindings: "src/original/battle-action-hand-bindings.js",
  handView: "src/original/ui-hand-view.js",
  handState: "src/original/ui-hand-state.js",
  css: "publish/battle-overlays.css",
}).forEach(([k, v]) => F[k] = read(v));
const INJECTS = {
  noQueue: f => { f.intercept = f.intercept.replace("(b._fateEyePendingResumes ||= []).push(resume);", "void resume;"); },
  // 698：flushPending 改为 drainPending 别名，cancel 改走 settle。
  noFlush: f => { f.intercept = f.intercept.replace("const flushPending = drainPending;", "const flushPendingRemoved = drainPending;"); },
  noCancelFlush: f => { f.eye = f.eye.replace("window.EmilFateEyeIntercept?.settle?.(state, p, null)", ""); },
  noCompactQueue: f => { f.compact = f.compact.replace('"_fateEyePendingResumes",', ""); },
};
const EXPECTED = { noQueue: ["A1"], noFlush: ["A2"], noCancelFlush: ["A3"], noCompactQueue: ["A4"] };
if (R) { if (!INJECTS[R]) throw new Error("未知 REVERT=" + R); INJECTS[R](F); }
const has = (s, x) => s.includes(x);
let pass = 0; const red = [];
const check = (name, ok) => { if (ok) pass += 1; else red.push(name.slice(0, name.indexOf(" "))); };
check("A1 已有改判挂起时不揭牌，判定链 resume 排入 _fateEyePendingResumes",
  has(F.intercept, 'if (b?.[d.EYE_PROMPT])') && has(F.intercept, "(b._fateEyePendingResumes ||= []).push(resume);")
  && has(F.intercept, "return null;"));
check("A2 settle 改判结算后 drainPending 逐条补跑；698 不再压制整链、用一次性 pass 防本次重问",
  has(F.intercept, "function drainPending(") && has(F.intercept, "drainPending(state)")
  && has(F.intercept, "const flushPending = drainPending;")
  && has(F.intercept, "b._fateEyePass = true")
  && !has(F.intercept, "b._fateEyePassAll = true"));
check("A3 cancel 对 chain 挂起等价「不发动」继续本张判定，status 分支仍补跑排队链",
  has(F.eye, "p.kind === \"chain\"")
  && has(F.eye, "window.EmilFateEyeIntercept?.settle?.(state, p, null)")
  && has(F.eye, "window.EmilFateEyeIntercept?.flushPending?.(state);"));
check("A4 排队链（函数引用）登记为落盘瞬态键，与 fateEyePrompt 同纪律",
  has(F.compact, '"_fateEyePendingResumes"') && has(F.compact, '"fateEyePrompt"'));
check("A5 判定牌弹窗只在 battle.judgement 存在时渲染；700 命运邪眼改判走手牌区选已有卡牌而非遮罩弹窗",
  has(F.overlays, "if (!battle.judgement) return") && has(F.overlays, "EmilFateEyeUI?.prompt")
  && !has(F.eyeUi, "manual-dodge-overlay") && has(F.eyeUi, 'function prompt() { return ""; }')
  && has(F.controls, "modes.fateEye") && has(F.controls, "data-fate-eye-skip")
  && has(F.bindings, "battle?.fateEyePrompt") && has(F.bindings, "BattleActionFateEyePick")
  && has(F.handView, "fate-eye-pickable") && has(F.handView, "!modes.fateEye")
  && has(F.handState, "fateEye: battle.fateEyePrompt?.emilUid === actor.uid")
  && has(F.css, ".judgement-popup"));
const want = R && EXPECTED[R];
if (R) {
  const ok = want && red.length === want.length && want.every((x, i) => red[i] === x);
  console.log(ok ? "PRECISE_OK" : `PRECISE_FAIL want=[${want}] got=[${red}]`);
  if (!ok) process.exit(1);
} else {
  console.log(`696 命运邪眼断续 / 弹窗护栏  ${pass} / 5`);
  if (red.length) { console.log("RED=" + red.join()); process.exit(1); }
}
