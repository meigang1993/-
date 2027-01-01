// 703 护栏：埃米尔不在队里 / 阵亡 / 无手牌时判定牌正常揭牌结算，命运邪眼不挂起。
// 支持 REVERT 注入精准打红，按 695/700/701/702 矩阵同口径。
const fs = require("fs"), path = require("path");
const ROOT = path.resolve(__dirname, "..");
const R = process.env.REVERT;
const F = {};
const read = p => fs.readFileSync(path.join(ROOT, p), "utf8");
Object.entries({
  core: "src/original/emil-core.js",
  intercept: "src/original/emil-fate-eye-intercept.js",
  eye: "src/original/emil-fate-eye.js",
  triggers: "src/original/battle-status-card-triggers.js",
  handlers: "src/original/battle-effect-handlers.js",
  handlersJudgement: "src/original/battle-effect-handlers-judgement.js",
  compact: "src/original/store-compact.js",
  catalog: "tools/qa-test-catalog.js",
  diary: "docs/开发日记.md",
  html: "publish/index.html",
  pkg: "electron-entry/package.json",
}).forEach(([k, v]) => F[k] = read(v));
const INJECTS = {
  noEmilOf: f => { f.core = f.core.replace("  const emilOf = b => (b?.allies || []).find(u =>", "  const emilOf = () => null; const emilOfRemoved = b => (b?.allies || []).find(u =>"); },
  noVisible: f => { f.intercept = f.intercept.replace("if (!emil || !c.visible(emil).length) return false;", "if (!emil) return false;"); },
  noOfferEmil: f => { f.eye = f.eye.replace("if (!b || !unit || !status || !emil || b[d.EYE_PROMPT]) return false;", "if (!b || !unit || !status || b[d.EYE_PROMPT]) return false;"); },
  noJudgePop: f => { f.triggers = f.triggers.replace("const card = forced || unit.deck.pop()", "const card = forced || null"); },
  noHandler: f => { f.handlersJudgement = f.handlersJudgement.replace("state.battle.judgement = evt; renderStep();", "void evt;"); },
  noDismiss: f => { f.intercept = f.intercept.replace("    dismissPreview(state);\n    if (chosen) {", "    if (chosen) {"); },
  noCompact: f => { f.compact = f.compact.replace("if (eyePrompt && battle.judgement?.fateEyePending) battle.judgement = null;", "void eyePrompt;"); },
  noCatalog: f => { f.catalog = f.catalog.replace('"test-703-emil-absent-normal-judge-live.js",', '"test-703-x-live.js",'); },
  noCheckCatalog: f => { f.catalog = f.catalog.replace('"check-703-emil-absent-normal-judge.js",', '"check-703-x.js",'); },
  noDiary: f => { f.diary = f.diary.replace("## §703 无埃米尔", "## §702 补记"); },
};
const EXPECTED = {
  noEmilOf: ["A1"], noVisible: ["A2"], noOfferEmil: ["A2"],
  noJudgePop: ["A3"], noHandler: ["A3"], noDismiss: ["A4"], noCompact: ["A4"],
  noCatalog: ["A5"], noCheckCatalog: ["A5"], noDiary: ["A5"],
};
if (R) { if (!INJECTS[R]) throw new Error("未知 REVERT=" + R); INJECTS[R](F); }
const has = (s, x) => s.includes(x);
let pass = 0; const red = [];
const check = (name, ok) => { if (ok) pass += 1; else red.push(name.slice(0, name.indexOf(" "))); };
check("A1 改判者唯一真相源：emilOf 只在存活我方里找带命运邪眼者，visible 过滤待摸牌与状态牌（740 同源）",
  has(F.core, "const emilOf = b => (b?.allies || []).find(u =>")
  && has(F.core, 'u.ref === "emil" || u.id === "emil"')
  && has(F.core, "u.hp > 0 && has(u, \"命运邪眼\")")
  && has(F.core, "const visible = u => (u?.hand || []).filter(c => !c?._pendingDraw")
  && has(F.core, "!window.BattleStatusCardRegistry?.isStatus?.(c)"));
check("A2 status/chain 两类挂起点同源：无改判者或无可见手牌即返回 false、不挂起、不预览",
  has(F.intercept, "const emil = c.emilOf(b);")
  && has(F.intercept, "if (!emil || !c.visible(emil).length) return false;")
  && has(F.eye, "const b = state?.battle, c = C(), d = c.D(), emil = c.emilOf(b);")
  && has(F.eye, "if (!b || !unit || !status || !emil || b[d.EYE_PROMPT]) return false;")
  && has(F.eye, "if (!c.visible(emil).length) return false;")
  && has(F.intercept, "function shouldAsk("));
check("A3 无挂起时正常揭牌结算：原牌从判定者牌堆 pop、success 按判据、判定事件入动画链并由 handler 显示弹窗",
  has(F.triggers, "const card = forced || unit.deck.pop()")
  && has(F.triggers, "const success = successOf(card);")
  && has(F.triggers, "b?.animQueue?.push(event);")
  && has(F.handlersJudgement, "state.battle.judgement = evt; renderStep();")
  && has(F.handlersJudgement, "await wait(JUDGEMENT_WAIT_MS);")
  && has(F.handlersJudgement, "state.battle.judgement = null"));
check("A4 预览态只在挂起时建立、解除挂起与落盘时同源清除，不影响正常判定路径",
  has(F.intercept, "    previewCard(state, unit, skill);")
  && has(F.eye, "previewCard?.(state, unit, status.name)")
  && has(F.intercept, "    dismissPreview(state);")
  && (F.eye.match(/window\.EmilFateEyeIntercept\?\.dismissPreview\?\.\(state\)/g) || []).length === 2
  && has(F.compact, "if (eyePrompt && battle.judgement?.fateEyePending) battle.judgement = null;"));
check("A5 703 实机与护栏登记 catalog / 开发日记 §703 / 版本戳 html 与 electron 同源",
  has(F.catalog, "test-703-emil-absent-normal-judge-live.js")
  && has(F.catalog, "check-703-emil-absent-normal-judge.js")
  && has(F.diary, "## §703 无埃米尔")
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
  console.log(`703 无埃米尔正常判定护栏  ${pass} / 5`);
  if (red.length) { console.log("RED=" + red.join()); process.exit(1); }
}
