// 719 护栏：命运邪眼「第二次牌背翻正面」修复、替换演出只播一次、我方同类/铁甲红怒
// 全体杀断续修复、安全拆分与公告 4 个新角色说明修正的静态覆盖 + 实机登记。
// 支持 REVERT 注入精准打红。
const fs = require("fs"), path = require("path");
const ROOT = path.resolve(__dirname, "..");
const R = process.env.REVERT;
const F = {};
for (const fn of fs.readdirSync(path.join(ROOT, "src", "original")).filter(x => x.endsWith(".js")))
  F[fn] = fs.readFileSync(path.join(ROOT, "src", "original", fn), "utf8");
for (const fn of ["test-719-judge-flip-and-aoe-resume-live.js", "qa-test-catalog.js",
  "publish-bundles.json"])
  F[fn] = fs.readFileSync(path.join(ROOT, "tools", fn), "utf8");
F["css"] = fs.readFileSync(path.join(ROOT, "publish", "battle-overlays.css"), "utf8");
F["diary"] = fs.readFileSync(path.join(ROOT, "docs", "开发日记.md"), "utf8");
F["diagList"] = fs.readdirSync(path.join(ROOT, "tools")).filter(x => /^diag-719/.test(x)).join(",");

const INJECTS = {
  noRevealedFlag: f => { f["emil-fate-eye-preview.js"] = f["emil-fate-eye-preview.js"].replace(
    "evt.fateEyeRevealed = true;", "void evt;"); },
  noDoneFlag: f => { f["battle-effect-handlers-judgement.js"] = f["battle-effect-handlers-judgement.js"].replace(
    "if (evt.fateEyeRevealed && !previewing) evt.fateEyeReplaceDone = true;", "void 0;"); },
  noRevealedClass: f => { f["ui-battle-overlays.js"] = f["ui-battle-overlays.js"].replace(
    '${revealed ? " fate-eye-revealed" : ""}', '""'); },
  noCssDisable: f => { f["css"] = f["css"].replace(
    ".judgement-popup.fate-eye-revealed:not(.fate-eye-replace) .judge-card-wrap,\n.judgement-popup.fate-eye-revealed:not(.fate-eye-replace) .judge-card-wrap::before { animation: none; }",
    "/* removed */"); },
  noSubtree: f => { f["app-render-preservation.js"] = f["app-render-preservation.js"].replace(
    "element.getAnimations?.({ subtree: true })", "element.getAnimations?.()"); },
  noFlyEntry: f => { f["app-render-preservation.js"] = f["app-render-preservation.js"].replace(
    '[".judge-replace-fly", "fateEyeReplaceFly"],', '"");'); },
  noFateEyeBranch: f => { f["battle-reaction-queue.js"] = f["battle-reaction-queue.js"].replace(
    "if (battle.fateEyePrompt) {", "if (false) {"); },
  noPrepareGroup: f => { f["battle-reaction-queue.js"] = f["battle-reaction-queue.js"].replace(
    "amount, source, prepareGroupKill: true,", "amount, source,"); },
  noSplit: f => { f["publish-bundles.json"] = f["publish-bundles.json"].replace(
    '"emil-fate-eye-preview.js",\n    ', ""); },
  noForward: f => { f["emil-fate-eye-intercept.js"] = f["emil-fate-eye-intercept.js"].replace(
    "const previewCard = (...a) => preview()?.previewCard?.(...a);", "const previewCard = () => null;"); },
  noLiveS6: f => { f["test-719-judge-flip-and-aoe-resume-live.js"] = f["test-719-judge-flip-and-aoe-resume-live.js"]
    .replace('ck("S6 不发动：命运邪眼触发后没有第二次判定牌背面翻正面动画（judgeBack 0 次）"', 'void 0; ck("S6 移除"'); },
  noLiveS2: f => { f["test-719-judge-flip-and-aoe-resume-live.js"] = f["test-719-judge-flip-and-aoe-resume-live.js"]
    .replace('ck("S2 改判/不发动都不断续', 'void 0; ck("S2 移除'); },
  noCatalog: f => { f["qa-test-catalog.js"] = f["qa-test-catalog.js"].replace(
    '"test-719-judge-flip-and-aoe-resume-live.js",', '"test-719-x-live.js",'); },
  noCheckCatalog: f => { f["qa-test-catalog.js"] = f["qa-test-catalog.js"].replace(
    '"check-719-judge-flip-and-aoe-resume.js",', '"check-719-x.js",'); },
  noDiary: f => { f["diary"] = f["diary"].replace("## §719 判定翻牌动画与全体杀断续修复", "## §718 补记"); },
  noNoticeRaptor: f => { f["update-notice-recent.js"] = f["update-notice-recent.js"].replace(
    "每个回合开始时（含额外回合）", "每轮回合开始时"); },
  noNoticePhantom: f => { f["update-notice-recent.js"] = f["update-notice-recent.js"].replace(
    "统一发动后各选择并获得其一张手牌", "各获得其一张手牌"); },
  noNoticeEmil: f => { f["update-notice-recent.js"] = f["update-notice-recent.js"].replace(
    "你可以从手牌区点一张已有手牌打出替换之；也可不发动，原判定牌照常生效", "你可以打出一张手牌替换之"); },
  diagLeft: f => { f["diagList"] = "diag-719.js"; },
};
const EXPECTED = {
  noRevealedFlag: ["A1"], noDoneFlag: ["A1"], noRevealedClass: ["A1"],
  noCssDisable: ["A1"], noSubtree: ["A1"], noFlyEntry: ["A1"],
  noFateEyeBranch: ["A2"], noPrepareGroup: ["A2"],
  noSplit: ["A3"], noForward: ["A3"],
  noLiveS6: ["A4"], noLiveS2: ["A4"],
  noCatalog: ["A5"], noCheckCatalog: ["A5"], noDiary: ["A5"],
  noNoticeRaptor: ["A5"], noNoticePhantom: ["A5"], noNoticeEmil: ["A5"], diagLeft: ["A5"],
};
if (R) { if (!INJECTS[R]) throw new Error("未知 REVERT=" + R); INJECTS[R](F); }

const has = (s, x) => s.includes(x);
let pass = 0; const red = [];
const check = (name, ok) => { if (ok) pass += 1; else red.push(name.slice(0, name.indexOf(" "))); };
const live = F["test-719-judge-flip-and-aoe-resume-live.js"];
const notice = F["update-notice-recent.js"];

check("A1 719 判定翻牌：接管标记/演出已播标记/弹窗类与 CSS 禁用、subtree 动画跳过与替换演出清单",
  has(F["emil-fate-eye-preview.js"], "evt.fateEyeRevealed = true;")
  && has(F["battle-effect-handlers-judgement.js"], "evt.fateEyeReplaceDone = true;")
  && has(F["ui-battle-overlays.js"], "fate-eye-revealed")
  && has(F["ui-battle-overlays.js"], "fate-eye-replace-done")
  && has(F["ui-battle-overlays.js"], "replacing && !replaceDone")
  && has(F["css"], ".judgement-popup.fate-eye-revealed:not(.fate-eye-replace) .judge-card-wrap")
  && has(F["css"], ".judgement-popup.fate-eye-replace-done .judge-replace-fly")
  && has(F["app-render-preservation.js"], "element.getAnimations?.({ subtree: true })")
  && has(F["app-render-preservation.js"], '[".judge-replace-fly", "fateEyeReplaceFly"]')
  && has(F["app-render-preservation.js"], '"fateEyeBackSwap"')
  && has(F["app-render-preservation.js"], '"fateEyeReveal"'));
check("A2 719 断续：命运挂起时全体/连击剩余目标展开 reactionQueue（含 prepareGroupKill），不留 demonInvasionResume",
  has(F["battle-reaction-queue.js"], "if (battle.fateEyePrompt) {")
  && has(F["battle-reaction-queue.js"], "prepareGroupKill: true")
  && has(F["battle-reaction-queue.js"], "for (let i = from; i < uids.length; i += 1)")
  && has(F["battle-reaction-queue.js"], "if (actions.length) enqueue({ battle }, actions);")
  && has(F["battle-reaction-queue.js"], "719【命运邪眼 × 全体杀】"));
check("A3 719 安全拆分：预览三函数在独立模块、intercept 严格转发、装配顺序在 intercept 之前",
  has(F["emil-fate-eye-preview.js"], "window.EmilFateEyePreview")
  && has(F["emil-fate-eye-preview.js"], "function previewCard(state, unit, skill)")
  && has(F["emil-fate-eye-preview.js"], "function adoptJudgementEvent(state, mark)")
  && has(F["emil-fate-eye-intercept.js"], "const preview = () => window.EmilFateEyePreview;")
  && has(F["emil-fate-eye-intercept.js"], "preview()?.adoptJudgementEvent?.(...a)")
  && F["publish-bundles.json"].indexOf('"emil-fate-eye-preview.js"')
    < F["publish-bundles.json"].indexOf('"emil-fate-eye-intercept.js"')
  && F["emil-fate-eye-intercept.js"].split("\n").length <= 189);
check("A4 719 实机 11 项：动画无第二次翻牌 / 替换演出只播一次 / 我方同类 / 全体杀改判不发动双路径",
  (live.match(/ck\("S\d/g) || []).length === 11
  && has(live, 'ck("S6 不发动：命运邪眼触发后没有第二次判定牌背面翻正面动画（judgeBack 0 次）"')
  && has(live, 'ck("S2 改判/不发动都不断续')
  && has(live, 'ck("S9 我方角色同类')
  && has(live, "pausedAtEnd")
  && has(live, "runningFromZero"));
check("A5 719 登记 catalog / 日记 §719、公告 4 个新角色说明修正、临时诊断脚本不入库",
  has(F["qa-test-catalog.js"], '"test-719-judge-flip-and-aoe-resume-live.js",')
  && has(F["qa-test-catalog.js"], '"check-719-judge-flip-and-aoe-resume.js",')
  && has(F["diary"], "## §719 判定翻牌动画与全体杀断续修复")
  && ["【新角色·达尔格力斯】", "【新角色·虚龙剑】", "【新角色·切尔西】", "【新角色·埃米尔】"]
    .every(x => has(notice, x))
  && has(notice, "每个回合开始时（含额外回合）")
  && has(notice, "统一发动后各选择并获得其一张手牌")
  && has(notice, "从手牌区点一张已有手牌打出替换之")
  && has(notice, "锁定技，结束阶段")
  && F["diagList"] === "");

console.log(`719 判定翻牌 / 全体杀断续 / 公告修正护栏  ${pass} / 5`);
if (R) {
  const want = EXPECTED[R] || [];
  const own = red.filter(x => want.includes(x)).length;
  const other = red.filter(x => !want.includes(x));
  console.log(`REVERT=${R} ${own >= 1 && !other.length ? "PRECISE_OK" : "IMPRECISE"} own=${own} other=${other.join(",")}`);
} else {
  console.log(`RED=${JSON.stringify(red)}`);
  if (red.length) process.exitCode = 1;
}
