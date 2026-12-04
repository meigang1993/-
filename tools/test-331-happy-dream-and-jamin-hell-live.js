// 331 浏览器实机：真实 publish bundle 装配 → 拆分模块严格转发 → 快乐梦境 AI
// 不足 4 花色不卡死 → 凑齐 4 花色真实 useCard 结算（弃牌进「出牌区」轨迹）→
// 玩家侧技能栏置灰与 dreamPick 同口径 → 英雄级杰明复测 → 零 JS 错误。
// 对应 QA 目录登记项 test-331-happy-dream-and-jamin-hell-live.js。
process.env.PLAYWRIGHT_BROWSERS_PATH = process.env.PLAYWRIGHT_BROWSERS_PATH
  || "/data/workspace/repo/.playwright-browsers";
const path = require("path");
const { chromium } = require("playwright");
const { openGame, startRegressionBattle } = require(
  path.join(__dirname, "..", "tests", "helpers", "preview-game.js"));
const results = [];
const check = (name, ok, detail = "") => results.push({ name, ok: !!ok, detail });

(async () => {
  const browser = await chromium.launch({ headless: true, args: ["--no-sandbox"] });
  const page = await browser.newPage({ viewport: { width: 1200, height: 760 } });
  const errors = [];
  page.on("pageerror", e => errors.push(String(e)));
  await openGame(page);
  await startRegressionBattle(page);

  // ---- A 真实 bundle 装配 / 拆分模块严格转发 ----
  const asm = await page.evaluate(async () => {
    const W = window;
    if (!W.TenriPakikiCoreHelpers && W.GameBundles?.load) await W.GameBundles.load("battle");
    const H = W.TenriPakikiCoreHelpers, C = W.TenriPakikiCore, S = W.TenriPakikiSkills;
    return {
      hasH: !!H, hasC: !!C, hasS: !!S,
      hasHand: typeof W.BattleCardPlayabilityHand?.blockedByHand === "function",
      hasJamin: !!W.TenriJaminSkills,
      forward: !!H && !!C && !!S && S.dreamPick === H.dreamPick
        && C.dreamPick === H.dreamPick && S.discard === H.discard,
      helpersOnlyOneBundle: (() => {
        const scripts = [...document.scripts].map(s => s.src || "").join("|");
        return scripts.includes("battle-skills.min.js") || !!W.TenriPakikiCoreHelpers;
      })(),
    };
  });
  check("A1 真实 bundle：helpers / core / 聚合层 / 置灰子模块 / 杰明模块全部装配",
    asm.hasH && asm.hasC && asm.hasS && asm.hasHand && asm.hasJamin, asm);
  check("A2 拆分后严格引用转发：S.dreamPick/C.dreamPick/S.discard 均 === helpers 原函数",
    asm.forward && asm.helpersOnlyOneBundle, asm);

  // ---- B 不足 4 花色：AI 不再卡住 ----
  const short = await page.evaluate(`(() => {
    const st = window.state, b = st.battle;
    const p = b.enemies[0];
    p.ref = "tenri_pakiki"; p.id = "tenri_pakiki"; p.ai = "tenri_pakiki";
    p.name = "影眼组幻梦师帕琦琦"; p.side = "enemy";
    p.hp = 1800; p.maxHp = 1800;
    p.stats = Object.assign({}, p.stats, { attack: 126, magic: 156, speed: 168,
      bloodlust: 2, handLimit: 3, drawPerTurn: 3, initialDraw: 2 });
    p.skills = [{ name: "快乐梦境", type: "active", icon: "⚔️" },
      { name: "贪食之梦", type: "passive" }, { name: "梦穴突袭", type: "passive" }];
    p.battleRelics = ["淫技技师手套", "快乐玩具"];
    p.intent = 5; p.usedHappyDreamTurn = null; p.pakikiDream = null;
    p.hand = ["♥", "♥", "♠", "♠"].map((suit, i) =>
      ({ name: "牌" + i, type: "slash", suit }));
    p.deck = []; p.discard = []; p.statuses = [];
    b.allies.forEach(a => { a.hp = 500; a.maxHp = 500; a.hand = [];
      a.statuses = []; a.pakikiDream = null; });
    b.turn = 3; b.phase = 4; b.locked = false; b.animQueue = []; b.played = [];
    st.log = [];
    const canPlay = (a, c) => window.BattleSystem.canPlay(a, c, b);
    let dreamCount = 0, steps = 0, nullAt = -1;
    for (let i = 0; i < 12; i += 1) {
      const move = window.BattleAI.choose(b, p, canPlay);
      if (move?.card?.pakikiHappyDream) dreamCount += 1;
      steps = i + 1;
      if (!move?.card || !move?.target) { nullAt = i; break; }
      window.BattleSystem.useCard(st, p, move.target, move.card);
    }
    return { dreamCount, steps, nullAt, usedTurn: p.usedHappyDreamTurn,
      hand: p.hand.length, locked: b.locked };
  })()`);
  check("B1 手牌只有 2 种花色：12 轮决策内自然终止，快乐梦境 0 次、不写限一次标记、不锁死",
    short.dreamCount === 0 && short.steps < 12 && short.nullAt >= 0
    && !short.locked && short.usedTurn === null, short);

  // ---- C 凑齐 4 花色：AI 选中 + 真实结算 + 出牌区轨迹 ----
  const full = await page.evaluate(`(() => {
    const st = window.state, b = st.battle;
    const p = b.enemies[0];
    p.hand = ["♥", "♦", "♠", "♣"].map((suit, i) =>
      ({ name: "牌" + i, type: "slash", suit }));
    p.usedHappyDreamTurn = null; p.intent = 5;
    p.deck = []; p.discard = []; p.statuses = [];
    // 335 夹具同步：B 段 12 轮 useCard 可能打死某个盟友，C 段显式复位存活，
    // 否则 foesOf().filter(alive) 只剩 1 人，"全体敌方挂梦"断言会假红。
    b.allies.forEach(a => { a.hp = 500; a.maxHp = 500; a.hand = [];
      a.statuses = []; a.pakikiDream = null; });
    b.turn = 3; b.phase = 4; b.locked = false; b.animQueue = []; b.played = [];
    st.log = [];
    const canPlay = (a, c) => window.BattleSystem.canPlay(a, c, b);
    const move = window.BattleAI.choose(b, p, canPlay);
    const isDream = !!move?.card?.pakikiHappyDream;
    const ok = isDream && !!move.target
      ? window.BattleSystem.useCard(st, p, move.target, move.card) : false;
    const discarded = (b.played || []).filter(x => x._playedAction === "弃置了");
    const dreamMarks = b.allies.map(a => ({ dream: !!a.pakikiDream,
      status: (a.statuses || []).includes("梦") }));
    const firstLogs = st.log.map(String).slice(0, 4);
    // 二次发动：真实 useCard 链路被技能限一次置灰挡住（不重复弃牌）；
    // 直接调聚合层再验「失败也写标记」双保险日志确实存在。
    const handBefore = p.hand.length;
    const second = window.BattleSystem.useCard(st, p, p,
      { name: "快乐梦境", _skill: true, pakikiHappyDream: true, targetless: true });
    const direct = window.TenriPakikiSkills.useHappyDream(st, p,
      { name: "快乐梦境", _skill: true, pakikiHappyDream: true, targetless: true });
    const againDirect = st.log.map(String).some(t => /本出牌阶段已发动过/.test(t));
    return { isDream, ok, hand: p.hand.length, handBefore, discarded: discarded.length,
      dreamMarks, usedTurn: p.usedHappyDreamTurn, turn: b.turn,
      hasDiscardLog: st.log.map(String).some(t => /弃置4张不同花色手牌/.test(t)),
      againDirect, direct, second, firstLogs };
  })()`);
  check("C1 凑齐 4 花色：AI 首手选中快乐梦境且真实 useCard 成功", full.isDream && full.ok, full);
  check("C2 结算：弃 4 张 + 出牌区 4 条「弃置了」轨迹 + 全体敌方挂梦 + 写限一次标记",
    full.hand === 0 && full.discarded >= 4 && full.dreamMarks.length >= 1
    && full.dreamMarks.every(x => x.dream && x.status)
    && full.usedTurn === full.turn && full.hasDiscardLog, full);
  check("C3 同回合二次发动被限一次挡住，不重复弃牌；直接调用命中双保险日志",
    full.second === false && full.hand === full.handBefore
    && full.direct === true && full.againDirect, full);

  // ---- D 玩家侧置灰与 helpers.dreamPick 同口径 ----
  const guard = await page.evaluate(`(() => {
    const W = window, H = W.TenriPakikiCoreHelpers;
    const block = W.BattleCardPlayabilityHand.blockedByHand;
    const card = { name: "快乐梦境", pakikiHappyDream: true };
    const hands = [
      [], ["♥"], ["♥", "♥", "♠", "♠"],
      ["♥", "♦", "♠", "★"], ["♥", "♦", "♠"],
      ["♥", "♦", "♠", "♣"], ["♥", "♦", "♠", "♣", "♥"],
    ];
    const rows = hands.map((suits, i) => {
      const hand = suits.map((suit, j) => ({ name: "牌" + j, suit, type: "slash" }));
      return { i, blocked: block({ hand }, card, true),
        pick: H.dreamPick({ hand }).length };
    });
    return { rows, consistent: rows.every(r => r.blocked === (r.pick < 4)) };
  })()`);
  check("D1 玩家侧技能栏置灰 7 组输入与 helpers.dreamPick 逐条同口径",
    guard.consistent && guard.rows.some(r => r.blocked) && guard.rows.some(r => !r.blocked), guard);

  // ---- E 英雄级杰明复测（QA 登记项名称口径）----
  const jamin = await page.evaluate(`(() => {
    const W = window, st = window.state;
    let group = null, err = null;
    try {
      const run = { missionId: "tenri_institute", difficultyId: "hell" };
      group = W.DungeonEnemyGroups?.fromIds?.(run, "elite", ["tenri_jamin"], st) || null;
    } catch (e) { err = String(e); }
    const j = (group || [])[0] || null;
    const skillNames = (j?.skills || []).map(s => s.name || s);
    return { hasJamin: !!j, hp: j?.hp || null, attack: j?.stats?.attack ?? j?.attack ?? null,
      relics: j?.battleRelics || [], skillNames, err };
  })()`);
  check("E1 英雄级杰明：3× 缩放 1890 血 / 自带两件饰品 / 离子导弹在位",
    jamin.hasJamin && jamin.hp === 1890 && jamin.attack >= 135
    && jamin.relics.length === 2 && jamin.skillNames.includes("离子导弹"), jamin);

  check("F1 全程零 pageerror", errors.length === 0, errors.slice(0, 3));

  await browser.close();
  const failed = results.filter(r => !r.ok);
  console.log(`331 拆分 / 快乐梦境 AI / 英雄级杰明 实机  通过 ${results.length - failed.length} / ${results.length}`);
  failed.forEach(r => console.log(`  ❌ ${r.name} — ${JSON.stringify(r.detail).slice(0, 500)}`));
  process.exit(failed.length ? 1 : 0);
})().catch(e => { console.error("LIVE_FAIL", e); process.exit(1); });
