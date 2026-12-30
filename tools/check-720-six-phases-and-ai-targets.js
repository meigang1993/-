// 720 护栏：敌方 6 阶段命运邪眼挂起、通用 AI【拆解】目标判据修复、结束阶段
// 续跑闭包与瞬态登记、正式实机登记、公告无关的静态覆盖 + REVERT 精准打红。
const fs = require("fs"), path = require("path");
const ROOT = path.resolve(__dirname, "..");
const R = process.env.REVERT;
const F = {};
for (const fn of fs.readdirSync(path.join(ROOT, "src", "original")).filter(x => x.endsWith(".js")))
  F[fn] = fs.readFileSync(path.join(ROOT, "src", "original", fn), "utf8");
for (const fn of ["test-720-six-phases-and-ai-targets-live.js", "qa-test-catalog.js",
  "publish-bundles.json"])
  F[fn] = fs.readFileSync(path.join(ROOT, "tools", fn), "utf8");
F["diary"] = fs.readFileSync(path.join(ROOT, "docs", "开发日记.md"), "utf8");
F["diagList"] = fs.readdirSync(path.join(ROOT, "tools")).filter(x => /^diag-720/.test(x)).join(",");

const INJECTS = {
  noRealHandFoe: f => { f["battle-ai-tactics.js"] = f["battle-ai-tactics.js"].replace(
    "const realHandFoe = (ctx, foes) => ctx.withHand(ctx.alive(foes).filter(u =>",
    "const realHandFoe = (ctx, foes) => ctx.withHand(ctx.alive(foes)"); },
  noScoreUse: f => { f["battle-ai-tactics.js"] = f["battle-ai-tactics.js"].replace(
    "own || realHandFoe(ctx, foes)", "own || withHand(foes)"); },
  noTargetUse: f => { f["battle-ai-tactics.js"] = f["battle-ai-tactics.js"].replace(
    "if (card.discardTarget) return statusHolder(team, actor) || realHandFoe(ctx, foes);",
    "if (card.discardTarget) return statusHolder(team, actor) || ctx.withHand(foes);"); },
  noEndPhaseGuard: f => { f["battle-end-phase.js"] = f["battle-end-phase.js"].replace(
    "if (b.fateEyePrompt) return false;", "void 0;"); },
  noEndPhaseResume: f => { f["battle-turn-completion.js"] = f["battle-turn-completion.js"].replace(
    "b._fateEyeEndPhaseResume = async () => {", "void 0;"); },
  noFlushEndPhase: f => { f["emil-fate-eye-resume.js"] = f["emil-fate-eye-resume.js"].replace(
    "const endPhase = b._fateEyeEndPhaseResume;", "const endPhase = null;"); },
  noCompactEndPhase: f => { f["store-compact.js"] = f["store-compact.js"].replace(
    '"_fateEyeEndPhaseResume",', '"_fateEyeEndPhaseResumeX",'); },
  noTurnCleanEndPhase: f => { f["battle-turn-state.js"] = f["battle-turn-state.js"].replace(
    "delete b._fateEyeEndPhaseResume;", "void 0;"); },
  noLiveS3: f => { f["test-720-six-phases-and-ai-targets-live.js"] = f["test-720-six-phases-and-ai-targets-live.js"]
    .replace('ck("S3 弃牌/结束阶段', 'void 0; ck("S3 移除'); },
  noLiveS7: f => { f["test-720-six-phases-and-ai-targets-live.js"] = f["test-720-six-phases-and-ai-targets-live.js"]
    .replace('ck("S7 通用 AI 拆解', 'void 0; ck("S7 移除'); },
  noLiveS9: f => { f["test-720-six-phases-and-ai-targets-live.js"] = f["test-720-six-phases-and-ai-targets-live.js"]
    .replace('ck("S9 触手陷阱', 'void 0; ck("S9 移除'); },
  noCatalog: f => { f["qa-test-catalog.js"] = f["qa-test-catalog.js"].replace(
    '"test-720-six-phases-and-ai-targets-live.js",', '"test-720-x-live.js",'); },
  noCheckCatalog: f => { f["qa-test-catalog.js"] = f["qa-test-catalog.js"].replace(
    '"check-720-six-phases-and-ai-targets.js",', '"check-720-x.js",'); },
  noDiary: f => { f["diary"] = f["diary"].replace(
    "## §720 敌方六阶段与通用 AI 拆解修复", "## §719 补记"); },
  diagLeft: f => { f["diagList"] = "diag-720-phases.js"; },
};
const EXPECTED = {
  noRealHandFoe: ["A1"], noScoreUse: ["A1"], noTargetUse: ["A1"],
  noEndPhaseGuard: ["A2"], noEndPhaseResume: ["A2"], noFlushEndPhase: ["A2"],
  noCompactEndPhase: ["A2"], noTurnCleanEndPhase: ["A2"],
  noLiveS3: ["A3"], noLiveS7: ["A3"], noLiveS9: ["A3"],
  noCatalog: ["A4"], noCheckCatalog: ["A4"], noDiary: ["A4"], diagLeft: ["A4"],
};
if (R) { if (!INJECTS[R]) throw new Error("未知 REVERT=" + R); INJECTS[R](F); }

const has = (s, x) => s.includes(x);
let pass = 0; const red = [];
const check = (name, ok) => { if (ok) pass += 1; else red.push(name.slice(0, name.indexOf(" "))); };
const live = F["test-720-six-phases-and-ai-targets-live.js"];

check("A1 720 通用 AI【拆解】：realHandFoe 单一判据覆盖评分与选目标两处，偷窃保持原口径",
  has(F["battle-ai-tactics.js"], "const realHandFoe = (ctx, foes) => ctx.withHand(ctx.alive(foes).filter(u =>")
  && has(F["battle-ai-tactics.js"], "!window.BattleStatusCards?.isStatus?.(c)")
  && has(F["battle-ai-tactics.js"], "own || realHandFoe(ctx, foes)")
  && has(F["battle-ai-tactics.js"], "if (card.discardTarget) return statusHolder(team, actor) || realHandFoe(ctx, foes);")
  && has(F["battle-ai-tactics.js"], "if (card.stealCard) return statusHolder(team, actor) || ctx.withHand(foes);")
  && has(F["battle-ai-tactics.js"], "720【拆解】"));
check("A2 720 敌方弃牌/结束阶段：endPhaseStep 挂起 + 专用续跑闭包 + flush 消费 + 瞬态登记/回合清理",
  has(F["battle-end-phase.js"], "if (b.fateEyePrompt) return false;")
  && has(F["battle-end-phase.js"], "720【敌方弃牌/结束阶段同类断续】")
  && has(F["battle-turn-completion.js"], "b._fateEyeEndPhaseResume = async () => {")
  && has(F["battle-turn-completion.js"], "const ok = endPhase.run(state, unit);")
  && has(F["emil-fate-eye-resume.js"], "const endPhase = b._fateEyeEndPhaseResume;")
  && has(F["emil-fate-eye-resume.js"], "delete b._fateEyeEndPhaseResume;")
  && has(F["emil-fate-eye-resume.js"], "delete b._fateEyeTurnResume;")
  && has(F["store-compact.js"], '"_fateEyeEndPhaseResume",')
  && has(F["battle-turn-state.js"], "delete b._fateEyeEndPhaseResume;"));
check("A3 720 实机 12 条：6 阶段 × 改判/不发动、AI 拆解、触手陷阱、快乐特效、神影手",
  (live.match(/ck\("S\d/g) || []).length === 12
  && has(live, 'ck("S1 敌方 6 阶段')
  && has(live, 'ck("S3 弃牌/结束阶段')
  && has(live, 'ck("S5 弃牌/结束阶段收口后才推进回合')
  && has(live, 'ck("S7 通用 AI 拆解')
  && has(live, 'ck("S9 触手陷阱')
  && has(live, 'ck("S10 触手爱抚有快乐攻击特效')
  && has(live, 'ck("S11 神影手不能指定没有牌')
  && has(live, "for (const phase of [1, 2, 3, 4, 5, 6])")
  && has(live, '["改判", "不发动"]'));
check("A4 720 登记 catalog / 日记 §720、临时诊断脚本不入库",
  has(F["qa-test-catalog.js"], '"test-720-six-phases-and-ai-targets-live.js",')
  && has(F["qa-test-catalog.js"], '"check-720-six-phases-and-ai-targets.js",')
  && has(F["diary"], "## §720 敌方六阶段与通用 AI 拆解修复")
  && F["diagList"] === "");
check("A5 189 行硬约束：本轮改动模块均在限内",
  ["battle-ai-tactics.js", "battle-end-phase.js", "battle-turn-completion.js",
    "emil-fate-eye-resume.js", "store-compact.js", "battle-turn-state.js"]
    .every(fn => F[fn].split("\n").length <= 189));

console.log(`720 敌方六阶段 / 通用 AI 拆解 / 目标判据护栏  ${pass} / 5`);
if (R) {
  const want = EXPECTED[R] || [];
  const own = red.filter(x => want.includes(x)).length;
  const other = red.filter(x => !want.includes(x));
  console.log(`REVERT=${R} ${own >= 1 && !other.length ? "PRECISE_OK" : "IMPRECISE"} own=${own} other=${other.join(",")}`);
} else {
  console.log(`RED=${JSON.stringify(red)}`);
  if (red.length) process.exitCode = 1;
}
