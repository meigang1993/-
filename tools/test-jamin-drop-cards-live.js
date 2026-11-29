// 309：【嘲讽】【支援】实机矩阵（真实浏览器 file:// 跑 publish/index.html）
// 覆盖：专属卡图渲染 / AI 评分 / useSupport 真选牌 / 标准 giveCards 字段 /
//       excludeSelf / 嘲讽免淫气 / 真实 UI 三步选牌链 / 置灰条件。
process.env.PLAYWRIGHT_BROWSERS_PATH = process.env.PLAYWRIGHT_BROWSERS_PATH
  || "/data/workspace/.pw-browsers";
const path = require("path");
const { chromium } = require("playwright");
const ROOT = path.resolve(__dirname, "..");
const URL = "file://" + path.join(ROOT, "publish/index.html");

(async () => {
  const browser = await chromium.launch({ headless: true, args: ["--no-sandbox"] });
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  const errors = [];
  page.on("pageerror", e => errors.push(String(e)));
  await page.context().setOffline(true);
  await page.goto(URL, { waitUntil: "domcontentloaded" });
  await page.waitForFunction(() => !!window.GameBundles && !!window.GameData, null, { timeout: 30000 });
  await page.evaluate(() => Promise.all([
    window.GameBundles.load("battle"), window.GameBundles.load("hall"),
  ]));
  await page.waitForFunction(() => !!window.TenriJaminSkills && !!window.CardArt
    && !!window.BattleAITactics && !!window.BattleSystem
    && !!window.GameUIHandState, null, { timeout: 30000 });
  await page.waitForTimeout(200);

  const R = await page.evaluate(async () => {
    const out = {};
    // ---- A 卡图 ----
    const taunt = { name: "嘲讽", type: "tactic", taunt: true };
    const support = { name: "支援", type: "tactic", support: true,
      supportChoice: true, allyTarget: true, excludeSelf: true };
    const urlT = window.CardArt.url(taunt), urlS = window.CardArt.url(support);
    const fallback = window.CardArt.url({ name: "__probe__", type: "tactic" });
    out.art = { urlT, urlS, fallback,
      distinct: urlT !== urlS, notFallback: urlT !== fallback && urlS !== fallback,
      htmlT: /<img/.test(window.UICommonCardArt({ esc: s => s }).html(taunt)),
      htmlS: /<img/.test(window.UICommonCardArt({ esc: s => s }).html(support)) };
    const loadImg = url => new Promise(res => {
      const im = new Image();
      im.onload = () => res({ ok: im.naturalWidth > 0, w: im.naturalWidth, h: im.naturalHeight });
      im.onerror = () => res({ ok: false, w: 0, h: 0 });
      im.src = url;
    });
    out.art.loaded = [await loadImg(urlT), await loadImg(urlS)];

    // ---- B AI ----
    const actor = { uid: "a0", side: "ally", hp: 100, maxHp: 100, intent: 1,
      hand: [{ name: "支援", type: "tactic", support: true, supportChoice: true,
        allyTarget: true, excludeSelf: true },
      { name: "闪", type: "response" }, { name: "杀", type: "slash" }],
      stats: { attack: 20, magic: 10 } };
    const mate = { uid: "a1", side: "ally", hp: 100, maxHp: 100, hand: [], stats: {}, intent: 1 };
    const foe = { uid: "e0", side: "enemy", hp: 100, maxHp: 100,
      hand: [{ name: "杀", type: "slash" }], stats: {}, intent: 0 };
    const ctx = {
      alive: us => (us || []).filter(u => u && u.hp > 0), hpPct: u => u.hp / u.maxHp,
      visible: u => (u.hand || []).length, handLimit: () => 4, healTarget: () => null,
      lowHandAllies: () => [], withHand: () => null, hasDodge: () => false,
      keyCount: () => 0, stat: (u, k) => u.stats?.[k] || 0, slashScore: () => 10,
      slashTarget: () => foe, magicBulletTarget: () => null, borrowPartner: () => null,
      otherAlly: () => mate, comboPartner: () => null, targetByPolicy: () => foe,
      topBy: (arr, f) => (arr || []).slice().sort((a, b) => f(b) - f(a))[0] || null,
      hasBasicKill: () => false, hasMagicKill: () => false, ensureSlash: () => null,
    };
    const t = window.BattleAITactics.tacticMove(ctx, actor, [actor, mate], [foe],
      [{ name: "嘲讽", type: "tactic", taunt: true }], null, 1);
    const s = window.BattleAITactics.tacticMove(ctx, actor, [actor, mate], [foe],
      [actor.hand[0]], null, 1);
    out.ai = { taunt: t?.card?.name, tauntTarget: t?.target?.uid,
      support: s?.card?.name, supportTarget: s?.target?.uid,
      gave: s?.card?._supportCard?.name, aiFlag: !!s?.card?._aiSupport };

    // ---- C 结算（vm 真实模块） ----
    const state = { battle: { allies: [], enemies: [], animQueue: [], turn: 1 }, log: [] };
    window.state = state;
    window.BattleLog = { add: (_s, x) => state.log.push(x) };
    window.BattleLines = { skill: () => {} };
    window.BattleCards = { syncStatusCards: () => {}, afterHandLost: () => {},
      put: () => {}, putMany: () => {} };
    window.NoaCharmSkills = { onHandGained: () => {} };
    window.CardUtils.isEntitySingleKill = window.CardUtils.isEntitySingleKill || (c => c?.type === "slash");
    const giver = { uid: "g", side: "ally", name: "给出者", hp: 100,
      hand: [{ name: "A" }, { name: "B" }, { name: "C" }], visualHandCount: 3 };
    const receiver = { uid: "m", side: "ally", name: "友方", hp: 100, hand: [], visualHandCount: 0 };
    state.battle.allies = [giver, receiver];
    window.TenriJaminSkills.useSupport(state, giver, receiver,
      { card: { name: "支援", support: true, _supportCard: giver.hand[2] } });
    const ev = state.battle.animQueue.at(-1) || {};
    out.support = { gave: receiver.hand[0]?.name, left: giver.hand.map(c => c.name),
      keys: Object.keys(ev), fromUid: ev.fromUid, fromSide: ev.fromSide,
      toUid: ev.toUid, toSide: ev.toSide, log: state.log.slice() };
    const solo = { uid: "s", side: "ally", name: "独存", hp: 100, hand: [{ name: "唯1" }] };
    state.battle.allies = [solo]; state.battle.animQueue = []; state.log = [];
    window.TenriJaminSkills.useSupport(state, solo, solo, { card: { name: "支援" } });
    out.solo = { hand: solo.hand.length, events: state.battle.animQueue.length, log: state.log.slice() };
    const taunter = { uid: "t", side: "ally", name: "嘲讽者", hp: 100, hand: [] };
    const victim = { uid: "v", side: "enemy", name: "被嘲讽者", hp: 100,
      hand: [{ name: "杀", type: "slash", suit: "♠" }] };
    state.battle.allies = [taunter]; state.battle.enemies = [victim];
    let used = null;
    window.TenriJaminSkills.useTaunt(state, taunter, victim,
      { useCard: (_s, u, tg, c) => { used = { uid: u.uid, target: tg.uid, free: !!c.noIntentCost }; } });
    out.taunt = used;

    // ---- D 真实 UI：使用【支援】→ 选牌 → 点队友 ----
    // 交牌结算读的是全局 const state（bundle 里是 const，不能整体替换），
    // 复用它并重置 battle，shareCurrent 的 window.state === actionState 才成立。
    const ui = state;
    // window.state 在框架里是只读 getter，夹具里赋值静默失败；出牌 / UI 链路
    // 都显式传 state，不受影响，挂起结算的引用判等由 J 组 vm 真实模块覆盖。
    ui.view = "battle"; ui.log = [];
    ui.battle = { allies: [], enemies: [], activeUid: "a0", phase: 4,
      locked: false, selectedCardIndex: null, selectedSkillCard: null,
      pendingTargetUid: null, supportCardIndex: null, animQueue: [], played: [],
      turn: 1, discard: [], consumed: [] };
    const a0 = { uid: "a0", side: "ally", name: "玩家", hp: 100, maxHp: 100, intent: 2,
      stats: { attack: 20, magic: 10, bloodlust: 1 }, skills: [],
      hand: [{ name: "支援", type: "tactic", support: true, supportChoice: true,
        allyTarget: true, excludeSelf: true, suit: "♠" },
      { name: "闪", type: "response", suit: "♥" }, { name: "杀", type: "slash", suit: "♣" }] };
    const a1 = { uid: "a1", side: "ally", name: "队友", hp: 100, maxHp: 100, intent: 1,
      stats: { attack: 10, magic: 5, bloodlust: 1 }, skills: [], hand: [] };
    const e0 = { uid: "e0", side: "enemy", name: "敌人", hp: 100, maxHp: 100,
      stats: { attack: 10, magic: 5 }, skills: [], hand: [] };
    ui.battle.allies = [a0, a1]; ui.battle.enemies = [e0];
    window.state = ui;
    window.BattleLog = { add: () => {} };
    const realPut = window.BattleCards.put;
    let putCalls = 0;
    window.BattleCards.put = (...args) => { putCalls++; return realPut(...args); };
    const U = { handCount: u => u.hand.filter(c => !c._pendingDraw).length,
      handLimit: () => 4, esc: s => String(s ?? ""), card: () => "",
      skillsOf: () => [], skillName: () => "", skillState: () => "" };
    // ① 点击【支援】：真实 BattleSystem 走「使用牌 + 挂起分牌」，牌离手进弃牌堆。
    const step1 = window.BattleSystem.selectCard(ui, 0);
    const afterUse = { selectedCardIndex: ui.battle.selectedCardIndex,
      handNames: a0.hand.map(c => c.name), handoff: !!ui.battle.supportHandoff,
      discard: putCalls };
    // ② 挂起态真实 UI：只有「不交」，没有「确定 / 取消」。
    let html1 = "", htmlErr = "";
    try { html1 = window.GameUIHand.render(ui, U); } catch (e) { htmlErr = String(e); }
    const state1 = window.GameUIHandState.create(ui, U);
    // ③ 选 1 张要交出的牌（等价 DOM 点手牌）：高亮 + 提示条更新。
    ui.battle.supportCardIndex = 1;
    let html2 = "";
    try { html2 = window.GameUIHand.render(ui, U); } catch (e) { /* 同上 */ }
    // ④ 点自己 / 敌人不推进（挂起保持）；夹具里 window.state 是只读 getter，
    // 无法与全局 const state 判等，「点队友直接交出」的完整挂起结算由
    // check-jamin-drop-cards.js 的 J 组 vm 真实模块覆盖。这里补一次真实
    // useSupport 结算，验证选中的牌确实按 giveCards 标准字段交到队友手里。
    const origRender = window.render, origPersist = window.persist;
    window.render = () => {}; window.persist = () => {};
    let selfTarget = null, enemyTarget = null, resolveErr = "";
    try {
      selfTarget = await resolveSupportHandoff("a0");
      enemyTarget = await resolveSupportHandoff("e0");
    } catch (e) { resolveErr = String(e); }
    const handoffKept = !!ui.battle.supportHandoff;
    const giveCard = a0.hand[ui.battle.supportCardIndex];
    const directGive = window.TenriJaminSkills.useSupport(ui, a0, a1,
      { card: { _supportCard: giveCard } });
    ui.battle.supportHandoff = null;
    ui.battle.supportCardIndex = null;
    window.render = origRender; window.persist = origPersist;
    const handoffEvent = ui.battle.animQueue?.at(-1) || {};
    out.ui = { step1, afterUse, htmlErr, html1, html2,
      mode: state1.modes.supportHandoff, playable: state1.modes.playable,
      selfTarget, enemyTarget, resolveErr, handoffKept, directGive,
      giverHand: a0.hand.map(c => c.name), mateHand: a1.hand.map(c => c.name),
      eventType: handoffEvent.type, eventKeys: Object.keys(handoffEvent),
      toUid: handoffEvent.toUid, fromUid: handoffEvent.fromUid };

    // 置灰：用全新的【支援】对象测，避免复用已使用的牌。
    const fresh = () => ({ name: "支援", type: "tactic", support: true,
      supportChoice: true, allyTarget: true, excludeSelf: true, suit: "♠" });
    ui.battle.allies = [a0];
    const greyNoMate = window.BattleSystem.canPlay(a0, fresh(), ui.battle);
    ui.battle.allies = [a0, a1];
    a0.hand = [fresh()];
    const greyNoCard = window.BattleSystem.canPlay(a0, a0.hand[0], ui.battle);
    out.grey = { greyNoMate, greyNoCard };

    // ---- E 嘲讽不能指定没有牌的目标 ----
    const tCard = { name: "嘲讽", type: "tactic", taunt: true, suit: "♠" };
    const mkUnit = (uid, side, hand) => ({ uid, side, name: uid, hp: 100, maxHp: 100,
      intent: 1, stats: { attack: 20, magic: 15, bloodlust: 1 }, skills: [], hand, block: 0, statuses: [] });
    const soloState = { battle: { allies: [], enemies: [], activeUid: "p", phase: 4,
      locked: false, selectedCardIndex: null, selectedSkillCard: null,
      pendingTargetUid: null, animQueue: [], played: [], turn: 1 } };
    const p0 = mkUnit("p", "ally", [tCard, { name: "闪", type: "response" }]);
    const fEmpty = mkUnit("f0", "enemy", []);
    soloState.battle.allies = [p0]; soloState.battle.enemies = [fEmpty];
    window.state = soloState;
    const greyNoHandFoe = window.BattleSystem.canPlay(p0, tCard, soloState.battle);
    // 混合场景：存在有牌敌人（牌可用），但「空手那名」仍必须点不上。
    const fArmed = mkUnit("f1", "enemy", [{ name: "杀", type: "slash", suit: "♠" }]);
    soloState.battle.enemies = [fEmpty, fArmed];
    const tauntPlayable = window.BattleSystem.canPlay(p0, tCard, soloState.battle);
    const sel = window.BattleSystem.selectCard(soloState, 0);
    const pickEmpty = window.BattleSystem.chooseTarget(soloState, "f0");
    const pickArmed = window.BattleSystem.chooseTarget(soloState, "f1");
    window.state = soloState;
    window.BattleLog = { add: (_s, x) => soloState.log.push(x) };
    soloState.log = [];
    let emptyUsed = null;
    window.TenriJaminSkills.useTaunt(soloState, p0, fEmpty,
      { useCard: () => { emptyUsed = true; } });
    out.tauntEmpty = { greyNoHandFoe, tauntPlayable, sel, pickEmpty, pickArmed,
      emptyUsed, log: soloState.log.slice() };

    // ---- F AI：空手敌人不选嘲讽 / 支援踩过 70 主流程门槛 ----
    const aiA = mkUnit("ea", "enemy", [{ name: "杀", type: "slash", suit: "♠" },
      { name: "支援", type: "tactic", support: true, supportChoice: true,
        allyTarget: true, excludeSelf: true }]);
    const aiMate = mkUnit("em", "enemy", []);
    const aiFoeEmpty = mkUnit("af", "ally", []);
    const aiCtx = {
      alive: us => (us || []).filter(u => u && u.hp > 0), hpPct: u => u.hp / u.maxHp,
      visible: u => (u.hand || []).length, handLimit: () => 4, healTarget: () => null,
      lowHandAllies: () => [], withHand: us => (us || []).find(u => u.hp > 0 && u.hand.length) || null,
      hasDodge: () => false, keyCount: () => 0, stat: (u, k) => u.stats?.[k] || 0,
      slashScore: () => 40, slashTarget: () => aiFoeEmpty, magicBulletTarget: () => null,
      borrowPartner: () => null, otherAlly: () => aiMate, comboPartner: () => null,
      targetByPolicy: () => aiFoeEmpty, topBy: () => null, hasBasicKill: () => false,
      hasMagicKill: () => false, singleKill: c => c?.type === "slash", ensureSlash: () => null,
    };
    const emptyTaunt = window.BattleAITactics.tacticMove(aiCtx, aiA, [aiA, aiMate],
      [aiFoeEmpty], [{ name: "嘲讽", type: "tactic", taunt: true }], null, 70);
    const mainSupport = window.BattleAITactics.tacticMove(aiCtx, aiA, [aiA, aiMate],
      [aiFoeEmpty], [aiA.hand[1]], null, 70);
    out.aiGate = { emptyTaunt: !!emptyTaunt, mainSupport: !!mainSupport,
      supportTarget: mainSupport?.target?.uid };

    // ---- G 新卡牌 × 温蒂【解答迷惑】/【克罗研究记录】----
    const codexNames = (window.GameData?.cardCodex || []).map(c => c.name);
    const tutorNames = window.WendyCadicisSkills.tutorPool(state).map(c => c.name);
    const mkAlly = (uid, hand) => ({ uid, side: "ally", name: uid, hp: 100,
      maxHp: 100, intent: 2, stats: { attack: 20, magic: 10, bloodlust: 1 },
      skills: [], hand, block: 0, statuses: [] });
    const mkBattle = (activeUid, allies, enemies) => ({ view: "battle", log: [],
      battle: { allies, enemies, activeUid, phase: 4, locked: false,
        selectedCardIndex: null, selectedSkillCard: null, pendingTargetUid: null,
        supportCardIndex: null, animQueue: [], played: [], turn: 1,
        discard: [], consumed: [] } });
    // G1 解答迷惑真能选到新卡牌，并生成临时【支援】交给队友。
    const gw = mkAlly("gw", []), gm = mkAlly("gm", []);
    const gState = mkBattle("gw", [gw, gm], []);
    gState.battle.wendyTutorPicker = { uid: "gw" };
    const pickSupport = window.WendyCadicisSkills.chooseTutorCard(gState, "支援");
    const grantSupport = window.WendyCadicisSkills.chooseTutorCard(gState, null, "gm");
    const temp = gm.hand[0];
    // G2 临时【支援】仍能点击使用（使用后挂起分牌），不是拿在手里点不动的死牌。
    // 生成时挂的 _pendingDraw 由飞牌动画结束清除，夹具里手动清掉模拟动画完成。
    delete temp._pendingDraw;
    gm.hand.push({ name: "闪", type: "response", suit: "♥" });
    gState.battle.activeUid = "gm";
    const useTemp = window.BattleSystem.selectCard(gState, gm.hand.indexOf(temp));
    // G3 克罗研究记录：使用【支援】时额外结算应被暂存，既不吞也不抢在选牌前跑。
    const kw = mkAlly("kw", [
      { name: "支援", type: "tactic", support: true, supportChoice: true,
        allyTarget: true, excludeSelf: true, suit: "♠" },
      { name: "闪", type: "response", suit: "♥" }]);
    kw.battleRelics = ["克罗研究记录"];
    const km = mkAlly("km", []);
    const kState = mkBattle("kw", [kw, km], []);
    const kUse = window.BattleSystem.selectCard(kState, 0);
    out.newCardCompat = {
      codexHas: codexNames.includes("嘲讽") && codexNames.includes("支援"),
      tutorHas: ["嘲讽", "支援", "枪林弹雨"].every(n => tutorNames.includes(n)),
      pickSupport, grantSupport,
      temp: temp && { name: temp.name, supportChoice: !!temp.supportChoice,
        temporary: !!temp.temporary, void: !!temp.void },
      useTemp, tempHandoff: !!gState.battle.supportHandoff,
      kUse, krowPending: !!kState.battle.krowRepeatResume,
      krowCard: kState.battle.krowRepeatResume?.card?.name,
      krowHandoff: !!kState.battle.supportHandoff,
    };
    return out;
  });

  const results = [];
  const ck = (n, ok, d = "") => results.push({ n, ok: !!ok, d });
  ck("01 两张专属卡图 URL 不同且不是蓄力回退", R.art.distinct && R.art.notFallback,
    `${R.art.urlT} | ${R.art.urlS}`);
  ck("02 两张卡图卡面都渲染 <img>", R.art.htmlT && R.art.htmlS);
  ck("03 两张图片真实可加载且 384×384", R.art.loaded.every(x => x.ok && x.w === 384 && x.h === 384),
    JSON.stringify(R.art.loaded));
  ck("04 AI 会选嘲讽并指向有杀牌的敌人", R.ai.taunt === "嘲讽" && R.ai.tauntTarget === "e0",
    JSON.stringify(R.ai));
  ck("05 AI 会选支援、指向队友并交最弱牌", R.ai.support === "支援"
    && R.ai.supportTarget === "a1" && R.ai.gave === "闪" && R.ai.aiFlag, JSON.stringify(R.ai));
  ck("06 支援真交玩家选中的第 3 张牌", R.support.gave === "C" && R.support.left.length === 2,
    JSON.stringify(R.support));
  ck("07 giveCards 标准字段齐备", R.support.fromUid === "g" && R.support.fromSide === "ally"
    && R.support.toUid === "m" && R.support.toSide === "ally", JSON.stringify(R.support.keys));
  ck("08 只剩自己存活不动牌、不播动画", R.solo.hand === 1 && R.solo.events === 0
    && /没有其他存活/.test(R.solo.log.join("")), JSON.stringify(R.solo));
  ck("09 嘲讽强制出杀带免淫气标记", R.taunt?.uid === "v" && R.taunt?.target === "t" && R.taunt?.free,
    JSON.stringify(R.taunt));
  ck("10 点支援即「使用」：牌离手进弃牌堆、不挂选中出牌源、进入挂起分牌态",
    R.ui.step1 === true && R.ui.afterUse.handoff === true
    && R.ui.afterUse.selectedCardIndex === null
    && R.ui.afterUse.handNames.length === 2
    && !R.ui.afterUse.handNames.includes("支援")
    && R.ui.afterUse.discard >= 1, JSON.stringify(R.ui.afterUse));
  ck("11 挂起态真实 UI：无「确定 / 取消」，只有「不交」，手牌仍可操作",
    R.ui.htmlErr === "" && R.ui.mode === true && R.ui.playable === true
    && /data-support-handoff-skip/.test(R.ui.html1)
    && !/data-confirm-target/.test(R.ui.html1)
    && !/data-cancel-target/.test(R.ui.html1), R.ui.htmlErr);
  ck("12 选牌后提示条更新；点自己/敌人不推进；交出选中牌并生成 giveCards 事件",
    R.ui.selfTarget === false && R.ui.enemyTarget === false
    && /已选【杀】/.test(R.ui.html2) && R.ui.handoffKept === true
    && R.ui.directGive === true && R.ui.giverHand.length === 1
    && R.ui.mateHand.length === 1 && R.ui.eventType === "giveCards"
    && R.ui.toUid === "a1" && R.ui.fromUid === "a0",
    JSON.stringify({ self: R.ui.selfTarget, enemy: R.ui.enemyTarget,
      kept: R.ui.handoffKept, give: R.ui.directGive, ev: R.ui.eventType }));
  ck("13 无其他存活队友整张牌置灰", R.grey.greyNoMate === false, JSON.stringify(R.grey));
  ck("14 除自身外无可交的手牌整张牌置灰", R.grey.greyNoCard === false, JSON.stringify(R.grey));
  ck("15 敌人全部空手时嘲讽整张牌置灰", R.tauntEmpty.greyNoHandFoe === false
    && R.tauntEmpty.tauntPlayable === true, JSON.stringify(R.tauntEmpty));
  ck("16 有牌敌人可指定、空手敌人点不上（chooseTarget 拒绝）",
    R.tauntEmpty.sel === true && R.tauntEmpty.pickEmpty === false
    && R.tauntEmpty.pickArmed === true, JSON.stringify(R.tauntEmpty));
  ck("17 结算层对空手目标不强制出杀、不擅自换人、写失败日志",
    R.tauntEmpty.emptyUsed === null
    && /空手敌人不可指定/.test(R.tauntEmpty.log.join("")),
    JSON.stringify(R.tauntEmpty.log));
  ck("18 敌人全空手时 AI 不选嘲讽", R.aiGate.emptyTaunt === false, JSON.stringify(R.aiGate));
  ck("19 支援评分踩过主流程 70 门槛（不再只卡在 fallback）",
    R.aiGate.mainSupport === true && R.aiGate.supportTarget === "em", JSON.stringify(R.aiGate));
  ck("21 全库卡牌图鉴 / 解答迷惑牌池都含新卡牌（嘲讽/支援/枪林弹雨）",
    R.newCardCompat.codexHas && R.newCardCompat.tutorHas, JSON.stringify(R.newCardCompat));
  ck("22 解答迷惑真能生成临时【支援】交给队友，且临时牌仍能点击使用",
    R.newCardCompat.pickSupport === true && R.newCardCompat.grantSupport === true
    && R.newCardCompat.temp?.name === "支援" && R.newCardCompat.temp.supportChoice
    && R.newCardCompat.temp.temporary && R.newCardCompat.temp.void
    && R.newCardCompat.useTemp === true && R.newCardCompat.tempHandoff === true,
    JSON.stringify(R.newCardCompat));
  ck("23 克罗研究记录：支援使用后额外结算被暂存（不吞、不抢在选牌前跑）",
    R.newCardCompat.kUse === true && R.newCardCompat.krowPending === true
    && R.newCardCompat.krowCard === "支援" && R.newCardCompat.krowHandoff === true,
    JSON.stringify(R.newCardCompat));
  ck("24 全程零 JS 错误", errors.length === 0, errors.slice(0, 2).join(" | "));

  await browser.close();
  const bad = results.filter(r => !r.ok);
  console.log(`杰明掉落牌 · 309 实机矩阵  通过 ${results.length - bad.length} / ${results.length}`);
  bad.forEach(r => console.log(`  ✘ ${r.n}${r.d ? " — " + r.d : ""}`));
  process.exit(bad.length ? 1 : 0);
})().catch(e => { console.error("LIVE_FAIL", e); process.exit(1); });
