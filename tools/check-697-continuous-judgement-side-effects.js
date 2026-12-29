// 697 护栏：连续判定续跑口径 / 改判牌归属去重 / 神影手真实点击链装配 / 安全拆分。
// 支持 REVERT 注入精准打红，按 101+48 矩阵同口径。
const fs = require("fs"), path = require("path");
const ROOT = path.resolve(__dirname, "..");
const R = process.env.REVERT;
const F = {};
const read = p => fs.readFileSync(path.join(ROOT, p), "utf8");
Object.entries({
  chiyo: "src/original/enemy-kill-hooks.js",
  dance: "src/original/ruins-elite-prepare-skills.js",
  intercept: "src/original/emil-fate-eye-intercept.js",
  eye: "src/original/emil-fate-eye.js",
  handlers: "src/original/battle-effect-handlers.js",
  handlersJudgement: "src/original/battle-effect-handlers-judgement.js",
  prompts: "src/original/battle-prepare-prompts.js",
  reckless: "src/original/battle-prepare-reckless-core.js",
  scene: "src/original/ui-battle-scene.js",
  action677: "src/original/battle-action-677.js",
  bindings: "src/original/battle-action-target-bindings.js",
  compact: "src/original/store-compact.js",
  bundles: "tools/publish-bundles.json",
}).forEach(([k, v]) => F[k] = read(v));
const INJECTS = {
  // 698：连续判定改为逐张 step 重入，注入锚点同步。
  noLoopSplit: f => { f.chiyo = f.chiyo.split("b._chiyoJudgeCtx").join("b._chiyoLoopStateRemoved"); },
  noReplacement: f => { f.intercept = f.intercept.replace("(b._fateEyeReplacementUids ||= []).push(chosen.uid);", "void chosen.uid;"); },
  noCommitGuard: f => { f.handlersJudgement = f.handlersJudgement.replace("!window.EmilFateEyeIntercept?.isReplacement?.(state, evt.card)", "true"); },
  noFinishExport: f => { f.prompts = f.prompts.replace("resolveJudgement, queueRecklessPrompt, autoReckless, finishPrepare };", "resolveJudgement, queueRecklessPrompt, autoReckless };"); },
  noDefaultCurrent: f => { f.prompts = f.prompts.replace("current = () => true", "current"); },
  noHandSharing: f => { f.scene = f.scene.replace("|| !!battle.chelseaPhantomChoice || !!battle.chelseaPhantomHand;", ";"); },
  noEnemyPicking: f => { f.scene = f.scene.replace("|| !!battle.chelseaPhantomHand;", ";"); },
  noPickRender: f => { f.action677 = f.action677.replace("if (ok) { render(); persist({ battleOperation: true }); }", "if (ok) persist({ battleOperation: true });"); },
};
const EXPECTED = { noLoopSplit: ["A1"], noReplacement: ["A2"], noCommitGuard: ["A2"],
  noFinishExport: ["A4"], noDefaultCurrent: ["A4"], noHandSharing: ["A5"],
  noEnemyPicking: ["A5"], noPickRender: ["A5"] };
if (R) { if (!INJECTS[R]) throw new Error("未知 REVERT=" + R); INJECTS[R](F); }
const has = (s, x) => s.includes(x);
let pass = 0; const red = [];
const check = (name, ok) => { if (ok) pass += 1; else red.push(name.slice(0, name.indexOf(" "))); };
// A1 连续判定链：resume 只重跑判定循环，不重跑整条技能链（防前置效果重复）
check("A1 698 连续判定两条链都拆成无前置逐张 step 重入，循环状态战斗级瞬态",
  has(F.chiyo, "function chiyoJudgeLoop(") && has(F.chiyo, "const step = () => {")
  && has(F.chiyo, "b._chiyoJudgeCtx") && !has(F.chiyo, "() => chiyoSlash(state, actor, target, card)")
  && has(F.dance, "const step = () => {") && has(F.dance, "b._shadowDanceCtx"));
// A2 改判牌归属：战斗级名单 + guardDraw 摘 discardTo + 动画 commit 跳过
check("A2 改判牌经 put 归堆后不再被判定动画 commit 二次入堆（三处同源）",
  has(F.intercept, "(b._fateEyeReplacementUids ||= []).push(chosen.uid);")
  && has(F.intercept, "function isReplacement(")
  && has(F.intercept, "delete e.discardTo")
  && has(F.handlersJudgement, "!window.EmilFateEyeIntercept?.isReplacement?.(state, evt.card)")
  && has(F.compact, '"_fateEyeReplacementUids"'));
// A3 696 排队补跑纪律未被 697 改动破坏
check("A3 696 排队纪律在 698 新口径下仍在：挂起排队 / 逐条补跑 / cancel 等价不发动",
  has(F.intercept, "(b._fateEyePendingResumes ||= []).push(resume);")
  && has(F.intercept, "function drainPending(") && has(F.intercept, "drainPending(state)")
  && has(F.intercept, "const flushPending = drainPending;")
  && has(F.eye, "p.kind === \"chain\"") && has(F.intercept, "function guardDraw("));
// A4 神影手收口链：finishPrepare 导出 + 默认 current + 安全拆分
check("A4 finishPrepare 导出且带默认 current；无谋冲拳执行块已安全拆分、清单先于主文件",
  has(F.prompts, "finishPrepare }")
  && has(F.prompts, "current = () => true")
  && has(F.reckless, "window.BattlePrepareRecklessCore")
  && has(F.prompts, "window.BattlePrepareRecklessCore({ record, tempAttack, combat })")
  && JSON.parse(F.bundles)["battle-flow"].indexOf("battle-prepare-reckless-core.js")
     < JSON.parse(F.bundles)["battle-flow"].indexOf("battle-prepare-prompts.js"));
// A5 真实点击链：CSS modifier 放开、点敌人后 render、按钮绑定存在
check("A5 神影手挂起态放开手牌面板/敌方行，点敌人后重绘，摸牌阶段按钮绑定完整",
  has(F.scene, "|| !!battle.chelseaPhantomChoice || !!battle.chelseaPhantomHand")
  && has(F.scene, "|| !!battle.chelseaPhantomHand;")
  && has(F.scene, "const enemyPicking = !!battle.mieryulaBloodthirstPicker?.cardName\n      || !!battle.chelseaPhantomHand;")
  && has(F.action677, "if (ok) { render(); persist({ battleOperation: true }); }")
  && has(F.bindings, "[data-chelsea-phantom-use]")
  && has(F.bindings, "[data-chelsea-phantom-skip]")
  && has(F.bindings, "[data-chelsea-phantom-done]"));
const want = R && EXPECTED[R];
if (R) {
  const ok = want && red.length === want.length && want.every((x, i) => red[i] === x);
  console.log(ok ? "PRECISE_OK" : `PRECISE_FAIL want=[${want}] got=[${red}]`);
  if (!ok) process.exit(1);
} else {
  console.log(`697 连续判定断续 / 副作用 / 神影手流程护栏  ${pass} / 5`);
  if (red.length) { console.log("RED=" + red.join()); process.exit(1); }
}
