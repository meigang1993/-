// 711 护栏：命运邪眼 × 连击/全体/连续全体 上下文的断续 BUG 修复挂点。
// 支持 REVERT 注入精准打红，按 101+48 矩阵同口径。
const fs = require("fs"), path = require("path");
const ROOT = path.resolve(__dirname, "..");
const R = process.env.REVERT;
const F = {};
Object.entries({
  lifecycle: "src/original/battle-damage-lifecycle.js",
  intercept: "src/original/emil-fate-eye-intercept.js",
  resume: "src/original/emil-fate-eye-resume.js",
  eye: "src/original/emil-fate-eye.js",
  queue: "src/original/battle-reaction-queue.js",
  store: "src/original/battle-reaction-queue-store.js",
  compact: "src/original/store-compact.js",
  checkpoint: "src/original/battle-save-checkpoint-validation.js",
  turnState: "src/original/battle-turn-state.js",
  bundles: "tools/publish-bundles.json",
  catalog: "tools/qa-test-catalog.js",
  diary: "docs/开发日记.md",
}).forEach(([k, v]) => F[k] = fs.readFileSync(path.join(ROOT, v), "utf8"));
const INJECTS = {
  noQueueFn: f => { f.lifecycle = f.lifecycle.replace("  function queueLockedHit(state, kind, args) {", "  function queueLockedHitRemoved(state, kind, args) {"); },
  noFateGuard: f => { f.lifecycle = f.lifecycle.replace("if (!b?.fateEyePrompt || !Q?.enqueue) return;", "if (!Q?.enqueue) return;"); },
  noDamageHook: f => { f.lifecycle = f.lifecycle.replace('      queueLockedHit(state, "damage", { actor, target, amount, source, card });\n', ""); },
  noDirectHook: f => { f.lifecycle = f.lifecycle.replace('      queueLockedHit(state, "direct", { actor, target, amount, source, card, delay });\n', ""); },
  noDamageAction: f => { f.lifecycle = f.lifecycle.replace("      : Q.damageAction(args.actor, args.target, args.amount, args.source, args.card);", "      : null;"); },
  noDirectAction: f => { f.lifecycle = f.lifecycle.replace("Q.directDamageAction(args.actor, args.target, args.amount, args.source,", "Q.damageAction(args.actor, args.target, args.amount, args.source,"); },
  noFlush: f => { f.resume = f.resume.replace("    if (b.reactionQueue?.length && Q?.flush) {", "    if (false) {"); },
  noFlushGuard: f => { f.resume = f.resume.replace("      if (b[d.EYE_PROMPT] || b.locked) return true;", ""); },
  noEnqueue: f => { f.queue = f.queue.replace("    enqueue: store.enqueue,", "    enqueue: () => false,"); },
  noCompact: f => { f.compact = f.compact.replace('"kaiichiShareQueue", "reactionQueue", "pendingTargetUids",', '"kaiichiShareQueue", "pendingTargetUids",'); },
  noCatalog: f => { f.catalog = f.catalog.replace('"test-711-judge-context-matrix-live.js",', '"test-711-x-live.js",'); },
  noCheckCatalog: f => { f.catalog = f.catalog.replace('"check-711-judge-context-matrix.js",', '"check-711-x.js",'); },
  noDiary: f => { f.diary = f.diary.replace("## §711 判定类技能 × 连击/全体/连续全体上下文复核", "## §710 补记"); },
};
const EXPECTED = {
  noQueueFn: ["A1"], noFateGuard: ["A2"], noDamageHook: ["A1"], noDirectHook: ["A1"],
  noDamageAction: ["A1"], noDirectAction: ["A1"], noFlush: ["A3"], noFlushGuard: ["A3"],
  noEnqueue: ["A1"], noCompact: ["A4"],
  noCatalog: ["A5"], noCheckCatalog: ["A5"], noDiary: ["A5"],
};
if (R) { if (!INJECTS[R]) throw new Error("未知 REVERT=" + R); INJECTS[R](F); }
const has = (s, x) => s.includes(x);
let pass = 0; const red = [];
const check = (name, ok) => { if (ok) pass += 1; else red.push(name.slice(0, name.indexOf(" "))); };
check("A1 挂起期伤害动作单一真相源：damage / directDamage 两个 locked 早退分支都排队，其他提示不接管",
  has(F.lifecycle, "function queueLockedHit(state, kind, args) {")
  && has(F.lifecycle, "queueLockedHit(state, \"damage\", { actor, target, amount, source, card });")
  && has(F.lifecycle, "queueLockedHit(state, \"direct\", { actor, target, amount, source, card, delay });")
  && has(F.lifecycle, "Q.directDamageAction(args.actor, args.target, args.amount, args.source,")
  && has(F.lifecycle, ": Q.damageAction(args.actor, args.target, args.amount, args.source, args.card);")
  && has(F.queue, "enqueue: store.enqueue,")
  && has(F.store, "function damageAction(actor, target, amount, source, card)")
  && has(F.store, "function directDamageAction(actor, target, amount, source, card, delay = 0)"));
check("A2 新排队只认 fateEyePrompt 挂起，captureHitContinuation 等既有 locked 纪律原样保留",
  has(F.lifecycle, "// 其他 locked 提示（手动闪避/护驾/交牌）沿用既有 captureHitContinuation 口径。")
  && has(F.lifecycle, "if (!b?.fateEyePrompt || !Q?.enqueue) return;")
  && (F.lifecycle.match(/state\.battle\?\.locked/g) || []).length === 2
  && has(F.queue, "function captureHitContinuation(battle, actor, target, amount, source, card, remainingHits, group = null)")
  && has(F.queue, "if (!battle.locked) return false;")
  && JSON.parse(F.bundles)["battle-rules"].indexOf("emil-fate-eye-resume.js")
     < JSON.parse(F.bundles)["battle-rules"].indexOf("emil-fate-eye-intercept.js"));
check("A3 收口统一驱动：解锁后先按序补跑反应队列，补跑再次挂起时保留回合续跑闭包",
  has(F.resume, "if (b.reactionQueue?.length && Q?.flush) {")
  && has(F.resume, "Q.flush(state, window.BattleSystem?.damage);")
  && has(F.resume, "if (b[d.EYE_PROMPT] || b.locked) return true;")
  && has(F.intercept, "if (!b[d.EYE_PROMPT]) { b._fateEyePendingResumes = []; flushPhaseResume(state); }")
  && has(F.eye, "window.EmilFateEyeIntercept?.flushPhaseResume?.(state);")
  && has(F.queue, "if (activateShare(state) || battle.locked) return false;")
  && has(F.queue, "while (current(state) && state.battle === battle && battle.reactionQueue?.length && !battle.locked)"));
check("A4 反应队列动作落盘 / 检查点 / 回合清理同源瞬态登记",
  has(F.compact, '"kaiichiShareQueue", "reactionQueue", "pendingTargetUids",')
  && has(F.checkpoint, '"millerShare", "kaiichiShare", "kaiichiShareQueue", "supportHandoff", "reactionQueue",')
  && has(F.turnState, "b.reactionQueue = null;"));
check("A5 711 实机 / 护栏登记 catalog 与开发日记 §711",
  has(F.catalog, '"test-711-judge-context-matrix-live.js",')
  && has(F.catalog, '"check-711-judge-context-matrix.js",')
  && has(F.diary, "## §711 判定类技能 × 连击/全体/连续全体上下文复核"));
console.log(`711 判定技能 × 连击/全体/连续全体护栏  ${pass} / 5`);
if (R) {
  const own = red.filter(x => (EXPECTED[R] || []).includes(x)).length;
  const other = red.filter(x => !(EXPECTED[R] || []).includes(x));
  console.log(`REVERT=${R} ${own >= 1 && !other.length ? "PRECISE_OK" : "IMPRECISE"} own=${own} other=${other.join(",")}`);
} else console.log(`RED=${JSON.stringify(red)}`);
