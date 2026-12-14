// 481 专项 · 魔王城骨架通关链实机（真实 publish 浏览器）
// 口径：只在页面运行时把 mission.devLocked 置 false 作为测试夹具，不改任何产品源码；
// 真实点击出征 → 18 层逐节点 enter/结算 → 第 18 层 BOSS → confirmReward → finish → 回大厅。
// 战斗胜利由 DungeonNodeRewards.completeBattle 驱动结算链（与
// test-tenri-institute-clear-live.js 同口径），验证副本骨架、临时池、6 倍经验与
// 结算/掉落/悬赏/难度链没有因 demon_castle 无自有 enemies key 而断链。
process.env.PLAYWRIGHT_BROWSERS_PATH = "/data/workspace/.pw-browsers";
const { chromium } = require("playwright");
const path = require("path");
const { dismissOpeningStory } = require(path.join(__dirname, "..", "tests", "helpers", "preview-game.js"));
const sleep = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const browser = await chromium.launch({ headless: true, args: ["--no-sandbox"] });
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  const errors = [];
  page.on("pageerror", e => errors.push("pageerror: " + String(e)));
  page.on("console", m => { if (m.type() === "error" && !/favicon/.test(m.text())) errors.push("console: " + m.text()); });
  const R = []; const ck = (n, ok, d = "") => { R.push([n, !!ok]); console.log(`${ok ? "OK" : "FAIL"} ${n}${d ? " — " + JSON.stringify(d).slice(0, 260) : ""}`); };
  try {
    await page.goto("file://" + path.join(__dirname, "..", "publish", "index.html"));
    await page.locator("#view").waitFor({ state: "visible" });
    await sleep(2200);
    await page.locator("[data-start-game]").click();
    await dismissOpeningStory(page);
    await page.locator(".villa-hall").waitFor({ state: "visible" });
    await page.evaluate(() => Promise.all([
      window.GameBundles.load("battle"), window.GameBundles.load("dungeon"), window.GameBundles.load("hall"),
    ]));
    await sleep(400);
    const before = await page.evaluate(`(async () => {
      const ok = await window.ServerCore.call("startDungeon", { missionId: "demon_castle", difficultyId: "normal" }, window.state);
      return { ok: !!ok?.ok };
    })()`);
    ck("0 正规流程：devLocked 未被夹具绕过时 startDungeon 拒绝", before.ok === false, before);

    // 测试夹具：仅页面运行时解锁，验证骨架本身能否通关
    await page.evaluate(() => {
      const st = window.state; st.flags = st.flags || {};
      st.flags.demonCastleUnlocked = true;
      st.party = (st.chars || []).filter(c => !c.locked).slice(0, 4).map(c => c.id);
      if (st.flags?.onboarding) { st.flags.onboarding.skipped = true; st.flags.onboarding.completed = true; }
      st.sortieStarting = false; st.view = "hall"; st.hallModal = null; st.explore = null; st.battle = null;
      const m = window.GameData.missions.find(x => x.id === "demon_castle");
      m.devLocked = false; delete m.devHint;
      if (window.render) window.render();
    });
    await sleep(300);
    for (let k = 0; k < 3; k++) {
      const c = page.locator("[data-close-modal='1']");
      if (!(await c.count())) break;
      await c.first().click().catch(() => {}); await sleep(350);
    }
    await page.evaluate(() => { if (window.state.hallModal && window.state.hallModal !== "team") { window.state.hallModal = null; window.render?.(); } });
    await sleep(250);
    if (!(await page.locator(".villa-modal").isVisible().catch(() => false)))
      await page.locator("[data-open-modal='team']").first().click().catch(() => {});
    await page.locator(".villa-modal").waitFor({ state: "visible", timeout: 15000 }).catch(() => {});
    await sleep(250);
    const btn = page.locator('[data-start="demon_castle"][data-difficulty="normal"]');
    const cnt = await btn.count(), dis = cnt ? await btn.first().isDisabled().catch(() => true) : true;
    ck("1 夹具解锁后入口按钮存在且可点", cnt > 0 && !dis, { cnt, dis });
    if (!cnt || dis) { console.log("ABORT"); await browser.close(); process.exit(1); }
    const gold0 = await page.evaluate(() => window.state.resources?.gold);
    await btn.first().click();
    await page.locator(".dungeon-screen").waitFor({ state: "visible", timeout: 15000 });
    await sleep(700);
    const init = await page.evaluate(() => ({
      layers: window.state.explore?.layers?.length,
      missionId: window.state.explore?.missionId,
      rest: window.state.explore?.layers?.[16]?.map(n => n.type),
      boss: window.state.explore?.layers?.[17]?.map(n => n.type),
    }));
    ck("2 生成 18 层 / 17 层篝火 / 18 层 BOSS",
      init.layers === 18 && init.missionId === "demon_castle"
      && init.rest?.every(t => t === "rest") && init.boss?.every(t => t === "boss"), init);

    const types = [], battles = [];
    let reachedBoss = false;
    for (let step = 1; step <= 32; step++) {
      const open = page.locator(".map-node.open:not([disabled])");
      if (!(await open.count())) { console.log(`  [${step}] 无可点节点`); break; }
      const elite = page.locator(".map-node.open.elite:not([disabled])");
      const target = (await elite.count()) ? elite.first() : open.first();
      const info = await target.evaluate(el => ({ id: el.getAttribute("data-dungeon-node"), cls: el.className }));
      const type = (info.cls.match(/map-node (\w+)/) || [])[1] || "?";
      types.push(type);
      await target.click(); await sleep(850);
      const after = await page.evaluate(() => ({ view: window.state.view, hasBattle: !!window.state.battle, popup: !!window.state.explore?.rewardPopup }));
      if (after.hasBattle) {
        const won = await page.evaluate(async () => {
          const st = window.state, bt = st.battle, run = st.explore;
          const node = (run.layers || []).flat().find(x => x.id === run.pending);
          const ids = (node?.enemies || []).map(e => e.id).filter(Boolean);
          const labels = (node?.enemies || []).map(e => e.label).filter(Boolean);
          (bt.enemies || []).forEach(e => { e.hp = 0; });
          bt.defeatedEnemyIds = ids;
          try {
            const r = await window.DungeonNodeRewards.completeBattle(st, true);
            window.render?.();
            return { r, ids: ids.length, labels: labels.length, exp: st.explore?.lastReward?.experience || 0 };
          } catch (e) { return { r: "ERR:" + e.message }; }
        });
        battles.push({ type, ...won });
        console.log(`  [${step}] ${type} 结算=${won.r} 击败${won.ids || 0} 标签${won.labels || 0} 经验=${won.exp || 0}`);
        await sleep(400);
        const claim = page.locator("[data-node-claim], .reward-popup button").first();
        if (await claim.count()) { await claim.click().catch(() => {}); await sleep(350); }
        await page.evaluate(() => { if (window.state.view === "battle") { window.state.battle = null; window.state.view = "dungeon"; window.render?.(); } });
        await sleep(250);
      } else {
        if (type === "rest") {
          const rb = page.locator('[data-rest-choice="team"]');
          if (await rb.count()) { await rb.first().click().catch(() => {}); await sleep(500); }
        } else if (type === "chest") {
          const cb = page.locator('[data-node-claim="chest"]');
          if (await cb.count()) { await cb.first().click().catch(() => {}); await sleep(500); }
        } else if (after.popup) {
          const cl = page.locator("[data-node-claim], .reward-popup button").first();
          if (await cl.count()) { await cl.click().catch(() => {}); await sleep(400); }
        }
      }
      for (let k = 0; k < 3; k++) {
        const rc = page.locator('[data-reward-confirm="1"]');
        if (!(await rc.count())) break;
        await rc.first().click().catch(() => {}); await sleep(400);
      }
      await page.evaluate(() => {
        if (window.state.explore?.rewardPopup && window.DungeonRewards?.confirmReward) { window.DungeonRewards.confirmReward(window.state); window.render?.(); }
        if (window.state.view !== "dungeon" && window.state.explore) { window.state.battle = null; window.state.view = "dungeon"; window.render?.(); }
      });
      await sleep(250);
      if (type === "boss") { reachedBoss = true; break; }
    }
    const mid = await page.evaluate(() => ({
      complete: !!window.state.explore?.complete,
      done: (window.state.explore?.layers || []).flat().filter(n => n.done).length,
      gold: window.state.explore?.earned?.gold, popup: !!window.state.explore?.rewardPopup,
    }));
    ck("3 走到第 18 层 BOSS", reachedBoss && types.includes("boss"), { types: types.join(",") });
    ck("4 BOSS 结算后 run.complete 且奖励弹窗已确认", mid.complete && !mid.popup, mid);
    ck("5 全部战斗真实结算通过", battles.length > 0 && battles.every(b => b.r === true), { n: battles.length, bad: battles.filter(b => b.r !== true) });
    const fb = page.locator('[data-dungeon-finish="1"]');
    const fc = await fb.count();
    ck("6 通关结算按钮出现", fc > 0, { fc });
    if (fc) { await fb.first().click().catch(() => {}); await sleep(1200); }
    const final = await page.evaluate(() => ({
      view: window.state.view, exploreNull: window.state.explore === null,
      gold: window.state.resources?.gold,
      clearRecord: (window.state.butlerFeats || []).includes("clear:demon_castle@normal"),
      adventure: !!(window.DungeonUnlocks?.has?.(window.state, "demon_castle", "adventure")),
      pending: window.SettlementRecovery?.count?.(window.state) ?? 0,
      modal: window.state.hallModal,
    }));
    ck("7 finish 回大厅且清空 explore", final.view === "hall" && final.exploreNull, final);
    ck("8 金币入账", final.gold > gold0, { gold0, gold: final.gold });
    ck("9 管家手册写入通关记录 / 难度链推进 / 附加结算无滞留",
      final.clearRecord && final.adventure && final.pending === 0, final);
    ck("10 全程零 JS 错误", errors.length === 0, errors.slice(0, 4));
  } finally { await browser.close(); }
  const bad = R.filter(r => !r[1]);
  console.log(`\n481 魔王城骨架通关链实机  ${R.length - bad.length} / ${R.length}` + (bad.length ? `  FAILED=[${bad.map(b => b[0]).join(", ")}]` : ""));
  if (bad.length) process.exit(1);
})().catch(e => { console.error("LIVE_THREW", e.stack); process.exit(2); });
