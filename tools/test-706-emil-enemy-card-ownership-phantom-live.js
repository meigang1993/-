// 706 实机：① 命运邪眼把「敌方来源牌」当改判牌的归属问题（status/chain 两分支、
//   未固化/已固化、原主在场/离场、动画 commit 重复入堆、压缩读档固化）；
// ② 触手陷阱把敌方来源红牌当代价牌的归属（代价牌 + convertAs 产物、对照我方原生牌）；
// ③ 怪盗神影手真实 DOM 点击全流程（发动/跳过、选敌、选手牌、重复点、完成）。
// 真实 publish 浏览器，非静态断言。
process.env.PLAYWRIGHT_BROWSERS_PATH = process.env.PLAYWRIGHT_BROWSERS_PATH || "/data/workspace/.pw-browsers";
const path = require("path");
const { chromium } = require(require.resolve("playwright", { paths: [__dirname, "/data/workspace/repo"] }));
const HELP = require(path.join(__dirname, "..", "tests", "helpers", "preview-game.js"));
const sleep = ms => new Promise(r => setTimeout(r, ms));
let pass = 0, fail = 0;
const ck = (n, ok, d) => { if (ok) { pass++; console.log("OK " + n); } else { fail++; console.log("FAIL " + n + (d !== undefined ? " ← " + JSON.stringify(d).slice(0, 2600) : "")); } };
(async () => {
  const br = await chromium.launch({ headless: true, args: ["--no-sandbox"] });
  const p = await br.newPage({ viewport: { width: 1600, height: 1000 } });
  const errors = HELP.collectErrors(p);
  try {
    await HELP.startRegressionBattle(p);
    const O = await p.evaluate(async () => {
      const W = window, st = W.state, out = {};
      const enemies = (W.GameData.enemies.machine_factory || []).filter(e => e.type === "normal").slice(0, 3);
      await W.BattleSetup().create(st, "machine_factory", () => {}, { test: true,
        allyIds: ["emil", "chelsea", "lokar"], enemies });
      const b = st.battle, E = b.allies.find(u => u.ref === "emil"), F = b.enemies;
      const mk = (n, x = {}) => ({ name: n, suit: "♠", type: "tactic", uid: "o" + Math.random().toString(36).slice(2), ...x });
      const all = () => b.allies.concat(b.enemies);
      // 三区 + 手牌的「带 uid 实体牌」总数；状态牌由 create 生成不带 uid，单独看。
      const zones = u => [u.deck, u.discard, u.consumed, u.hand].filter(Array.isArray);
      const zoneOf = card => all().find(u => zones(u).some(z => z.includes(card)));
      const sideOfZone = card => { const u = zoneOf(card); return u ? u.side : null; };
      // 只数「带 uid 的实体牌」：状态牌判定消耗、陷阱生成的状态牌与转换产物
      // 都由规则产生/销毁，不计入牌库守恒口径（与 681/682 同款）。
      const total = () => all().reduce((n, u) => n + zones(u)
        .reduce((m, z) => m + z.filter(c => c?.uid).length, 0), 0);
      const inAlly = card => (b.allies || []).some(u => [u.deck, u.discard, u.consumed].some(z => z?.includes(card)));
      const inEnemy = card => (b.enemies || []).some(u => [u.deck, u.discard, u.consumed].some(z => z?.includes(card)));
      const clear = () => {
        b.animQueue = []; b.played = []; st.battleLog = []; b.locked = false;
        b.judgement = null; b.fateEyePrompt = null; b.reactionQueue = null;
        b.selectedCardIndex = null; b.selectedSkillCard = null;
        delete b._fateEyeForced; delete b._fateEyePass;
        b._fateEyePendingResumes = []; b._fateEyeReplacementUids = [];
        all().forEach(u => { u.hp = u.maxHp = 5000; u.hand = []; u.statuses = []; u.intent = 9;
          u.skipPlayPhase = false; u.skipPlayReason = ""; u.noResponse = false;
          delete u.usedEmilTentacleTrap;
          if (u.pileStats) { u.pileStats.deck = []; u.pileStats.discard = []; u.pileStats.consumed = []; }
          u.deck = u.pileStats?.deck || []; u.discard = u.pileStats?.discard || []; });
      };
      const setDeck = (u, cards) => { u.pileStats.deck = cards; u.deck = cards;
        u.pileStats.discard = []; u.discard = u.pileStats.discard; };
      const ev = () => b.animQueue.filter(e => e.type === "judgement");
      const commit = () => ev().forEach(e => {
        if (e.discardTo && e.card && !e.discardTo.includes(e.card)
          && !W.EmilFateEyeIntercept?.isReplacement?.(st, e.card)) e.discardTo.push(e.card);
      });
      // 敌方来源牌：stolenFromUid 指向敌方单位；fixed 时补 originSide=enemy。
      const enemyCard = (name, { suit = "♥", fixed = false, orphan = false } = {}) => mk(name, {
        suit, stolenFromUid: orphan ? "gone_uid" : F[0].uid,
        ...(fixed ? { originSide: "enemy" } : {}),
      });
      const report = (card, extra = {}) => ({ origin: card.originSide,
        side: W.CardOwnership.sideOf(b, card), trail: W.CardOwnership.trailSide(b, card, E),
        dest: W.CardOwnership.destination(b, E, card)?.uid,
        inAlly: inAlly(card), inEnemy: inEnemy(card), zoneSide: sideOfZone(card),
        copies: all().reduce((n, u) => n + [u.deck, u.discard, u.consumed]
          .reduce((m, z) => m + (z?.filter(c => c === card).length || 0), 0), 0),
        ...extra });

      // ─── A1 status 分支：未固化敌方来源牌改判 ───
      clear();
      const a1 = enemyCard("敌方改判红", { suit: "♥" });
      E.hand = [a1];
      setDeck(E, [mk("我方牌库", { suit: "♥" })]);
      F[0].hand = [W.BattleStatusCardRegistry.create("stun", E)];
      setDeck(F[0], [mk("黑判定", { suit: "♠" })]);
      const beforeA1 = total();
      W.BattleStatusCards.judgement(st, F[0]);
      const hangA1 = { prompt: !!b.fateEyePrompt, pending: !!b.judgement?.fateEyePending,
        anims: ev().length };
      const pickedA1 = W.EmilFateEye.pick(st, 0);
      const evA1 = ev()[0];
      out.a1 = { hang: hangA1, picked: pickedA1,
        suit: evA1?.suit, success: evA1?.success, replace: !!evA1?.fateEyeReplace,
        discardTo: !!evA1?.discardTo, hand: E.hand.map(c => c.name),
        skip: F[0].skipPlayPhase,
        logs: (st.battleLog || []).map(String).filter(x => /命运邪眼|眩晕判定/.test(x)),
        card: report(a1), before: beforeA1, after: total(),
        promptAfter: !!b.fateEyePrompt, locked: b.locked };
      commit();  // 模拟真实判定动画 commit
      out.a1.afterCommit = report(a1);
      W.EmilFateEye.cancel(st);

      // ─── A2 chain 分支：已固化 + 原主 uid 不在场，改判牌仍归敌方堆 ───
      clear();
      const a2 = enemyCard("敌方改判红2", { suit: "♥", fixed: true, orphan: true });
      E.hand = [a2, mk("备用牌", { suit: "♣" })];
      setDeck(E, [mk("我方牌库", { suit: "♥" })]);
      setDeck(F[0], [mk("链黑判定", { suit: "♠" })]);
      const beforeA2 = total();
      const black = c => ["♠", "♣"].includes(c.suit);
      const resumeA2 = () => W.BattleStatusCardTriggers.drawJudge(st, F[0], "尸鬼术血刺", black, resumeA2);
      W.BattleStatusCardTriggers.drawJudge(st, F[0], "尸鬼术血刺", black, resumeA2);
      const hangA2 = { prompt: !!b.fateEyePrompt, kind: b.fateEyePrompt?.kind,
        anims: ev().length, queue: (b._fateEyePendingResumes || []).length };
      const pickedA2 = W.EmilFateEye.pick(st, 0);
      const evA2 = ev()[0];
      out.a2 = { hang: hangA2, picked: pickedA2,
        suit: evA2?.suit, success: evA2?.success, replace: !!evA2?.fateEyeReplace,
        discardTo: !!evA2?.discardTo, isRepl: W.EmilFateEyeIntercept.isReplacement(st, a2),
        hand: E.hand.map(c => c.name),
        origDiscard: F[0].discard.map(c => c.name),
        card: report(a2), before: beforeA2, after: total(),
        forcedLeft: !!b._fateEyeForced, promptAfter: !!b.fateEyePrompt };
      commit();
      out.a2.afterCommit = report(a2);
      W.EmilFateEye.cancel(st);

      // ─── A3 压缩读档：手里的敌方来源改判牌先固化，读档后打出仍归敌方堆 ───
      clear();
      // 压缩存档只留 canonical 牌名 + 花色（681 同款），夹具用正式牌名「魔杀」。
      const a3 = mk("魔杀", { suit: "♥", stolenFromUid: F[0].uid });
      E.hand = [a3];
      const snap = W.GameStoreCompact.compactSaveData(JSON.parse(JSON.stringify(st)));
      const saved = snap?.battle?.allies?.find(u => u.ref === "emil")?.hand
        ?.find(c => c?.name === "魔杀");
      const readBack = saved && W.GameStoreSaveSchema.rebuildCard(saved);
      out.a3 = { saved: saved || null,
        fixedOnOriginal: a3.originSide || null,
        readBack: readBack && { name: readBack.name, suit: readBack.suit,
          origin: readBack.originSide, stolen: readBack.stolenFromUid || null },
        side: readBack ? W.CardOwnership.sideOf(b, readBack) : null,
        dest: readBack ? W.CardOwnership.destination(b, E, readBack)?.uid : null };

      // ─── A4 status 反向边界：原判定牌是「我方来源、被敌方摸走」的牌 ───
      clear();
      const origAlly = mk("我方魔杀", { suit: "♠", stolenFromUid: E.uid, originSide: "ally" });
      const red4 = mk("改判红4", { suit: "♥" });
      E.hand = [red4]; setDeck(E, [mk("我方牌库", { suit: "♥" })]);
      F[0].hand = [W.BattleStatusCardRegistry.create("stun", E)];
      setDeck(F[0], [origAlly]);
      const beforeA4 = total();
      W.BattleStatusCards.judgement(st, F[0]);
      const pickedA4 = W.EmilFateEye.pick(st, 0);
      out.a4 = { picked: pickedA4, card: report(origAlly),
        before: beforeA4, after: total(),
        enemyDiscard: F[0].discard.map(c => c.name),
        allyDiscard: E.discard.map(c => c.name) };
      W.EmilFateEye.cancel(st);

      // ─── A5 chain 反向边界：同上，拦截层归堆口径必须一致 ───
      clear();
      const origAlly2 = mk("我方魔杀2", { suit: "♠", stolenFromUid: E.uid, originSide: "ally" });
      E.hand = [mk("改判红5", { suit: "♥" })];
      setDeck(E, [mk("我方牌库", { suit: "♥" })]);
      setDeck(F[0], [origAlly2]);
      const beforeA5 = total();
      const resumeA5 = () => W.BattleStatusCardTriggers.drawJudge(st, F[0], "尸鬼术血刺", black, resumeA5);
      W.BattleStatusCardTriggers.drawJudge(st, F[0], "尸鬼术血刺", black, resumeA5);
      const pickedA5 = W.EmilFateEye.pick(st, 0);
      out.a5 = { picked: pickedA5, card: report(origAlly2),
        before: beforeA5, after: total(),
        enemyDiscard: F[0].discard.map(c => c.name),
        allyDiscard: E.discard.map(c => c.name) };
      W.EmilFateEye.cancel(st);

      // ─── B1 触手陷阱：敌方来源红牌当代价（未固化） ───
      clear();
      const c1 = enemyCard("敌方红代价", { suit: "♥" });
      E.hand = [c1, mk("我方备用", { suit: "♠" })];
      b.selectedCardIndex = 0;
      const beforeB1 = total();
      const skillCard = { name: "触手陷阱", emilTentacleTrap: true, type: "tactic" };
      const api = { checkDefeat: () => {}, checkEnd: () => {} };
      const okB1 = W.EmilTrap.handleSkillCard(st, E, F[1], skillCard, api);
      // 产物从入堆牌里找（同名束缚陷阱且带归属）
      const trap1 = all().flatMap(u => [u.deck, u.discard, u.consumed].filter(Array.isArray).flat())
        .find(c => c?.name === "束缚陷阱");
      out.b1 = { ok: okB1, cost: report(c1),
        trap: trap1 ? { name: trap1.name, stolen: trap1.stolenFromUid, origin: trap1.originSide,
          side: W.CardOwnership.sideOf(b, trap1), inAlly: inAlly(trap1), inEnemy: inEnemy(trap1),
          inherit: W.CardOwnership.inheritOwnership(trap1) } : null,
        targetStun: W.BattleStatusCards.has(F[1], "stun"),
        used: !!E.usedEmilTentacleTrap, hand: E.hand.map(c => c.name),
        logs: (st.battleLog || []).map(String).filter(x => /触手陷阱/.test(x)),
        before: beforeB1, after: total() };

      // ─── B2 已固化 + 原主离场，产物仍继承归属 ───
      clear();
      const c2 = enemyCard("敌方红代价2", { suit: "♦", fixed: true, orphan: true });
      E.hand = [c2]; b.selectedCardIndex = 0;
      const okB2 = W.EmilTrap.handleSkillCard(st, E, F[1], skillCard, api);
      const trap2 = all().flatMap(u => [u.deck, u.discard, u.consumed].filter(Array.isArray).flat())
        .find(c => c?.name === "束缚陷阱");
      out.b2 = { ok: okB2, cost: report(c2),
        trap: trap2 ? { origin: trap2.originSide, side: W.CardOwnership.sideOf(b, trap2),
          inAlly: inAlly(trap2), inEnemy: inEnemy(trap2) } : null,
        allyPileNames: b.allies.flatMap(u => [u.deck, u.discard, u.consumed]
          .filter(Array.isArray).flat()).map(c => c.name) };

      // ─── B3 对照：我方原生红牌，代价与产物都落我方堆；限次守卫 ───
      clear();
      const c3 = mk("我方红代价", { suit: "♥" });
      E.hand = [c3]; b.selectedCardIndex = 0;
      const okB3 = W.EmilTrap.handleSkillCard(st, E, F[1], skillCard, api);
      const trap3 = all().flatMap(u => [u.deck, u.discard, u.consumed].filter(Array.isArray).flat())
        .find(c => c?.name === "束缚陷阱");
      const okB3again = W.EmilTrap.handleSkillCard(st, E, F[2], skillCard, api);
      out.b3 = { ok: okB3, again: okB3again, cost: report(c3),
        trap: trap3 ? { side: W.CardOwnership.sideOf(b, trap3),
          inAlly: inAlly(trap3), inEnemy: inEnemy(trap3) } : null };
      return out;
    });
    const { a1, a2, a3, a4, a5, b1, b2, b3 } = O;
    ck("S1 命运邪眼 status 分支：敌方来源牌改判按归属落敌方共享堆，我方堆零污染、恰好 1 份",
      a1.hang.prompt && a1.hang.pending && a1.hang.anims === 0 && a1.picked
      && a1.suit === "♥" && a1.success === false && a1.replace
      && !a1.discardTo && a1.hand.length === 0 && !a1.skip
      && a1.card.origin === "enemy" && a1.card.side === "enemy"
      && a1.card.trail === "enemy" && a1.card.dest === "e0"
      && a1.card.inEnemy && !a1.card.inAlly && a1.card.copies === 1
      && a1.afterCommit.copies === 1 && !a1.afterCommit.inAlly
      && a1.after === a1.before && !a1.promptAfter && !a1.locked
      && a1.logs.some(x => /打出♥敌方改判红替换/.test(x)), a1);
    ck("S2 命运邪眼 chain 分支：已固化且原主离场的敌方来源牌仍归敌方堆，动画 commit 不重复入堆",
      a2.hang.prompt && a2.hang.kind === "chain" && a2.hang.anims === 0 && a2.picked
      && a2.suit === "♥" && a2.success === false && a2.replace
      && !a2.discardTo && a2.isRepl
      && a2.card.side === "enemy" && a2.card.trail === "enemy"
      && a2.card.inEnemy && !a2.card.inAlly && a2.card.copies === 1
      && a2.afterCommit.copies === 1 && a2.after === a2.before
      && a2.origDiscard.includes("链黑判定") && a2.origDiscard.includes("敌方改判红2")
      && !a2.forcedLeft
      && !a2.promptAfter, a2);
    ck("S3 压缩读档：手里未固化的敌方来源改判牌先固化阵营，读档后仍判回敌方堆",
      a3.saved?.name === "魔杀" && a3.saved?.originSide === "enemy"
      && a3.fixedOnOriginal === null  // 压缩作用于副本，不回写当前战斗对象
      && a3.readBack?.name === "魔杀" && a3.readBack?.origin === "enemy"
      && a3.side === "enemy" && a3.dest === "e0", a3);
    ck("S3b 反向边界 status：原判定牌是我方来源牌时按归属回我方共享堆，不留在敌方堆",
      a4.picked && a4.card.origin === "ally" && a4.card.side === "ally"
      && a4.card.trail === "ally" && a4.card.dest === "a0"
      && a4.card.inAlly && !a4.card.inEnemy && a4.card.copies === 1
      && a4.after === a4.before
      && !a4.enemyDiscard.includes("我方魔杀")
      && a4.allyDiscard.includes("我方魔杀"), a4);
    ck("S3c 反向边界 chain：拦截层原判定牌归堆与 status 分支同源，我方牌不串敌方",
      a5.picked && a5.card.origin === "ally" && a5.card.side === "ally"
      && a5.card.inAlly && !a5.card.inEnemy && a5.card.copies === 1
      && a5.after === a5.before
      && !a5.enemyDiscard.includes("我方魔杀2")
      && a5.allyDiscard.includes("我方魔杀2"), a5);
    ck("S4 触手陷阱：敌方来源代价牌归敌方堆，convertAs 产物继承归属也归敌方堆，目标眩晕生效",
      b1.ok && b1.cost.origin === "enemy" && b1.cost.side === "enemy"
      && b1.cost.inEnemy && !b1.cost.inAlly && b1.cost.copies === 1
      && b1.trap && b1.trap.side === "enemy" && b1.trap.inEnemy && !b1.trap.inAlly
      && b1.trap.inherit.stolenFromUid === "e0"
      && b1.targetStun && b1.used && b1.hand.join() === "我方备用"
      && b1.logs.some(x => /发动触手陷阱，将♥敌方红代价当做/.test(x))
      && b1.after === b1.before, b1);
    ck("S5 触手陷阱：已固化且原主离场的敌方牌，代价与产物仍全归敌方堆",
      b2.ok && b2.cost.origin === "enemy" && b2.cost.inEnemy && !b2.cost.inAlly
      && b2.trap?.origin === "enemy" && b2.trap?.inEnemy && !b2.trap?.inAlly
      && !b2.allyPileNames.includes("敌方红代价2")
      && !b2.allyPileNames.includes("束缚陷阱"), b2);
    ck("S6 对照：我方原生红牌代价与产物都落我方堆；出牌阶段限一次生效",
      b3.ok && !b3.again && b3.cost.inAlly && !b3.cost.inEnemy
      && b3.trap?.inAlly && !b3.trap?.inEnemy, b3);

    // ─── C 神影手真实 DOM 点击全流程 ───
    const setup = await p.evaluate(async () => {
      const W = window, st = W.state;
      const enemies = (W.GameData.enemies.machine_factory || []).filter(e => e.type === "normal").slice(0, 3);
      await W.BattleSetup().create(st, "machine_factory", () => {}, { test: true,
        allyIds: ["chelsea", "emil", "lokar"], enemies });
      const b = st.battle;
      b.animQueue = []; b.played = []; st.battleLog = []; b.locked = false;
      b.phase = 3; b.activeUid = b.allies.find(u => u.ref === "chelsea").uid;
      b.fateEyePrompt = null; b.chelseaPhantomHand = null; b.chelseaPhantomChoice = null;
      b.chelseaPhantomSlashUids = [];
      const mk = (n, x = {}) => ({ name: n, suit: "♠", type: "tactic",
        uid: "ph" + Math.random().toString(36).slice(2), ...x });
      b.allies.concat(b.enemies).forEach(u => { u.hp = u.maxHp = 5000; u.hand = []; u.intent = 9;
        if (u.pileStats) { u.pileStats.deck = []; u.pileStats.discard = []; }
        u.deck = u.pileStats?.deck || []; u.discard = u.pileStats?.discard || []; });
      const C = b.allies.find(u => u.ref === "chelsea"), E = b.enemies;
      E.forEach((u, i) => { u.hand = [mk("敌牌" + i + "a", { suit: "♠" }),
        mk("敌牌" + i + "b", { suit: "♥", type: "slash" })]; });
      C.pileStats.deck = [mk("摸牌1"), mk("摸牌2"), mk("摸牌3"), mk("摸牌4")];
      C.deck = C.pileStats.deck;
      const q = W.ChelseaDrawPhase.queue(st, C);
      W.render?.();
      return { q, locked: b.locked, prompt: !!b.chelseaPhantomChoice,
        useBtn: document.querySelectorAll("[data-chelsea-phantom-use]").length,
        skipBtn: document.querySelectorAll("[data-chelsea-phantom-skip]").length,
        normalDraw: W.BattleSystem.turnDrawCount(C), enemyUid: E[0].uid };
    });
    ck("S7 神影手·摸牌阶段询问：发动/跳过按钮可点、正常摸牌 4 张、界面已锁",
      setup.q && setup.locked && setup.prompt && setup.useBtn === 1
      && setup.skipBtn === 1 && setup.normalDraw === 4, setup);
    await p.locator('[data-chelsea-phantom-use]').click();
    await sleep(1000);
    const U = await p.evaluate(() => { const W = window, b = W.state.battle;
      const C = b.allies.find(u => u.ref === "chelsea");
      return { choice: !!b.chelseaPhantomChoice, hand: !!b.chelseaPhantomHand,
        picks: b.chelseaPhantomHand?.picks, stage: b.chelseaPhantomHand?.stage,
        drawn: C.hand.length, locked: b.locked,
        doneBtn: document.querySelectorAll("[data-chelsea-phantom-done]").length,
        confirmBtn: document.querySelectorAll("[data-chelsea-phantom-confirm]").length,
        confirmDisabled: !!document.querySelector("[data-chelsea-phantom-confirm]")?.disabled,
        tip: document.querySelector(".discard-prompt")?.textContent || "" }; });
    ck("S8 神影手·点发动：少摸一半（4→2）、进入多选挂起、选择/确定按钮禁用且提示 1~4 名",
      !U.choice && U.hand && U.stage === "select" && U.picks === 0 && U.drawn === 2 && U.locked
      && U.doneBtn === 1 && U.confirmBtn === 1 && U.confirmDisabled
      && /选择1至4名敌方角色/.test(U.tip), U);
    const uids = await p.evaluate(() => window.state.battle.enemies.map(u => u.uid));
    const selections = [];
    // 点敌人走 runWhenIdle；711 后飞牌/重绘链变长，固定 sleep 偶发在 guard
    // running 位未释放时点下一位（夹具时序漂移，非产品 BUG）。等空闲再点、
    // 等名单真正累加再读状态。
    for (let i = 0; i < uids.length; i++) {
      await p.evaluate(() => window.BattleActionGuard?.whenIdle?.());
      await p.locator(`[data-target="${uids[i]}"]`).first().click();
      await p.waitForFunction(n => (window.state.battle?.chelseaPhantomHand?.victims || []).length === n,
        i + 1, { timeout: 15000 });
      selections.push(await p.evaluate(() => {
        const b = window.state.battle, p = b.chelseaPhantomHand;
        return { stage: p?.stage, victims: (p?.victims || []).slice(), reveal: !!b.handReveal };
      }));
    }
    ck("S9 神影手·依次点 3 名不同敌人：只入被选名单、不弹展示、名单去重",
      selections.length === 3 && selections.every(r => r.stage === "select" && !r.reveal)
      && selections.map(r => r.victims.length).join() === "1,2,3"
      && new Set(selections[2].victims).size === 3, selections);
    await p.locator('[data-chelsea-phantom-confirm]').click();
    await sleep(900);
    const T = await p.evaluate(() => { const W = window, b = W.state.battle;
      return { reveal: b.handReveal ? { mode: b.handReveal.mode, targetUid: b.handReveal.targetUid } : null,
        targetUid: b.chelseaPhantomHand?.targetUid, stage: b.chelseaPhantomHand?.stage,
        queue: (b.chelseaPhantomHand?.queue || []).slice(), index: b.chelseaPhantomHand?.index,
        locked: b.locked, overlay: document.querySelectorAll(".hand-reveal-overlay").length,
        cards: document.querySelectorAll("[data-hand-reveal-pick]").length }; });
    ck("S10 神影手·统一发动：名单固化队列、第 1 名弹 2 张牌背展示、挂起期锁战斗",
      T.reveal?.mode === "chelseaPhantom" && T.reveal.targetUid === T.queue[0]
      && T.targetUid === T.queue[0] && T.stage === "pick" && T.index === 0
      && T.queue.length === 3 && new Set(T.queue).size === 3
      && T.locked && T.overlay === 1 && T.cards === 2, T);
    const pickState = () => p.evaluate(() => { const W = window, b = W.state.battle, p = b.chelseaPhantomHand;
      const C = b.allies.find(u => u.ref === "chelsea");
      return { picks: p?.picks ?? null, index: p?.index ?? null, reveal: b.handReveal?.targetUid || null,
        locked: b.locked, phase: b.phase, hand: !!p,
        inHand: C.hand.some(c => /敌牌\d+b/.test(c.name)),
        dex: (W.state.battleLog || []).map(String).filter(x => /的盗贼灵巧发动/.test(x)).length,
        slashUids: (b.chelseaPhantomSlashUids || []).length,
        stealLogs: (W.state.battleLog || []).map(String).filter(x => /的怪盗神影手获得.*一张手牌/.test(x)).length,
        enemyHands: b.enemies.map(e => e.hand.length),
        log: (W.state.battleLog || []).map(String).find(x => /共获得/.test(x)) || "" }; });
    // 718 夹具同步：偷到牌后下一个选牌弹窗要等移牌 + 灵巧摸牌动画播完才出现。
    const waitAfterPick = async prevPicks => {
      await p.waitForFunction(n => {
        const b = window.state.battle, p = b.chelseaPhantomHand;
        return (b.handReveal?.mode === "chelseaPhantom" && (p?.picks || 0) > n)
          || !p;
      }, prevPicks, { timeout: 20000 });
      await p.evaluate(() => window.BattleEffects.whenIdle());
    };
    await p.locator('[data-hand-reveal-pick="1"]').click();
    await waitAfterPick(0);
    const P1 = await pickState();
    ck("S11 神影手·第 1 名敌人选 1 张：偷到、灵巧 1 次、免淫气资格、飞牌；自动弹第 2 名",
      P1.picks === 1 && P1.index === 1 && P1.reveal === T.queue[1]
      && P1.locked && P1.inHand && P1.dex === 1 && P1.slashUids === 1
      && P1.stealLogs === 1, P1);
    // 选牌阶段点同一敌人：遮罩拦截 + 逻辑拒绝，不得再偷同一敌人。
    const blocked = await p.evaluate(uid => {
      document.querySelector(`[data-target="${uid}"]`)?.click();
      return { overlay: document.querySelectorAll(".hand-reveal-overlay").length };
    }, uids[0]);
    await sleep(300);
    const PX = await pickState();
    ck("S12 神影手·选牌阶段点同一敌人无效：队列/展示不变、不重复偷",
      blocked.overlay === 1 && PX.picks === 1 && PX.index === 1
      && PX.reveal === T.queue[1], { blocked, PX });
    // 711 后飞牌 / 展示重绘链变长，固定 sleep 会在第 3 名展示尚未渲染时点击，
    // 导致第 3 张偷牌丢失（夹具时序漂移，非产品 BUG）。按 DOM 状态等待再点。
    const waitPick = () => p.waitForFunction(() =>
      document.querySelectorAll('[data-hand-reveal-pick="1"]').length === 1,
      { timeout: 15000 });
    // S12 的点敌人走 runWhenIdle，其 whenIdle 链可能在 711 后仍占据 guard；
    // 先等 guard 空闲再点，避免点击被 running 静默拒绝（夹具时序，非产品 BUG）。
    await p.evaluate(() => window.BattleActionGuard?.whenIdle?.());
    await p.locator('[data-hand-reveal-pick="1"]').click();
    await waitPick();
    await p.waitForFunction(uid => window.state.battle?.handReveal?.targetUid === uid,
      T.queue[2], { timeout: 15000 });
    // 711 后飞牌动画链更长：等动画队列清空 + guard 空闲再点第 3 名，
    // 否则 run() 的 running 位未释放，按钮 locked / pointer-events:none，点击被拒。
    await p.waitForFunction(() => !window.state.battle?.animQueue?.length,
      { timeout: 20000 }).catch(() => {});
    await p.evaluate(() => window.BattleActionGuard?.whenIdle?.());
    await sleep(300);
    await p.locator('[data-hand-reveal-pick="1"]').click();
    await p.waitForFunction(() => window.state.battle?.phase === 4,
      { timeout: 20000 }).catch(() => {});
    await sleep(300);
    const P3 = await pickState();
    ck("S12b 神影手·3 名敌人各偷 1 张后自动收口：解锁、phase 4、共获得 3 张、同敌未被偷 2 张",
      !P3.hand && !P3.locked && P3.phase === 4 && P3.dex === 3
      && P3.enemyHands.every(n => n === 1) && /共获得3张手牌/.test(P3.log), P3);
    const skip = await p.evaluate(() => { const W = window, st = W.state, b = st.battle;
      const C = b.allies.find(u => u.ref === "chelsea");
      b.locked = false; b.chelseaPhantomHand = null; b.chelseaPhantomChoice = null;
      delete b._chelseaDrawPhaseToken;
      st.battleLog = []; C.hand = [];
      const mk = (n, x = {}) => ({ name: n, suit: "♠", type: "tactic",
        uid: "sk" + Math.random().toString(36).slice(2), ...x });
      C.pileStats.deck = [1, 2, 3, 4].map(i => mk("跳牌" + i));
      C.deck = C.pileStats.deck;
      const q = W.ChelseaDrawPhase.queue(st, C); W.render?.();
      return { q, skipBtn: document.querySelectorAll("[data-chelsea-phantom-skip]").length }; });
    ck("S13 神影手·跳过路径按钮可点", skip.q && skip.skipBtn === 1, skip);
    await p.evaluate(() => window.BattleActionGuard?.whenIdle?.());
    await p.locator('[data-chelsea-phantom-skip]').click();
    await p.waitForFunction(() => window.state.battle?.phase === 4,
      { timeout: 20000 }).catch(() => {});
    await sleep(400);
    const S = await p.evaluate(() => { const W = window, b = W.state.battle;
      const C = b.allies.find(u => u.ref === "chelsea");
      return { drawn: C.hand.length, hand: !!b.chelseaPhantomHand,
        choice: !!b.chelseaPhantomChoice,
        logs: (W.state.battleLog || []).map(String).filter(x => /神影手|跳过/.test(x)) }; });
    ck("S14 神影手·点跳过：正常摸 4 张、不进选敌态、写跳过战报",
      S.drawn === 4 && !S.hand && !S.choice
      && S.logs.some(x => /跳过/.test(x)), S);
    const bad = HELP.relevantErrors(errors).filter(e => !/favicon|404|ERR_FILE_NOT_FOUND/.test(e));
    ck("S15 全程零 JS 错误", bad.length === 0, bad);
  } catch (e) { console.log("FATAL " + String(e.stack || e).slice(0, 3000)); fail++; }
  finally { await br.close(); }
  console.log("\n706 埃米尔敌方牌归属 / 神影手流程实机  " + pass + " 通过 / " + fail + " 失败");
  if (fail) process.exit(1);
})();
