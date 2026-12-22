// 627 检查手动响应牌 · 真实 publish 浏览器实机
// 用户「检查手动响应牌」。真实链：BattleSetup.create 英雄级玛薇卡装配 +
// 真实 BattleSystem.useCard 结算链（620 挂点置 speedNoResponse）+
// 真实手动响应面板 DOM 与产品 onclick/addEventListener 点击。
// 修复：响应判据收敛到 BattleResponseRule 单一真相源，手动面板与结算 /
// cards.pick/count 同源；此前 UI 自写 { blackDodgeOnly, singleKill }，
// 625 风杀手动模式把【弹反】列进面板并弹猜拳框，index 与结算错位。
process.env.PLAYWRIGHT_BROWSERS_PATH = process.env.PLAYWRIGHT_BROWSERS_PATH || "/data/workspace/.pw-browsers";
const path = require("path");
const { chromium } = require(require.resolve("playwright", { paths: [__dirname, "/data/workspace/repo"] }));
const HELP = require(path.join(__dirname, "..", "tests", "helpers", "preview-game.js"));
const R = [];
const ck = (n, ok, d) => { R.push([n, !!ok]); console.log(`${ok ? "OK" : "FAIL"} ${n}${d !== undefined ? " — " + JSON.stringify(d).slice(0, 1600) : ""}`); };
const SNAP = `(() => {
  const W = window, st = W.state, b = st.battle;
  const picks = [...document.querySelectorAll("[data-manual-dodge-pick]")]
    .map(x => ({ i: x.dataset.manualDodgePick, t: (x.textContent || "").trim().slice(0, 40) }));
  return {
    manual: b?.manualDodge ? { target: b.manualDodge.targetUid,
      selectedIndex: b.manualDodge.selectedIndex,
      deflectStarted: !!b.manualDodge.deflectStarted,
      deflectResult: b.manualDodge.deflectResult || null,
      card: b.manualDodge.card?.name,
      speedNoResponse: !!b.manualDodge.card?.speedNoResponse } : null,
    locked: b?.locked, picks,
    useBtn: !!document.querySelector("[data-manual-dodge-use]"),
    cancelBtn: !!document.querySelector("[data-manual-dodge-cancel]"),
    gesture: [...document.querySelectorAll("[data-deflect-choice]")].map(x => x.dataset.deflectChoice),
    confirm: !!document.querySelector("[data-deflect-result-confirm]"),
    overlay: !!document.querySelector(".manual-dodge-overlay"),
    ally: b.allies.map(u => ({ name: u.name, hp: u.hp, maxHp: u.maxHp,
      hand: u.hand.map(c => c.name), lost: u.maxHpLost })),
    enemy: b.enemies.map(u => ({ name: u.name, hp: u.hp })),
    logs: (st.log || []).map(x => String(x.text || x)).slice(0, 25),
    rule: { speed: W.BattleResponseRule?.({ speedNoResponse: true }),
      rampage: W.BattleResponseRule?.({ evaRampage: true }),
      slash: W.BattleResponseRule?.({ responseKind: "slash" }),
      normal: W.BattleResponseRule?.({ name: "杀（普攻）", type: "slash" }) },
  };
})()`;
const SETUP = (manual, hand, cardName) => `(() => {
  const W = window, st = W.state, b = st.battle, m = b.enemies[0];
  (st.settings ||= {}).manualResponse = ${manual};
  b.phase = 4; b.activeUid = m.uid; b.locked = false;
  (b.animQueue ||= []).length = 0;
  b.manualDodge = null; b.manualCounter = null; b.manualDodgeResume = null;
  b.demonInvasionResume = null; b.opheliaGuard = null; b.thunderHammer = null;
  b.reactionQueue = null; b.counterTrigger = null; b.counterTriggerQueue = [];
  b.played = []; b.shownPlayed = []; st.log = []; m.hp = m.maxHp;
  m.usedAlwenQueenMilk = false; m.statuses = []; m.intent = 3;
  b.floats = []; delete b._startPhaseToken;
  b.allies.forEach(u => { u.hp = 50000; u.maxHp = 50000;
    u.stats.maxHp = 50000; u.block = 0; u.hand = []; u.stats.attack = 40;
    u.stats.magic = 20; u.stats.speed = 30; u.noResponse = false;
    delete u.maxHpLost; delete u.maxHpBase; delete u.deathShown; });
  b.allies[0].hand = ${JSON.stringify(hand)}.map(c => ({ ...c }));
  const card = ${cardName === "wind" ? `(() => { const c = { ...(W.GameDataCards.eliteCards.find(x => x.name === "风杀") || {}) }; c.ignoreResponse = false; return c; })()` : `({ name: "杀（普攻）", type: "slash", suit: "♠", scale: "attack", noIntentCost: true })`};
  m.hand = [card];
  W.BattleSystem.useCard(st, m, b.allies[0], card);
  W.render?.();
  return { card: card.name, setup: true };
})()`;
const click = async (page, sel) => {
  await page.locator(sel).first().dispatchEvent("click");
  await page.waitForTimeout(350);
  return page.evaluate(SNAP);
};
(async () => {
  const br = await chromium.launch({ headless: true });
  const open = async () => {
    const page = await br.newPage({ viewport: { width: 1600, height: 1000 } });
    const errors = HELP.collectErrors(page);
    await HELP.startRegressionBattle(page);
    await page.evaluate(async () => {
      const W = window, st = W.state;
      (st.testEquipment ||= {}).preshi = [];
      const elite = W.DungeonEnemyGroups.fromIds(
        { missionId: "demon_castle", difficultyId: "hell" }, "elite", ["four_general_mavica"], st);
      await W.BattleSetup().create(st, "demon_castle", () => {},
        { test: true, enemies: elite, allyIds: ["preshi", "lokar", "manny"] });
    });
    return { page, errors };
  };
  const HAND = [{ name: "闪", type: "response", suit: "♥" },
    { name: "弹反", type: "response", suit: "♠", deflect: true }];
  const ONLY_FLASH = [{ name: "闪", type: "response", suit: "♥" }];
  const ONLY_DEFLECT = [{ name: "弹反", type: "response", suit: "♠", deflect: true }];
  try {
    // A 普通单体杀 + 手动 + [闪,弹反]：手动响应牌基线（弹反应可出现在面板）
    {
      const { page, errors } = await open();
      await page.evaluate(SETUP(true, HAND, "normal"));
      const a1 = await page.evaluate(SNAP);
      const a2 = a1.picks.length > 1 ? await click(page, '[data-manual-dodge-pick="1"]') : null;
      ck("A1 普通杀手动响应牌基线：面板列出闪/弹反两张、选弹反弹出猜拳手势面板、625 同源判据在包内生效",
        a1.manual?.card === "杀（普攻）" && a1.picks.length === 2
        && /闪/.test(a1.picks[0].t) && /弹反/.test(a1.picks[1].t)
        && a1.useBtn && !a1.overlay
        && a2 && a2.manual?.selectedIndex === 1 && !a2.useBtn
        && a2.gesture.join() === "石头,剪刀,布" && a2.overlay
        && a1.rule.speed.singleKill === false
        && a1.rule.rampage.slashAndDodge === true
        && a1.rule.slash === "slash" && a1.rule.normal.singleKill === true,
        { picks: a1.picks, rule: a1.rule, a2: a2 && { picks: a2.picks, gesture: a2.gesture } });
      ck("A2 基线场景零 JS 错误", errors.filter(e => !/favicon|404 \(Not Found\)|net::ERR_FILE_NOT_FOUND/.test(e)).length === 0, errors.slice(0, 3));
      await page.close();
    }
    // B 风杀 + 手动 + [闪,弹反]：627 修复核心
    {
      const { page, errors } = await open();
      await page.evaluate(SETUP(true, HAND, "wind"));
      const b1 = await page.evaluate(SNAP);
      const b2 = b1.useBtn ? await click(page, "[data-manual-dodge-use]") : null;
      ck("B1 ⭐ 627 真 BUG 修复：风杀手动面板只列【闪】、不弹弹反猜拳；点使用闪真实抵消、弹反留手、零错位",
        b1.manual?.card === "风杀" && b1.manual.speedNoResponse === true
        && b1.picks.length === 1 && /闪/.test(b1.picks[0].t)
        && !b1.gesture.length && !b1.overlay && b1.useBtn
        && b1.logs.some(x => /无法使用响应牌响应本次杀/.test(x))
        && b2 && !b2.manual && !b2.locked && !b2.overlay
        && b2.ally[0].hand.join() === "弹反" && b2.ally[0].hp === 50000
        && b2.ally[0].maxHp === 50000 && b2.ally[0].lost === undefined
        && b2.logs.some(x => /手动使用.*闪.*抵消一次伤害|自动使用闪，抵消一次伤害/.test(x))
        && !b2.logs.some(x => /弹反猜拳|没有使用闪/.test(x)),
        { picks: b1.picks, gesture: b1.gesture, b1logs: b1.logs,
          b2: b2 && { hand: b2.ally[0].hand, hp: b2.ally[0].hp, max: b2.ally[0].maxHp, logs: b2.logs } });
      ck("B2 风杀手动场景零 JS 错误", errors.filter(e => !/favicon|404 \(Not Found\)|net::ERR_FILE_NOT_FOUND/.test(e)).length === 0, errors.slice(0, 3));
      await page.close();
    }
    // C 风杀 + 手动 + 只有弹反：625 收窄在手动模式生效（无面板，伤害落地）
    {
      const { page, errors } = await open();
      await page.evaluate(SETUP(true, ONLY_DEFLECT, "wind"));
      const c = await page.evaluate(SNAP);
      ck("C1 风杀手动模式手里只有弹反：响应候选被收窄到零、不弹手动面板、风属性伤害与削命毒花真实落地",
        !c.manual && !c.useBtn && !c.overlay && !c.locked
        && c.ally[0].hand.join() === "弹反"
        // 普雷希【女王威压受到伤害】会把风杀伤害翻倍（174→348），625 同款口径。
        && [174, 348].includes(c.ally[0].lost)
        && c.ally[0].maxHp === 50000 - c.ally[0].lost
        && c.logs.some(x => /无法使用响应牌响应本次杀/.test(x))
        && c.logs.some(x => /削命毒花把(174|348)点伤害改为削减/.test(x)),
        { hand: c.ally[0].hand, lost: c.ally[0].lost, max: c.ally[0].maxHp, logs: c.logs });
      ck("C2 无闪场景零 JS 错误", errors.filter(e => !/favicon|404 \(Not Found\)|net::ERR_FILE_NOT_FOUND/.test(e)).length === 0, errors.slice(0, 3));
      await page.close();
    }
    // D 风杀 + 自动 + [闪,弹反]：625 自动链回归
    {
      const { page, errors } = await open();
      await page.evaluate(SETUP(false, HAND, "wind"));
      const d = await page.evaluate(SNAP);
      ck("D1 625 自动闪抵消回归：自动模式闪抵消伤害 0、弹反留手、无手动面板、无猜拳框",
        !d.manual && !d.overlay && !d.gesture.length
        && d.ally[0].hand.join() === "弹反" && d.ally[0].hp === 50000
        && d.ally[0].maxHp === 50000 && d.ally[0].lost === undefined
        && d.logs.some(x => /自动使用闪，抵消一次伤害/.test(x))
        && d.logs.some(x => /无法使用响应牌响应本次杀/.test(x)),
        { hand: d.ally[0].hand, hp: d.ally[0].hp, logs: d.logs });
      ck("D2 自动场景零 JS 错误", errors.filter(e => !/favicon|404 \(Not Found\)|net::ERR_FILE_NOT_FOUND/.test(e)).length === 0, errors.slice(0, 3));
      await page.close();
    }
    // E 风杀 + 手动 + 只有闪：点使用闪真实抵消
    {
      const { page, errors } = await open();
      await page.evaluate(SETUP(true, ONLY_FLASH, "wind"));
      const e1 = await page.evaluate(SNAP);
      const e2 = e1.useBtn ? await click(page, "[data-manual-dodge-use]") : null;
      ck("E1 风杀手动模式只有闪：面板单张、点使用闪真实抵消、伤害与削命毒花不落地",
        e1.picks.length === 1 && e1.useBtn && !e1.overlay
        && e2 && !e2.manual && e2.ally[0].hand.length === 0
        && e2.ally[0].hp === 50000 && e2.ally[0].maxHp === 50000
        && e2.logs.some(x => /手动使用.*闪.*抵消一次伤害/.test(x))
        && !e2.logs.some(x => /削命毒花/.test(x)),
        { picks: e1.picks, e2: e2 && { hand: e2.ally[0].hand, logs: e2.logs } });
      ck("E2 单闪场景零 JS 错误", errors.filter(e => !/favicon|404 \(Not Found\)|net::ERR_FILE_NOT_FOUND/.test(e)).length === 0, errors.slice(0, 3));
      await page.close();
    }
    console.log(`\n627 手动响应牌真实浏览器实机 ${R.filter(x => x[1]).length} / ${R.length}`);
    await br.close();
    process.exit(R.every(x => x[1]) ? 0 : 1);
  } catch (e) {
    console.error("FATAL", e);
    await br.close();
    process.exit(1);
  }
})();
