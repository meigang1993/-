// 347 收尾复查：两张新掉落牌【投掷粪球】【媚药】真实结算 + 大便状态牌卡面，
// 以及研究所 BOSS 节点是否真随机（不同随机种子下两组等概率、14 层路线内生效）。
// 真实 publish bundle + Chromium，非静态断言。
process.env.PLAYWRIGHT_BROWSERS_PATH = process.env.PLAYWRIGHT_BROWSERS_PATH
  || "/data/workspace/repo/.playwright-browsers";
const fs = require("fs");
const path = require("path");
const { chromium } = require("playwright");
const ROOT = path.resolve(__dirname, "..");

(async () => {
  const browser = await chromium.launch({ headless: true, args: ["--no-sandbox"] });
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  const errors = [];
  page.on("pageerror", e => errors.push(String(e)));
  await page.context().setOffline(true);
  await page.goto("file://" + path.join(ROOT, "publish/index.html"),
    { waitUntil: "domcontentloaded" });
  await page.waitForFunction(() => !!window.GameBundles && !!window.GameData,
    null, { timeout: 30000 });
  await page.evaluate(() => Promise.all([
    window.GameBundles.load("battle"), window.GameBundles.load("hall"),
    window.GameBundles.load("dungeon"),
  ]));
  await page.waitForFunction(() => !!window.BattleSetup && !!window.BattleSystem
    && !!window.DungeonEnemyGroups && !!window.DungeonEvents
    && !!window.CardArt && !!window.CardUtils && !!window.GameRandom,
    null, { timeout: 30000 });

  const out = await page.evaluate(async () => {
    const W = window, R = {}, inner = [];
    const state = W.state;
    const SUITS = ["♠", "♥", "♣", "♦"];
    state.chars = (W.GameData.characters || []).map(c => ({ ...c }));
    state.party = ["ophelia"];
    state.deck = Array.from({ length: 96 }, (_, i) =>
      ({ name: "牌" + i, suit: SUITS[i % 4], type: "tactic", text: "" }));
    state.explore = null; state.view = "hall";
    state.log = []; state.battleLog = [];
    state.resources = { relics: [] };
    state.equipment = {}; state.testEquipment = {};
    state.testRelics = []; state.testCards = [];
    state.testBattleStarting = false; state.hallModal = null;
    state.settings = state.settings || {};
    state.settings.manualResponse = false;
    delete state.battle;
    W.GameAssets = Object.assign({}, W.GameAssets,
      { preloadBattle: () => Promise.resolve([]) });
    W.BattleEffects = Object.assign({}, W.BattleEffects, {
      whenIdle: () => Promise.resolve(true),
      play: async (s, commit) => {
        try { return commit?.(); }
        catch (e) { inner.push(String(e)); return false; }
      },
      recover: () => {},
    });
    W.BattleLines = Object.assign({}, W.BattleLines, { intro: () => 0 });
    W.BattleFX = Object.assign({}, W.BattleFX, { playBattleStart: () => {} });
    W.GameBGM = Object.assign({}, W.GameBGM,
      { unlock: () => {}, update: () => {}, playCurrent: () => {} });
    let logs = [];
    const origAdd = W.BattleLog.add;
    W.BattleLog.add = function (s, t) {
      try { logs.push(String(t)); } catch (e) {}
      return origAdd.call(this, s, t);
    };
    const clearLogs = () => { logs = []; };

    // ---------- 0) 真实三人组 BOSS 战 ----------
    const run = { missionId: "tenri_institute", difficultyId: "normal" };
    const group = W.DungeonEnemyGroups.fromIds(run, "boss",
      ["tenri_ghoul", "tenri_merged_ghouls", "tenri_ghoul"], state);
    let createErr = null;
    try {
      await W.BattleSetup().create(state, "tenri_institute", null,
        { enemies: group, test: true, allyIds: ["ophelia"],
          isCurrent: () => true });
    } catch (e) { createErr = String(e.message || e); }
    R.createErr = createErr;
    const b = state.battle;
    const ally = b?.allies?.[0];
    const foes = b?.enemies || [];
    const target = foes.find(e => e.ai !== "tenri_merged_ghouls") || foes[0];
    const actorAtk = (ally?.stats?.attack || 0) + (ally?.tempAttack || 0);

    // ---------- A) 投掷粪球 + 大便状态牌 ----------
    clearLogs();
    target.hp = target.maxHp = 800; target.hand = [];
    ally.intent = 0; // 障碍牌不应受淫气限制
    const dung = W.CardUtils.fromEntity("投掷粪球", { suit: "♥", virtual: false });
    const canAtZeroIntent = W.CardUtils.canPlay
      ? W.CardUtils.canPlay(ally, dung, b) : null;
    W.BattleSystem.useCard(state, ally, target, dung);
    const poop = (target.hand || []).find(c => c.poop);
    const artUrl = poop ? W.CardArt.url(poop) : "";
    const cls = poop ? W.CardArt.className(poop) : "";
    const counted = poop
      ? W.GuestCharacterSkills.countsForLimit(target, poop) : null;
    const beforeHp = target.hp;
    if (poop) {
      target.hand.splice(target.hand.indexOf(poop), 1);
      W.BattleCards.put(b, target, poop, "discard", { showDiscard: true });
    }
    const hpLoss = beforeHp - target.hp;
    // 再移一次同样的牌，不应二次触发伤害
    const before2 = target.hp;
    if (poop) W.BattleCards.put(b, target, poop, "discard", { showDiscard: true });
    const secondLoss = before2 - target.hp;
    // 同类唯一：再打一张粪球，不应叠出第二张大便
    target.hand = poop ? [] : target.hand;
    W.BattleSystem.useCard(state, ally, target,
      W.CardUtils.fromEntity("投掷粪球", { suit: "♠", virtual: false }));
    const poopCount2 = (target.hand || []).filter(c => c.poop).length;
    R.dung = {
      canAtZeroIntent, hasCard: !!poop, name: poop?.name,
      artUrl, cls, counted,
      void: poop?.void, expires: poop?.statusExpiresEndTurn,
      hpLoss, actorAtk, secondLoss,
      inConsumed: (target.consumed || []).some(c => c.poop),
      triggered: !!poop?._poopTriggered, poopCount2,
      logs: logs.slice(0, 6),
    };

    // ---------- B) 媚药 ----------
    clearLogs();
    const cap0 = W.BattleRuntimeHelpers?.intentMax?.(ally)
      ?? (ally.stats?.bloodlust || 0) + (ally.intentMaxBonus || 0);
    const intent0 = ally.intent;
    const aph = W.CardUtils.fromEntity("媚药", { suit: "♦", virtual: false });
    const aphArt = W.CardArt.url(aph);
    W.BattleSystem.useCard(state, ally, ally, aph);
    const cap1 = W.BattleRuntimeHelpers?.intentMax?.(ally)
      ?? (ally.stats?.bloodlust || 0) + (ally.intentMaxBonus || 0);
    const intent1 = ally.intent;
    const aphInPile = [ally.consumed, ally.discard, b.consumed, b.discard]
      .some(list => (list || []).some(c => c === aph || c?.name === "媚药"));
    // 第二张：按牌面「本场战斗上限+1」应可叠加
    W.BattleSystem.useCard(state, ally, ally,
      W.CardUtils.fromEntity("媚药", { suit: "♣", virtual: false }));
    const cap2 = W.BattleRuntimeHelpers?.intentMax?.(ally)
      ?? (ally.stats?.bloodlust || 0) + (ally.intentMaxBonus || 0);
    R.aphrodisiac = {
      artUrl: aphArt, cap0, cap1, cap2, intent0, intent1,
      bonus: ally.intentMaxBonus || 0, aphInPile,
      log: logs.some(t => /媚药.*淫气上限\+1/.test(t)),
      logs: logs.slice(0, 6),
    };

    // ---------- C) BOSS 节点随机性 ----------
    // GameRandom 是 seed+cursor 的确定性伪随机：同一个 state 连续调用会依次
    // 走完序列，但「是否随机」要看**不同随机种子**的新 run 是否两组都出。
    const tally = { eva: 0, ghoul: 0, other: 0 };
    const orders = new Set();
    for (let i = 0; i < 240; i += 1) {
      const s = { random: { seed: (i * 2654435761) >>> 0, cursor: 0 } };
      const g = W.DungeonEnemyGroups.enemiesFor(run, "boss", s) || [];
      const ids = g.map(e => e.id || e.ref || e.name).join(",");
      orders.add(ids);
      if (ids === "tenri_eva") tally.eva += 1;
      else if (ids === "tenri_ghoul,tenri_merged_ghouls,tenri_ghoul") tally.ghoul += 1;
      else tally.other += 1;
    }
    R.bossRandom = { ...tally, orders: [...orders].sort(),
      ghoulOrderExact: [...orders].some(o =>
        o === "tenri_ghoul,tenri_merged_ghouls,tenri_ghoul") };
    // 与废墟沙城池零重叠
    const instPool = W.GameData.enemies.tenri_institute || [];
    const ruinsPool = W.GameData.enemies.ruins_sand_city || [];
    R.poolIsolation = {
      instLen: instPool.length, ruinsLen: ruinsPool.length,
      overlap: instPool.filter(e => ruinsPool.some(r => r.id === e.id)).map(e => e.id),
    };
    // 真实 14 层路线：boss 节点确实按本轮随机源生成了敌人
    try {
      const s2 = { ...state, random: { seed: 0x9e3779b9, cursor: 0 },
        unlockedDifficulties: ["normal"], party: ["ophelia"],
        log: [], explore: null, view: "hall" };
      W.DungeonEvents.start(s2, "tenri_institute", "normal", "test-347-run");
      const layers = s2.explore?.layers || [];
      const bossNode = layers.flat().find(n => n.type === "boss") || null;
      R.route = {
        layers: layers.length,
        bossIds: (bossNode?.enemies || []).map(e => e.id || e.ref || e.name),
        bossHasEnemies: (bossNode?.enemies || []).length > 0,
        view: s2.view,
      };
    } catch (e) { R.route = { err: String(e.message || e) }; }

    R.pageErrors = inner.length;
    return R;
  });
  await browser.close();

  const T = [];
  const ck = (name, ok, detail) => T.push({ name, ok: !!ok, detail });
  const D = out.dung || {}, A = out.aphrodisiac || {}, B = out.bossRandom || {};

  ck("01 真实战斗创建成功（三人组 BOSS）", !out.createErr, out.createErr);
  ck("02 【投掷粪球】0 淫气也可打出，目标手牌获得【大便】状态牌",
    D.hasCard === true && D.name === "大便" && D.canAtZeroIntent !== false, D);
  ck("03 【大便】占 1 点手牌上限、常驻不虚无、不回合末自动消耗",
    D.counted === true && D.void === false && D.expires === false, D);
  ck("04 【大便】有专属卡图（SHA 命名 WEBP）+ 褐色边框 poop-status 类",
    /card-art-poop-status\.[0-9a-f]{8}\.webp$/.test(D.artUrl || "")
    && (D.cls || "").includes("poop-status"), { artUrl: D.artUrl, cls: D.cls });
  ck("05 离手触发伤害 = 施加者攻击力，且只触发一次、进入消耗堆",
    D.hpLoss > 0 && D.hpLoss === D.actorAtk
    && D.secondLoss === 0 && D.inConsumed === true && D.triggered === true, D);
  ck("06 同类唯一：再打一张粪球不叠出第二张【大便】",
    D.poopCount2 <= 1, { poopCount2: D.poopCount2 });

  ck("07 【媚药】有专属卡图（SHA 命名 WEBP）",
    /card-art-aphrodisiac\.[0-9a-f]{8}\.webp$/.test(A.artUrl || ""), A.artUrl);
  ck("08 媚药使本场淫气上限 +1，当前淫气不变，牌进消耗堆",
    A.cap1 === A.cap0 + 1 && A.intent1 === A.intent0
    && A.aphInPile === true && A.log === true, A);
  ck("09 第二张媚药按牌面继续 +1（本场战斗上限可叠加）",
    A.cap2 === A.cap0 + 2, A);

  ck("10 研究所 BOSS 两组在不同随机种子下都出现（240 次）",
    B.eva > 0 && B.ghoul > 0 && B.other === 0, B);
  ck("11 两组比例接近等概率（30%~70%），非写死单一 BOSS",
    B.eva + B.ghoul === 240
    && B.eva / 240 >= 0.3 && B.eva / 240 <= 0.7, B);
  ck("12 食尸鬼三人组顺序严格为「无垢+合体+无垢」，且仅这两种组合",
    B.ghoulOrderExact === true && B.orders.length === 2, B);
  ck("13 研究所池与废墟沙城池零重叠",
    (out.poolIsolation?.overlap || []).length === 0, out.poolIsolation);
  ck("14 真实 14 层路线里 boss 节点按本轮随机源生成了敌人",
    out.route?.layers === 14 && out.route?.bossHasEnemies === true
    && (out.route?.bossIds || []).length > 0, out.route);
  ck("15 全程零 JS 错误", errors.length === 0 && out.pageErrors === 0,
    { pageErrors: out.pageErrors, errors: errors.slice(0, 2) });

  const failed = T.filter(x => !x.ok);
  if (B.eva + B.ghoul > 0) {
    console.log(`  BOSS 随机 240 次：夏娃单人 ${B.eva} / 食尸鬼三人组 ${B.ghoul} `
      + `(${(B.eva / 2.4).toFixed(1)}% : ${(B.ghoul / 2.4).toFixed(1)}%)`);
  }
  console.log(`347 两张新牌 / BOSS 随机性 · 浏览器实机  通过 ${T.length - failed.length} / ${T.length}`);
  failed.forEach(x => console.log(`  ❌ ${x.name} — ${JSON.stringify(x.detail).slice(0, 260)}`));
  process.exit(failed.length ? 1 : 0);
})().catch(e => { console.error("LIVE_FAIL", e); process.exit(1); });
