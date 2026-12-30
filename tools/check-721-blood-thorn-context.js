// 721 护栏：尸鬼术血刺 × 连击/全体 × 命运邪眼改判或不发动专项实机的静态覆盖 +
// 挂起期队列 / 逐段续跑 / 预览接管锚点 + REVERT 注入精准打红（按 711/719/720 同口径）。
const fs = require("fs"), path = require("path");
const ROOT = path.resolve(__dirname, "..");
const R = process.env.REVERT;
const F = {};
for (const fn of fs.readdirSync(path.join(ROOT, "src", "original")).filter(x => x.endsWith(".js")))
  F[fn] = fs.readFileSync(path.join(ROOT, "src", "original", fn), "utf8");
for (const fn of ["test-721-blood-thorn-context-live.js", "qa-test-catalog.js"])
  F[fn] = fs.readFileSync(path.join(ROOT, "tools", fn), "utf8");
F["diary"] = fs.readFileSync(path.join(ROOT, "docs", "开发日记.md"), "utf8");
F["diagList"] = fs.readdirSync(path.join(ROOT, "tools")).filter(x => /^diag-721/.test(x)).join(",");
const INJECTS = {
  noQueue: f => { f["battle-damage-lifecycle.js"] = f["battle-damage-lifecycle.js"].replace(
    "Q.enqueue(state, action);", "void 0;"); },
  noBloodThornResume: f => { f["muzan-blood-thorn.js"] = f["muzan-blood-thorn.js"].replace(
    "() => afterDamage(state, actor, target, card, hpLoss, blockLoss, api)", "void 0"); },
  noPreviewAdopt: f => { f["emil-fate-eye-preview.js"] = f["emil-fate-eye-preview.js"].replace(
    "b.judgement = evt;", "void 0;"); },
  noLiveS1: f => { f["test-721-blood-thorn-context-live.js"] = f["test-721-blood-thorn-context-live.js"]
    .replace('ck("S1 血刺', 'void 0; ck("S1 移除'); },
  noLiveS4: f => { f["test-721-blood-thorn-context-live.js"] = f["test-721-blood-thorn-context-live.js"]
    .replace('ck("S4 改判改变血刺效果', 'void 0; ck("S4 移除'); },
  noLiveS8: f => { f["test-721-blood-thorn-context-live.js"] = f["test-721-blood-thorn-context-live.js"]
    .replace('ck("S8 数据层血刺', 'void 0; ck("S8 移除'); },
  noCatalog: f => { f["qa-test-catalog.js"] = f["qa-test-catalog.js"].replace(
    '"test-721-blood-thorn-context-live.js",', '"test-721-x-live.js",'); },
  noCheckCatalog: f => { f["qa-test-catalog.js"] = f["qa-test-catalog.js"].replace(
    '"check-721-blood-thorn-context.js",', '"check-721-x.js",'); },
  noDiary: f => { f["diary"] = f["diary"].replace("## §721 普通怪生命值与血刺上下文专项",
    "## §720 补记"); },
  diagLeft: f => { f["diagList"] = "diag-721-context.js"; },
};
const EXPECTED = {
  noQueue: ["A1"], noBloodThornResume: ["A1"], noPreviewAdopt: ["A1"],
  noLiveS1: ["A2"], noLiveS4: ["A2"], noLiveS8: ["A3"],
  noCatalog: ["A4"], noCheckCatalog: ["A4"], noDiary: ["A4"], diagLeft: ["A4"],
};
if (R) { if (!INJECTS[R]) throw new Error("未知 REVERT=" + R); INJECTS[R](F); }
const has = (s, x) => s.includes(x);
let pass = 0; const red = [];
const check = (name, ok) => { if (ok) pass += 1; else red.push(name.slice(0, name.indexOf(" "))); };
const live = F["test-721-blood-thorn-context-live.js"];
check("A1 血刺上下文链：真实伤害钩子逐段 resume、挂起期伤害段入反应队列、预览软接管",
  has(F["muzan-blood-thorn.js"], 'drawJudge(state, target, "尸鬼术血刺"')
  && has(F["muzan-blood-thorn.js"], "() => afterDamage(state, actor, target, card, hpLoss, blockLoss, api)")
  && has(F["muzan-blood-thorn.js"], "if (!result) return true;")
  && has(F["battle-damage-lifecycle.js"], "Q.enqueue(state, action);")
  && has(F["battle-damage-lifecycle.js"], "if (!b?.fateEyePrompt || !Q?.enqueue) return;")
  && has(F["emil-fate-eye-intercept.js"], "while (pending.length && !b[d.EYE_PROMPT])")
  && has(F["emil-fate-eye-preview.js"], "b.judgement = evt;")
  && has(F["emil-fate-eye-preview.js"], "evt.fateEyeRevealed = true;"));
check("A2 721 实机 9 条：血刺 × 连击/全体 × 改判/不发动 4 例逐段弹窗与无断续断言",
  (live.match(/ck\("S\d/g) || []).length === 9
  && has(live, 'ck("S1 血刺')
  && has(live, 'ck("S3 逐段弹窗补跑')
  && has(live, 'ck("S4 改判改变血刺效果')
  && has(live, 'ck("S5 伤害全落地')
  && has(live, 'ck("S6 4 例均不卡住')
  && has(live, 'for (const ctx of ["连击", "全体"])')
  && has(live, '["改判", "不发动"]')
  && has(live, "W.render()"));
check("A3 数据层血刺 / 命运邪眼 / 群体杀与连击卡牌齐备（实机 S8 同源）",
  has(live, 'ck("S8 数据层血刺')
  && has(live, 'sweepCard: cards.some(c => c.name === "机枪扫杀" && c.sweep)')
  && has(live, 'comboCard: cards.some(c => c.name === "组合进攻" && c.comboAttack)')
  && has(live, "bloodThornSkill:")
  && has(live, "fateEyeSkill:"));
check("A4 721 登记 catalog / 日记 §721、临时诊断脚本不入库",
  has(F["qa-test-catalog.js"], '"test-721-blood-thorn-context-live.js",')
  && has(F["qa-test-catalog.js"], '"check-721-blood-thorn-context.js",')
  && has(F["qa-test-catalog.js"], '"check-721-normal-enemy-hp.js",')
  && has(F["diary"], "## §721 普通怪生命值与血刺上下文专项")
  && F["diagList"] === "");
check("A5 189 行硬约束：本轮相关模块与两个新护栏均在限内",
  ["muzan-blood-thorn.js", "battle-damage-lifecycle.js", "emil-fate-eye-intercept.js",
    "emil-fate-eye-preview.js", "battle-reaction-queue.js"]
    .every(fn => F[fn].split("\n").length <= 189));
console.log(`721 血刺 × 连击/全体 × 命运改判或不发动护栏  ${pass} / 5`);
if (R) {
  const want = EXPECTED[R] || [];
  const own = red.filter(x => want.includes(x)).length;
  const other = red.filter(x => !want.includes(x));
  console.log(`REVERT=${R} ${own >= 1 && !other.length ? "PRECISE_OK" : "IMPRECISE"} own=${own} other=${other.join(",")}`);
} else {
  console.log(`RED=${JSON.stringify(red)}`);
  if (red.length) process.exitCode = 1;
}
