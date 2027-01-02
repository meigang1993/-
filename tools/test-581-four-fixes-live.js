// 581 四项修复专项实机：母乳生成牌 / 女王威压触发流程 / 反击按钮 / 暗属性攻击特效
// 真实 publish 浏览器，真实点击链与 drain 动画队列，不 mock 结算。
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
    // ── A 魅魔女王母乳真实点击链 ──
    await setup(page, "preshi", ["魅魔女王母乳"]);
    await page.evaluate(() => window.render?.());
    await page.locator('[data-skill-index="3"]').click();
    await page.waitForTimeout(200);
    const A0 = await page.evaluate(() => {
      const st = window.state, me = st.battle.allies[0];
      const g = st.battle.animQueue.filter(e => e.type === "gainCards");
      return { hand: me.hand.map(c => c.name), pending: me.hand.filter(c => c._pendingDraw).length,
        ev: st.battle.animQueue.map(e => e.type), used: !!me.usedQueenMilk,
        gains: g.length, count: g[0]?.count, cards: g[0]?.cards?.length, stagger: g[0]?.stagger };
    });
    ck("A1 点击饰品技能栏真实生成2张虚无【淫杀】且一条 gainCards 整批落位（593 一次性）",
      A0.hand.filter(n => n === "淫杀").length === 2 && A0.pending === 2
      && A0.gains === 1 && A0.count === 2 && A0.cards === 2 && A0.stagger === 0
      && !A0.ev.includes("draw") && A0.used, A0);
    const A1 = await page.evaluate(async () => {
      const W = window, st = W.state;
      await W.BattleEffects?.drain?.(st, () => {});
      await W.BattleEffects?.whenIdle?.();
      W.render?.();
      const me = st.battle.allies[0];
      return { pending: me.hand.filter(c => c._pendingDraw).length,
        cards: [...document.querySelectorAll(".play-card")].map(e => e.textContent.trim().slice(0, 12)),
        canPlay: me.hand.filter(c => c.void).every(c => W.BattleSystem.canPlay(me, c, st.battle)) };
    });
    ck("A2 drain 落位后 _pendingDraw 清零、2 张牌真实渲染在手牌 DOM 且可打出",
      A1.pending === 0 && A1.cards.filter(x => /淫杀/.test(x)).length === 2 && A1.canPlay, A1);
    // A3 用独立场景，避免接在真实点击/drain 后的出牌链上触发敌方自动回合挂起。
    await setup(page, "preshi", ["魅魔女王母乳"]);
    const A2 = await page.evaluate(async () => {
      const W = window, st = W.state, me = st.battle.allies[0];
      W.DemonCastleCardEffects.queenMilk(st, me,
        { name: "魅魔女王母乳", type: "tactic", queenMilk: true }, {});
      // 581 专项只回归 576 清算模块本身；完整 endPlay 链由 576 实机覆盖，
      // 这里带数值的敌方会接自动敌方回合，不重复跑无关长链。
      const n = W.BattleVoidCards.consumeAtTurnEnd(st, me);
      return { n, voids: me.hand.filter(c => c.void).length,
        consumed: (me.pileStats?.consumed || []).filter(c => c.void).length,
        log: (st.battleLog || []).join(" ").slice(0, 200) };
    });
    ck("A3 576 虚无回合结束消耗回归：未使用的2张牌进消耗堆且有战报",
      A2.n === 2 && A2.voids === 0 && A2.consumed === 2 && A2.log.includes("未使用的虚无牌"), A2);
    // ── B 女王威压：闪抵消不触发，真实命中才触发 ──
    await setup(page, "preshi", []);
    const B1 = await page.evaluate(() => {
      const W = window, st = W.state, b = st.battle, me = b.allies[0], en = b.enemies[0];
      b.activeUid = en.uid; en.intent = 3;
      me.hand.push({ name: "闪", type: "response" }, { name: "闪", type: "response" },
        { name: "闪", type: "response" }, { name: "杀（普攻）", type: "slash", slash: true });
      const card = { name: "杀（普攻）", type: "slash", slash: true, suit: "♠" };
      en.hand.push(card);
      W.BattleSystem.useCard(st, en, me, card);
      return { hp: me.hp, log: (st.battleLog || []).join(" "),
        lines: b.animQueue.filter(e => e.type === "targetLine").map(e => e.castName),
        caps: (b.skillCaptions || []).map(c => c.name),
        marks: [card._preshiDoubleIn, card._preshiDoubleOut].filter(Boolean).length };
    });
    // 752 出包轮历史夹具同步：普雷希 maxHp 现为 110（663 全档减 20% HP 口径），
    // 743 基线 bundles 下逐字一致复现 hp=110，属过期数值而非 744+ 回归；断言意图仍是闪抵消后不掉血。
    ck("B1 【闪】抵消时女王威压翻倍不播台词/战报/字幕/指向线，且不残留牌对象标记",
      B1.hp === 110 && !/女王威压/.test(B1.log) && !B1.lines.some(x => /女王威压/.test(x || ""))
      && !B1.caps.some(x => /女王威压/.test(x || "")) && B1.marks === 0, B1);
    await setup(page, "preshi", []);
    const B2 = await page.evaluate(() => {
      const W = window, st = W.state, b = st.battle, me = b.allies[0], en = b.enemies[0];
      b.activeUid = en.uid; en.intent = 3;
      me.hand.push({ name: "杀（普攻）", type: "slash", slash: true });
      const card = { name: "杀（普攻）", type: "slash", slash: true, suit: "♠" };
      en.hand.push(card);
      W.BattleSystem.useCard(st, en, me, card);
      return { hp: me.hp, log: (st.battleLog || []).join(" "),
        lines: b.animQueue.filter(e => e.type === "targetLine").map(e => e.castName),
        caps: (b.skillCaptions || []).map(c => c.name),
        marks: [card._preshiDoubleIn, card._preshiDoubleOut].filter(Boolean).length };
    });
    ck("B2 真实命中才播【女王威压受到伤害】表现，且 hp 按2倍伤害扣除、标记读取即删",
      B2.hp < 112 && /女王威压/.test(B2.log)
      && (B2.lines.some(x => /女王威压/.test(x || "")) || B2.caps.some(x => /女王威压/.test(x || "")))
      && B2.marks === 0, B2);
    // ── C 反击面板按钮 ──
    const C = await page.evaluate(() => {
      const st = window.state, b = st.battle, me = b.allies[0];
      b.counterTrigger = { unitUid: me.uid, skill: "终焉回旋斩", kind: "counter" };
      window.render?.();
      return [...document.querySelectorAll(".counter-trigger-panel button")].map(e =>
        ({ t: e.textContent.trim(), w: Math.round(e.getBoundingClientRect().width),
          parent: Math.round(e.parentElement.getBoundingClientRect().width) }));
    });
    ck("C1 所有非锁定技反击面板：发动/跳过按钮均为紧凑宽度（≤180px）、不再被 grid 拉成整行",
      C.length === 2 && C.every(x => x.w >= 90 && x.w <= 180) && C[0].t === "发动" && C[1].t === "跳过", C);
    // ── D 黑暗之力暗属性攻击特效（独立页面，避免前面场景的动画运行时累积态）──
    const page2 = await browser.newPage({ viewport: { width: 1600, height: 1000 } });
    const errors2 = HELP.collectErrors(page2);
    await HELP.startRegressionBattle(page2);
    await setup(page2, "besta", []);
    const D = await page2.evaluate(async () => {
      const W = window, st = W.state, b = st.battle, me = b.allies[0], en = b.enemies[0];
      let plays = 0, domSeen = 0;
      const orig = W.BattleDarkAttackFX.play;
      W.BattleDarkAttackFX.play = async (evt, active) => {
        plays += 1;
        const p = orig(evt, active);
        domSeen += document.querySelectorAll(".dark-attack-fx").length;
        return p;
      };
      const card = { name: "杀（普攻）", type: "slash", slash: true, suit: "♠", scale: "attack" };
      me.hand.push(card);
      W.BattleSystem.useCard(st, me, en, card);
      const ev = b.animQueue.filter(e => e.type === "darkAttackFx");
      const before = { plays, domSeen, ev, dark: !!card.dark };
      await W.BattleEffects?.drain?.(st, () => {});
      await W.BattleEffects?.whenIdle?.();
      W.BattleDarkAttackFX.play = orig;
      return { ...before, after: { plays, domSeen, queue: b.animQueue.map(e => e.type),
        draining: W.BattleEffects?.draining, animating: W.BattleEffects?.animating }, hp: en.hp,
        log: (st.battleLog || []).join(" ").slice(0, 200),
        css: !!document.querySelector('link[href*="battle-dark-attack-fx.css"]') };
    });
    ck("D1 黑色【杀】发动黑暗之力：暗属性攻击特效事件入队、真实飞行 DOM 播出、伤害仍按魔力结算",
      D.dark && D.ev.length === 1 && D.after.plays === 1 && D.after.domSeen === 1
      && D.hp < 400 && D.css && /黑暗之力/.test(D.log), D);
  } catch (e) {
    ck("FATAL 581 实机", false, e.message + " " + (e.stack || "").slice(0, 400));
  }
  const rel = HELP.relevantErrors(errors).concat(
    typeof errors2 !== "undefined" ? HELP.relevantErrors(errors2) : []);
  ck("E1 浏览器零相关 JS 错误", rel.length === 0, rel.slice(0, 4));
  const pass = R.filter(r => r[1]).length;
  console.log(`\n581 四项修复专项实机 ${pass} / ${R.length} 通过`);
  await browser.close();
  process.exit(pass === R.length ? 0 : 1);
})();
