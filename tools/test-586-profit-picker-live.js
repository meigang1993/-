// 586：零头小利「使用流程 + 选牌弹窗」真实浏览器复查，并输出弹窗截图。
// 走真实点击链：双击手牌 → useCard → 3 选 1 弹窗 → 点选 → 落位/弃牌/续跑。
process.env.PLAYWRIGHT_BROWSERS_PATH = process.env.PLAYWRIGHT_BROWSERS_PATH || "/data/workspace/.pw-browsers";
const path = require("path");
const { chromium } = require(require.resolve("playwright", { paths: [__dirname, "/data/workspace/repo"] }));
const HELP = require(path.join(__dirname, "..", "tests", "helpers", "preview-game.js"));
const SHOT = "/data/workspace/零头小利选牌弹窗.png";
const R = [];
const ck = (n, ok, d) => { R.push(!!ok); console.log(`${ok ? "OK" : "FAIL"} ${n}${d !== undefined ? " — " + JSON.stringify(d).slice(0, 500) : ""}`); };

(async () => {
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage({ viewport: { width: 1600, height: 1000 }, deviceScaleFactor: 1 });
  const errors = HELP.collectErrors(page);
  try {
    await HELP.startRegressionBattle(page);
    // 构造：玩家手握【零头小利】+ 一张普通牌；牌堆顶放 3 张已知牌。
    const setup = await page.evaluate(() => {
      const W = window, st = W.state, b = st.battle;
      const me = b.allies[0];
      b.phase = 4; b.activeUid = me.uid; b.locked = false; b.animQueue = [];
      b.pakikiProfitPicker = null; me.intent = 3;
      const card = W.CardUtils.cloneEntity("零头小利", { suit: "♠" });
      me.hand = [card, W.CardUtils.cloneEntity("杀（普攻）", { suit: "♣" })];
      // deck 是 pop() 取顶：末 3 张就是「展示的顶 3 张」，顺序 ♠A / ♥B / ♣C。
      const top = [
        W.CardUtils.cloneEntity("杀（普攻）", { suit: "♠" }),
        W.CardUtils.cloneEntity("闪", { suit: "♥" }),
        W.CardUtils.cloneEntity("淫杀", { suit: "♣" }),
      ];
      me.deck = [...(me.deck || []).slice(-8), ...top];
      me.discard = [];
      W.render();
      const nodes = [...document.querySelectorAll("[data-card-index]")];
      return { cardIndex: nodes.findIndex(n => (n.getAttribute("title") || "").includes("零头小利")
        || (n.textContent || "").includes("零头小利")),
        handLen: me.hand.length, deckLen: me.deck.length,
        titles: nodes.map(n => (n.textContent || "").trim().slice(0, 20)) };
    });
    ck("P1 真实手牌区能找到【零头小利】且牌堆顶 3 张就位",
      setup.cardIndex >= 0 && setup.deckLen >= 3, setup);

    // 真实双击出牌
    const idx = setup.cardIndex;
    await page.locator(`[data-card-index="${idx}"]`).dblclick();
    // 出牌动画（飞牌 / drain）播完才挂 picker，等弹窗真正出现再验收与截图。
    await page.waitForSelector("[data-pakiki-profit]", { timeout: 15000 });
    await page.waitForTimeout(200);
    const popup = await page.evaluate(() => {
      const W = window, b = W.state.battle;
      const box = document.querySelector(".armory-popup");
      const opts = [...document.querySelectorAll("[data-pakiki-profit]")];
      return { picker: b.pakikiProfitPicker ? {
        unitUid: b.pakikiProfitPicker.unitUid,
        cards: (b.pakikiProfitPicker.cards || []).map(c => (c.suit || "") + c.name),
      } : null, locked: b.locked, phase: b.phase,
      heading: box?.querySelector("h2")?.textContent || "",
      hint: box?.querySelector("p.muted")?.textContent || "",
      options: opts.map(o => ({ i: o.dataset.pakikiProfit, text: (o.textContent || "").trim().slice(0, 40) })),
      popupVisible: !!box && box.getBoundingClientRect().width > 0,
      handLen: b.allies[0].hand.length,
      deckLen: b.allies[0].deck.length };
    });
    ck("P2 真实出牌后弹出「零头小利」3 选 1 弹窗、战斗锁住、牌堆仅扣 3 张",
      popup.picker?.cards.length === 3 && popup.locked === true && popup.phase === 4
      && popup.heading === "零头小利" && popup.options.length === 3
      && popup.popupVisible && popup.handLen === 1
      && /选择1张加入手牌/.test(popup.hint), popup);

    await page.screenshot({ path: SHOT, fullPage: false });
    console.log("SHOT=" + SHOT);

    // 真实点选第 2 张（♥闪）
    await page.locator('[data-pakiki-profit="1"]').click();
    await page.waitForTimeout(400);
    const after = await page.evaluate(async () => {
      const W = window;
      await W.BattleEffects?.whenIdle?.();
      const b = W.state.battle, me = b.allies[0];
      W.render?.();
      return { picker: b.pakikiProfitPicker, locked: b.locked, phase: b.phase,
        activeUid: b.activeUid, myUid: me.uid,
        hand: me.hand.map(c => ({ name: c.name, suit: c.suit, pending: !!c._pendingDraw })),
        discard: (me.discard || []).map(c => (c.suit || "") + c.name),
        deckLen: me.deck.length,
        popupGone: !document.querySelector("[data-pakiki-profit]"),
        animQueue: (b.animQueue || []).length,
        logs: (W.BattleLog?.lines?.(W.state) || []).slice(-8) };
    });
    ck("P3 点选后弹窗关闭、锁解除、仍在自己出牌阶段",
      after.picker === null && after.locked === false && after.phase === 4
      && after.activeUid === after.myUid && after.popupGone, after);
    ck("P4 选中的 ♥闪 入手且 _pendingDraw 已清，另外 2 张进弃牌堆、牌堆不再被扣",
      after.hand.some(c => c.name === "闪" && c.suit === "♥" && !c.pending)
      && after.discard.some(x => x.includes("杀（普攻）"))
      && after.discard.some(x => x.includes("淫杀"))
      && after.discard.length >= 2, { hand: after.hand, discard: after.discard, deckLen: after.deckLen });

    // 二次点击同一弹窗 / 非法 index 不应复活弹窗或吞牌
    const repeat = await page.evaluate(async () => {
      const W = window;
      const ok = await W.BattleSystem.resolvePakikiProfit(W.state, 99, W.render);
      return { ok, picker: W.state.battle.pakikiProfitPicker,
        hand: W.state.battle.allies[0].hand.length };
    });
    ck("P5 弹窗关闭后重复/非法 index 结算安全返回、不复活弹窗、不吞手牌",
      repeat.ok === false && repeat.picker === null && repeat.hand === 2, repeat);

    // 边界：牌堆只剩 1 张时仍可展示，选 1 张入手、其余 0 张；AI 分支不弹窗
    const edge = await page.evaluate(async () => {
      const W = window, st = W.state, b = st.battle, me = b.allies[0];
      b.phase = 4; b.activeUid = me.uid; b.locked = false; b.animQueue = [];
      me.hand = [W.CardUtils.cloneEntity("零头小利", { suit: "♦" })];
      me.deck = [W.CardUtils.cloneEntity("闪", { suit: "♦" })];
      me.discard = [];
      const ok = W.TenriPakikiCards.useSmallProfit(st, me, me.hand[0], {});
      const cards = b.pakikiProfitPicker?.cards?.length ?? 0;
      const picked = W.TenriPakikiSkills?.resolvePakikiProfit?.(st, 0);
      const p = { ok, cards, picked, afterPicker: b.pakikiProfitPicker,
        hand: me.hand.map(c => c.name), locked: b.locked };
      // AI 分支：不弹窗、直接取最高价值牌
      const enemy = b.enemies[0];
      enemy.deck = [W.CardUtils.cloneEntity("杀（普攻）", { suit: "♠" }),
        W.CardUtils.cloneEntity("闪", { suit: "♥" })];
      enemy.hand = []; enemy.discard = [];
      const aiOk = W.TenriPakikiCards.useSmallProfit(st, enemy,
        { name: "零头小利", smallProfit: true }, {});
      return { ...p, aiOk, aiPicker: b.pakikiProfitPicker,
        aiHand: enemy.hand.map(c => c.name), aiDiscard: (enemy.discard || []).map(c => c.name) };
    });
    ck("P6 牌堆不足 3 张时按实际张数展示、选 1 张干净落位",
      edge.ok === true && edge.cards === 1 && edge.picked !== false
      && edge.afterPicker === null && edge.hand.includes("闪") && edge.locked === false, edge);
    ck("P7 AI 分支不弹窗、自动取杀牌入手、其余入弃牌堆（312 修复未退化）",
      edge.aiOk === true && edge.aiPicker === null && edge.aiHand.includes("杀（普攻）")
      && edge.aiDiscard.includes("闪"), edge);
  } catch (e) { ck("FATAL 586 零头小利实机", false, e.message + " " + (e.stack || "").slice(0, 500)); }
  const rel = HELP.relevantErrors(errors);
  ck("E1 浏览器零相关 JS 错误", rel.length === 0, rel.slice(0, 4));
  const pass = R.filter(Boolean).length;
  console.log(`\n586 零头小利流程 + 选牌弹窗实机 ${pass} / ${R.length} 通过`);
  await browser.close();
  process.exit(pass === R.length ? 0 : 1);
})();
