// 714 护栏：命运邪眼在【杀】前置判定链（铁甲红怒 / 红缨连鬼斩等）挂起时，
// 攻击流程剩余段与卡牌收尾钩子的补跑纪律，防止改判/不发动后杀牌无效。
// 支持 REVERT 注入精准打红，按 101+48 矩阵同口径。
const fs = require("fs"), path = require("path");
const ROOT = path.resolve(__dirname, "..");
const R = process.env.REVERT;
const F = {};
Object.entries({
  attack: "src/original/battle-combat-attack-flow.js",
  combat: "src/original/battle-combat.js",
  resume: "src/original/emil-fate-eye-resume.js",
  intercept: "src/original/emil-fate-eye-intercept.js",
  compact: "src/original/store-compact.js",
  turnState: "src/original/battle-turn-state.js",
  hooks: "src/original/enemy-kill-hooks.js",
  pakiki: "src/original/tenri-pakiki-combat.js",
  headshot: "src/original/gerlot-revenge-skills.js",
  bundles: "tools/publish-bundles.json",
  catalog: "tools/qa-test-catalog.js",
  diary: "docs/开发日记.md",
}).forEach(([k, v]) => F[k] = fs.readFileSync(path.join(ROOT, v), "utf8"));
const INJECTS = {
  noTailRegister: f => { f.attack = f.attack.replace("      (state.battle._fateEyeAttackResumes ||= []).push(tail);", "      void tail;"); },
  noTailClosure: f => { f.attack = f.attack.replace("    const tail = () => settleAttack(state, actor, target, card, base, attacks, clashOk);", "    const tail = () => void base;"); },
  noSettleAttack: f => { f.attack = f.attack.replace("  function settleAttack(state, actor, target, card, base, attacks, clashOk) {", "  function settleAttackRemoved(state, actor, target, card, base, attacks, clashOk) {"); },
  noFinalizeDefer: f => { f.combat = f.combat.replace("if (battleAtStart?.fateEyePrompt) (battleAtStart._fateEyeCardFinalizes ||= []).push(fin); else fin();", "fin();"); },
  noAttackFlush: f => { f.resume = f.resume.replace("    const attacks = b._fateEyeAttackResumes;", "    const attacks = null;"); },
  noFinalFlush: f => { f.resume = f.resume.replace("    const finals = b._fateEyeCardFinalizes;", "    const finals = null;"); },
  noFlushGuard: f => { f.resume = f.resume.replace("      while (attacks.length && !b[d.EYE_PROMPT] && !b.locked) {", "      while (attacks.length) {"); },
  noFinalGuard: f => { f.resume = f.resume.replace("      while (finals.length && !b[d.EYE_PROMPT] && !b.locked) {", "      while (finals.length) {"); },
  noFlushDrive: f => { f.intercept = f.intercept.replace("if (!b[d.EYE_PROMPT]) { b._fateEyePendingResumes = []; flushPhaseResume(state); }", "if (!b[d.EYE_PROMPT]) { b._fateEyePendingResumes = []; }"); },
  noCompact: f => { f.compact = f.compact.replace('"_fateEyeAttackResumes", "_fateEyeCardFinalizes",', 'void 0,'); },
  noTurnClean: f => { f.turnState = f.turnState.replace("delete b._fateEyeAttackResumes; delete b._fateEyeCardFinalizes;", "void 0;"); },
  noChiyoHook: f => { f.hooks = f.hooks.replace("      card._chiyoExtra = red;", "      void red;"); },
  noPakikiStep: f => { f.pakiki = f.pakiki.replace("    const step = () => {", "    const stepRemoved = () => {"); },
  noHeadshotCommit: f => { f.headshot = f.headshot.replace("        resume?.();", "        void resume;"); },
  noCatalog: f => { f.catalog = f.catalog.replace('"test-714-slash-void-live.js",', '"test-714-x-live.js",'); },
  noCheckCatalog: f => { f.catalog = f.catalog.replace('"check-714-slash-void.js",', '"check-714-x.js",'); },
  noDiary: f => { f.diary = f.diary.replace("## §714 命运邪眼 × 杀牌前置判定吞伤害 BUG", "## §713 补记"); },
};
const EXPECTED = {
  noTailRegister: ["A1"], noTailClosure: ["A1"], noSettleAttack: ["A1"],
  noFinalizeDefer: ["A2"],
  noAttackFlush: ["A3"], noFinalFlush: ["A3"], noFlushGuard: ["A3"],
  noFinalGuard: ["A3"], noFlushDrive: ["A3"],
  noCompact: ["A4"], noTurnClean: ["A4"],
  noChiyoHook: ["A5"], noPakikiStep: ["A5"], noHeadshotCommit: ["A5"],
  noCatalog: ["A5"], noCheckCatalog: ["A5"], noDiary: ["A5"],
};
if (R) { if (!INJECTS[R]) throw new Error("未知 REVERT=" + R); INJECTS[R](F); }
const has = (s, x) => s.includes(x);
let pass = 0; const red = [];
const check = (name, ok) => { if (ok) pass += 1; else red.push(name.slice(0, name.indexOf(" "))); };
check("A1 攻击流程挂起登记：prepareSlash 内判定挂起时把剩余结算包成 tail 闭包登记瞬态队列，不重跑前置、行数合规",
  has(F.attack, "const tail = () => settleAttack(state, actor, target, card, base, attacks, clashOk);")
  && has(F.attack, "if (state.battle?.fateEyePrompt) {")
  && has(F.attack, "(state.battle._fateEyeAttackResumes ||= []).push(tail);")
  && has(F.attack, "function settleAttack(state, actor, target, card, base, attacks, clashOk) {")
  && has(F.attack, "if (checkDefeat(state) || state.battle?.locked) return;")
  && F.attack.split("\n").length <= 189);
check("A2 useCard 收尾钩子挂起期推迟：finalizeUse 登记 _fateEyeCardFinalizes，判定收口后再跑（连击链/clearPlayFlags 不早于判定结果）",
  has(F.combat, "const fin = () => cardResume?.finalizeUse(state, actor, target, card, counted);")
  && has(F.combat, "if (battleAtStart?.fateEyePrompt) (battleAtStart._fateEyeCardFinalizes ||= []).push(fin); else fin();")
  && F.combat.split("\n").length <= 190);
check("A3 续跑驱动：flushPhaseResume 在 reactionQueue 之后按序补跑 attackResumes 与 cardFinalizes，遇到新挂起保留队列；settle 收口统一调用",
  has(F.resume, "const attacks = b._fateEyeAttackResumes;")
  && has(F.resume, "while (attacks.length && !b[d.EYE_PROMPT] && !b.locked) {")
  && has(F.resume, "const finals = b._fateEyeCardFinalizes;")
  && has(F.resume, "while (finals.length && !b[d.EYE_PROMPT] && !b.locked) {")
  && has(F.resume, "if (b[d.EYE_PROMPT] || b.locked) return true;")
  && has(F.intercept, "if (!b[d.EYE_PROMPT]) { b._fateEyePendingResumes = []; flushPhaseResume(state); }"));
check("A4 瞬态纪律：两个闭包队列登记压缩落盘清理与回合流转清理，绝不落盘",
  has(F.compact, '"_fateEyeAttackResumes", "_fateEyeCardFinalizes",')
  && has(F.turnState, "delete b._fateEyeAttackResumes; delete b._fateEyeCardFinalizes;"));
check("A5 四条点名技能既有链的结算标记与 714 登记齐全（铁甲 / 鬼斩 / 梦 / 爆头、实机、护栏、日记、装配）",
  has(F.hooks, "card._chiyoExtra = red;")
  && has(F.hooks, "card.ignoreResponse = true;")
  && has(F.pakiki, "const step = () => {")
  && has(F.pakiki, 'window.BattleStatusCardTriggers?.drawJudge?.(state, unit, "梦", red, step)')
  && has(F.headshot, "        resume?.();")
  && has(F.headshot, "root.headshotMultiplier = multiplier;")
  && has(F.catalog, '"test-714-slash-void-live.js",')
  && has(F.catalog, '"check-714-slash-void.js",')
  && has(F.diary, "## §714 命运邪眼 × 杀牌前置判定吞伤害 BUG")
  && JSON.parse(F.bundles)["battle-rules"].indexOf("emil-fate-eye-resume.js")
     < JSON.parse(F.bundles)["battle-rules"].indexOf("emil-fate-eye-intercept.js"));
console.log(`714 命运邪眼 × 杀牌前置判定吞伤害护栏  ${pass} / 5`);
if (R) {
  const own = red.filter(x => (EXPECTED[R] || []).includes(x)).length;
  const other = red.filter(x => !(EXPECTED[R] || []).includes(x));
  console.log(`REVERT=${R} ${own >= 1 && !other.length ? "PRECISE_OK" : "IMPRECISE"} own=${own} other=${other.join(",")}`);
} else console.log(`RED=${JSON.stringify(red)}`);
