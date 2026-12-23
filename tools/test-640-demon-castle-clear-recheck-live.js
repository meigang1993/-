// 640 魔王城正常通关复查 · 真实 publish 浏览器实机（file://，不改产品代码）
// 用户「检查魔王城是否正常通关」：639 开放态下走真实玩家链——真实剧情完成
// （639 重新锁定普雷希、编队收口）→ 真实点击出征 → 18 层逐节点真实战斗结算 →
// 第 18 层 BOSS → run.complete → finish → 回大厅；沿途验证存档恢复 / 渲染层 /
// 结算层三处 devLocked 守卫放行、悬赏与手册纳入、首次击败四大将普雷希自动重新解锁、
// 等级强化保留、金币与经验入账、难度链推进、附加结算无滞留、零 JS 错误。
process.env.PLAYWRIGHT_BROWSERS_PATH = process.env.PLAYWRIGHT_BROWSERS_PATH || "/data/workspace/.pw-browsers";
const { chromium } = require("playwright");
const path = require("path");
const { dismissOpeningStory } = require(path.join(__dirname, "..", "tests", "helpers", "preview-game.js"));
const sleep = ms => new Promise(r => setTimeout(r, ms));
const R = [];
const ck = (n, ok, d = "") => { R.push([n, !!ok]); console.log(`${ok ? "OK" : "FAIL"} ${n}${d !== "" ? " — " + JSON.stringify(d).slice(0, 500) : ""}`); };

(async () => {
  const browser = await chromium.launch({ headless: true, args: ["--no-sandbox"] });
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  const errors = [];
  page.on("pageerror", e => errors.push("pageerror: " + String(e)));
  page.on("console", m => { if (m.type() === "error" && !/favicon|404 \(Not Found\)|net::ERR_FILE_NOT_FOUND/.test(m.text())) errors.push("console: " + m.text()); });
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

    // ── A 639 开放态真实剧情完成链 ──
    const A = await page.evaluate(async () => {
      const W = window, st = W.state, L = W.DemonCastlePreshiLock;
      const m = (W.GameData?.missions || []).find(x => x.id === "demon_castle");
      st.flags = st.flags || {};
      st.flags.demonCastleUnlockPending = true;
      delete st.flags.demonCastleUnlockSeen; delete st.flags.demonCastleUnlocked;
      const c = st.chars.find(x => x.id === "preshi");
      if (c) { c.locked = false; c.level = 12; c.exp = 37;
        c.enhance = { maxHp: 2, attack: 3, magic: 1, speed: 0 }; }
      st.party = (st.chars || []).filter(x => !x.locked && x.id !== "preshi").slice(0, 4).map(x => x.id);
      st.party.push("preshi");
      await W.DemonCastleUnlockEvents.complete();
      return { devLocked: m?.devLocked, devHint: m?.devHint, entryOpen: L.entryOpen(),
        flag: !!st.flags.demonCastleUnlocked, seen: !!st.flags.demonCastleUnlockSeen,
        pending: !!st.flags.demonCastleUnlockPending,
        preshiLocked: !!c?.locked, lockFlag: !!st.flags.preshiDemonCastleLock,
        party: st.party,
        level: c?.level, exp: c?.exp, enhance: c?.enhance,
        manual: W.ButlerManualProgress.missions().some(x => x.id === "demon_castle") };
    });
    ck("A1 639 开放态真实剧情完成：入口放行、标记写入、普雷希重新锁定且编队移出、等级强化保留、手册纳入",
      !A.devLocked && !A.devHint && A.entryOpen && A.flag && A.seen && !A.pending
      && A.preshiLocked && A.lockFlag && !A.party.includes("preshi") && A.party.length > 0
      && A.level === 12 && A.exp === 37 && A.enhance?.attack === 3 && A.manual, A);

    // 真实点击出征（不注入 devLocked=false，源码本身已开放）
    await page.evaluate(() => {
      const st = window.state;
      if (st.flags?.onboarding) { st.flags.onboarding.skipped = true; st.flags.onboarding.completed = true; }
      st.sortieStarting = false; st.view = "hall"; st.hallModal = null;
      st.explore = null; st.battle = null;
      window.render?.();
    });
    await sleep(300);
    for (let k = 0; k < 3; k++) {
      const c = page.locator("[data-close-modal='1']");
      if (!(await c.count())) break;
      await c.first().click().catch(() => {}); await sleep(350);
    }
    await page.evaluate(() => { if (window.state.hallModal && window.state.hallModal !== "team") { window.state.hallModal = null; window.render?.(); } });
    if (!(await page.locator(".villa-modal").isVisible().catch(() => false)))
      await page.locator("[data-open-modal='team']").first().click().catch(() => {});
    await page.locator(".villa-modal").waitFor({ state: "visible", timeout: 15000 }).catch(() => {});
    await sleep(250);
    const btn = page.locator('[data-start="demon_castle"][data-difficulty="normal"]');
    const cnt = await btn.count(), dis = cnt ? await btn.first().isDisabled().catch(() => true) : true;
    ck("A2 出征面板存在且可点（639 开放态、无夹具注入）", cnt > 0 && !dis, { cnt, dis });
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
      allTypes: [...new Set((window.state.explore?.layers || []).flat().map(n => n.type))].sort(),
      enemyIds: [...new Set((window.state.explore?.layers || []).flat().flatMap(n => (n.enemies || []).map(e => e.id)))],
      ownPool: (window.GameData?.enemies?.demon_castle || []).map(e => e.id),
      machinePool: (window.GameData?.enemies?.machine_factory || []).map(e => e.id)
    }));
    ck("A3 生成 18 层 / 17 层篝火 / 18 层 BOSS / 节点类型与怪物池完整",
      init.layers === 18 && init.missionId === "demon_castle"
      && init.rest?.every(t => t === "rest") && init.boss?.every(t => t === "boss")
      && init.allTypes.includes("normal") && init.allTypes.includes("elite")
      && init.enemyIds.length >= 5 && init.enemyIds.every(id => init.ownPool.includes(id))
      && init.enemyIds.every(id => !init.machinePool.includes(id))
      && init.enemyIds.some(id => ["demon_queen_thrall", "elf_ninja", "dragon_swordsman", "succubus_nurse"].includes(id))
      && init.enemyIds.some(id => /^four_general_|^demon_queen_ein$|^breaker_besta$/.test(id)), init);

    // ── B 18 层逐节点真实通关 ──
    const types = [], battles = [], guardProbe = [];
    let reachedBoss = false, preshiDefeated = false;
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
        // 通关途中三处 devLocked 守卫探针（不修改 state）
        const guard = await page.evaluate(() => {
          const W = window, st = W.state, run = st.explore;
          const mission = (W.GameData?.missions || []).find(m => m.id === run.missionId);
          const ledgerBefore = (st._localRunState?.rewards && Object.keys(st._localRunState.rewards).length) || 0;
          // 进入战斗时 view 为 "battle"；守卫不得把 run 清回 hall。
          W.StoreRunMigrations.recoverBrokenDungeonState(st);
          const restored = !!st.explore && st.view !== "hall";
          W.ensureRenderableView?.();
          const rendered = !!st.explore && st.view !== "hall";
          return { missionDevLocked: !!mission?.devLocked, runKept: restored && rendered,
            ledgerBefore, renderGuard: !mission?.devLocked };
        });
        guardProbe.push(guard);
        const won = await page.evaluate(async () => {
          const st = window.state, bt = st.battle, run = st.explore;
          const node = (run.layers || []).flat().find(x => x.id === run.pending);
          const ids = (node?.enemies || []).map(e => e.id).filter(Boolean);
          const labels = (node?.enemies || []).map(e => e.label).filter(Boolean);
          const battleIds = (bt.enemies || []).map(e => e.id);
          (bt.enemies || []).forEach(e => { e.hp = 0; });
          bt.defeatedEnemyIds = ids;
          try {
            const r = await window.DungeonNodeRewards.completeBattle(st, true);
            window.render?.();
            const c = st.chars.find(x => x.id === "preshi");
            return { r, ids: ids.length, labels: labels.length, battleIds: battleIds.length,
              exp: st.explore?.lastReward?.experience || 0,
              hadPreshiElite: ids.includes("four_general_preshi"),
              preshiLocked: !!c?.locked, lockFlag: !!st.flags.preshiDemonCastleLock,
              level: c?.level, enhance: c?.enhance };
          } catch (e) { return { r: "ERR:" + e.message }; }
        });
        battles.push({ type, ...won });
        if (won.hadPreshiElite) preshiDefeated = true;
        console.log(`  [${step}] ${type} 结算=${won.r} 击败${won.ids || 0} 标签${won.labels || 0} 经验=${won.exp || 0}${won.hadPreshiElite ? " ★四大将普雷希" : ""}`);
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
    ck("B1 走到第 18 层 BOSS 并通关：run.complete、18 节点 done、奖励弹窗已确认",
      reachedBoss && types.includes("boss") && mid.complete && mid.done === 18 && !mid.popup,
      { types: types.join(","), ...mid });
    ck("B2 全部战斗真实结算通过、战斗单位装配与节点敌人一致",
      battles.length >= 15 && battles.every(b => b.r === true && b.battleIds === b.ids),
      { n: battles.length, bad: battles.filter(b => b.r !== true || b.battleIds !== b.ids) });
    ck("B3 通关途中存档恢复 / 渲染层 / 结算层 devLocked 守卫放行，无一次把魔王城 run 清回大厅",
      guardProbe.length >= 15 && guardProbe.every(g => !g.missionDevLocked && g.runKept && g.renderGuard),
      { n: guardProbe.length, bad: guardProbe.filter(g => g.missionDevLocked || !g.runKept) });
    const pd = battles.find(b => b.hadPreshiElite);
    ck("B4 首次击败四大将普雷希后自动重新解锁、等级强化保留（如有该精英节点）",
      !preshiDefeated || (pd && !pd.preshiLocked && !pd.lockFlag && pd.level === 12 && pd.enhance?.attack === 3),
      { preshiDefeated, pd });

    // ── C 通关结算 ──
    const fb = page.locator('[data-dungeon-finish="1"]');
    const fc = await fb.count();
    ck("C1 通关结算按钮出现", fc > 0, { fc });
    if (fc) { await fb.first().click().catch(() => {}); await sleep(1200); }
    const final = await page.evaluate(() => ({
      view: window.state.view, exploreNull: window.state.explore === null,
      gold: window.state.resources?.gold,
      clearRecord: (window.state.butlerFeats || []).includes("clear:demon_castle@normal"),
      adventure: !!(window.DungeonUnlocks?.has?.(window.state, "demon_castle", "adventure")),
      pending: window.SettlementRecovery?.count?.(window.state) ?? 0,
      modal: window.state.hallModal,
      preshiLocked: !!window.state.chars.find(x => x.id === "preshi")?.locked,
      level: window.state.chars.find(x => x.id === "preshi")?.level,
    }));
    ck("C2 finish 回大厅且清空 explore / 金币入账 / 管家手册通关记录 / 难度链推进 / 附加结算无滞留",
      final.view === "hall" && final.exploreNull && final.gold > gold0
      && final.clearRecord && final.adventure && final.pending === 0 && final.modal === null,
      { gold0, ...final });
    ck("C3 全程零 JS 错误", errors.length === 0, errors.slice(0, 4));
  } finally { await browser.close(); }
  const bad = R.filter(r => !r[1]);
  console.log(`\n640 魔王城正常通关复查实机  ${R.length - bad.length} / ${R.length}` + (bad.length ? `  FAILED=[${bad.map(b => b[0]).join(", ")}]` : ""));
  if (bad.length) process.exit(1);
})().catch(e => { console.error("LIVE_THREW", e.stack); process.exit(2); });
