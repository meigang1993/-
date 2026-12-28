// 701 护栏：全量全体/连击上下文无断续 / 改判改变技能效果 / 判定产生点上游全量覆盖。
// 支持 REVERT 注入精准打红，按 700/698 矩阵同口径。
const fs = require("fs"), path = require("path");
const ROOT = path.resolve(__dirname, "..");
const R = process.env.REVERT;
const F = {};
const read = p => fs.readFileSync(path.join(ROOT, p), "utf8");
Object.entries({
  intercept: "src/original/emil-fate-eye-intercept.js",
  triggers: "src/original/battle-status-card-triggers.js",
  enemy: "src/original/enemy-skills.js",
  underwater: "src/original/underwater-train-skills.js",
  underwaterPrepare: "src/original/underwater-train-prepare-skills.js",
  ruins: "src/original/ruins-elite-prepare-skills.js",
  barrett: "src/original/manny-barrett-judge.js",
  gerlot: "src/original/gerlot-revenge-skills.js",
  boss: "src/original/demon-castle-boss-skills.js",
  kasim: "src/original/demon-castle-kasim-skills.js",
  kasimCommon: "src/original/demon-castle-kasim-common.js",
  muzan: "src/original/muzan-blood-thorn.js",
  pakiki: "src/original/tenri-pakiki-combat.js",
  machine: "src/original/machine-factory-skills.js",
  killHooks: "src/original/enemy-kill-hooks.js",
  compact: "src/original/store-compact.js",
  catalog: "tools/qa-test-catalog.js",
  diary: "docs/开发日记.md",
  html: "publish/index.html",
  pkg: "electron-entry/package.json",
}).forEach(([k, v]) => F[k] = read(v));
const INJECTS = {
  // 恢复挂起期直接揭牌 → A1 红
  noQueue: f => { f.intercept = f.intercept.replace("(b._fateEyePendingResumes ||= []).push(resume);", "void resume;"); },
  noDrain: f => { f.intercept = f.intercept.replace("if (!b[d.EYE_PROMPT]) drainPending(state);", "void state;"); },
  noStep: f => { f.killHooks = f.killHooks.split("const step = () => {").join("const stepRemoved = () => {"); },
  // 恢复按原牌算 success → A2 红
  noForcedSuccess: f => { f.triggers = f.triggers.replace("const success = successOf(card);", "const success = successOf({ suit: \"♠\" });"); },
  noForcedCard: f => { f.triggers = f.triggers.replace("const card = forced || unit.deck.pop()", "const card = unit.deck.pop()"); },
  noPass: f => { f.intercept = f.intercept.replace("b._fateEyePass = true;", "void 0;"); },
  // 判定产生点上游漏挂 → A3 红
  noKasimHook: f => { f.kasim = f.kasim.replace('drawJudge(state, kasim, "人鱼悲歌", step)', 'drawJudgeRemoved(state, kasim, "人鱼悲歌", step)'); },
  noMuzanHook: f => { f.muzan = f.muzan.replace('drawJudge(state, target, "尸鬼术血刺"', 'drawJudgeRemoved(state, target, "尸鬼术血刺"'); },
  noMachineHook: f => { f.machine = f.machine.replace('drawJudge(state.battle, target, "电磁反制装置"', 'drawJudgeRemoved(state.battle, target, "电磁反制装置"'); },
  noKillHook: f => { f.killHooks = f.killHooks.replace('drawJudge(state.battle, target, "铁甲红怒·铁甲"', 'drawJudgeRemoved(state.battle, target, "铁甲红怒·铁甲"'); },
  // 落盘瞬态 → A4 红
  noCompactQueue: f => { f.compact = f.compact.replace('"_fateEyePendingResumes",', ""); },
  // 登记 → A5 红
  noCatalog: f => { f.catalog = f.catalog.replace('"test-701-fate-eye-all-combo-live.js",', '"test-701-x-live.js",'); },
  noCheckCatalog: f => { f.catalog = f.catalog.replace('"check-701-fate-eye-all-combo.js",', '"check-701-x.js",'); },
  noDiary: f => { f.diary = f.diary.replace("## §701 全量全体", "## §700 补记"); },
};
const EXPECTED = {
  noQueue: ["A1"], noDrain: ["A1"], noStep: ["A1"],
  noForcedSuccess: ["A2"], noForcedCard: ["A2"], noPass: ["A2"],
  noKasimHook: ["A3"], noMuzanHook: ["A3"], noMachineHook: ["A3"], noKillHook: ["A3"],
  noCompactQueue: ["A4"],
  noCatalog: ["A5"], noCheckCatalog: ["A5"], noDiary: ["A5"],
};
if (R) { if (!INJECTS[R]) throw new Error("未知 REVERT=" + R); INJECTS[R](F); }
const has = (s, x) => s.includes(x);
let pass = 0; const red = [];
const check = (name, ok) => { if (ok) pass += 1; else red.push(name.slice(0, name.indexOf(" "))); };
check("A1 全量全体/连击上下文无断续：挂起期排队、settled 后 drainPending、连续链无前置 step 重入",
  has(F.intercept, "(b._fateEyePendingResumes ||= []).push(resume);")
  && has(F.intercept, "if (!b[d.EYE_PROMPT]) drainPending(state);")
  && has(F.intercept, "function drainPending(")
  && has(F.intercept, "while (pending.length && !b[d.EYE_PROMPT])")
  && ["kasim", "machine", "killHooks", "pakiki", "ruins"]
    .every(k => has(F[k], "const step = () => {"))
  // 尸鬼术血刺是无副作用的纯判据链，695 A3 口径保留 resume 闭包重入形式。
  && has(F.muzan, "() => afterDamage(state, actor, target, card, hpLoss, blockLoss, api)"));
check("A2 改判改变技能效果：run(forced) 用 successOf(card) 按改判牌结算、不发动通行证同源",
  has(F.triggers, "const card = forced || unit.deck.pop()")
  && has(F.triggers, "const success = successOf(card);")
  && has(F.intercept, "b._fateEyePass = true;")
  && has(F.intercept, "const forced = forcedCard(state)")
  && has(F.intercept, "e.fateEyeReplace = true;"));
// 全量判定产生点上游（12 个直接/复用判定源的技能链名）
const UPSTREAM = [
  [F.muzan, 'drawJudge(state, target, "尸鬼术血刺"'],
  [F.kasim, 'drawJudge(state, kasim, "人鱼悲歌", step)'],
  [F.machine, 'drawJudge(state.battle, target, "电磁反制装置"'],
  [F.killHooks, 'drawJudge(state.battle, target, "铁甲红怒·铁甲"'],
  [F.killHooks, 'drawJudge(state.battle, actor, "铁甲红怒·红怒"'],
  [F.killHooks, 'drawJudge(state.battle, actor, "红缨连鬼斩"'],
  [F.ruins, '"影舞步"'], [F.barrett, '"巴特雷"'], [F.gerlot, '"爆头一击"'],
  [F.boss, "回归魔眼"], [F.pakiki, '"梦"'],
  [F.underwaterPrepare, '"鬼牌狂欢"'], [F.underwaterPrepare, '"吞食"'],
];
check("A3 13 个判定产生点上游技能链名与 guardDraw/drawJudge 同源，覆盖全体与连击上下文",
  UPSTREAM.every(([s, n]) => has(s, n))
  && [F.enemy, F.underwater, F.ruins, F.barrett, F.gerlot, F.muzan, F.kasimCommon, F.triggers]
    .some(s => has(s, "guardDraw(") || has(s, "I.guardDraw")));
check("A4 挂起队列与改判牌名单登记落盘瞬态键，与 fateEyePrompt 同纪律",
  ["_fateEyePendingResumes", "_fateEyeReplacementUids", "_fateEyeForced", "_fateEyePassAll", "fateEyePrompt"]
    .every(k => has(F.compact, '"' + k + '"'))
  && has(F.compact, "if (eyePrompt || hadChelseaPrompt) battle.locked = false;"));
check("A5 701 实机与护栏登记 catalog / 开发日记 §701 / 版本戳 html 与 electron 同源",
  has(F.catalog, "test-701-fate-eye-all-combo-live.js")
  && has(F.catalog, "check-701-fate-eye-all-combo.js")
  && has(F.diary, "## §701 全量全体")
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
  console.log(`701 全量全体/连击 × 改判效果护栏  ${pass} / 5`);
  if (red.length) { console.log("RED=" + red.join()); process.exit(1); }
}
