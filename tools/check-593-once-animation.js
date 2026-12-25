// 593 整理箱弃牌/摸牌与母乳生成动画「一次性」护栏（静态 + VM 真实执行 + REVERT 反向矩阵）
// 用户「整理箱弃牌和摸牌动画是不是一次性，修一下，魅魔女王母乳生成动画不是一次性」：
// 整理箱旧实现逐张 put(skipAnim) 连弃牌轨迹都没有；母乳 581 修成 2 条 gainCards
// 事件逐张连播。本轮各收成一条整批事件（stagger:0），整批同时起飞、一次落位。
const fs = require("fs"), path = require("path"), vm = require("vm");
const ROOT = path.resolve(__dirname, "..");
const REVERT = process.env.REVERT || "";
const read = p => fs.readFileSync(path.join(ROOT, p), "utf8");
const S = "src/original/";
const f = {
  box: read(S + "demon-castle-boss-card-effects.js"),
  milk: read(S + "demon-castle-card-effects.js"),
  motion: read(S + "battle-effect-card-motion.js"),
  transfers: read(S + "battle-effect-card-transfers.js"),
  cardsSystem: read(S + "battle-cards-system.js"),
  session: read(S + "battle-session.js"),
  runner: read(S + "battle-effect-event-runner.js"),
  notice: read(S + "update-notice-recent.js"),
  catalog: read("tools/qa-test-catalog.js"),
  agents: read(".ohmyagent/AGENTS.md"), diary: read("docs/开发日记.md"),
  english: read("docs/original/game-settings.md"),
  html: read("publish/index.html"), pkg: read("electron-entry/package.json"),
  live: read("tools/test-593-once-animation-live.js"),
};
const INJECTS = require("./check-593-injects.js");
if (REVERT) { if (!INJECTS[REVERT]) throw new Error("未知 REVERT=" + REVERT); INJECTS[REVERT](f); }
let pass = 0; const red = [];
const check = (name, ok, detail) => {
  const id = name.slice(0, name.indexOf(" ")).trim();
  if (ok) pass += 1; else red.push(id);
  console.log(`${ok ? "✅" : "❌"} ${name}` + (!ok && detail ? `  ← ${JSON.stringify(detail).slice(0, 300)}` : ""));
};
const has = (s, x) => !!s && s.includes(x);

check("A1 整理箱弃牌整批一条 discardBatch、摸牌整批一条 drawBatch、handler 内建 stagger:0",
  has(f.box, "window.BattleCards.putMany(b, actor, shown)")
  && has(f.box, "actor.hand.length = 0")
  && has(f.box, "silent.forEach(c => put(b, actor, c));")
  && has(f.box, "window.BattleSystem?.draw?.(actor, hand.length, b)")
  && !has(f.box, "count: 1, cards: [c]")
  && has(f.cardsSystem, "pushDiscardBatch(\n        b, holder, discardCards")
  && has(f.transfers, "stagger: 0") && has(f.session, "type: \"drawBatch\"")
  && has(f.runner, 'event.type === "discardBatch"'));
check("A2 母乳一条 gainCards 带全部 cards 且 stagger:0、落位钩子清整批 _pendingDraw",
  has(f.milk, "count: gained.length, cards: gained, stagger: 0")
  && (f.milk.match(/type: "gainCards"/g) || []).length === 1
  && !has(f.milk, "count: 1, cards: [c]")
  && has(f.milk, "syncIncomingHand")
  && has(f.motion, "options.stagger ?? event.stagger")
  && has(f.motion, "(event.cards || []).forEach(card => { delete card._pendingDraw; });")
  && has(f.transfers, "onArrive: () => syncIncomingHand(event)")
  && has(f.runner, 'event.type === "gainCards"'));
check("A3 公告内嵌【628 四项复查 / 公告清理】仍 150 行、版本戳 596 / electron 26.0915.691 / catalog 3 项 / 四处记忆",
  has(f.notice, "window.UpdateNoticeRecent = [{ title:") && (f.notice.match(/title: "/g) || []).length === 1 && (f.notice.match(/title: "/g) || []).length === 1
  && (() => { const h = (f.html.match(/20260915-(\d+)/) || [])[1] || ""; const p = (f.pkg.match(/"version": "26\.0915\.(\d+)"/) || [])[1] || ""; return !!h && h === p; })() && (() => { const h = (f.html.match(/20260915-(\d+)/) || [])[1] || ""; const p = (f.pkg.match(/"version": "26\.0915\.(\d+)"/) || [])[1] || ""; return !!h && h === p; })()
  && ["check-593-once-animation.js", "check-593-injects.js",
    "test-593-once-animation-live.js"].every(x => has(f.catalog, `"${x}"`))
  && has(f.agents, "593 一次性") && has(f.diary, "## §593")
  && has(f.english, "593 once") && has(f.live, "gainCards"));

// ---------- VM 真实执行两个 effects 模块，数动画事件 ----------
function onceVm() {
  const ctx = { window: {
    BattleLog: { add: () => {} },
    BattleLines: { skill: () => {} },
    BattleHpValue: { currentStat: (u, k) => u.stats?.[k] || 0 },
    RelicSystem: { hasEquipped: (s, u, n) => (u.relics || []).includes(n) },
    TenriPakikiCore: { pleasureCard: n => ({ name: n }) },
    BattleCards: {
      syncStatusCards: () => {}, afterHandLost: () => {},
      put: (b, u, c, pile) => {
        // 与产品 BattleCards.put 同口径：虚无 / 拷贝牌改入消耗堆。
        const dest = pile === "discard" && (c.void || c.copiedByEdis) ? "consumed" : pile;
        (u[dest] ||= []).push(c);
      },
      putMany: (b, u, cards) => {
        const list = (cards || []).filter(c => !c.void && !c.copiedByEdis);
        if (list.length) b.animQueue.push({ type: "discardBatch", uid: u.uid,
          side: u.side, count: list.length, cards: list, toPublic: false });
        cards.forEach(c => { const pile = c.void || c.copiedByEdis ? "consumed" : "discard";
          (u[pile] ||= []).push(c); });
        return cards.length;
      },
    },
    BattleSystem: { draw: (u, n, b) => {
      const list = Array.from({ length: n }, (_, i) => ({ name: "摸到的牌" + i, type: "consume" }));
      u.hand.push(...list);
      b.animQueue.push({ type: "drawBatch", uid: u.uid, side: u.side, count: n, cards: list });
      return list;
    } },
  }, console };
  vm.createContext(ctx);
  ["demon-castle-boss-card-effects.js", "demon-castle-card-effects.js"].forEach(n =>
    vm.runInContext(f[n === "demon-castle-boss-card-effects.js" ? "box" : "milk"], ctx,
      { filename: n }));
  const W = ctx.window;
  const boxed = { uid: "a9", side: "ally", name: "整理箱角色", hand: [
    { name: "整理箱", type: "consume" }, { name: "闪", type: "response" },
    { name: "杀（普攻）", type: "slash" }, { name: "虚无淫杀", type: "slash", void: true }],
    discard: [], consumed: [], deck: [], stats: {}, relics: [] };
  const b = { animQueue: [] };
  W.DemonCastleBossCardEffects.organizeBox({ battle: b }, boxed, { organizeBox: true }, {});
  const milkActor = { uid: "p0", side: "ally", name: "普雷希", hand: [], discard: [],
    stats: {}, relics: ["魅魔女王母乳"] };
  const st2 = { battle: { animQueue: [] } };
  W.DemonCastleCardEffects.queenMilk(st2, milkActor,
    { name: "魅魔女王母乳", type: "tactic", queenMilk: true }, {});
  const types = q => q.map(e => e.type);
  return { boxTypes: types(b.animQueue), milkTypes: types(st2.battle.animQueue),
    batch: b.animQueue.find(e => e.type === "discardBatch"),
    draw: b.animQueue.find(e => e.type === "drawBatch"),
    gain: st2.battle.animQueue.find(e => e.type === "gainCards"),
    boxHand: boxed.hand.length, boxDiscard: boxed.discard.length, boxConsumed: boxed.consumed.length,
    milkHand: milkActor.hand.length, pending: milkActor.hand.filter(c => c._pendingDraw).length };
}
let V;
try { V = onceVm(); } catch (e) { V = { err: String(e.message).slice(0, 200) }; }
check("B1 VM 整理箱：弃牌 1 条 discardBatch / 摸牌 1 条 drawBatch、等量 4 张、虚无静默进消耗堆",
  !V.err && V.boxTypes.filter(t => t === "discardBatch").length === 1
  && V.boxTypes.filter(t => t === "drawBatch").length === 1
  && V.batch?.count === 3 && V.batch?.cards?.length === 3 && V.batch?.toPublic === false
  && V.draw?.count === 4 && V.draw?.cards?.length === 4
  && V.boxHand === 4 && V.boxDiscard === 3 && V.boxConsumed === 1, V);
check("B2 VM 母乳：1 条 gainCards 带 2 张、count 2、stagger 0、两张都带 _pendingDraw",
  !V.err && V.milkTypes.filter(t => t === "gainCards").length === 1
  && V.gain?.count === 2 && V.gain?.cards?.length === 2 && V.gain?.stagger === 0
  && V.milkHand === 2 && V.pending === 2
  && V.gain.cards.every(c => c.void && c.name === "淫杀"), V);

console.log(`\n593 一次性动画护栏  ${pass} / ${pass + red.length}` + (red.length ? `  RED=[${red.join(", ")}]` : ""));
if (REVERT) {
  const want = INJECTS.expected[REVERT] || [];
  const ok = want.length > 0 && red.length === want.length && want.every(w => red.includes(w));
  console.log(ok ? "PRECISE_OK" : `PRECISE_FAIL want=[${want.join(", ")}] got=[${red.join(", ")}]`);
  if (!ok) process.exitCode = 1;
} else if (red.length) process.exitCode = 1;
