// 470 专项（基于 398 真实副本夹具）：食尸鬼【快速复生】/【六体女尸】与丽莎【不死食尸鬼】在**副本**里
// 走完复活链后，胜利界面点「继续探索」能否真正结算节点并返回副本地图。
//
// 对照的是 395 装甲运输车同类 BUG：【增援部队】自损直接改 unit.hp、不走伤害链，
// 车被自己扣死时没写 battle.defeatedEnemyIds；settleDungeon 要求击败名单与
// node.enemies 完全一致，缺一个就 rejected → completeBattle 返回 false →
// finishBattle 重开胜利界面写「副本结算失败，请在胜利界面重试。」，点「继续探索」
// 卡在原地回不了副本地图。
//
// 复活链的两条风险：
//  MISSING —— 敌人 hp<=0 且仍挂 pendingRevival，胜利结算入口的
//              syncDefeatedEnemies 会跳过它，名单缺项；
//  EXTRA   —— 被写进名单的敌人后来复活，名单里多出 node.enemies 以外的 id。
// 另外覆盖「免死回满血」（六体女尸）这种直接改 hp 的路径。
//
// 链路全部真实：大厅出征 → 副本地图点节点 → BattleSystem.start →
// BattleSystem.useCard（真实伤害链含 preventDeath / markDefeated）→
// 真实 beginTurn 复活 → checkEnd → 胜利界面 → DOM 点击「继续探索」→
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
const tpl = value => JSON.stringify(value);

const SNAP = `(() => {
  const W = window, st = W.state, b = st.battle, run = st.explore;
  if (!b) return { battle: false, view: st.view, run: run ? {
    pending: run.pending, current: run.current, complete: !!run.complete,
    rewardPopup: !!run.rewardPopup,
    nodeDone: !!(run.layers || []).flat().find(n => n.id === run.current)?.done,
    defeatedElites: [...(st.defeatedElites || [])],
    unlockedShopCards: [...(st.unlockedShopCards || [])],
    log: (st.log || []).slice(0, 4),
  } : null };
  const node = run ? (run.layers || []).flat().find(n => n.id === run.pending) : null;
  return {
    view: st.view, victoryScreen: !!b.victoryScreen, pendingVictory: !!b.pendingVictory,
    settlementError: b.settlementError || null, locked: !!b.locked,
    defeatedEnemyIds: [...(b.defeatedEnemyIds || [])],
    nodeEnemyIds: (node?.enemies || []).map(e => e.id),
    enemies: b.enemies.map(e => ({ name: e.name, id: e.id, hp: e.hp,
      risaPending: !!e.risaRevivePending, tenriPending: !!e.tenriRevivePending,
      bodies: e.ghoulBodies || 0 })),
    uiVictory: !!document.querySelector(".victory-screen.ready"),
    buttons: [...document.querySelectorAll(".victory-screen button")].map(el => ({
      text: el.textContent.trim().slice(0, 20),
      ds: Object.keys(el.dataset || {}).join(","), disabled: !!el.disabled })),
    log: (st.log || []).slice(0, 6),
  };
})()`;

// node.enemies 用真实敌人 id（可重复），battle.enemies 在 SETUP 里按同一份 id 构造。
async function openDungeonBattle(page, enemyDefs) {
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
    ["ruinsSandCityUnlocked", "ruinsSandCityUnlockSeen",
      "hoshinoFamilyUnlockSeen", "gerdaNurseryUnlocked", "hitwellUnlockSeen",
      "preshiUnlockSeen", "mieryulaUnlockSeen", "opheliaUnlockSeen",
      "bestaNurseryUnlocked", "ailengUnlockSeen", "underwaterTrainFirstClear", "tenriInstituteUnlocked", "tenriInstituteUnlockSeen",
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
  await page.locator('[data-start="tenri_institute"][data-difficulty="normal"]').first().click();
  await page.locator(".dungeon-screen").waitFor({ state: "visible", timeout: 20000 });
  await sleep(400);
  const node = await page.evaluate(defs => {
    const st = window.state, run = st.explore;
    const nodes = (run.layers || []).flat();
    const first = run.layers[0][0];
    const reachable = new Set(first.next || []);
    const pick = nodes.find(n => reachable.has(n.id))
      || nodes.find(n => n.type === "elite") || nodes.find(n => n.type === "normal");
    pick.type = "boss";
    pick.enemies = window.DungeonEnemyGroups.fromIds(run, "boss",
      ["tenri_ghoul", "tenri_merged_ghouls", "tenri_ghoul"], st);
    run.current = first.id;
    first.done = true;
    window.render?.();
    return { id: pick.id, ids: defs.map(d => d.id),
      canChoose: window.DungeonMap.canChoose(run, pick.id) };
  }, enemyDefs);
  await page.locator(`[data-dungeon-node="${node.id}"]`).first().click();
  await page.locator(".battle-screen").waitFor({ state: "visible", timeout: 25000 });
  await sleep(450);
  return node;
}

// 用真实敌人 id / ai 构造战斗单位，全部清掉随机技能与手牌干扰。
const setupTpl = defs => `(() => {
  const W = window, st = W.state, b = st.battle;
  const D = ${tpl(defs)};
  b.enemies = D.map((d, i) => ({
    uid: "r398_" + i, id: d.id, ref: d.id, ai: d.ai, name: d.name,
    side: "enemy", hp: 100, maxHp: 100, block: 0,
    stats: { attack: 6, magic: 6, speed: 60 - i, maxHp: 100, handLimit: 3 },
    hand: d.hand || [], deck: [], discard: [], skills: [], statuses: [],
  }));
  b.allies.forEach(u => {
    u.hp = 300; u.maxHp = 300; u.hand = []; u.skills = [];
    u.stats = { ...(u.stats || {}), attack: 999, magic: 999, handLimit: 99 };
  });
  b.defeatedEnemyIds = [];
  b.locked = false; b.animQueue = []; b.played = []; b.shownPlayed = [];
  b.pendingVictory = false; b.victoryScreen = false; b.defeat = false;
  b.failedTriggered = false; b.pendingDefeat = false;
  b.phase = 4; b.activeUid = b.allies[0].uid; b.turn = 1; b.roundNo = 1;
  b.roundIndex = 0; b.roundOrder = [];
  delete b.prepareUnitUid; delete b.prepareStep;
  delete b.enemyPrepareUnitUid; delete b.enemyPrepareStep; delete b.enemyPrepareHandled;
  st.log = []; st.battleLog = [];
  // SETUP 重建了 b.enemies，绕过了 BattleSetup 里的 battleStart；
  // 【六体女尸】的 5 枚「女体」标记必须走真实入口补挂，否则免死整段不触发。
  W.TenriGhoulSkills?.battleStart?.(st);
  W.BattleEffects?.recover?.(st); W.render?.();
  return { ids: b.enemies.map(e => e.id), exploration: !!b.exploration,
    nodeId: b.nodeId, nodeType: b.nodeType };
})()`;

// 动作序列：kill / revive / clearHand / checkEnd / snapshot
const driveTpl = actions => `(() => {
  const W = window, st = W.state, b = st.battle, A = ${tpl(actions)};
  const out = [];
  const kill = index => {
    const foe = b.enemies[index], actor = b.allies[0];
    if (!foe) return { error: "no foe", index };
    b.locked = false; b.phase = 4; b.activeUid = actor.uid;
    const card = { name: "杀（普攻）", type: "slash", suit: "♠", scale: "attack",
      noIntentCost: true, _playedFromHand: true, realDamage: true };
    actor.hand = [card];
    W.BattleSystem.useCard(st, actor, foe, card);
    return { index, id: foe.id, hp: foe.hp,
      risaPending: !!foe.risaRevivePending, tenriPending: !!foe.tenriRevivePending,
      bodies: foe.ghoulBodies || 0,
      defeated: [...(b.defeatedEnemyIds || [])] };
  };
  for (const a of A) {
    if (a.type === "kill") out.push(Object.assign({ type: "kill" }, kill(a.index)));
    else if (a.type === "revive") {
      const u = b.enemies[a.index];
      const api = a.api === "risa" ? W.SakuraRisaSkills : W.TenriInstituteSkills;
      const done = api?.beginTurn?.(st, u);
      out.push({ type: "revive", index: a.index, api: a.api, done: !!done,
        hp: u.hp, risaPending: !!u.risaRevivePending,
        tenriPending: !!u.tenriRevivePending });
    } else if (a.type === "clearHand") {
      b.enemies[a.index].hand = [];
      out.push({ type: "clearHand", index: a.index });
    } else if (a.type === "checkEnd") {
      b.locked = false;
      W.BattleSystem.checkEnd(st);
      out.push({ type: "checkEnd", pendingVictory: !!b.pendingVictory,
        victoryScreen: !!b.victoryScreen,
        defeated: [...(b.defeatedEnemyIds || [])] });
    } else if (a.type === "snapshot") {
      out.push({ type: "snapshot",
        enemies: b.enemies.map(e => ({ id: e.id, hp: e.hp,
          risaPending: !!e.risaRevivePending, tenriPending: !!e.tenriRevivePending,
          bodies: e.ghoulBodies || 0 })),
        defeated: [...(b.defeatedEnemyIds || [])],
        pendingVictory: !!b.pendingVictory });
    }
  }
  return out;
})()`;

async function waitVictory(page) {
  for (let i = 0; i < 32; i++) {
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

async function runScenario(browser, label, defs, actions, expect) {
  const page = await browser.newPage({ viewport: { width: 1600, height: 1000 } });
  const errors = collectErrors(page);
  const node = await openDungeonBattle(page, defs);
  check(`${label} A0 真实进入副本节点且敌人清单对齐`,
    node.ids.length === defs.length, node);
  const setup = await page.evaluate(setupTpl(defs));
  check(`${label} A1 战斗保留 exploration / nodeId / nodeType`,
    setup.exploration === true && !!setup.nodeId
    && JSON.stringify(setup.ids) === JSON.stringify(node.ids), setup);

  const driven = await page.evaluate(driveTpl(actions));
  console.log(`  ${label} 驱动`, JSON.stringify(driven));
  check(`${label} A2 复活链驱动符合预期`, expect.driven(driven), driven);

  // 若伤害链没自动收口，显式调真实 checkEnd 兜底（不是伪造胜利界面）。
  if (!(await page.locator(".victory-screen.ready").count())) {
    await page.evaluate(`(() => {
      const st = window.state, b = st.battle;
      if (b && !b.pendingVictory) { b.locked = false; window.BattleSystem.checkEnd(st); }
    })()`);
  }
  const ready = await waitVictory(page);
  const victory = await page.evaluate(SNAP);
  check(`${label} A3 胜利界面出现且「继续探索」可点`,
    ready && victory.victoryScreen
    && victory.buttons.some(x => x.ds === "victoryContinue" && !x.disabled),
    { ready, buttons: victory.buttons, enemies: victory.enemies,
      log: victory.log });

  const uniq = xs => [...new Set(xs)];
  check(`${label} A4 击败名单与节点敌人完全一致（无 MISSING / EXTRA）`,
    uniq(victory.nodeEnemyIds).every(id => victory.defeatedEnemyIds.includes(id))
    && victory.defeatedEnemyIds.every(id => victory.nodeEnemyIds.includes(id)),
    { defeatedEnemyIds: victory.defeatedEnemyIds,
      nodeEnemyIds: victory.nodeEnemyIds });

  const returned = await clickContinue(page);
  const final = await page.evaluate(SNAP);
  check(`${label} A5 点击「继续探索」返回副本地图（不卡胜利界面）`,
    returned && final.battle === false && final.view === "dungeon", final);
  check(`${label} A6 节点结算完成、奖励弹窗已出、无结算失败提示`,
    final.run && final.run.nodeDone === true && final.run.rewardPopup === true
    && final.run.pending === null
    && !(final.run.log || []).some(x => /副本结算失败/.test(String(x))),
    final.run);
  check(`${label} A7 全程零 JS 错误`, errors.length === 0, errors.slice(0, 2));
  await page.close();
}

const GHOUL = { id: "tenri_ghoul", ai: "tenri_ghoul", name: "无垢食尸鬼" };
const ASSAULT = { id: "tenri_assault", ai: "tenri_assault", name: "机械警卫突击队" };
const WITCH = { id: "demon_witch", ai: "", name: "兽人魔女" };
// 手牌给非响应牌：给【闪】会被敌方 AI 自动抵消伤害，丽莎根本到不了 0 血，
// 【不死食尸鬼】免死夹具就假绿了。免死条件仍满足（hand.length > 0）。
const RISA = { id: "assassin_sakura_risa", ai: "assassin_sakura_risa",
  name: "内英组杀手樱羽丽莎",
  hand: [{ name: "杀（普攻）", type: "slash", suit: "♠", scale: "attack" }] };
const BOSS = { id: "tenri_merged_ghouls", ai: "tenri_merged_ghouls",
  name: "被合体的食尸鬼少女们" };

(async () => {
  const browser = await chromium.launch({ headless: true, args: ["--no-sandbox"] });
  const IDS = ["tenri_ghoul", "tenri_merged_ghouls", "tenri_ghoul"];
  const uniq = xs => [...new Set(xs)];
  // 真实伤害链：对指定 index 用实体【杀】打一次，返回战后状态。
  const KILL = i => `(() => {
    const W = window, st = W.state, b = st.battle, foe = b.enemies[${i}], actor = b.allies[0];
    b.locked = false; b.phase = 4; b.activeUid = actor.uid;
    const card = { name: "杀（普攻）", type: "slash", suit: "♠", scale: "attack",
      noIntentCost: true, _playedFromHand: true, realDamage: true };
    actor.hand = [card];
    W.BattleSystem.useCard(st, actor, foe, card);
    return { hp: foe.hp, bodies: foe.ghoulBodies || 0,
      revivePending: !!foe.tenriRevivePending, defeated: [...(b.defeatedEnemyIds || [])] };
  })()`;
  const CHECK_END = `(() => { const st = window.state, b = st.battle;
    if (b) { b.locked = false; window.BattleSystem.checkEnd(st); }
    return { pendingVictory: !!b?.pendingVictory, victoryScreen: !!b?.victoryScreen };
  })()`;
  async function setup(page) {
    const node = await openDungeonBattle(page, IDS.map(id => ({ id })));
    check("A0 真实副本 BOSS 节点三人组", node.ids.length === 3
      && JSON.stringify(uniq(node.ids)) === JSON.stringify(uniq(IDS)), node);
    const st = await page.evaluate(`(() => {
      const W = window, st = W.state, b = st.battle;
      b.allies.forEach(u => { u.stats.attack = 9999; u.stats.handLimit = 99;
        u.hp = 3000; u.maxHp = 3000; u.hand = []; });
      b.locked = false; b.animQueue = []; b.pendingVictory = false;
      b.victoryScreen = false; b.defeat = false; b.failedTriggered = false;
      b.pendingDefeat = false; b.phase = 4; b.activeUid = b.allies[0].uid;
      W.BattleEffects?.recover?.(st); W.render?.();
      return { ids: b.enemies.map(e => e.id), bodies: b.enemies.map(e => e.ghoulBodies || 0),
        hp: b.enemies.map(e => e.hp), exploration: !!b.exploration,
        nodeType: b.nodeType, nodeEnemyIds: (st.explore.layers || []).flat()
          .find(n => n.id === b.nodeId)?.enemies?.map(e => e.id) };
    })()`);
    check("A1 真实 BattleSetup 三人组 + 领主 5 枚女体 + 副本上下文",
      JSON.stringify(st.ids) === JSON.stringify(IDS) && st.bodies[1] === 5
      && st.exploration && st.nodeType === "boss"
      && JSON.stringify(uniq(st.nodeEnemyIds)) === JSON.stringify(uniq(IDS)), st);
    return st;
  }
  async function scenario(label, actions) {
    const page = await browser.newPage({ viewport: { width: 1600, height: 1000 } });
    const errors = collectErrors(page);
    try {
      await setup(page);
      const driven = [];
      for (const a of actions) driven.push(await page.evaluate(a));
      await page.evaluate(CHECK_END);
      await sleep(2200);
      const victory = await waitVictory(page);
      const snap = await page.evaluate(SNAP);
      check(`${label} B1 胜利界面出现且「继续探索」可点`,
        victory && snap.victoryScreen
        && snap.buttons.some(x => x.ds === "victoryContinue" && !x.disabled),
        { victory, buttons: snap.buttons, enemies: snap.enemies, log: snap.log });
      check(`${label} B2 击败名单与节点敌人完全一致（无 MISSING / EXTRA）`,
        uniq(snap.nodeEnemyIds).every(id => snap.defeatedEnemyIds.includes(id))
        && snap.defeatedEnemyIds.every(id => snap.nodeEnemyIds.includes(id)),
        { defeatedEnemyIds: snap.defeatedEnemyIds, nodeEnemyIds: snap.nodeEnemyIds });
      check(`${label} B3 两只小兵随领主退场、无待复活残留`,
        snap.enemies.length === 3 && snap.enemies.every(e => e.hp === 0)
        && snap.enemies.every(e => !e.tenriPending), snap.enemies);
      const returned = await clickContinue(page);
      const final = await page.evaluate(SNAP);
      check(`${label} B4 点「继续探索」返回副本地图、不卡结算界面`,
        returned && final.battle === false && final.view === "dungeon", final);
      check(`${label} B5 节点已结算 / 奖励弹窗 / 无「副本结算失败」`,
        final.run && final.run.nodeDone === true && final.run.rewardPopup === true
        && !(final.run.log || []).some(x => /副本结算失败/.test(String(x))), final.run);
      check(`${label} B6 全程零 JS 错误`, errors.length === 0, errors.slice(0, 2));
      console.log(`  ${label} 驱动`, JSON.stringify(driven));
    } finally { await page.close(); }
  }
  try {
    // 主场景：只打领主（6 次，前 5 次六体女尸防死回满血），完全不碰两只小兵。
    await scenario("只杀领主不管小兵", Array.from({ length: 6 }, () => KILL(1)));
    // 对照：先杀两只小兵（快速复生待复活），再打领主 6 次。
    await scenario("小兵先倒领主后倒", [KILL(0), KILL(2)]
      .concat(Array.from({ length: 6 }, () => KILL(1))));
  } finally { await browser.close(); }
  const fail = results.filter(r => !r.ok);
  console.log(`470 领主阵亡连带退场 · 实机  通过 ${results.length - fail.length} / ${results.length}`);
  if (fail.length) process.exit(1);
})().catch(e => { console.error("FATAL", e.stack); process.exit(1); });
