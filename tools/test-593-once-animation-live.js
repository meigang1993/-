// 593 一次性动画专项实机：整理箱弃牌/摸牌一条批量事件、母乳生成一条 gainCards
// 真实 publish 浏览器、真实点击链与 drain 动画队列，不 mock 结算。
process.env.PLAYWRIGHT_BROWSERS_PATH = process.env.PLAYWRIGHT_BROWSERS_PATH || "/data/workspace/.pw-browsers";
const path = require("path");
const { chromium } = require(require.resolve("playwright", { paths: [__dirname, "/data/workspace/repo"] }));
const HELP = require(path.join(__dirname, "..", "tests", "helpers", "preview-game.js"));
const R = [];
const ck = (n, ok, d) => { R.push([n, !!ok]); console.log(`${ok ? "OK" : "FAIL"} ${n}${d !== undefined ? " — " + JSON.stringify(d).slice(0, 340) : ""}`); };
const setup = (page, ally, equip) => page.evaluate(async ({ ally, equip }) => {
  const W = window, st = W.state;
  (st.testEquipment ||= {})[ally] = equip || [];
  await W.BattleSetup().create(st, "demon_castle", () => {},
    { test: true, enemies: [{ id: "demon_queen_thrall", name: "魔后的精奴", hp: 400,
      attack: 60, magic: 45, speed: 60 }], allyIds: [ally] });
  const b = st.battle, me = b.allies[0];
  b.phase = 4; b.activeUid = me.uid; b.locked = false; b.animQueue = [];
  st.battleLog = []; me.intent = 3; return true;
}, { ally, equip });
(async () => {
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage({ viewport: { width: 1600, height: 1000 } });
  const errors = HELP.collectErrors(page);
  try {
    await HELP.startRegressionBattle(page);
    // ── A 魅魔女王母乳：真实点击技能栏 → 一条 gainCards 整批落位 ──
    await setup(page, "preshi", ["魅魔女王母乳"]);
    await page.evaluate(() => window.render?.());
    await page.locator('[data-skill-index="3"]').click();
    await page.waitForTimeout(200);
    const A = await page.evaluate(() => {
      const W = window, st = W.state, me = st.battle.allies[0], q = st.battle.animQueue;
      const g = q.filter(e => e.type === "gainCards");
      return { meta: document.querySelector('meta[name="game-build"]')?.content || "",
        hand: me.hand.map(c => c.name), pending: me.hand.filter(c => c._pendingDraw).length,
        ev: q.map(e => e.type), gains: g.length, count: g[0]?.count,
        cards: g[0]?.cards?.length, stagger: g[0]?.stagger, used: !!me.usedQueenMilk };
    });
    ck("A1 母乳真实点击：恰好 1 条 gainCards、count/cards 2、stagger 0、零 draw 事件",
      A.hand.filter(n => n === "淫杀").length === 2 && A.pending === 2
      && A.gains === 1 && A.count === 2 && A.cards === 2 && A.stagger === 0
      && !A.ev.includes("draw") && A.used && A.meta === "20260915-625", A);
    const A2 = await page.evaluate(async () => {
      const W = window, st = W.state;
      await W.BattleEffects?.drain?.(st, () => {});
      await W.BattleEffects?.whenIdle?.();
      W.render?.();
      const me = st.battle.allies[0];
      return { pending: me.hand.filter(c => c._pendingDraw).length,
        cards: [...document.querySelectorAll(".play-card")].map(e => e.textContent.trim().slice(0, 12)),
        canPlay: me.hand.filter(c => c.void).every(c => W.BattleSystem.canPlay(me, c, st.battle)) };
    });
    ck("A2 drain 后整批 _pendingDraw 清零、2 张虚无【淫杀】真实渲染且可打出",
      A2.pending === 0 && A2.cards.filter(x => /淫杀/.test(x)).length === 2 && A2.canPlay, A2);

    // ── B 整理箱：真实模块调用 → 一条 discardBatch + 一条 drawBatch ──
    await setup(page, "preshi", []);
    const B = await page.evaluate(() => {
      const W = window, st = W.state, b = st.battle, me = b.allies[0];
      me.hand = [{ name: "整理箱", type: "consume" }, { name: "闪", type: "response" },
        { name: "杀（普攻）", type: "slash" }, { name: "蓄力", type: "tactic" }];
      me.deck = Array.from({ length: 8 }, (_, i) => ({ name: "摸到的牌" + i, type: "consume" }));
      me.discard = []; b.animQueue = [];
      W.DemonCastleBossCardEffects.organizeBox(st, me, { organizeBox: true }, {});
      const q = b.animQueue, d = q.filter(e => e.type === "discardBatch"),
        w = q.filter(e => e.type === "drawBatch");
      return { ev: q.map(e => e.type), discards: d.length, draws: w.length,
        dCount: d[0]?.count, dCards: d[0]?.cards?.length, toPublic: d[0]?.toPublic,
        wCount: w[0]?.count, wCards: w[0]?.cards?.length,
        hand: me.hand.length, discard: (me.pileStats?.discard || me.discard || []).length,
        pending: me.hand.filter(c => c._pendingDraw).length };
    });
    ck("B1 整理箱：弃牌恰好 1 条 discardBatch(4 张)、摸牌恰好 1 条 drawBatch(4 张)",
      B.discards === 1 && B.draws === 1 && B.dCount === 4 && B.dCards === 4
      && B.toPublic === false && B.wCount === 4 && B.wCards === 4
      && B.hand === 4 && B.discard === 4 && B.pending === 4, B);
    const B2 = await page.evaluate(async () => {
      const W = window, st = W.state;
      await W.BattleEffects?.drain?.(st, () => {});
      await W.BattleEffects?.whenIdle?.();
      W.render?.();
      const me = st.battle.allies[0];
      return { pending: me.hand.filter(c => c._pendingDraw).length,
        visible: [...document.querySelectorAll(".play-card")].length,
        anim: (st.battle.animQueue || []).length };
    });
    ck("B2 drain 后整批摸牌落位、_pendingDraw 清零、动画队列清空、手牌真实渲染",
      B2.pending === 0 && B2.visible >= 4 && B2.anim === 0, B2);

    ck("A3 全程零 JS 错误", errors.length === 0, errors);
  } catch (e) {
    console.log("FATAL " + String(e.stack || e).slice(0, 900));
    R.push(["FATAL", false]);
  } finally { await browser.close(); }
  const bad = R.filter(([, ok]) => !ok);
  console.log(`\n593 一次性动画实机  ${R.length - bad.length} / ${R.length}`);
  if (bad.length) process.exitCode = 1;
})();
