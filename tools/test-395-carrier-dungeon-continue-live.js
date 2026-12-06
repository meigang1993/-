// 395 实机回归：装甲运输车在**副本**里自损致死后，胜利界面点「继续探索」
// 能否真正结算节点并返回副本地图。
//
// 缺陷（修复前）：【增援部队】的 10% 生命代价直接改 unit.hp，不走 damage 链，
// 车被自己扣死时不会写 battle.defeatedEnemyIds；而副本结算 settleDungeon 要求
// 击败名单与 node.enemies 完全一致，缺车就 rejected → completeBattle 返回 false
// → finishBattle 重新打开胜利界面并写「副本结算失败，请在胜利界面重试。」，
// 玩家点「继续探索」后卡在原地回不了副本地图，首次击败精英的卡牌解锁也一起丢。
//
// 链路全部真实：大厅出征 → 副本地图点节点 → BattleSystem.start →
// BattlePrepareSequence.resolve → BattleSystem.useCard → 胜利界面 → DOM 点击 →
// DungeonNodeRewards.completeBattle / ServerCore.settleDungeon。
process.env.PLAYWRIGHT_BROWSERS_PATH = process.env.PLAYWRIGHT_BROWSERS_PATH
  || "/data/workspace/.pw-browsers";
const path = require("path");
const { chromium } = require("playwright");
const { dismissOpeningStory, collectErrors } = require(
  path.join(__dirname, "..", "tests", "helpers", "preview-game.js"));

const ROOT = path.join(__dirname, "..");
const results = [];
const check = (name, ok, detail) => {
  results.push({ name, ok: !!ok, detail });
  console.log(`${ok ? "OK" : "FAIL"} ${name}${detail !== undefined ? " — " + JSON.stringify(detail) : ""}`);
};
const sleep = ms => new Promise(r => setTimeout(r, ms));

const SNAP = `(() => {
  const W = window, st = W.state, b = st.battle, run = st.explore;
  if (!b) return { battle: false, view: st.view, run: run ? {
    pending: run.pending, current: run.current, complete: !!run.complete,
    rewardPopup: !!run.rewardPopup,
    lastReward: run.lastReward ? { gold: run.lastReward.gold, essence: run.lastReward.essence } : null,
    nodeDone: !!(run.layers || []).flat().find(n => n.id === run.current)?.done,
    defeatedElites: [...(st.defeatedElites || [])],
    unlockedShopCards: [...(st.unlockedShopCards || [])],
  } : null };
  const node = run ? (run.layers || []).flat().find(n => n.id === run.pending) : null;
  return {
    view: st.view, victoryScreen: !!b.victoryScreen, pendingVictory: !!b.pendingVictory,
    settlementError: b.settlementError || null, locked: !!b.locked,
    defeatedEnemyIds: [...(b.defeatedEnemyIds || [])],
    nodeEnemyIds: (node?.enemies || []).map(e => e.id),
    enemies: b.enemies.map(e => ({ name: e.name, id: e.id, hp: e.hp })),
    carrierHand: (b.enemies[0]?.hand || []).length,
    carrierDeathDiscarded: !!b.enemies[0]?.deathDiscarded,
    discardLog: ((st.battleLog || st.log || []).filter(x => /装甲运输车 被击倒，弃置所有手牌/.test(String(x))) || []).length,
    animQueue: (b.animQueue || []).length,
    uiVictory: !!document.querySelector(".victory-screen.ready"),
    buttons: [...document.querySelectorAll(".victory-screen button")].map(el => ({
      text: el.textContent.trim().slice(0, 20),
      ds: Object.keys(el.dataset || {}).join(","), disabled: !!el.disabled })),
    log: (st.log || []).slice(0, 6),
  };
})()`;

async function openDungeonBattle(page, { withCarrierGroup = true } = {}) {
  await page.goto("file://" + path.join(ROOT, "publish", "index.html"));
  await page.locator("#view").waitFor({ state: "visible" });
  await sleep(1600);
  await page.locator("[data-start-game]").click();
  await dismissOpeningStory(page);
  await page.locator(".villa-hall").waitFor({ state: "visible" });
  await page.evaluate(() => Promise.all([
    window.GameBundles.load("battle"), window.GameBundles.load("dungeon"),
    window.GameBundles.load("hall"),
  ]));
  await sleep(250);
  await page.evaluate(() => {
    const st = window.state;
    st.flags = st.flags || {};
    st.flags.ruinsSandCityUnlocked = true;
    st.flags.ruinsSandCityUnlockSeen = true;
    ["hoshinoFamilyUnlockSeen", "gerdaNurseryUnlocked", "hitwellUnlockSeen",
      "preshiUnlockSeen", "mieryulaUnlockSeen", "opheliaUnlockSeen",
      "bestaNurseryUnlocked", "ailengUnlockSeen", "underwaterTrainFirstClear",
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
  if (!(await page.locator(".villa-modal").isVisible().catch(() => false))) {
    await page.locator("[data-open-modal='team']").first().click().catch(() => {});
  }
  await sleep(250);
  const startBtn = page.locator('[data-start="ruins_sand_city"][data-difficulty="normal"]');
  await startBtn.first().click();
  await page.locator(".dungeon-screen").waitFor({ state: "visible", timeout: 20000 });
  await sleep(400);

  const node = await page.evaluate(useCarrier => {
    const st = window.state, run = st.explore;
    const nodes = (run.layers || []).flat();
    const first = run.layers[0][0];
    // 只挑起点.next 里的开放节点：远程层的 elite 是 blocked，点不动。
    const reachable = new Set(first.next || []);
    const pick = nodes.find(n => reachable.has(n.id))
      || nodes.find(n => n.type === "elite") || nodes.find(n => n.type === "normal");
    const pool = (window.GameData?.enemies?.ruins_sand_city
      || window.GameDataWorld?.enemies?.ruins_sand_city || []);
    const car = pool.find(e => e.id === "armored_carrier")
      || { id: "armored_carrier", name: "装甲运输车", type: "elite" };
    const soldier = pool.find(e => e.id && /soldier|noble/.test(e.id))
      || { id: "noble_soldier", name: "贵族军士兵", type: "normal" };
    const ids = useCarrier
      ? ["armored_carrier", soldier.id + "_0", soldier.id + "_1", soldier.id + "_2"]
      : [soldier.id + "_0"];
    pick.type = "elite";
    pick.enemies = ids.map((id, i) => i === 0 && useCarrier
      ? { ...car, id: "armored_carrier" }
      : { ...soldier, id });
    run.current = first.id;
    first.done = true;
    window.render?.();
    return { id: pick.id, ids, canChoose: window.DungeonMap.canChoose(run, pick.id) };
  }, withCarrierGroup);
  await page.locator(`[data-dungeon-node="${node.id}"]`).first().click();
  await page.locator(".battle-screen").waitFor({ state: "visible", timeout: 25000 });
  await sleep(450);
  return node;
}

// 场景 A：车 10% 血复活 1 名 → 自损致死 → 击杀复活队友 → 胜利 → 继续探索
const SETUP_A = `(() => {
  const W = window, st = W.state, b = st.battle;
  const ids = b.enemies.map(e => e.id);
  b.enemies = b.enemies.map((e, i) => ({
    ...e, uid: "c395_" + i, id: ids[i], ref: ids[i],
    name: i === 0 ? "装甲运输车" : "贵族军士兵" + i,
    side: "enemy", ai: i === 0 ? "ruins_carrier" : "",
    hp: i === 0 ? 50 : 0, maxHp: i === 0 ? 500 : 100, block: 0,
    stats: { ...(e.stats || {}), maxHp: i === 0 ? 500 : 100,
      attack: 6, magic: 6, speed: 90 - i, handLimit: 4 },
    hand: i === 0 ? [{ name: "杀（普攻）", type: "slash", suit: "♠", scale: "attack" }] : [],
    deck: [], discard: [], skills: [], statuses: [],
  }));
  b.allies.forEach(u => {
    u.hp = 300; u.maxHp = 300; u.hand = []; u.skills = [];
    u.stats = { ...(u.stats || {}), attack: 999, magic: 999, handLimit: 99 };
  });
  // 3 名士兵是「此前已被击杀」的状态：真实战斗里 damage 链会写入这些 id。
  b.defeatedEnemyIds = ids.slice(1);
  b.locked = false; b.animQueue = []; b.played = [];
  b.pendingVictory = false; b.victoryScreen = false; b.defeat = false;
  b.failedTriggered = false; b.pendingDefeat = false;
  b.phase = 1; b.turn = 1; b.roundNo = 1; b.roundIndex = 0;
  b.activeUid = b.enemies[0].uid;
  b.prepareUnitUid = b.enemies[0].uid; b.prepareStep = 0;
  delete b.enemyPrepareUnitUid; delete b.enemyPrepareStep; delete b.enemyPrepareHandled;
  b.roundOrder = b.enemies.map(u => u.uid).concat(b.allies.map(u => u.uid));
  st.log = []; st.battleLog = [];
  W.BattleEffects?.recover?.(st); W.render?.();
  return { ids, exploration: !!b.exploration, nodeId: b.nodeId, nodeType: b.nodeType,
    carrierHp: b.enemies[0].hp, defeatedEnemyIds: [...b.defeatedEnemyIds] };
})()`;

const PREPARE_A = `(() => {
  const W = window, st = W.state, b = st.battle, carrier = b.enemies[0];
  // 重新对齐准备阶段游标：进战斗时 AI 已跑过一轮准备，step 会被推高。
  b.locked = false; b.animQueue = []; b.phase = 1;
  b.activeUid = carrier.uid; b.prepareUnitUid = carrier.uid; b.prepareStep = 0;
  delete b.enemyPrepareUnitUid; delete b.enemyPrepareStep; delete b.enemyPrepareHandled;
  const deps = {
    combat: W.BattleSystem,
    draw: (...a) => W.BattleSystem?.draw?.(...a),
    intentMax: () => 9, nextAnim: () => 1,
    record: (s, t) => W.BattleLog?.add?.(s, t), relicPrepare: () => {},
  };
  W.BattlePrepareSequence(deps).resolve(st, carrier);
  return {
    carrierHp: carrier.hp,
    revived: b.enemies.filter(e => e.uid !== carrier.uid && e.hp > 0).map(e => e.id),
    stillDead: b.enemies.filter(e => e.uid !== carrier.uid && e.hp <= 0).length,
    defeatedEnemyIds: [...(b.defeatedEnemyIds || [])],
    floats: (b.animQueue || []).filter(e => e.type === "float")
      .map(e => ({ uid: e.uid, kind: e.kind })),
    logs: (st.battleLog || st.log || []).slice(0, 5).map(String),
  };
})()`;

const KILL_REVIVED = `(() => {
  const W = window, st = W.state, b = st.battle;
  const revived = b.enemies.find(e => e.uid !== b.enemies[0].uid && e.hp > 0);
  if (!revived) return { noRevived: true };
  const actor = b.allies[0];
  const card = { name: "杀（普攻）", type: "slash", suit: "♠", scale: "attack",
    noIntentCost: true, _playedFromHand: true, realDamage: true };
  actor.hand = [card];
  W.BattleSystem.useCard(st, actor, revived, card);
  return { revivedId: revived.id, revivedHp: revived.hp,
    alive: b.enemies.filter(e => e.hp > 0).length,
    defeatedEnemyIds: [...(b.defeatedEnemyIds || [])] };
})()`;

// 场景 B 对照：车不走自损，被 realDamage 直接击杀（走 damage 链，本来就会写 id）
const SETUP_B = `(() => {
  const W = window, st = W.state, b = st.battle;
  b.enemies.forEach((e, i) => {
    e.uid = "d395_" + i; e.side = "enemy"; e.ai = "";
    e.hp = 100; e.maxHp = 100; e.block = 0; e.hand = []; e.skills = [];
    e.stats = { ...(e.stats || {}), attack: 6, magic: 6, handLimit: 4 };
  });
  b.allies.forEach(u => {
    u.hp = 300; u.maxHp = 300; u.hand = []; u.skills = [];
    u.stats = { ...(u.stats || {}), attack: 999, magic: 999, handLimit: 99 };
  });
  b.defeatedEnemyIds = [];
  b.locked = false; b.animQueue = []; b.played = [];
  b.pendingVictory = false; b.victoryScreen = false; b.defeat = false;
  b.failedTriggered = false; b.pendingDefeat = false;
  b.phase = 4; b.activeUid = b.allies[0].uid;
  st.log = []; st.battleLog = [];
  W.BattleEffects?.recover?.(st); W.render?.();
  return { ids: b.enemies.map(e => e.id), exploration: !!b.exploration,
    nodeId: b.nodeId, nodeType: b.nodeType };
})()`;

const KILL_ALL_B = `(() => {
  const W = window, st = W.state, b = st.battle;
  b.enemies.forEach((foe, i) => {
    const actor = b.allies[0];
    const card = { name: "杀（普攻）", type: "slash", suit: "♠", scale: "attack",
      noIntentCost: true, _playedFromHand: true, realDamage: true };
    actor.hand = [card];
    W.BattleSystem.useCard(st, actor, foe, card);
  });
  return { alive: b.enemies.filter(e => e.hp > 0).length,
    defeatedEnemyIds: [...(b.defeatedEnemyIds || [])] };
})()`;

async function waitVictory(page) {
  for (let i = 0; i < 28; i++) {
    await sleep(250);
    if (await page.locator(".victory-screen.ready").count()) return true;
  }
  return false;
}

async function clickContinue(page) {
  const btn = page.locator(".victory-screen.ready [data-victory-continue]").first();
  if (!(await btn.count())) return false;
  await btn.click({ timeout: 5000 });
  for (let i = 0; i < 24; i++) {
    await sleep(250);
    const s = await page.evaluate(SNAP);
    if (s.battle === false && s.view === "dungeon") return true;
  }
  return false;
}

async function runScenario(browser, label, setupTpl, drive) {
  const page = await browser.newPage({ viewport: { width: 1600, height: 1000 } });
  const errors = collectErrors(page);
  const node = await openDungeonBattle(page);
  check(`${label} A0 真实进入废墟沙城副本精英节点`,
    node.ids.length >= 1, node);
  const setup = await page.evaluate(setupTpl);
  check(`${label} A1 战斗保留 exploration / nodeId / nodeType`,
    setup.exploration === true && !!setup.nodeId, setup);
  const driven = await drive(page);
  check(`${label} A2 驱动阶段符合预期`, driven.ok, driven);

  const ready = await waitVictory(page);
  const victory = await page.evaluate(SNAP);
  check(`${label} A3 胜利界面出现且按钮为「继续探索」`,
    ready && victory.victoryScreen
    && victory.buttons.some(x => x.ds === "victoryContinue" && !x.disabled),
    { ready, buttons: victory.buttons });
  if (label === "车自损致死/副本") {
    check(`${label} A3b 车自损致死后阵亡弃牌已补做`,
      victory.carrierHand === 0 && victory.carrierDeathDiscarded === true
      && victory.discardLog >= 1,
      { carrierHand: victory.carrierHand, deathDiscarded: victory.carrierDeathDiscarded,
        discardLog: victory.discardLog, log: victory.log });
  }
  check(`${label} A4 击败名单与节点敌人完全一致（含装甲运输车）`,
    victory.nodeEnemyIds.length === victory.defeatedEnemyIds.length
    && victory.nodeEnemyIds.every(id => victory.defeatedEnemyIds.includes(id)),
    { defeatedEnemyIds: victory.defeatedEnemyIds, nodeEnemyIds: victory.nodeEnemyIds });

  const returned = await clickContinue(page);
  const final = await page.evaluate(SNAP);
  check(`${label} A5 点击「继续探索」返回副本地图（不卡胜利界面）`,
    returned && final.battle === false && final.view === "dungeon", final);
  check(`${label} A6 节点结算完成、奖励弹窗已出`,
    final.run && final.run.nodeDone === true && final.run.rewardPopup === true
    && final.run.pending === null, final.run);
  check(`${label} A7 首次击败装甲运输车的精英解锁已写入`,
    final.run && (final.run.defeatedElites.includes("armored_carrier")
      || final.run.unlockedShopCards.includes("物资私分")),
    { defeatedElites: final.run?.defeatedElites,
      shop: final.run?.unlockedShopCards?.filter(x => /物资私分|枪林弹雨/.test(x)) });
  check(`${label} A8 全程零 JS 错误`, errors.length === 0, errors.slice(0, 2));
  await page.close();
}

(async () => {
  const browser = await chromium.launch({ headless: true, args: ["--no-sandbox"] });
  try {
    await runScenario(browser, "车自损致死/副本", SETUP_A, async page => {
      const prep = await page.evaluate(PREPARE_A);
      const kill = await page.evaluate(KILL_REVIVED);
      return {
        ok: prep.carrierHp === 0 && prep.revived.length === 1 && prep.stillDead === 2
          && !prep.floats.some(f => f.uid === "c395_0" && f.kind === "hp-loss")
          && kill.revivedHp === 0 && kill.alive === 0,
        prep, kill,
      };
    });
    await runScenario(browser, "普通击杀/副本对照", SETUP_B, async page => {
      const kill = await page.evaluate(KILL_ALL_B);
      return { ok: kill.alive === 0 && kill.defeatedEnemyIds.length >= 1, kill };
    });
  } finally { await browser.close(); }
  const fail = results.filter(r => !r.ok);
  console.log(`395 装甲运输车副本胜利继续 · 实机  通过 ${results.length - fail.length} / ${results.length}`);
  if (fail.length) process.exit(1);
})().catch(e => { console.error("FATAL", e.stack); process.exit(1); });
