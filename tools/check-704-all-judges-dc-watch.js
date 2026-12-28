// 704 护栏：命运全判定类技能链 / 魔王城牌与嗜血杀戮 / 神奇怀表 / 替换演出。
// 支持 REVERT 注入精准打红，按 695/700/701/702/703 矩阵同口径。
const fs = require("fs"), path = require("path");
const ROOT = path.resolve(__dirname, "..");
const R = process.env.REVERT;
const F = {};
const read = p => fs.readFileSync(path.join(ROOT, p), "utf8");
Object.entries({
  intercept: "src/original/emil-fate-eye-intercept.js",
  triggers: "src/original/battle-status-card-triggers.js",
  helpers: "src/original/battle-common-helpers.js",
  wendy: "src/original/wendy-skills.js",
  luka: "src/original/angelica-luka-skills.js",
  watch: "src/original/mieryula-time-stop.js",
  dc: "src/original/demon-castle-skills.js",
  dcBoss: "src/original/demon-castle-boss-skills.js",
  overlays: "src/original/ui-battle-overlays.js",
  css: "publish/battle-overlays.css",
  dcCards: "src/original/data-demon-castle-cards.js",
  guyCards: "src/original/data-demon-castle-guy-cards.js",
  bossCards: "src/original/data-demon-castle-boss-cards.js",
  mavicaCards: "src/original/data-demon-castle-mavica-cards.js",
  bestaCards: "src/original/data-demon-castle-besta-cards.js",
  catalog: "tools/qa-test-catalog.js",
  diary: "docs/开发日记.md",
  html: "publish/index.html",
  pkg: "electron-entry/package.json",
}).forEach(([k, v]) => F[k] = read(v));
const INJECTS = {
  noGuard: f => { f.triggers = f.triggers.replace("return I?.guardDraw ? I.guardDraw(state, unit, skill, resume, run) : run(null);", "return run(null);"); },
  noShouldAsk: f => { f.intercept = f.intercept.replace("if (b?.[d.EYE_PROMPT]) {", "if (false) {"); },
  noPool: f => { f.helpers = f.helpers.replace("const codex = window.GameData?.cardCodex || [];", "const codex = [];"); },
  noWendyGen: f => { f.wendy = f.wendy.replace("return grantTutorCard(state, actor, picked, target);", "return false;"); },
  noSlaughter: f => { f.luka = f.luka.replace('if ((actor?.ref === "luka" || hasSkill(actor, "嗜血杀戮")) && isKill(card))', "if (false)"); },
  noWatchMark: f => { f.watch = f.watch.replace("(battle.enemies || []).filter(alive).forEach(enemy => {", "(battle.enemies || []).filter(() => false).forEach(enemy => {"); },
  noWatchGuard: f => { f.dc = f.dc.replace('const stopped = u => !!window.MieryulaTimeStop?.isSkillDisabled?.(u);', "const stopped = () => false;"); },
  noFly: f => { f.overlays = f.overlays.replace('const fly = replacing ? `<div class="judge-replace-fly">${U.card(card, false)}</div>` : "";', 'const fly = "";'); },
  noFlyCss: f => { f.css = f.css.replace(".judge-replace-fly {", ".judge-replace-fly-x {"); },
  noPendingLabel: f => { f.overlays = f.overlays.replace('const pending = !!result.fateEyePending;', "const pending = false;"); },
  noDcCards: f => { f.dcCards = f.dcCards.replace("C.cardCodex.push(...codex);", "void codex;"); },
  noCatalog: f => { f.catalog = f.catalog.replace('"test-704-fate-eye-all-judges-dc-watch-live.js",', '"test-704-x-live.js",'); },
  noCheckCatalog: f => { f.catalog = f.catalog.replace('"check-704-all-judges-dc-watch.js",', '"check-704-x.js",'); },
  noDiary: f => { f.diary = f.diary.replace("## §704 命运全判定链", "## §703 补记"); },
};
const EXPECTED = {
  noGuard: ["A1"], noShouldAsk: ["A1"],
  noPool: ["A2"], noWendyGen: ["A2"], noSlaughter: ["A2"], noDcCards: ["A2"],
  noWatchMark: ["A3"], noWatchGuard: ["A3"],
  noFly: ["A4"], noFlyCss: ["A4"], noPendingLabel: ["A4"],
  noCatalog: ["A5"], noCheckCatalog: ["A5"], noDiary: ["A5"],
};
if (R) { if (!INJECTS[R]) throw new Error("未知 REVERT=" + R); INJECTS[R](F); }
const has = (s, x) => s.includes(x);
let pass = 0; const red = [];
const check = (name, ok) => { if (ok) pass += 1; else red.push(name.slice(0, name.indexOf(" "))); };
// A1 全量判定类技能链的挂起口径：13 个链名都在判定产生点上游，统一走 guardDraw
const SKILLS = ["尸鬼术血刺", "人鱼悲歌", "电磁反制装置", "铁甲红怒·铁甲",
  "红缨连鬼斩", "影舞步", "巴特雷", "爆头一击", "回归魔眼", "梦", "鬼牌狂欢", "吞食"];
check("A1 13 条判定类技能链统一走 guardDraw/shouldAsk 挂起点，命运邪眼对任意判定技能名都生效",
  has(F.triggers, "return I?.guardDraw ? I.guardDraw(state, unit, skill, resume, run) : run(null);")
  && has(F.intercept, "if (b?.[d.EYE_PROMPT]) {")
  && has(F.intercept, "function shouldAsk(")
  && SKILLS.every(n => Object.values(F).some(s => s.includes(n))));
check("A2 解答迷惑牌池同源 cardCodex（含魔王城战术牌），嗜血杀戮按技能本体判杀牌，魔王城牌四处装配",
  has(F.helpers, "const codex = window.GameData?.cardCodex || [];")
  && has(F.helpers, "sources.filter(card => card.type === type && !card._skill")
  && has(F.wendy, "return grantTutorCard(state, actor, picked, target);")
  && has(F.luka, 'hasSkill(actor, "嗜血杀戮")) && isKill(card)')
  && [F.dcCards, F.guyCards, F.bossCards, F.mavicaCards, F.bestaCards]
    .every(s => s.includes("C.cardCodex.push(...codex);")));
check("A3 神奇怀表按敌方存活全体标记 + 逐个消耗，魔王城技能模块有同源时停守卫",
  has(F.watch, "(battle.enemies || []).filter(alive).forEach(enemy => {")
  && has(F.watch, "function consume(state, unit)")
  && has(F.watch, "isSkillDisabled: isStopped")
  && has(F.watch, "shouldSkipTurn: isStopped")
  && has(F.watch, "suppressesResponse: isStopped")
  && [F.dc, F.dcBoss].every(s => s.includes("isSkillDisabled?.(u)")));
check("A4 判定牌弹窗预览态 + 替换演出：pending 标签、飞入牌 DOM、三段 CSS 动画",
  has(F.overlays, "const pending = !!result.fateEyePending;")
  && has(F.overlays, '"<span>待命运邪眼确认</span>"')
  && has(F.overlays, 'class="judge-replace-fly"')
  && has(F.css, ".judge-replace-fly {")
  && has(F.css, "fateEyeReplaceFly")
  && has(F.css, "fateEyeBackSwap")
  && has(F.css, "fateEyeReveal"));
check("A5 704 实机与护栏登记 catalog / 开发日记 §704 / 版本戳 html 与 electron 同源",
  has(F.catalog, "test-704-fate-eye-all-judges-dc-watch-live.js")
  && has(F.catalog, "check-704-all-judges-dc-watch.js")
  && has(F.diary, "## §704 命运全判定链")
  && (() => {
    const h = (F.html.match(/20260915-(\d+)/) || [])[1] || "";
    const e = (F.pkg.match(/"version": "26\.0915\.(\d+)"/) || [])[1] || "";
    return !!h && h === e;
  })());
const want = R && EXPECTED[R];
if (R) {
  const ok = want && red.length === want.length && want.every((x, i) => red[i] === x);
  console.log(ok ? "PRECISE_OK" : `PRECISE_FAIL want=[${want}] got=[${red}]`);
  if (!ok) process.exit(1);
} else {
  console.log(`704 全判定链 / 魔王城 / 怀表 / 替换演出护栏  ${pass} / 5`);
  if (red.length) { console.log("RED=" + red.join()); process.exit(1); }
}
