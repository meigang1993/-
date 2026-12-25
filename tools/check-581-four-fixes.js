// 581 四项修复护栏：母乳生成牌 / 女王威压触发流程 / 反击按钮 / 暗属性攻击特效
// 用法：node tools/check-581-four-fixes.js [REVERT=<key>]
const fs = require("fs");
const path = require("path");
const ROOT = path.resolve(__dirname, "..");
const REVERT = process.env.REVERT || "";
const read = f => fs.readFileSync(path.join(ROOT, f), "utf8");
const f = {
  milk: read("src/original/demon-castle-card-effects.js"),
  preshi: read("src/original/preshi-skills.js"),
  resolution: read("src/original/battle-damage-resolution.js"),
  runner: read("src/original/battle-effect-event-runner.js"),
  guest: read("src/original/guest-characters-skills.js"),
  fx: read("src/original/battle-dark-attack-fx.js"),
  overlays: read("publish/battle-overlays.css"),
  fxCss: read("publish/battle-dark-attack-fx.css"),
  html: read("publish/index.html"),
  pkg: read("electron-entry/package.json"),
  manifest: read("tools/publish-bundles.json"),
  catalog: read("tools/qa-test-catalog.js"),
  audit475: read("tools/check-475-memory-test-audit.js"),
  handView: read("src/original/ui-hand-view.js"),
  once: read("src/original/skill-once-per-turn.js"),
  playability: read("src/original/battle-card-playability.js"),
  greyLive: read("tools/test-581-relic-grey-live.js"),
  darkPowerFx: read("src/original/guest-dark-power-fx.js"),
  agents: read(".ohmyagent/AGENTS.md"),
  diary: read("docs/开发日记.md"),
  english: read("docs/original/game-settings.md"),
  notice: read("src/original/update-notice-recent.js"),
  live: read("tools/test-581-four-fixes-live.js"),
};
const INJECTS = require("./check-581-injects.js");
if (REVERT) {
  if (!INJECTS[REVERT]) throw new Error("未知 REVERT=" + REVERT);
  INJECTS[REVERT](f);
}
let pass = 0; const red = [];
const check = (name, ok) => {
  const id = name.slice(0, name.indexOf(" ") + 1).trim();
  if (ok) pass += 1; else red.push(id);
  console.log(`${ok ? "✅" : "❌"} ${name}`);
};
const has = (s, x) => !!s && s.includes(x);
check("A1 母乳生成牌走一条 gainCards 事件整批带 cards、stagger:0 一次落位、不再推无人消费的 draw 事件",
  has(f.milk, 'state.battle.animQueue?.push({ type: "gainCards", uid: actor.uid,')
  && has(f.milk, "count: gained.length, cards: gained, stagger: 0")
  && (f.milk.match(/type: "gainCards"/g) || []).length === 1
  && !/state\.battle\.animQueue\?\.push\(\{ type: "draw"/.test(f.milk)
  && has(f.milk, "syncIncomingHand"));
check("A2 女王威压数值链只写临时标记、不再在响应判定前播 line",
  has(f.preshi, "card._preshiDoubleOut = true") && has(f.preshi, "card._preshiDoubleIn = true")
  && !/line\(state, (actor|target), "女王威压(造成伤害|受到伤害)"\)/.test(f.preshi)
  && has(f.preshi, "emitDamageLine"));
check("A3 resolveDamage 读取标记即删、finishHit 仅真实命中才播表现",
  has(f.resolution, "delete effectiveCard._preshiDoubleOut")
  && has(f.resolution, "delete effectiveCard._preshiDoubleIn")
  && has(f.resolution, "!result.dodged && (result.hpLoss || result.blockLoss)")
  && has(f.resolution, "return finishHit(getHitWithoutDodge()("));
check("A4 暗属性攻击特效：事件分支 / 模块 / manifest / CSS 引用 / 关键类齐备",
  has(f.runner, 'event.type === "darkAttackFx"')
  && has(f.fx, "window.BattleDarkAttackFX") && has(f.fx, "U.center(")
  && has(f.manifest, '"battle-dark-attack-fx.js"')
  && has(f.html, "battle-dark-attack-fx.css")
  && has(f.fxCss, ".dark-attack-core") && has(f.fxCss, "darkAttackRing"));
check("A5 黑暗之力挂点推特效事件、按队列去重且不写牌对象持久标记",
  has(f.guest, "window.GuestDarkPowerFX?.cast?.(state, actor, target)")
  && has(f.darkPowerFx, 'q.push({ type: "darkAttackFx"')
  && has(f.darkPowerFx, 'q.some(e => e?.type === "darkAttackFx"')
  && !has(f.darkPowerFx, "_darkAttackFxDone")
  && has(f.manifest, '"guest-dark-power-fx.js"'));
check("A6 非锁定技反击面板按钮收成 flex 紧凑宽度（不被 grid 拉成整行）",
  has(f.overlays, ".counter-trigger-actions { grid-column: 1 / -1; display: flex;")
  && has(f.overlays, ".counter-trigger-actions button { flex: 0 0 auto; min-width: 96px; max-width: 180px; }"));
check("A7 版本戳两处互校且 ≥734（轮次无关）/ 公告内嵌【新副本内容】仍 1 期 1 条 / catalog 登记 3 项 / 475 计数 981",
  (() => { const a = (f.html.match(/20260915-(\d+)/) || [])[1] || '', b = (f.pkg.match(/"version": "26\.0915\.(\d+)"/) || [])[1] || ''; return !!a && a === b && Number(a) >= 734; })() && has(f.notice, "【新副本内容】")
  && (f.notice.match(/title: "/g) || []).length === 1
  && ["check-581-four-fixes.js", "check-581-injects.js", "test-581-four-fixes-live.js"]
    .every(x => has(f.catalog, `"${x}"`))
  && has(f.audit475, "C.tests.length === " + require("./qa-test-catalog.js").tests.length)
  && has(f.catalog, '"test-581-relic-grey-live.js"'));
check("A8 实机覆盖四项修复与零 JS 错误断言",
  ["A1 点击饰品技能栏", "B1 【闪】抵消", "B2 真实命中", "C1 所有非锁定技", "D1 黑色【杀】"]
    .every(x => has(f.live, x)) && has(f.live, "E1 浏览器零相关 JS 错误"));
check("A10 四处记忆同步：AGENTS / 开发日记 §581 / 英文契约 / 公告内嵌【新副本内容】",
  has(f.agents, "581 四项修复 + 582 主动饰品置灰全库复查")
  && has(f.diary, "## §581 四项修复 + §582 主动饰品置灰全库复查")
  && has(f.english, "581 four fixes and 582 active-relic grey-out audit (canonical)")
  && has(f.notice, "【新副本内容】"));
check("A9 主动饰品置灰：UI 传 disabled / 尸女乳房回合号登记 / 军令状不误判限一次 / 尸女乳房装备判据 / 16 件矩阵实机",
  has(f.handView, "skill.type === \"active\" && !state.usable")
  && has(f.once, '["ghoulBreast", (actor, battle) => actor.ghoulBreastTurn === battle?.turn]')
  && has(f.once, '"armyOrder",') && has(f.once, '"targetless", "noIntentCost", "virtual",')
  && has(f.playability, 'card?.ghoulBreast ? "尸女乳房"')
  && has(f.greyLive, "G1 全库主动饰品恰好 16 件") && has(f.greyLive, "G4 真实【尸女乳房】发动"));
check("A11 589 长期纪律：主动技次数用尽置灰已写入三处记忆（防后续新增技能漏补）",
  has(f.agents, "589 长期纪律：主动技没有次数（次数用尽）必须置灰")
  && has(f.diary, "## §589 主动技次数用尽置灰纪律")
  && has(f.english, "589 active-skill grey-out discipline (canonical)"));
console.log(`\n581 四项修复 + 饰品置灰护栏  ${pass} / ${pass + red.length}` + (red.length ? `  RED=[${red.join(", ")}]` : ""));
if (REVERT) {
  const want = INJECTS.expected[REVERT];
  const ok = red.length === want.length && want.every(x => red.includes(x));
  console.log(ok ? "PRECISE_OK" : `PRECISE_FAIL want=[${want}] got=[${red}]`);
  if (!ok) process.exitCode = 1;
} else if (red.length) process.exitCode = 1;
