// 709 护栏：用户报告 4 组 BUG 的修复挂点（回合开始链挂起暂停 / 命运邪眼收口续跑 /
// 判定动画预览态保护 / 落盘瞬态 / 装配顺序），支持 REVERT 注入精准打红。
const fs = require("fs"), path = require("path");
const ROOT = path.resolve(__dirname, "..");
const R = process.env.REVERT;
const F = {};
Object.entries({
  turnStart: "src/original/battle-turn-start.js",
  drawPhase: "src/original/battle-turn-start-draw-phase.js",
  promptRules: "src/original/battle-turn-start-prompt-rules.js",
  prompts: "src/original/battle-prepare-prompts.js",
  resume: "src/original/battle-prepare-resume.js",
  intercept: "src/original/emil-fate-eye-intercept.js",
  eyeResume: "src/original/emil-fate-eye-resume.js",
  eye: "src/original/emil-fate-eye.js",
  judgement: "src/original/battle-effect-handlers-judgement.js",
  compact: "src/original/store-compact.js",
  turnState: "src/original/battle-turn-state.js",
  bundles: "tools/publish-bundles.json",
  catalog: "tools/qa-test-catalog.js",
  diary: "docs/开发日记.md",
}).forEach(([k, v]) => F[k] = fs.readFileSync(path.join(ROOT, v), "utf8"));
const INJECTS = {
  noPhasePause: f => { f.turnStart = f.turnStart.replace("battle._fateEyePhaseResume = drawPhase.pause(state, unit, repeated);", "void repeated;"); },
  noPhaseProceed: f => { f.drawPhase = f.drawPhase.replace("if (!repeated && window.ChelseaDrawPhase?.queue?.(state, unit)) return;", "void repeated;"); },
  noPrepareResume: f => { f.prompts = f.prompts.replace("state.battle._fateEyePrepareResume = () => resumePrepare(state, unit, onStep, current);", "void resumePrepare;"); },
  noFlushPhase: f => { f.eyeResume = f.eyeResume.replace("function flushPhaseResume(state) {", "function flushPhaseResumeRemoved(state) {"); },
  noEyeFlush: f => { f.eye = f.eye.split("window.EmilFateEyeIntercept?.flushPhaseResume?.(state);").join("void state;"); },
  noPreviewGuard: f => { f.judgement = f.judgement.replace("const previewing = !!(state.battle?.fateEyePrompt && state.battle?.judgement?.fateEyePending);", "const previewing = false;"); },
  noCompactKeys: f => { f.compact = f.compact.replace('"_fateEyePhaseResume", "_fateEyePrepareResume",', ""); },
  noCleanupKeys: f => { f.turnState = f.turnState.replace("delete b._fateEyePhaseResume; delete b._fateEyePrepareResume;", ""); },
  noAssembly: f => { f.bundles = f.bundles.replace('    "battle-turn-start-draw-phase.js",\n', ""); },
  noCatalog: f => { f.catalog = f.catalog.replace('"test-709-reported-bugs-live.js",', '"test-709-x-live.js",'); },
  noCheckCatalog: f => { f.catalog = f.catalog.replace('"check-709-reported-bugs.js",', '"check-709-x.js",'); },
  noDiary: f => { f.diary = f.diary.replace("## §709 用户报告 BUG 修复", "## §708 补记"); },
};
const EXPECTED = {
  noPhasePause: ["A1"], noPhaseProceed: ["A4"], noPrepareResume: ["A2"],
  noFlushPhase: ["A2"], noEyeFlush: ["A2"], noPreviewGuard: ["A3"],
  noCompactKeys: ["A2"], noCleanupKeys: ["A2"], noAssembly: ["A1"],
  noCatalog: ["A5"], noCheckCatalog: ["A5"], noDiary: ["A5"],
};
if (R) { if (!INJECTS[R]) throw new Error("未知 REVERT=" + R); INJECTS[R](F); }
const has = (s, x) => s.includes(x);
let pass = 0; const red = [];
const check = (name, ok) => { if (ok) pass += 1; else red.push(name.slice(0, name.indexOf(" "))); };
const flow = JSON.parse(F.bundles)["battle-flow"];
const iDrawPhase = flow.indexOf("battle-turn-start-draw-phase.js");
const iPromptRules = flow.indexOf("battle-turn-start-prompt-rules.js");
const iResume = flow.indexOf("battle-prepare-resume.js");
check("A1 判定挂起暂停回合开始链：continueStartPhase 登记 phaseResume 闭包，拆分模块装配先于主文件",
  has(F.turnStart, "if (battle.fateEyePrompt) {")
  && has(F.turnStart, "battle._fateEyePhaseResume = drawPhase.pause(state, unit, repeated);")
  && has(F.turnStart, "drawPhase.proceed(state, unit, repeated);")
  && has(F.drawPhase, "window.BattleTurnStartDrawPhase =")
  && has(F.promptRules, "window.BattleTurnStartPromptRules =")
  && iDrawPhase >= 0 && iDrawPhase < flow.indexOf("battle-turn-start.js")
  && iPromptRules >= 0 && iPromptRules < flow.indexOf("battle-turn-start.js")
  && iResume >= 0 && iResume < flow.indexOf("battle-prepare-prompts.js"));
check("A2 命运邪眼收口统一驱动 phaseResume / prepareResume，落盘与回合清理同源登记",
  has(F.eyeResume, "function flushPhaseResume(state) {")
  && has(F.intercept, "flushPhaseResume, isReplacement")
  && has(F.intercept, "if (!b[d.EYE_PROMPT]) { b._fateEyePendingResumes = []; flushPhaseResume(state); }")
  && has(F.eyeResume, "delete b._fateEyePrepareResume;")
  && has(F.eye, "window.EmilFateEyeIntercept?.flushPhaseResume?.(state);")
  && has(F.prompts, "state.battle._fateEyePrepareResume = () => resumePrepare(state, unit, onStep, current);")
  && has(F.resume, "delete battleAtStart._fateEyePrepareResume;")
  && has(F.resume, "|| state.battle.locked || state.battle.fateEyePrompt")
  && has(F.compact, '"_fateEyePhaseResume", "_fateEyePrepareResume",')
  && has(F.turnState, "delete b._fateEyePhaseResume; delete b._fateEyePrepareResume;"));
check("A3 判定动画预览态保护：连续判定下一张挂起时判定动画不覆盖/不清除预览弹窗",
  has(F.judgement, "const previewing = !!(state.battle?.fateEyePrompt && state.battle?.judgement?.fateEyePending);")
  && has(F.judgement, "if (!previewing) state.battle.judgement = evt; renderStep();")
  && has(F.judgement, "if (state.battle?.judgement?.id === evt.id) state.battle.judgement = null;"));
check("A4 续跑后神影手摸牌询问仍可达，且 repeated 语义不变（不重复摸牌 / 不重复发动技能）",
  has(F.drawPhase, "if (!repeated && window.ChelseaDrawPhase?.queue?.(state, unit)) return;")
  && has(F.drawPhase, "else if (!repeated) draw(unit, turnDrawCount(unit), battle);")
  && has(F.drawPhase, "if (!repeated) window.NoaSideEffectSkills?.beginPlayPhase?.(state, unit);")
  && has(F.resume, "if (unit.skipPlayPhase) {")
  && has(F.resume, "await advanceToInput(state, onStep, current);"));
check("A5 709 实机 / 护栏登记 catalog 与开发日记 §709",
  has(F.catalog, '"test-709-reported-bugs-live.js",')
  && has(F.catalog, '"check-709-reported-bugs.js",')
  && has(F.diary, "## §709 用户报告 BUG 修复"));
console.log(`709 用户报告 BUG 护栏  ${pass} / 5`);
if (R) {
  const own = red.filter(x => (EXPECTED[R] || []).includes(x)).length;
  const other = red.filter(x => !(EXPECTED[R] || []).includes(x));
  console.log(`REVERT=${R} ${own >= 1 && !other.length ? "PRECISE_OK" : "IMPRECISE"} own=${own} other=${other.join(",")}`);
} else console.log(`RED=${JSON.stringify(red)}`);
