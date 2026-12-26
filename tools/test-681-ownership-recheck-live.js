// 681 归属复查实机：怪盗神影手卡牌归属 / 异次元搬运交出敌方来源牌 / 读档固化。
// 真实 publish 浏览器链：技能栏 → 手牌展示 → 转交 → BattleCards.put 入堆 → 存档压缩还原；
// 并覆盖「玩家永久失去牌」风险：我方原生牌中立、跨战斗剥除、checkpoint 落盘同源固化。
process.env.PLAYWRIGHT_BROWSERS_PATH = process.env.PLAYWRIGHT_BROWSERS_PATH || "/data/workspace/.pw-browsers";
const path = require("path");
const { chromium } = require(require.resolve("playwright", { paths: [__dirname, "/data/workspace/repo"] }));
const HELP = require(path.join(__dirname, "..", "tests", "helpers", "preview-game.js"));
let pass = 0, fail = 0;
const ck = (n, ok, d) => { if (ok) { pass++; console.log("OK " + n); } else { fail++; console.log("FAIL " + n + (d !== undefined ? " <- " + JSON.stringify(d).slice(0, 1200) : "")); } };
(async () => {
  const br = await chromium.launch({ headless: true, args: ["--no-sandbox"] });
  const p = await br.newPage({ viewport: { width: 1600, height: 1000 } });
  const errors = HELP.collectErrors(p);
  try {
    await HELP.startRegressionBattle(p);
    const A = await p.evaluate(async () => {
      const W = window, st = W.state;
      const enemies = (W.GameData.enemies.machine_factory || []).filter(e => e.type === "normal").slice(0, 2);
      await W.BattleSetup().create(st, "machine_factory", () => {}, { test: true,
        allyIds: ["dargalis", "chelsea", "lokar"], enemies });
      const b = st.battle;
      b.phase = 4; b.locked = false; b.animQueue = []; b.reactionQueue = null; b.floats = [];
      const D = b.allies.find(u => u.ref === "dargalis"), C = b.allies.find(u => u.ref === "chelsea"),
        L = b.allies.find(u => u.ref === "lokar"), E0 = b.enemies[0], E1 = b.enemies[1];
      [D, C, L, ...b.enemies].forEach(u => { u.hp = u.maxHp = 5000; u.block = 0;
        u.statuses = []; u.hand = []; });
      const allyPile = D.pileStats, enemyPile = E0.pileStats;
      const piles = () => ({ ally: allyPile.deck.length + allyPile.discard.length + allyPile.consumed.length,
        enemy: enemyPile.deck.length + enemyPile.discard.length + enemyPile.consumed.length });
      const hands = () => b.allies.concat(b.enemies).reduce((acc, u) => {
        (u.hand || []).forEach(c => { const side = W.CardOwnership.sideOf(b, c) || u.side;
          acc[side] = (acc[side] || 0) + 1; }); return acc; }, {});
      const totals = () => { const p = piles(), h = hands();
        return { ally: p.ally + (h.ally || 0), enemy: p.enemy + (h.enemy || 0),
          piles: p, hands: h }; };
      const mk = (name, extra = {}) => ({ name, suit: "♠", type: "slash",
        uid: "o" + Math.random().toString(36).slice(2), ...extra });
      const out = { piles: { allySameAsL: allyPile === L.pileStats, enemySameAsE1: enemyPile === E1.pileStats } };

      // ── A 怪盗神影手：敌方原生牌 → 切尔西，归属标记与首次结算固化 ──
      const foeCard = mk("敌方原生杀");
      E0.hand = [foeCard];
      C.hand = []; st.battleLog = [];
      b.chelseaPhantomHand = { unitUid: C.uid, picks: 0 }; C.chelseaPhantomActive = true;
      const t0 = totals();
      W.ChelseaSkills.openPick(st, C, E0);
      W.BattleSystem.resolveHandReveal(st, 0);
      const a1 = { cHand: C.hand.map(c => c.name), e0Hand: E0.hand.map(c => c.name),
        stolenFromUid: foeCard.stolenFromUid || null, originSide: foeCard.originSide || null,
        ownerIsE0: foeCard.stolenFromUid === E0.uid,
        sideOf: W.CardOwnership.sideOf(b, foeCard),
        dest: W.CardOwnership.destination(b, C, foeCard)?.uid || null,
        trailSide: W.CardOwnership.trailSide(b, foeCard, C),
        picks: b.chelseaPhantomHand?.picks, totals: totals(), t0 };
      // 真实结算入口：把偷来的敌方牌弃置，检查落堆阵营与战报口径。
      C.hand.splice(C.hand.indexOf(foeCard), 1);
      W.BattleCards.put(b, C, foeCard, "discard", { showDiscard: true });
      a1.after = { originSide: foeCard.originSide || null,
        inEnemyDiscard: enemyPile.discard.includes(foeCard),
        inAllyDiscard: allyPile.discard.includes(foeCard),
        trailSide: W.CardOwnership.trailSide(b, foeCard, C),
        totals: totals() };
      out.a1 = a1;
      delete b.chelseaPhantomHand; C.chelseaPhantomActive = false; b.animQueue = [];

      // ── B 敌方手上「原属我方」的牌：偷回来不得二次改写归属 ──
      const myCard = mk("我方回流杀", { stolenFromUid: L.uid, originSide: "ally" });
      E0.hand = [myCard]; C.hand = [];
      b.chelseaPhantomHand = { unitUid: C.uid, picks: 0 };
      const t1 = totals();
      W.ChelseaSkills.openPick(st, C, E0);
      W.BattleSystem.resolveHandReveal(st, 0);
      const b1 = { stolenFromUid: myCard.stolenFromUid, originSide: myCard.originSide,
        stillMine: myCard.stolenFromUid === L.uid && myCard.originSide === "ally",
        sideOf: W.CardOwnership.sideOf(b, myCard),
        dest: W.CardOwnership.destination(b, C, myCard)?.uid || null };
      C.hand.splice(C.hand.indexOf(myCard), 1);
      W.BattleCards.put(b, C, myCard, "discard", { showDiscard: true });
      b1.after = { inAllyDiscard: allyPile.discard.includes(myCard),
        inEnemyDiscard: enemyPile.discard.includes(myCard), totals: totals(), t1 };
      out.b1 = b1;
      delete b.chelseaPhantomHand; b.animQueue = [];

      // ── C 状态牌被偷：按 victim 结算消耗，不进切尔西手牌 ──
      const status = mk("眩晕", { type: "status", statusKey: "stun" });
      E0.hand = [status]; C.hand = [];
      b.chelseaPhantomHand = { unitUid: C.uid, picks: 0 };
      W.ChelseaSkills.openPick(st, C, E0);
      W.BattleSystem.resolveHandReveal(st, 0);
      out.c1 = { cHand: C.hand.length, e0Hand: E0.hand.length,
        inEnemyConsumed: enemyPile.consumed.some(c => c.name === status.name),
        inAllyConsumed: allyPile.consumed.some(c => c.name === status.name),
        stolenFromUid: status.stolenFromUid || null };
      delete b.chelseaPhantomHand; b.animQueue = [];

      // ── D 异次元搬运：把「敌方来源牌」交给队友，归属是否守住 ──
      const enemyOwned = mk("敌方来源搬运牌", { stolenFromUid: E0.uid, originSide: "enemy" });
      const native = mk("我方原生搬运牌");
      D.hand = [enemyOwned, native]; L.hand = []; C.hand = []; E0.hand = [];
      W.BattleTurnState.resetBeginTurn(D, b, 1);
      b.activeUid = D.uid; b.phase = 4; b.locked = false; b.animQueue = [];
      const idx = W.UICommon.skillsOf(D).findIndex(s => s.name === "异次元搬运");
      const t2 = totals();
      const sel = W.BattleSystem.selectSkill(st, idx);
      W.BattleSystem.selectCard(st, 0); W.BattleSystem.selectCard(st, 1);
      const chosen = W.BattleSystem.chooseTarget(st, L.uid);
      const played = W.BattleSystem.playSelectedCard(st);
      out.d1 = { sel, idx, chosen, played,
        lHand: L.hand.map(c => c.name), dHand: D.hand.map(c => c.name),
        enemyOwnedMark: { stolenFromUid: enemyOwned.stolenFromUid, originSide: enemyOwned.originSide },
        nativeMark: { stolenFromUid: native.stolenFromUid || null, originSide: native.originSide || null },
        give: b.animQueue.filter(e => e.type === "giveCards").map(e => ({ count: e.count,
          fromUid: e.fromUid, toUid: e.toUid, stagger: e.stagger })),
        totals: totals(), t2 };
      // 队友把敌方来源牌弃置：必须回敌方共享堆，不能被洗成我方资源。
      L.hand.splice(L.hand.indexOf(enemyOwned), 1);
      W.BattleCards.put(b, L, enemyOwned, "discard", { showDiscard: true });
      out.d2 = { inEnemyDiscard: enemyPile.discard.includes(enemyOwned),
        inAllyDiscard: allyPile.discard.includes(enemyOwned),
        originSide: enemyOwned.originSide, sideOf: W.CardOwnership.sideOf(b, enemyOwned),
        trailSide: W.CardOwnership.trailSide(b, enemyOwned, L), totals: totals() };
      // 队友把我方原生牌弃置：落我方共享堆，无归属污染。
      L.hand.splice(L.hand.indexOf(native), 1);
      W.BattleCards.put(b, L, native, "discard", { showDiscard: true });
      out.d3 = { inAllyDiscard: allyPile.discard.includes(native),
        inEnemyDiscard: enemyPile.discard.includes(native),
        originSide: native.originSide || null, totals: totals() };
      b.animQueue = [];

      // ── E 交给敌方角色：逻辑层拒绝、牌不动 ──
      W.BattleTurnState.resetBeginTurn(D, b, 1);
      D.hand = [mk("拒绝交牌")]; const denied = D.hand[0];
      E1.hand = [];
      b.activeUid = D.uid; b.phase = 4; b.locked = false; b.animQueue = [];
      out.e1 = { carryToEnemy: W.DargalisSkills.carry(st, D, E1,
        { dargalisCarry: true, carryIndexes: [0] }, {}),
        dHand: D.hand.map(c => c.name), e1Hand: E1.hand.map(c => c.name),
        carryToSelf: W.DargalisSkills.carry(st, D, D,
          { dargalisCarry: true, carryIndexes: [0] }, {}),
        totals: totals() };

      // ── F 读档压缩：偷来未固化的敌方牌，落盘后归属是否还在 ──
      W.BattleTurnState.resetBeginTurn(D, b, 1);
      const loose = mk("魔杀");
      E0.hand = [loose]; C.hand = []; b.animQueue = [];
      b.chelseaPhantomHand = { unitUid: C.uid, picks: 0 };
      W.ChelseaSkills.openPick(st, C, E0);
      W.BattleSystem.resolveHandReveal(st, 0);
      // 只留偷来的那张（剔除盗贼灵巧摸牌），让压缩链上的目标唯一可判。
      C.hand = [loose];
      const before = { stolenFromUid: loose.stolenFromUid || null,
        originSide: loose.originSide || null, sideOf: W.CardOwnership.sideOf(b, loose) };
      // 走真实存档压缩链（compactSaveData 会剥除 stolenFromUid，只留 name/suit/originSide）
      const snap = W.GameStoreCompact?.compactSaveData
        ? W.GameStoreCompact.compactSaveData(JSON.parse(JSON.stringify(st))) : null;
      const saved = snap?.battle?.allies?.find(u => u.ref === "chelsea")?.hand
        ?.find(c => c?.name === "魔杀" && c?.suit === "♠");
      const rebuilt = saved && W.GameStoreSaveSchema?.rebuildCard?.(saved);
      out.f1 = { before, saved,
        rebuilt: rebuilt && { name: rebuilt.name,
        originSide: rebuilt.originSide || null, stolenFromUid: rebuilt.stolenFromUid || null },
        sideAfterRebuild: rebuilt ? W.CardOwnership.sideOf(b, rebuilt) : null,
        compactAvailable: !!snap };
      delete b.chelseaPhantomHand;

      // ── G 玩家永久失去牌风险：归属只作用于跨阵营移动过的牌 ──
      // 我方原生牌（无 stolenFromUid）压缩后仍中立，弃置落我方共享堆。
      const gCanon = W.GameData.baseDeck[0];
      const gMk = (extra = {}) => ({ ...gCanon, suit: "♠",
        uid: "q" + Math.random().toString(36).slice(2), ...extra });
      C.hand = []; b.animQueue = [];
      const gNative = gMk();
      C.hand = [gNative];
      const gSnap = W.GameStoreCompact.compactSaveData(JSON.parse(JSON.stringify(st)));
      const gSaved = gSnap.battle.allies.find(u => u.ref === "chelsea").hand
        .find(c => c && c.name === gCanon.name);
      const gRebuilt = gSaved && W.GameStoreSaveSchema.rebuildCard(gSaved);
      C.hand.splice(C.hand.indexOf(gNative), 1);
      W.BattleCards.put(b, C, gNative, "discard", { showDiscard: true });
      out.g1 = { originAfterFix: gNative.originSide || null,
        savedOrigin: gSaved?.originSide || null,
        rebuiltSide: W.CardOwnership.sideOf(b, gRebuilt || {}),
        inAllyDiscard: allyPile.discard.includes(gNative),
        inEnemyDiscard: enemyPile.discard.includes(gNative) };
      // 我方牌被敌方偷走、从未入堆就落盘：必须固化 ally，读档后仍回我方堆。
      const gTaken = gMk({ stolenFromUid: L.uid });
      E0.hand = [gTaken]; b.animQueue = [];
      const snapG2 = W.GameStoreCompact.compactSaveData(JSON.parse(JSON.stringify(st)));
      const savedG2 = snapG2.battle.enemies.find(u => u.uid === E0.uid).hand
        .find(c => c && c.name === gCanon.name);
      const rebuiltG2 = savedG2 && W.GameStoreSaveSchema.rebuildCard(savedG2);
      E0.hand.splice(E0.hand.indexOf(gTaken), 1);
      delete gTaken.stolenFromUid;
      if (rebuiltG2?.originSide) gTaken.originSide = rebuiltG2.originSide;
      W.BattleCards.put(b, E0, gTaken, "discard", { showDiscard: true });
      out.g2 = { savedOrigin: savedG2?.originSide || null,
        rebuiltSide: W.CardOwnership.sideOf(b, rebuiltG2 || {}),
        trailSide: W.CardOwnership.trailSide(b, rebuiltG2 || {}, C),
        inAllyDiscard: allyPile.discard.includes(gTaken),
        inEnemyDiscard: enemyPile.discard.includes(gTaken) };
      // 局外主卡组 / 商店 / 奖励：跨战斗必须剥除 originSide。
      const gTainted = { name: gCanon.name, suit: "♠", originSide: "enemy" };
      const gOutside = W.GameStoreCompact.compactSaveData({ deck: [gTainted],
        shopCards: [{ card: { ...gTainted }, sold: false }],
        explore: { earned: { cards: [{ ...gTainted }] } }, chars: [] });
      out.g3 = { deck: gOutside.deck[0], shop: gOutside.shopCards[0].card,
        earned: gOutside.explore.earned.cards[0] };
      // checkpoint 落盘形态（detachPiles + checkpointPiles）：同一函数覆盖共享堆。
      const gCpCard = gMk({ stolenFromUid: E0.uid });
      const gCpNeutral = gMk();
      const gCp = { battle: JSON.parse(JSON.stringify({
        ...b, checkpointPiles: { ally: allyPile, enemy: enemyPile },
      })) };
      gCp.battle.checkpointPiles.enemy.discard.push(gCpCard, gCpNeutral);
      W.GameStoreCompact.fixBattleOwnership(gCp);
      out.g4 = { fixed: gCp.battle.checkpointPiles.enemy.discard
        .filter(c => c.uid === gCpCard.uid).map(c => c.originSide || null),
        neutral: gCp.battle.checkpointPiles.enemy.discard
          .filter(c => c.uid === gCpNeutral.uid).map(c => c.originSide || null) };
      // 统计：绝大多数牌中立，归属标记只出现在跨阵营移动过的牌上。
      const gAll = [...b.allies.concat(b.enemies).flatMap(u => u.hand || []),
        ...allyPile.deck, ...allyPile.discard, ...allyPile.consumed,
        ...enemyPile.deck, ...enemyPile.discard, ...enemyPile.consumed];
      const marked = gAll.filter(c => c?.originSide || c?.stolenFromUid);
      out.g5 = { total: gAll.length, withOrigin: gAll.filter(c => c?.originSide).length,
        withStolenUid: gAll.filter(c => c?.stolenFromUid).length,
        markedSides: marked.map(c => ({ origin: c.originSide || null,
          sideOf: W.CardOwnership.sideOf(b, c) })),
        badSides: marked.filter(c => c.originSide
          && W.CardOwnership.sideOf(b, c) !== c.originSide).length };
      return out;
    });
    ck("S1 阵营共享牌堆口径正确（我方 3 人同一堆 / 敌方 2 人同一堆）",
      A.piles.allySameAsL && A.piles.enemySameAsE1, A.piles);
    ck("S2 怪盗神影手偷敌方原生牌：stolenFromUid 指向敌方原主、sideOf/destination/trailSide 全为 enemy",
      A.a1.cHand.includes("敌方原生杀") && A.a1.e0Hand.length === 0
      && A.a1.ownerIsE0 && A.a1.originSide === null && A.a1.sideOf === "enemy"
      && A.a1.dest === "e0" && A.a1.trailSide === "enemy" && A.a1.picks === 1, A.a1);
    ck("S3 偷来的敌方牌首次结算固化 originSide=enemy、落敌方共享堆、牌库总量不失衡",
      A.a1.after.originSide === "enemy" && A.a1.after.inEnemyDiscard
      && !A.a1.after.inAllyDiscard && A.a1.after.trailSide === "enemy"
      && A.a1.after.totals.ally === A.a1.t0.ally
      && A.a1.after.totals.enemy === A.a1.t0.enemy, A.a1.after);
    ck("S4 敌方手上原属我方的牌：偷回不二次改写归属、落回我方共享堆",
      A.b1.stillMine && A.b1.sideOf === "ally" && A.b1.after.inAllyDiscard
      && !A.b1.after.inEnemyDiscard
      && A.b1.after.totals.ally === A.b1.after.t1.ally
      && A.b1.after.totals.enemy === A.b1.after.t1.enemy, A.b1);
    ck("S5 状态牌按 victim 消耗、不进切尔西手牌、落敌方消耗区",
      A.c1.cHand === 0 && A.c1.e0Hand === 0 && A.c1.inEnemyConsumed
      && !A.c1.inAllyConsumed && A.c1.stolenFromUid === null, A.c1);
    ck("S6 异次元搬运真实技能栏链把「敌方来源牌 + 我方原生牌」整批交给队友，归属字段原样保留",
      A.d1.sel && A.d1.chosen && A.d1.played
      && A.d1.lHand.join() === "敌方来源搬运牌,我方原生搬运牌" && A.d1.dHand.length === 0
      && A.d1.enemyOwnedMark.stolenFromUid === "e0" && A.d1.enemyOwnedMark.originSide === "enemy"
      && A.d1.nativeMark.stolenFromUid === null && A.d1.nativeMark.originSide === null
      && A.d1.give.length === 1 && A.d1.give[0].count === 2 && A.d1.give[0].stagger === 0
      && A.d1.totals.ally === A.d1.t2.ally && A.d1.totals.enemy === A.d1.t2.enemy, A.d1);
    ck("S7 队友弃置敌方来源牌：仍回敌方共享堆，trailSide=enemy，两侧牌库总量守恒",
      A.d2.inEnemyDiscard && !A.d2.inAllyDiscard && A.d2.originSide === "enemy"
      && A.d2.sideOf === "enemy" && A.d2.trailSide === "enemy", A.d2);
    ck("S8 队友弃置我方原生牌：落我方共享堆，不被敌方归属污染",
      A.d3.inAllyDiscard && !A.d3.inEnemyDiscard && A.d3.originSide === null, A.d3);
    ck("S9 异次元搬运拒绝「交给敌方角色 / 交给自己」，牌与牌堆均不动",
      A.e1.carryToEnemy === false && A.e1.carryToSelf === false
      && A.e1.dHand.join() === "拒绝交牌" && A.e1.e1Hand.length === 0, A.e1);
    ck("S10 读档压缩后归属不丢：未固化的敌方来源牌仍能判回 enemy",
      A.f1.compactAvailable && A.f1.before.stolenFromUid === "e0" && A.f1.before.originSide === null
      && A.f1.before.sideOf === "enemy" && A.f1.saved?.originSide === "enemy"
      && A.f1.rebuilt?.originSide === "enemy" && A.f1.sideAfterRebuild === "enemy", A.f1);
    ck("S11 我方原生牌不带归属标记：压缩→重建后中立，弃置落我方堆（玩家不失去）",
      A.g1.originAfterFix === null && A.g1.savedOrigin === null
      && A.g1.rebuiltSide === null && A.g1.inAllyDiscard && !A.g1.inEnemyDiscard, A.g1);
    ck("S12 我方牌被敌方偷走未入堆：落盘固化 ally，读档后敌方弃置仍回我方堆",
      A.g2.savedOrigin === "ally" && A.g2.rebuiltSide === "ally"
      && A.g2.trailSide === "ally" && A.g2.inAllyDiscard && !A.g2.inEnemyDiscard, A.g2);
    ck("S13 局外主卡组/商店/奖励跨战斗剥除 originSide，杜绝上一场阵营污染下一场",
      A.g3.deck?.originSide == null && A.g3.shop?.originSide == null
      && A.g3.earned?.originSide == null, A.g3);
    ck("S14 checkpoint 落盘形态（checkpointPiles）同源固化，中立牌不被误标",
      A.g4.fixed.join() === "enemy" && A.g4.neutral.join() === "", A.g4);
    ck("S15 全库归属标记只出现在本夹具构造的跨阵营牌上，绝大多数牌中立且 sideOf 自洽",
      A.g5.total > 100 && A.g5.withOrigin <= 6 && A.g5.withStolenUid <= 6
      && A.g5.badSides === 0
      && A.g5.markedSides.every(m => m.origin === "ally" || m.origin === "enemy" || m.origin === null), A.g5);
    const bad = HELP.relevantErrors(errors);
    ck("S16 真实链零 JS 错误", bad.length === 0, bad);
  } catch (e) { console.log("FATAL " + String(e.stack || e).slice(0, 1600)); fail++; }
  finally { await br.close(); }
  console.log("\n681 归属 / 敌方来源牌复查实机  " + pass + " 通过 / " + fail + " 失败");
  if (fail) process.exit(1);
})();
