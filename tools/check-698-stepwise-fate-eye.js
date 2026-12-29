// 698 护栏：连续判定逐张弹窗 / 替换演出 / 前置不重复 / 落盘瞬态。
// 支持 REVERT 注入精准打红，按 101+48 矩阵同口径。
const fs = require("fs"), path = require("path");
const ROOT = path.resolve(__dirname, "..");
const R = process.env.REVERT;
const F = {};
const read = p => fs.readFileSync(path.join(ROOT, p), "utf8");
Object.entries({
  intercept: "src/original/emil-fate-eye-intercept.js",
  eye: "src/original/emil-fate-eye.js",
  chiyo: "src/original/enemy-kill-hooks.js",
  dance: "src/original/ruins-elite-prepare-skills.js",
  pakiki: "src/original/tenri-pakiki-combat.js",
  machine: "src/original/machine-factory-skills.js",
  devour: "src/original/underwater-train-prepare-skills.js",
  kasim: "src/original/demon-castle-kasim-skills.js",
  handlers: "src/original/battle-effect-handlers.js",
  handlersJudgement: "src/original/battle-effect-handlers-judgement.js",
  overlays: "src/original/ui-battle-overlays.js",
  css: "publish/battle-overlays.css",
  anim: "publish/animations.css",
  compact: "src/original/store-compact.js",
  catalog: "tools/qa-test-catalog.js",
}).forEach(([k, v]) => F[k] = read(v));
const INJECTS = {
  // 恢复「整链只问一次」→ A1 红
  passAll: f => { f.intercept = f.intercept.replace("b._fateEyePass = true;", "b._fateEyePassAll = true;"); },
  // 摘掉一次性通行证消费 → A1 红
  noPassConsume: f => { f.intercept = f.intercept.replace("if (b?._fateEyePass) delete b._fateEyePass;", ""); },
  // 摘掉事件替换标记 → A2 红
  noMark: f => { f.intercept = f.intercept.replace("e.fateEyeReplace = true;", ""); },
  // 摘掉飞入层渲染 → A2 红
  noFly: f => { f.overlays = f.overlays.replace("<div class=\"judge-replace-fly\">", "<div class=\"judge-replace-none\">"); },
  // 摘掉 handler 延迟标记 → A2 红
  noLateMark: f => { f.handlersJudgement = f.handlersJudgement.replace("if (window.EmilFateEyeIntercept?.isReplacement?.(state, evt.card)) evt.fateEyeReplace = true;", ""); },
  // 梦恢复整链重跑 → A3 红
  // 状态牌改判也应有替换演出
  noStatusFx: f => { f.eye = f.eye.replace("fateEyeReplace: replacing,", "fateEyeReplace: false,"); },
  noStep: f => { f.pakiki = f.pakiki.replace("const step = () => {", "const stepRemoved = () => {"); },
  // 落盘漏掉循环状态键 → A4 红
  noCompact: f => { f.compact = f.compact.replace('"_chiyoJudgeCtx", "_shadowDanceCtx",', ""); },
};
const EXPECTED = { passAll: ["A1"], noPassConsume: ["A1"], noMark: ["A2"],
  noFly: ["A2"], noLateMark: ["A2"], noStatusFx: ["A2"],
  noStep: ["A3"], noCompact: ["A4"] };
if (R) { if (!INJECTS[R]) throw new Error("未知 REVERT=" + R); INJECTS[R](F); }
const has = (s, x) => s.includes(x);
let pass = 0; const red = [];
const check = (name, ok) => { if (ok) pass += 1; else red.push(name.slice(0, name.indexOf(" "))); };
check("A1 逐张弹窗：无 passAll 压制、一次性 pass 由 guardDraw 消费、连续链 step 重入",
  !has(F.intercept, "b._fateEyePassAll = true") && has(F.intercept, "b._fateEyePass = true")
  && has(F.intercept, "if (b?._fateEyePass) delete b._fateEyePass;")
  && has(F.intercept, "if (!b[d.EYE_PROMPT]) drainPending(state)")
  && has(F.chiyo, "b._chiyoJudgeCtx") && has(F.chiyo, "step();  // 下一张判定：再次询问")
  && has(F.dance, "b._shadowDanceCtx") && has(F.dance, "step();  // 下一张判定：再次询问"));
check("A2 替换演出：事件标记 / 弹窗飞入层 / 三段 CSS 动画 / 延迟入队补标记",
  has(F.intercept, "e.fateEyeReplace = true;") && has(F.intercept, "e.replaceCard = forced;")
  && has(F.overlays, "judge-replace-fly") && has(F.overlays, "fate-eye-replace")
  && has(F.handlersJudgement, "evt.fateEyeReplace = true;")
  && has(F.eye, "fateEyeReplace: replacing") && has(F.eye, "index != null")
  && has(F.css, "fateEyeBackSwap") && has(F.css, "fateEyeReplaceFly")
  && has(F.css, "fateEyeReveal")
  && ["fateEyeBackSwap", "fateEyeReplaceFly", "fateEyeReveal"]
    .every(k => has(F.anim, "@keyframes " + k)));
check("A3 前置不重复：有副作用的判定链都拆成无前置 step 重入",
  ["pakiki", "machine", "devour", "kasim", "chiyo", "dance"]
    .every(k => has(F[k], "const step = () => {"))
  && !has(F.pakiki, "() => prepare(state, unit, damage)")
  && !has(F.machine, "() => afterDamage(state, actor, target, hpLoss, damage, damageCard)"));
check("A4 落盘瞬态：连续判定循环状态与 695/696/697 瞬态键同纪律",
  ["_chiyoJudgeCtx", "_shadowDanceCtx", "_fateEyePendingResumes",
    "_fateEyeReplacementUids", "fateEyePrompt"].every(k => has(F.compact, '"' + k + '"'))
  && has(F.compact, "if (eyePrompt || hadChelseaPrompt) battle.locked = false;"));
check("A5 698 专项实机与护栏登记 QA catalog",
  has(F.catalog, "test-698-stepwise-fate-eye-live.js")
  && has(F.catalog, "check-698-stepwise-fate-eye.js"));
const want = R && EXPECTED[R];
if (R) {
  const ok = want && red.length === want.length && want.every((x, i) => red[i] === x);
  console.log(ok ? "PRECISE_OK" : `PRECISE_FAIL want=[${want}] got=[${red}]`);
  if (!ok) process.exit(1);
} else {
  console.log(`698 逐张弹窗 / 替换演出 / 副作用护栏  ${pass} / 5`);
  if (red.length) { console.log("RED=" + red.join()); process.exit(1); }
}
