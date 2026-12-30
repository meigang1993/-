// 718 护栏：神影手「移牌 / 灵巧摸牌动画播完才弹下一选牌弹窗」与 717 诊断转正
// （敌方出牌阶段判定挂起续跑、判定弹窗软接管不闪空窗）静态覆盖 + 实机/夹具登记。
// 支持 REVERT 注入精准打红。
const fs = require("fs"), path = require("path");
const ROOT = path.resolve(__dirname, "..");
const R = process.env.REVERT;
const F = {};
for (const fn of fs.readdirSync(path.join(ROOT, "src", "original")).filter(x => x.endsWith(".js")))
  F[fn] = fs.readFileSync(path.join(ROOT, "src", "original", fn), "utf8");
for (const fn of ["test-718-phantom-animation-gate-live.js", "test-708-phantom-multi-target-live.js",
  "test-697-continuous-judgement-phantom-live.js", "test-706-emil-enemy-card-ownership-phantom-live.js",
  "qa-test-catalog.js", "publish-bundles.json"])
  F[fn] = fs.readFileSync(path.join(ROOT, "tools", fn), "utf8");
F["diary"] = fs.readFileSync(path.join(ROOT, "docs", "开发日记.md"), "utf8");
F["diagList"] = fs.readdirSync(path.join(ROOT, "tools")).filter(x => /^diag-717/.test(x)).join(",");

const INJECTS = {
  noGate: f => { f["chelsea-skills.js"] = f["chelsea-skills.js"].replace(
    "window.ChelseaPhantomPicker?.deferAdvance?.(state, prompt);",
    "const r = window.ChelseaPhantomPicker?.advancePick?.(state, prompt); if (r === \"opened\" && typeof render === \"function\") render();"); },
  noWhenIdle: f => { f["chelsea-phantom-picker.js"] = f["chelsea-phantom-picker.js"].replace(
    "await window.BattleEffects?.whenIdle?.();", "void 0;"); },
  noCompactToken: f => { f["store-compact.js"] = f["store-compact.js"].replace(
    '"_fateEyeEnemyPlayResume", "_fateEyeEnemyPlayCapture", "_chelseaPhantomAdvanceToken",',
    '"_fateEyeEnemyPlayResume", "_fateEyeEnemyPlayCapture",'); },
  noTurnClean: f => { f["battle-turn-state.js"] = f["battle-turn-state.js"].replace(
    "delete b._chelseaPhantomAdvanceToken;", ""); },
  noCapture: f => { f["battle-enemy-turn.js"] = f["battle-enemy-turn.js"].replace(
    "turnBattle._fateEyeEnemyPlayCapture = async () => {", "void (async () => {"); },
  noResume: f => { f["emil-fate-eye-resume.js"] = f["emil-fate-eye-resume.js"].replace(
    "const enemyPlay = b._fateEyeEnemyPlayResume;", "const enemyPlay = null;"); },
  noSettleFlag: f => { f["emil-fate-eye-preview.js"] = f["emil-fate-eye-preview.js"].replace(
    "b.judgement.fateEyeSettled = true;", "b.judgement = null;"); },
  noAdopt: f => { f["emil-fate-eye.js"] = f["emil-fate-eye.js"].replace(
    "window.EmilFateEyeIntercept?.adoptJudgementEvent?.(state, b.animQueue.length - 1);", "void 0;"); },
  noFixture708: f => { f["test-708-phantom-multi-target-live.js"] = f["test-708-phantom-multi-target-live.js"]
    .replace("await waitAfterPick(0);", "await sleep(900);"); },
  noLiveS4: f => { f["test-718-phantom-animation-gate-live.js"] = f["test-718-phantom-animation-gate-live.js"]
    .replace('ck("S4 动画播放期间绝不显示下一名敌人的选牌弹窗（修复核心）"', 'void 0; ck("S4 移除"'); },
  noCatalog: f => { f["qa-test-catalog.js"] = f["qa-test-catalog.js"].replace(
    '"test-718-phantom-animation-gate-live.js",', '"test-718-x-live.js",'); },
  noCheckCatalog: f => { f["qa-test-catalog.js"] = f["qa-test-catalog.js"].replace(
    '"check-718-phantom-animation-gate.js",', '"check-718-x.js",'); },
  noDiary: f => { f["diary"] = f["diary"].replace("## §718 神影手动画时序与 717 诊断转正", "## §717 补记"); },
  diagLeft: f => { f["diagList"] = "diag-717.js"; },
};
const EXPECTED = {
  noGate: ["A1"], noWhenIdle: ["A1"], noCompactToken: ["A1"], noTurnClean: ["A1"],
  noCapture: ["A2"], noResume: ["A2"], noSettleFlag: ["A3"], noAdopt: ["A3"],
  noFixture708: ["A4"], noLiveS4: ["A4"], noCatalog: ["A5"], noCheckCatalog: ["A5"],
  noDiary: ["A5"], diagLeft: ["A5"],
};
if (R) { if (!INJECTS[R]) throw new Error("未知 REVERT=" + R); INJECTS[R](F); }

const has = (s, x) => s.includes(x);
let pass = 0; const red = [];
const check = (name, ok) => { if (ok) pass += 1; else red.push(name.slice(0, name.indexOf(" "))); };
const live = F["test-718-phantom-animation-gate-live.js"];

check("A1 718 动画门：deferAdvance 一行转发 + picker 等 whenIdle 才推进 + 令牌防重入/落盘/回合清理",
  has(F["chelsea-skills.js"], "window.ChelseaPhantomPicker?.deferAdvance?.(state, prompt);")
  && !has(F["chelsea-skills.js"], "advancePick?.(state, prompt)")
  && has(F["chelsea-phantom-picker.js"], "async function advanceAfterAnimations(state, prompt)")
  && has(F["chelsea-phantom-picker.js"], "function deferAdvance(state, prompt)")
  && has(F["chelsea-phantom-picker.js"], "await window.BattleEffects?.whenIdle?.();")
  && has(F["chelsea-phantom-picker.js"], "b._chelseaPhantomAdvanceToken")
  && has(F["store-compact.js"], "_chelseaPhantomAdvanceToken")
  && has(F["battle-turn-state.js"], "delete b._chelseaPhantomAdvanceToken;"));
check("A2 717 敌方出牌阶段挂起：入口预置捕获闭包、拦截层转存续跑、flushPhaseResume 驱动、瞬态登记",
  has(F["battle-enemy-turn.js"], "turnBattle._fateEyeEnemyPlayCapture = async () => {")
  && has(F["emil-fate-eye-intercept.js"], "b._fateEyeEnemyPlayResume = b._fateEyeEnemyPlayCapture")
  && has(F["emil-fate-eye-resume.js"], "const enemyPlay = b._fateEyeEnemyPlayResume;")
  && has(F["battle-turn-state.js"], "delete b._fateEyeEnemyPlayResume;")
  && has(F["store-compact.js"], "_fateEyeEnemyPlayResume")
  && has(F["store-compact.js"], "_fateEyeEnemyPlayCapture"));
check("A3 717 判定弹窗连续：dismissPreview 软标记、adoptJudgementEvent 接管最终判定牌、idle 兜底清 settled",
  has(F["emil-fate-eye-preview.js"], "b.judgement.fateEyeSettled = true;")
  && has(F["emil-fate-eye-preview.js"], "function adoptJudgementEvent(state, mark)")
  && has(F["emil-fate-eye.js"], "window.EmilFateEyeIntercept?.adoptJudgementEvent?.(state, b.animQueue.length - 1);")
  && has(F["emil-fate-eye-resume.js"], "b.judgement?.fateEyeSettled")
  && has(F["battle-turn-state.js"], "if (b.judgement?.fateEyeSettled) b.judgement = null;"));
check("A4 718 实机 12 项含动画期间零弹窗 / idle 后才出现 / 双路径无闪空窗；708/697/706 等待式夹具同步",
  (live.match(/ck\("S\d/g) || []).length === 12
  && has(live, 'ck("S4 动画播放期间绝不显示下一名敌人的选牌弹窗（修复核心）"')
  && has(live, "popupDuringAnim.length === 0")
  && has(live, "firstPopup.anim.length === 0")
  && has(live, 'ck("S9 717 改判')
  && has(live, 'ck("S11 717 不发动')
  && ["test-708-phantom-multi-target-live.js", "test-697-continuous-judgement-phantom-live.js",
    "test-706-emil-enemy-card-ownership-phantom-live.js"]
    .every(k => has(F[k], "const waitAfterPick = async prevPicks =>")
      && has(F[k], "await waitAfterPick(0);"))
  && has(F["test-708-phantom-multi-target-live.js"], "P1.stealEvents === 0"));
check("A5 718 登记 catalog / 开发日记 §718、picker 在 bundle 清单、717 临时诊断脚本不入库",
  has(F["qa-test-catalog.js"], '"test-718-phantom-animation-gate-live.js",')
  && has(F["qa-test-catalog.js"], '"check-718-phantom-animation-gate.js",')
  && has(F["diary"], "## §718 神影手动画时序与 717 诊断转正")
  && has(F["publish-bundles.json"], "chelsea-phantom-picker.js")
  && F["diagList"] === "");

console.log(`718 神影手动画时序 / 717 转正护栏  ${pass} / 5`);
if (R) {
  const want = EXPECTED[R] || [];
  const own = red.filter(x => want.includes(x)).length;
  const other = red.filter(x => !want.includes(x));
  console.log(`REVERT=${R} ${own >= 1 && !other.length ? "PRECISE_OK" : "IMPRECISE"} own=${own} other=${other.join(",")}`);
} else {
  console.log(`RED=${JSON.stringify(red)}`);
  if (red.length) process.exitCode = 1;
}
