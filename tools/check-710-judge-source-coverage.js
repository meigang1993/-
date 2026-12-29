// 710 护栏：判定弹窗「状态牌 / 技能」来源显示 + 全库判定类技能同类 BUG 修复挂点。
// 支持 REVERT 注入精准打红，按 101+48 矩阵同口径。
const fs = require("fs"), path = require("path");
const ROOT = path.resolve(__dirname, "..");
const R = process.env.REVERT;
const F = {};
Object.entries({
  source: "src/original/battle-judge-source.js",
  overlays: "src/original/ui-battle-overlays.js",
  judgementFx: "src/original/battle-effect-handlers-judgement.js",
  controls: "src/original/ui-hand-controls.js",
  turnInput: "src/original/battle-turn-input.js",
  turnFlow: "src/original/battle-turn-flow.js",
  battle: "src/original/battle.js",
  intercept: "src/original/emil-fate-eye-intercept.js",
  resume: "src/original/emil-fate-eye-resume.js",
  compact: "src/original/store-compact.js",
  turnState: "src/original/battle-turn-state.js",
  css: "publish/battle-overlays.css",
  bundles: "tools/publish-bundles.json",
  catalog: "tools/qa-test-catalog.js",
  diary: "docs/开发日记.md",
}).forEach(([k, v]) => F[k] = fs.readFileSync(path.join(ROOT, v), "utf8"));
const INJECTS = {
  noStatusKeys: f => { f.source = f.source.replace('["stun", "seal", "paralysis", "confusion", "freeze"]', "[]"); },
  noLabel: f => { f.source = f.source.replace("return `${kindOf(skill)}【${nameOf(skill)}】判定`;", 'return "判定";'); },
  noPopupSource: f => { f.overlays = f.overlays.replace("${sourceLine}", ""); },
  noTipSource: f => { f.controls = f.controls.replace("window.BattleJudgeSource?.labelOf?.(p?.skill)", "null"); },
  noTurnResume: f => { f.turnInput = f.turnInput.replace("state.battle._fateEyeTurnResume = () => {", "void 0; //"); },
  noResumeUnit: f => { f.turnInput = f.turnInput.replace("const unit = pendingUnit || beginTurn(state);", "const unit = beginTurn(state);"); },
  noContinuePrepared: f => { f.turnInput = f.turnInput.replace("window.BattleSystem?.continuePreparedTurn?.(state, unit);", "void unit;"); },
  noTurnFlush: f => { f.resume = f.resume.replace("const turn = b._fateEyeTurnResume;", "const turn = null;"); },
  noAdvanceExport: f => { f.battle = f.battle.replace("continuePreparedTurn: turnFlow.continuePreparedTurn,", ""); },
  noFlowExport: f => { f.turnFlow = f.turnFlow.split("continuePreparedTurn: preparation.continuePreparedTurn,").join(""); },
  noCompactTurn: f => { f.compact = f.compact.replace('"_fateEyeTurnResume",', ""); },
  noCleanupTurn: f => { f.turnState = f.turnState.replace("delete b._fateEyeTurnResume;", ""); },
  noCSS: f => { f.css = f.css.replace(".judgement-popup .judge-source {", ".judgement-popup .judge-source-removed {"); },
  noAssembly: f => { f.bundles = f.bundles.replace('    "battle-judge-source.js",\n', ""); },
  noCatalog: f => { f.catalog = f.catalog.replace('"test-710-judge-source-coverage-live.js",', '"test-710-x-live.js",'); },
  noCheckCatalog: f => { f.catalog = f.catalog.replace('"check-710-judge-source-coverage.js",', '"check-710-x.js",'); },
  noDiary: f => { f.diary = f.diary.replace("## §710 判定弹窗来源与全库判定类技能复核", "## §709 补记"); },
};
const EXPECTED = {
  noStatusKeys: ["A1"], noLabel: ["A2"], noPopupSource: ["A2"], noTipSource: ["A2"],
  noTurnResume: ["A3"], noResumeUnit: ["A3"], noContinuePrepared: ["A3"],
  noTurnFlush: ["A3"], noAdvanceExport: ["A3"], noFlowExport: ["A3"],
  noCompactTurn: ["A4"], noCleanupTurn: ["A4"], noCSS: ["A4"], noAssembly: ["A1"],
  noCatalog: ["A5"], noCheckCatalog: ["A5"], noDiary: ["A5"],
};
if (R) { if (!INJECTS[R]) throw new Error("未知 REVERT=" + R); INJECTS[R](F); }
const has = (s, x) => s.includes(x);
let pass = 0; const red = [];
const check = (name, ok) => { if (ok) pass += 1; else red.push(name.slice(0, name.indexOf(" "))); };
const ui = JSON.parse(F.bundles)["battle-ui"];
const iSource = ui.indexOf("battle-judge-source.js");
check("A1 判定来源单一真相源：状态牌判定名单从注册表动态取，装配先于弹窗与提示条",
  has(F.source, "window.BattleJudgeSource =")
  && has(F.source, 'STATUS_JUDGE_KEYS = ["stun", "seal", "paralysis", "confusion", "freeze"]')
  && has(F.source, "window.BattleStatusCardRegistry?.create?.(key)")
  && has(F.source, "function labelOf(skill)")
  && has(F.source, "function detailOf(skill)")
  && iSource >= 0 && iSource < ui.indexOf("ui-battle-overlays.js")
  && iSource < ui.indexOf("ui-hand-controls.js"));
check("A2 弹窗与命运邪眼提示条同源显示状态牌 / 技能来源（含挂起预览态）",
  has(F.source, "return `${kindOf(skill)}【${nameOf(skill)}】判定`;")
  && has(F.overlays, "const src = window.BattleJudgeSource;")
  && has(F.overlays, "src?.labelOf?.(result.skill)")
  && has(F.overlays, "src?.detailOf?.(result.skill)")
  && has(F.overlays, "${sourceLine}")
  && has(F.overlays, "const pending = !!result.fateEyePending;")
  && has(F.controls, "window.BattleJudgeSource?.labelOf?.(p?.skill)"));
check("A3 710 同类 BUG：准备阶段技能判定挂起后由最外层回合推进循环登记续跑，不重复 beginTurn",
  has(F.turnInput, "async function advanceToInput(state, onStep, actionCurrent = null, resumeUnit = null)")
  && has(F.turnInput, "const unit = pendingUnit || beginTurn(state);")
  && has(F.turnInput, "state.battle._fateEyeTurnResume = () => {")
  && has(F.turnInput, "&& !state.battle._fateEyePhaseResume")
  && has(F.turnInput, "&& !state.battle._fateEyePrepareResume && !state.battle._fateEyeTurnResume")
  && has(F.turnInput, "window.BattleSystem?.continuePreparedTurn?.(state, unit);")
  && has(F.turnInput, "return advanceToInput(state, onStep, current, unit);")
  && has(F.resume, "const turn = b._fateEyeTurnResume;")
  && has(F.resume, "if (turn && !r && !prep && !b[d.EYE_PROMPT] && !b.locked)")
  && has(F.turnFlow, "continuePreparedTurn: preparation.continuePreparedTurn,")
  && has(F.battle, "continuePreparedTurn: turnFlow.continuePreparedTurn,"));
check("A4 续跑闭包落盘 / 回合清理 / 预览态保护 / CSS 同源登记",
  has(F.compact, '"_fateEyeTurnResume",')
  && has(F.turnState, "delete b._fateEyeTurnResume;")
  && has(F.css, ".judgement-popup.fate-eye-pending b span")
  && has(F.judgementFx, "const previewing = !!(state.battle?.fateEyePrompt && state.battle?.judgement?.fateEyePending);")
  && has(F.css, ".judgement-popup .judge-source {"));
check("A5 710 实机 / 护栏登记 catalog 与开发日记 §710",
  has(F.catalog, '"test-710-judge-source-coverage-live.js",')
  && has(F.catalog, '"check-710-judge-source-coverage.js",')
  && has(F.diary, "## §710 判定弹窗来源与全库判定类技能复核"));
console.log(`710 判定来源 / 全库判定类技能复核护栏  ${pass} / 5`);
if (R) {
  const own = red.filter(x => (EXPECTED[R] || []).includes(x)).length;
  const other = red.filter(x => !(EXPECTED[R] || []).includes(x));
  console.log(`REVERT=${R} ${own >= 1 && !other.length ? "PRECISE_OK" : "IMPRECISE"} own=${own} other=${other.join(",")}`);
} else console.log(`RED=${JSON.stringify(red)}`);
