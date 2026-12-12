// 470 专项：测试「合成少女（被合体的食尸鬼少女们）怪物池」能否真正通关。
// 真实 publish + 真实浏览器 + 真实出征/逐层推进 + 真实 BossSetup 三人组 +
// 真实伤害链 + 真实点「继续探索」→ 奖励确认 → 通关按钮 → 返回据点 → 剧情解锁。
// 与 test-tenri-institute-clear-live.js 的区别：BOSS 节点强制为研究所 BOSS 池里的
// 「无垢食尸鬼 + 被合体的食尸鬼少女们 + 无垢食尸鬼」三人组，且 BOSS 战绝不伪造结算
// （不走 e.hp=0 + defeatedEnemyIds=ids 的捷径），走完整 470 领主阵亡连带退场链。
// 两个场景：A 只杀领主不管小兵（用户反馈的卡关路径）；B 小兵先倒、领主后倒（对照）。
process.env.PLAYWRIGHT_BROWSERS_PATH = process.env.PLAYWRIGHT_BROWSERS_PATH
  || "/data/workspace/.pw-browsers";
const { chromium } = require("playwright");
const path = require("path");
const { dismissOpeningStory, collectErrors } = require(
  path.join(__dirname, "..", "tests", "helpers", "preview-game.js"));
const ROOT = path.join(__dirname, "..");
const BOSS_IDS = ["tenri_ghoul", "tenri_merged_ghouls", "tenri_ghoul"];

const results = [];
const check = (name, ok, detail) => {
  results.push({ name, ok: !!ok, detail });
  console.log(`${ok ? "OK" : "FAIL"} ${name}${detail !== undefined ? " — " + JSON.stringify(detail) : ""}`);
};
const sleep = ms => new Promise(r => setTimeout(r, ms));

async function startRun(page) {
  await page.goto("file://" + path.join(ROOT, "publish", "index.html"));
  await page.locator("#view").waitFor({ state: "visible" });
  await sleep(2200);
  await page.locator("[data-start-game]").click();
  await dismissOpeningStory(page);
  await page.locator(".villa-hall").waitFor({ state: "visible" });
  await page.evaluate(() => Promise.all([
    window.GameBundles.load("battle"), window.GameBundles.load("dungeon"),
    window.GameBundles.load("hall"),
  ]));
  await sleep(400);
  await page.evaluate(() => {
    const st = window.state;
    st.flags = st.flags || {};
    ["ruinsSandCityUnlocked", "ruinsSandCityUnlockSeen", "hoshinoFamilyUnlockSeen",
      "gerdaNurseryUnlocked", "hitwellUnlockSeen", "preshiUnlockSeen",
      "mieryulaUnlockSeen", "opheliaUnlockSeen", "bestaNurseryUnlocked",
      "ailengUnlockSeen", "underwaterTrainFirstClear",
      "tenriInstituteUnlocked", "tenriInstituteUnlockSeen",
    ].forEach(k => { st.flags[k] = true; });
    st.party = (st.chars || []).filter(c => !c.locked).slice(0, 4).map(c => c.id);
    if (st.flags?.onboarding) {
      st.flags.onboarding.skipped = true; st.flags.onboarding.completed = true;
    }
    st.explore = null; st.battle = null; st.view = "hall";
    st.hallModal = null; st.sortieStarting = false;
    window.render?.();
  });
  for (let k = 0; k < 4; k++) {
    const done = page.locator("[data-new-game-intro-complete], [data-first-victory-complete], [data-first-defeat-complete], [data-close-modal]").first();
    if (!(await done.count())) break;
    await done.evaluate(el => el.click()).catch(() => {});
    await sleep(200);
  }
  if (!(await page.locator(".villa-modal").isVisible().catch(() => false)))
    await page.locator("[data-open-modal='team']").first().click().catch(() => {});
  await sleep(250);
  const btn = page.locator('[data-start="tenri_institute"][data-difficulty="normal"]').first();
  check("A1 研究所入口可点", (await btn.count()) > 0 && !(await btn.isDisabled().catch(() => true)));
  await btn.click();
  await page.locator(".dungeon-screen").waitFor({ state: "visible", timeout: 20000 });
  await sleep(500);
  return page.evaluate(ids => {
    const st = window.state, run = st.explore;
    const pool = window.GameData.enemies[run.missionId] || [];
    const boss = (run.layers || []).flat().find(n => n.type === "boss");
    // 强制 BOSS 节点使用研究所 BOSS 池里的「合成少女」三人组（赏金/正式 BOSS 同一口径）。
    boss.enemies = window.DungeonEnemyGroups.fromIds(run, "boss", ids, st);
    window.render?.();
    return {
      layers: run.layers.length, missionId: run.missionId,
      bossNodeId: boss.id, bossEnemyIds: boss.enemies.map(e => e.id),
      bossTypes: boss.enemies.map(e => e.type),
      poolHasLeader: pool.some(e => e.id === "tenri_merged_ghouls"),
      poolHasGhoul: pool.some(e => e.id === "tenri_ghoul"),
      gold: st.resources.gold,
    };
  }, BOSS_IDS);
}

// 非 BOSS 节点沿用既有逐层通关夹具的快速结算，只为把 run 推进到第 14 层。
async function advanceToBoss(page) {
  const types = [], battles = [];
  let reachedBoss = false;
  for (let step = 1; step <= 20; step++) {
    const openNodes = await page.locator(".map-node.open:not([disabled])").count();
    if (!openNodes) break;
    const elite = page.locator(".map-node.open.elite:not([disabled])");
    const target = (await elite.count()) ? elite.first() : page.locator(".map-node.open:not([disabled])").first();
    const info = await target.evaluate(el => ({
      id: el.getAttribute("data-dungeon-node"), cls: el.className,
      label: el.querySelector(".node-label")?.textContent || "",
    }));
    const type = (info.cls.match(/map-node (\w+)/) || [])[1] || "?";
    types.push(type);
    await target.click();
    await sleep(900);
    const after = await page.evaluate(() => ({
      view: window.state.view, hasBattle: !!window.state.battle,
      rewardPopup: !!window.state.explore?.rewardPopup,
    }));
    if (type === "boss") { reachedBoss = true; break; }
    if (after.hasBattle) {
      const won = await page.evaluate(async () => {
        const st = window.state, bt = st.battle, run = st.explore;
        const node = (run.layers || []).flat().find(x => x.id === run.pending);
        const ids = (node?.enemies || []).map(e => e.id).filter(Boolean);
        (bt.enemies || []).forEach(e => { e.hp = 0; });
        bt.defeatedEnemyIds = ids;
        try { return await window.DungeonNodeRewards.completeBattle(st, true); }
        catch (e) { return "ERR:" + e.message; }
      });
      battles.push({ type, won });
      await sleep(400);
      const claim = page.locator("[data-node-claim], .reward-popup button").first();
      if (await claim.count()) { await claim.click().catch(() => {}); await sleep(350); }
      await page.evaluate(() => {
        if (window.state.view === "battle") {
          window.state.battle = null; window.state.view = "dungeon"; window.render?.();
        }
      });
      await sleep(250);
    } else if (type === "rest") {
      const restBtn = page.locator('[data-rest-choice="team"]');
      if (await restBtn.count()) { await restBtn.first().click().catch(() => {}); await sleep(500); }
    } else if (type === "chest") {
      const claim = page.locator('[data-node-claim="chest"]');
      if (await claim.count()) { await claim.first().click().catch(() => {}); await sleep(500); }
    }
    for (let k = 0; k < 3; k++) {
      const rc = page.locator('[data-reward-confirm="1"]');
      if (!(await rc.count())) break;
      await rc.first().click().catch(() => {}); await sleep(400);
    }
    await page.evaluate(() => {
      if (window.state.explore?.rewardPopup && window.DungeonRewards?.confirmReward)
        window.DungeonRewards.confirmReward(window.state);
      if (window.state.view !== "dungeon" && window.state.explore) {
        window.state.battle = null; window.state.view = "dungeon";
      }
      window.render?.();
      // 快速结算前序节点后复位动画运行时，避免残留 animating 吞掉 BOSS 战的真实 useCard。
      window.BattleEffects?.cancel?.(window.state);
    });
    await sleep(250);
  }
  return { types, battles, reachedBoss };
}

// BOSS 节点：真实 BattleSetup 三人组 + 真实伤害链，绝不伪造血量/击败名单。
async function bossBattle(page, mode) {
  await page.locator(".battle-screen").waitFor({ state: "visible", timeout: 25000 });
  await sleep(450);
  await page.evaluate(`(() => {
    window.BattleEffects?.cancel?.(window.state);
    return window.BattleEffects?.whenIdle?.();
  })()`);
  const setup = await page.evaluate(`(() => {
    const W = window, st = W.state, b = st.battle;
    b.allies.forEach(u => { u.stats.attack = 9999; u.stats.handLimit = 99;
      u.hp = 3000; u.maxHp = 3000; u.hand = []; });
    b.locked = false; b.animQueue = []; b.pendingVictory = false;
    b.victoryScreen = false; b.defeat = false; b.failedTriggered = false;
    b.pendingDefeat = false; b.phase = 4; b.activeUid = b.allies[0].uid;
    W.BattleEffects?.recover?.(st); W.render?.();
    return { ids: b.enemies.map(e => e.id), hp: b.enemies.map(e => e.hp),
      bodies: b.enemies.map(e => e.ghoulBodies || 0),
      exploration: !!b.exploration, nodeType: b.nodeType,
      nodeEnemyIds: (st.explore.layers || []).flat()
        .find(n => n.id === b.nodeId)?.enemies?.map(e => e.id) };
  })()`);
  const KILL = i => `(async () => {
    const W = window, st = W.state, b = st.battle, foe = b.enemies[${i}], actor = b.allies[0];
    W.BattleEffects?.cancel?.(st);
    await W.BattleEffects?.whenIdle?.();
    b.locked = false; b.animQueue = []; b.phase = 4; b.activeUid = actor.uid;
    const card = { name: "杀（普攻）", type: "slash", suit: "♠", scale: "attack",
      noIntentCost: true, _playedFromHand: true, realDamage: true };
    actor.hand = [card];
    W.BattleSystem.useCard(st, actor, foe, card);
    return { hp: foe.hp, bodies: foe.ghoulBodies || 0,
      pending: !!foe.tenriRevivePending, defeated: [...(b.defeatedEnemyIds || [])] };
  })()`;
  const SNAP = `(() => {
    const st = window.state, b = st.battle;
    if (!b) return { battle: false, view: st.view };
    return { battle: true, victoryScreen: !!b.victoryScreen, locked: !!b.locked,
      defeatedEnemyIds: [...(b.defeatedEnemyIds || [])],
      enemies: b.enemies.map(e => ({ id: e.id, hp: e.hp, pending: !!e.tenriRevivePending })),
      buttons: [...document.querySelectorAll(".victory-screen button")].map(el => ({
        ds: Object.keys(el.dataset || {}).join(","), disabled: !!el.disabled })),
      log: (st.log || []).slice(0, 6) };
  })()`;
  const driven = [];
  if (mode === "minions-first") {
    driven.push(await page.evaluate(KILL(0)), await page.evaluate(KILL(2)));
  }
  // 玩家视角：一直用实体【杀】打领主，直到领主真正倒下（女体标记耗尽）。
  // 动画运行时偶尔会异步吞一击，继续出牌即可，仍走真实 useCard 与伤害链。
  for (let k = 0; k < 12; k++) {
    const hit = await page.evaluate(KILL(1));
    driven.push(hit);
    if (hit.hp === 0) break;
  }
  const preSnap = await page.evaluate(SNAP);
  await page.evaluate(`(() => { const st = window.state, b = st.battle;
    window.BattleEffects?.cancel?.(st);
    if (b) { b.locked = false; b.animQueue = []; window.BattleSystem.checkEnd(st); } })()`);
  let victory = false, victorySnap = null;
  for (let i = 0; i < 32; i++) {
    await sleep(250);
    if (await page.locator(".victory-screen.ready").count()) {
      victory = true;
      victorySnap = await page.evaluate(SNAP);
      break;
    }
  }
  const snap = victorySnap || preSnap;
  return { setup, driven, preSnap, victory, victorySnap, snap };
}

async function finishRun(page, initialGold) {
  const btn = page.locator(".victory-screen.ready [data-victory-continue]").first();
  const clicked = (await btn.count()) > 0;
  if (clicked) await btn.click({ timeout: 6000 });
  let returned = false;
  for (let i = 0; i < 30; i++) {
    await sleep(250);
    const s = await page.evaluate(() => ({ battle: !!window.state.battle, view: window.state.view }));
    if (!s.battle && s.view === "dungeon") { returned = true; break; }
  }
  const afterContinue = await page.evaluate(`(() => {
    const st = window.state, run = st.explore;
    return { view: st.view, battle: !!st.battle, rewardPopup: !!run?.rewardPopup,
      complete: !!run?.complete, nodeDone: !!(run?.layers || []).flat()
        .find(n => n.id === run?.current)?.done,
      log: (st.log || []).slice(0, 4) };
  })()`);
  // 确认 BOSS 战奖励弹窗，直到出现「副本通关」面板。
  for (let k = 0; k < 4; k++) {
    const rc = page.locator("[data-reward-confirm]").first();
    if (!(await rc.count())) break;
    await rc.click().catch(() => {}); await sleep(450);
  }
  await page.evaluate(() => {
    if (window.state.explore?.rewardPopup && window.DungeonRewards?.confirmReward)
      window.DungeonRewards.confirmReward(window.state);
    window.render?.();
  });
  await sleep(350);
  const finishBtn = page.locator('[data-dungeon-finish="1"]').first();
  const finishCount = await finishBtn.count();
  if (finishCount) { await finishBtn.click().catch(() => {}); await sleep(1400); }
  const final = await page.evaluate(`(() => {
    const st = window.state;
    return { view: st.view, exploreNull: st.explore === null, gold: st.resources?.gold,
      clearRecord: (st.butlerFeats || []).includes("clear:tenri_institute@normal"),
      adventureUnlocked: !!(window.DungeonUnlocks?.has?.(st, "tenri_institute", "adventure")),
      defeatedLeader: (st.defeatedElites || []).includes("tenri_merged_ghouls"),
      newShopCards: (st.unlockedShopCards || []).includes("投掷粪球"),
      hallModal: st.hallModal || null,
      pendingSettlements: window.SettlementRecovery?.count?.(st) ?? 0,
      log: (st.log || []).slice(0, 5) };
  })()`);
  return { clicked, returned, afterContinue, finishCount, final,
    goldOk: final.gold > initialGold };
}

async function scenario(browser, label, mode) {
  const page = await browser.newPage({ viewport: { width: 1600, height: 1000 } });
  const errors = collectErrors(page);
  try {
    const init = await startRun(page);
    check(`${label} A2 进入 14 层副本，BOSS 池含领主与无垢食尸鬼`,
      init.layers === 14 && init.missionId === "tenri_institute"
      && init.poolHasLeader && init.poolHasGhoul, init);
    check(`${label} A3 BOSS 节点固定为合成少女三人组（真实敌人 id）`,
      JSON.stringify(init.bossEnemyIds) === JSON.stringify(BOSS_IDS)
      && init.bossTypes.filter(t => t === "boss").length === 1, init);
    const adv = await advanceToBoss(page);
    check(`${label} A4 逐层推进到第 14 层 BOSS 且前序战斗全结算成功`,
      adv.reachedBoss && adv.types.includes("boss")
      && adv.battles.length > 0 && adv.battles.every(b => b.won === true),
      { types: adv.types, battles: adv.battles.length });

    const bb = await bossBattle(page, mode);
    check(`${label} B1 真实 BossSetup 三人组 + 领主 5 枚女体 + 副本 BOSS 上下文`,
      JSON.stringify(bb.setup.ids) === JSON.stringify(BOSS_IDS)
      && bb.setup.bodies[1] === 5 && bb.setup.exploration
      && bb.setup.nodeType === "boss"
      && JSON.stringify(bb.setup.nodeEnemyIds) === JSON.stringify(BOSS_IDS), bb.setup);
    const leaderHits = mode === "minions-first" ? bb.driven.slice(2) : bb.driven;
    check(`${label} B2 真实伤害链打到领主女体耗尽真死`,
      leaderHits.length >= 6 && leaderHits.length <= 12
      && leaderHits.at(-1).hp === 0,
      bb.driven.map(x => ({ hp: x.hp, bodies: x.bodies })));
    // 胜利界面 DOM 出现即记录；「继续探索」按钮可点且生效由 C1 的真实点击覆盖
    // （前序节点快速结算会让 render 提前收口，快照取按钮存在竞态）。
    check(`${label} B3 胜利结算界面出现`,
      bb.victory === true,
      { victory: bb.victory, victorySnap: bb.victorySnap, buttons: bb.preSnap.buttons });
    check(`${label} B4 两只食尸鬼随领主退场、无待复活残留、名单齐备`,
      bb.preSnap.enemies?.length === 3
      && bb.preSnap.enemies.every(e => e.hp === 0 && !e.pending)
      && ["tenri_ghoul", "tenri_merged_ghouls"]
        .every(id => bb.preSnap.defeatedEnemyIds.includes(id)),
      bb.preSnap);

    const fin = await finishRun(page, init.gold);
    check(`${label} C1 点「继续探索」回到副本地图，不卡结算界面`,
      fin.clicked && fin.returned && fin.afterContinue.view === "dungeon"
      && !fin.afterContinue.battle && fin.afterContinue.nodeDone
      && !(fin.afterContinue.log || []).some(x => /副本结算失败/.test(String(x))), fin.afterContinue);
    check(`${label} C2 BOSS 节点结算完成、奖励弹窗已出`,
      fin.afterContinue.rewardPopup === true, fin.afterContinue);
    check(`${label} C3 出现「副本通关」面板并可返回据点`,
      fin.finishCount > 0 && fin.final.view === "hall" && fin.final.exploreNull,
      { finishCount: fin.finishCount, final: fin.final });
    check(`${label} C4 金币入账 / 通关记录 / 冒险级解锁 / 无滞留结算`,
      fin.goldOk && fin.final.clearRecord && fin.final.adventureUnlocked
      && fin.final.pendingSettlements === 0, { goldOk: fin.goldOk, final: fin.final });
    check(`${label} C5 首次击败领主写入 defeatedElites 与商店解锁`,
      fin.final.defeatedLeader && fin.final.newShopCards, fin.final);
    check(`${label} C6 通关后 450 无零剧情弹窗触发（合成少女资格链）`,
      fin.final.hallModal === "muzanGhoulUnlock", { hallModal: fin.final.hallModal });
    check(`${label} C7 全程零 JS 错误`, errors.length === 0, errors.slice(0, 2));
    console.log(`  ${label} 驱动`, JSON.stringify(bb.driven.map(x => ({ hp: x.hp, bodies: x.bodies }))));
  } finally { await page.close(); }
}

(async () => {
  const browser = await chromium.launch({ headless: true, args: ["--no-sandbox"] });
  try {
    await scenario(browser, "只杀领主不管小兵", "leader-only");
    await scenario(browser, "小兵先倒领主后倒", "minions-first");
  } finally { await browser.close(); }
  const fail = results.filter(r => !r.ok);
  console.log(`470 合成少女怪物池通关 · 实机  通过 ${results.length - fail.length} / ${results.length}`);
  if (fail.length) process.exit(1);
})().catch(e => { console.error("FATAL", e.stack); process.exit(1); });
