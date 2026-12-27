// 697 专项：① 红缨连鬼斩 / 影舞步 / 通用连续判定触发命运邪眼的断续；
// ② 695 全量覆盖后的 BUG 与副作用严格扫描；③【怪盗神影手】效果流程真实 DOM 点击。
// 真实 publish 浏览器，非静态断言。
process.env.PLAYWRIGHT_BROWSERS_PATH = process.env.PLAYWRIGHT_BROWSERS_PATH || "/data/workspace/.pw-browsers";
const path = require("path");
const { chromium } = require(require.resolve("playwright", { paths: [__dirname, "/data/workspace/repo"] }));
const HELP = require(path.join(__dirname, "..", "tests", "helpers", "preview-game.js"));
const sleep = ms => new Promise(r => setTimeout(r, ms));
let pass = 0, fail = 0;
const ck = (n, ok, d) => { if (ok) { pass++; console.log("OK " + n); } else { fail++; console.log("FAIL " + n + (d !== undefined ? " ← " + JSON.stringify(d).slice(0, 2400) : "")); } };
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
      const b = st.battle;
      b.phase = 4; b.locked = false; b.animQueue = []; b.played = []; b.reactionQueue = null;
      const M = b.allies.find(u => u.ref === "emil"), L = b.allies.find(u => u.ref === "lokar"), F = b.enemies;
      const mk = (n, x = {}) => ({ name: n, suit: "♠", type: "tactic",
        uid: "f" + Math.random().toString(36).slice(2), ...x });
      const all = () => b.allies.concat(b.enemies);
      const clear = () => {
        b.animQueue = []; b.played = []; st.battleLog = []; b.locked = false;
        b.judgement = null; b.fateEyePrompt = null;
        delete b._fateEyeForced; delete b._fateEyePassAll;
        b._fateEyePendingResumes = []; b._fateEyeReplacementUids = [];
        all().forEach(u => { u.hp = u.maxHp = 5000; u.hand = []; u.statuses = [];
          u.intent = 9; u.skipPlayPhase = false; u.noResponse = false;
          delete u._chiyoExtra; delete u.annihilationMode;
          u.skills = u.ref === "emil" ? [{ name: "命运邪眼" }] : [];
          if (u.pileStats) { u.pileStats.deck = []; u.pileStats.discard = []; u.pileStats.consumed = []; }
          u.deck = u.pileStats?.deck || []; u.discard = u.pileStats?.discard || []; });
      };
      const setDeck = (u, cards) => { if (u.pileStats) { u.pileStats.deck = cards; u.deck = cards; } else u.deck = cards; };
      const ev = () => b.animQueue.filter(e => e.type === "judgement");
      const setupEye = (extra = []) => { setDeck(M, [mk("我方牌库", { suit: "♥" })]);
        M.hand = [mk("改判红牌", { suit: "♥" }), ...extra]; };
      const commit = () => ev().forEach(e => {
        if (e.discardTo && e.card && !e.discardTo.includes(e.card)
          && !W.EmilFateEyeIntercept?.isReplacement?.(st, e.card)) e.discardTo.push(e.card);
      });

      // ─── A1 红缨连鬼斩：连续判定挂起→改判→连击数按新结果 ───
      clear(); setupEye([mk("备用黑牌", { suit: "♠" })]);
      const hooks = W.EnemyKillHooks({ black: c => ["♠", "♣"].includes(c?.suit),
        hasSkill: (u, n) => (u.skills || []).some(s => s.name === n),
        drawJudge: (bt, actor, skill, so, resume) =>
          W.BattleStatusCardTriggers.drawJudge(st, actor, skill, so, resume) });
      const A = F[0]; A.skills = [{ name: "红缨连鬼斩" }, { name: "心眼拔刀术" }];
      setDeck(A, [mk("判定红止", { suit: "♥" }), mk("判定黑2", { suit: "♣" }), mk("判定黑1", { suit: "♠" })]);
      L.hand = [mk("目标红桃", { suit: "♥" })];
      const kill = { name: "杀", type: "slash", suit: "♥", scale: "attack", power: 0 };
      hooks.beforeKillTargeted(st, A, L, kill);
      const hangA = { prompt: !!b.fateEyePrompt, locked: b.locked, anim: ev().length,
        queue: (b._fateEyePendingResumes || []).length };
      W.EmilFateEye.pick(st, 0);
      // 698：连续判定每张都询问，改判后下一张判定会再挂起；再「不发动」收口。
      const nextPromptA = !!b.fateEyePrompt;
      W.EmilFateEye.pick(st, null);
      out.chiyo = { nextPromptA, hang: hangA, anim: ev().length, suits: ev().map(e => e.suit),
        success: ev().map(e => e.success), extra: kill._chiyoExtra,
        mindLogs: (st.battleLog || []).map(String).filter(x => /心眼拔刀术/.test(x)).length,
        prompt: !!b.fateEyePrompt, locked: b.locked,
        queue: (b._fateEyePendingResumes || []).length,
        passLeft: !!b._fateEyePassAll, forcedLeft: !!b._fateEyeForced };
      W.EmilFateEye.cancel(st);

      // ─── A2 影舞步：连续判定挂起→改判成红立即停止，不获得牌 ───
      clear(); setupEye();
      const S = F[0]; S.ai = "ruins_shadow_dancer";
      setDeck(S, [mk("影舞红止", { suit: "♥" }), mk("影舞黑2", { suit: "♦" }), mk("影舞黑1", { suit: "♠" })]);
      W.RuinsElitePrepareSkills.shadowDance(st, S);
      const hangS = { prompt: !!b.fateEyePrompt, locked: b.locked, anim: ev().length,
        queue: (b._fateEyePendingResumes || []).length };
      W.EmilFateEye.pick(st, 0);
      out.dance = { hang: hangS, anim: ev().length, suits: ev().map(e => e.suit),
        hand: S.hand.map(c => c.name), discard: S.discard.map(c => c.name),
        deckLeft: S.deck.length, gainEvents: b.animQueue.filter(e => e.type === "gainCards").length,
        prompt: !!b.fateEyePrompt, locked: b.locked,
        queue: (b._fateEyePendingResumes || []).length };
      W.EmilFateEye.cancel(st);

      // ─── A3 通用连续判定：同一 resume 多次调用，改判牌只消费一次 ───
      clear(); setupEye();
      const so = c => ["♥", "♦"].includes(c.suit);
      setDeck(F[0], [mk("通用黑2", { suit: "♣" }), mk("通用红1", { suit: "♦" })]);
      const resume = () => W.BattleStatusCardTriggers.drawJudge(st, F[0], "通用连续", so, resume);
      W.BattleStatusCardTriggers.drawJudge(st, F[0], "通用连续", so, resume);
      const hangG = { prompt: !!b.fateEyePrompt, anim: ev().length };
      W.EmilFateEye.pick(st, 0);
      W.BattleStatusCardTriggers.drawJudge(st, F[0], "通用连续", so, resume);
      out.generic = { hang: hangG, anim: ev().length, suits: ev().map(e => e.suit),
        prompt: !!b.fateEyePrompt, locked: b.locked,
        passLeft: !!b._fateEyePassAll };
      W.EmilFateEye.cancel(st);

      // ─── B1 副作用：改判牌跨阵营不重复入堆（判定者我方 / 牌敌方来源）───
      clear();
      const enemySrc = mk("敌方来源改判牌", { suit: "♥", stolenFromUid: F[0].uid });
      M.hand = [enemySrc];
      setDeck(L, [mk("黑判定", { suit: "♠" })]);
      const resumeB = () => W.BattleStatusCardTriggers.drawJudge(st, L, "跨阵营链", so, resumeB);
      W.BattleStatusCardTriggers.drawJudge(st, L, "跨阵营链", so, resumeB);
      const hangB = !!b.fateEyePrompt;
      W.EmilFateEye.pick(st, 0);
      const je = ev()[0];
      const beforeCommit = { enemy: b.enemies.map(u => u.discard.map(c => c.name)),
        ally: b.allies.map(u => u.discard.map(c => c.name)),
        discardToIsAlly: je?.discardTo === L.discard };
      commit();
      out.crossSide = { hang: hangB, suit: je?.suit, originSide: enemySrc.originSide,
        beforeCommit, after: { enemy: b.enemies.map(u => u.discard.map(c => c.name)),
          ally: b.allies.map(u => u.discard.map(c => c.name)) } };
      W.EmilFateEye.cancel(st);

      // ─── B2 副作用：同阵营改判牌也只入堆一次 ───
      clear();
      const allySrc = mk("我方来源改判牌", { suit: "♥" });
      M.hand = [allySrc];
      setDeck(F[0], [mk("黑判定", { suit: "♠" })]);
      const resumeB2 = () => W.BattleStatusCardTriggers.drawJudge(st, F[0], "同阵营链", so, resumeB2);
      W.BattleStatusCardTriggers.drawJudge(st, F[0], "同阵营链", so, resumeB2);
      W.EmilFateEye.pick(st, 0);
      commit();
      out.sameSide = { enemy: b.enemies.map(u => u.discard.map(c => c.name)),
        ally: b.allies.map(u => u.discard.map(c => c.name)),
        events: ev().length };
      W.EmilFateEye.cancel(st);

      // ─── B3 副作用扫描：挂起期排队 / 补跑 / 放弃改判 / 落盘瞬态 ───
      clear(); setupEye();
      F[0].ai = "raff_assassin"; setDeck(F[0], [mk("黑判定", { suit: "♠" })]);
      W.UnderwaterTrainSkills.prepare(st, F[0], () => {});
      const r3 = () => W.BattleStatusCardTriggers.drawJudge(st, F[1], "排队链", so, r3);
      W.BattleStatusCardTriggers.drawJudge(st, F[1], "排队链", so, r3);
      const queuedBefore = (b._fateEyePendingResumes || []).length;
      const data = { chars: [], deck: [], shopCards: [], bounties: [], pendingBountyRewards: [],
        battle: JSON.parse(JSON.stringify(b)) };
      W.GameStoreCompact.compactSaveData(data);
      const compactOk = { prompt: !!data.battle.fateEyePrompt,
        forced: !!data.battle._fateEyeForced, pass: !!data.battle._fateEyePassAll,
        queue: data.battle._fateEyePendingResumes, repl: data.battle._fateEyeReplacementUids,
        locked: data.battle.locked };
      W.EmilFateEye.cancel(st);
      out.sideScan = { queuedBefore, compactOk,
        afterCancel: { prompt: !!b.fateEyePrompt, locked: b.locked,
          queue: (b._fateEyePendingResumes || []).length, animated: ev().length } };
      return out;
    });
    const { chiyo, dance, generic, crossSide, sameSide, sideScan } = O;
    ck("S1 红缨连鬼斩：挂起时 0 判定结算、改判♥后下一张判定再弹窗、不发动后黑牌停止且连击数=1",
      chiyo.nextPromptA && chiyo.hang.prompt && chiyo.hang.locked && chiyo.hang.anim === 0
      && chiyo.hang.queue === 0 && chiyo.anim === 2
      && chiyo.suits[0] === "♥" && chiyo.suits[1] === "♠"
      && chiyo.success[0] === true && chiyo.success[1] === false
      && chiyo.extra === 1 && !chiyo.prompt && !chiyo.locked
      && chiyo.queue === 0 && !chiyo.passLeft && !chiyo.forcedLeft, chiyo);
    ck("S2 红缨连鬼斩无断续副作用：续跑只重跑判定循环，【心眼拔刀术】前置台词/日志恰好 1 次",
      chiyo.mindLogs === 1, chiyo);
    ck("S3 影舞步：挂起→改判成♥红牌按规则立即停止，不获得牌、不重复进弃牌堆、牌堆未被揭牌",
      dance.hang.prompt && dance.hang.locked && dance.hang.anim === 0
      && dance.anim === 1 && dance.suits[0] === "♥" && dance.hand.length === 0
      && dance.discard.length === 0 && dance.deckLeft === 3
      && dance.gainEvents === 0 && !dance.prompt && !dance.locked
      && dance.queue === 0, dance);
    ck("S4 通用连续判定：改判牌只消费一次，后续判定按牌堆正常揭牌、无二次询问",
      generic.hang.prompt && generic.hang.anim === 0 && generic.anim === 2
      && generic.suits[0] === "♥" && generic.suits[1] !== "♥"
      && !generic.prompt && !generic.locked && !generic.passLeft, generic);
    ck("S5 副作用·跨阵营改判牌：只在敌方共享堆出现 1 次、我方堆 0，判定动画 commit 不再重复入堆",
      crossSide.hang && crossSide.suit === "♥" && crossSide.originSide === "enemy"
      && !crossSide.beforeCommit.discardToIsAlly
      && crossSide.beforeCommit.enemy.flat().filter(x => x === "敌方来源改判牌").length === 1
      && crossSide.beforeCommit.ally.flat().length === 0
      && crossSide.after.enemy.flat().filter(x => x === "敌方来源改判牌").length === 1
      && crossSide.after.ally.flat().length === 0, crossSide);
    ck("S6 副作用·同阵营改判牌：我方来源牌经归属守卫落我方共享堆 1 次、敌方堆 0、commit 不重复",
      sameSide.ally.flat().filter(x => x === "我方来源改判牌").length === 1
      && sameSide.enemy.flat().length === 0 && sameSide.events === 1, sameSide);
    ck("S7 副作用·落盘与放弃：队列/改判牌名单/锁全部清理，cancel 后排队链按 698 口径先询问再补跑、不丢链",
      sideScan.queuedBefore === 1 && !sideScan.compactOk.prompt
      && !sideScan.compactOk.forced && !sideScan.compactOk.pass
      && Array.isArray(sideScan.compactOk.queue) && sideScan.compactOk.queue.length === 0
      && Array.isArray(sideScan.compactOk.repl) && sideScan.compactOk.repl.length === 0
      && !sideScan.compactOk.locked
      && sideScan.afterCancel.prompt && sideScan.afterCancel.locked
      && sideScan.afterCancel.queue === 0 && sideScan.afterCancel.animated === 1, sideScan);

    // ─── C 神影手效果流程：真实 DOM 点击链 ───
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
        uid: "d" + Math.random().toString(36).slice(2), ...x });
      b.allies.concat(b.enemies).forEach(u => { u.hp = u.maxHp = 5000; u.hand = [];
        u.intent = 9; if (u.pileStats) { u.pileStats.deck = []; u.pileStats.discard = []; }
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
        finishApi: typeof W.BattleSystem.finishDrawPhase,
        normalDraw: W.BattleSystem.turnDrawCount(C),
        enemyUid: E[0].uid };
    });
    ck("S8 神影手·摸牌阶段询问：发动/跳过按钮可点、battle-locked 已放开手牌面板、finishDrawPhase 装配完成",
      setup.q && setup.locked && setup.prompt && setup.useBtn === 1
      && setup.skipBtn === 1 && setup.finishApi === "function"
      && setup.normalDraw === 4, setup);
    await p.locator('[data-chelsea-phantom-use]').click();
    await sleep(1000);
    const U = await p.evaluate(() => { const W = window, b = W.state.battle;
      const C = b.allies.find(u => u.ref === "chelsea");
      return { choice: !!b.chelseaPhantomChoice, hand: !!b.chelseaPhantomHand,
        picks: b.chelseaPhantomHand?.picks, drawn: C.hand.length, locked: b.locked,
        doneBtn: document.querySelectorAll("[data-chelsea-phantom-done]").length,
        tip: document.querySelector(".discard-prompt")?.textContent || "" }; });
    ck("S9 神影手·点发动：少摸一半（4→2）、进入选敌挂起态、显示完成按钮与目标提示",
      !U.choice && U.hand && U.picks === 0 && U.drawn === 2 && U.locked
      && U.doneBtn === 1 && /点击敌方角色指定目标/.test(U.tip), U);
    await p.locator(`[data-target="${setup.enemyUid}"]`).first().click();
    await sleep(1200);
    const T = await p.evaluate(() => { const W = window, b = W.state.battle;
      return { reveal: b.handReveal ? { mode: b.handReveal.mode,
        targetUid: b.handReveal.targetUid } : null,
        targetUid: b.chelseaPhantomHand?.targetUid, stage: b.chelseaPhantomHand?.stage,
        locked: b.locked, overlay: document.querySelectorAll(".hand-reveal-overlay").length,
        cards: document.querySelectorAll("[data-hand-reveal-pick]").length }; });
    ck("S10 神影手·点敌人：真实弹出手牌展示（2 张牌背面）、已指定目标提示、挂起期锁战斗",
      T.reveal?.mode === "chelseaPhantom" && T.reveal.targetUid === setup.enemyUid
      && T.targetUid === setup.enemyUid && T.stage === "pick" && T.locked
      && T.overlay === 1 && T.cards === 2, T);
    await p.locator('[data-hand-reveal-pick="1"]').click();
    await sleep(900);
    const P1 = await p.evaluate(() => { const W = window, b = W.state.battle;
      const C = b.allies.find(u => u.ref === "chelsea");
      return { picks: b.chelseaPhantomHand?.picks, reveal: !!b.handReveal,
        locked: b.locked, inHand: C.hand.some(c => c.name === "敌牌0b"),
        dex: (W.state.battleLog || []).map(String).filter(x => /的盗贼灵巧发动/.test(x)).length,
        slashUids: (b.chelseaPhantomSlashUids || []).length,
        stealEvents: b.animQueue.filter(e => e.type === "stealCard").length }; });
    ck("S11 神影手·选手牌：确实偷到该牌、盗贼灵巧触发 1 次、免淫气杀牌资格登记、飞牌动画 1 条",
      P1.picks === 1 && !P1.reveal && P1.locked && P1.inHand && P1.dex === 1
      && P1.slashUids === 1 && P1.stealEvents === 1, P1);
    await p.locator(`[data-target="${setup.enemyUid}"]`).first().click();
    await sleep(1400);
    const P2 = await p.evaluate(() => { const W = window, b = W.state.battle;
      return { picks: b.chelseaPhantomHand?.picks, reveal: !!b.handReveal,
        dex: (W.state.battleLog || []).map(String).filter(x => /的盗贼灵巧发动/.test(x)).length }; });
    ck("S12 神影手·再点同一敌人：直接发动取第 2 张、不再弹展示、灵巧累计 2 次",
      P2.picks === 2 && !P2.reveal && P2.dex === 2, P2);
    await p.evaluate(() => { const W = window; W.__enterSpy = [];
      const orig = W.NoaCharmSkills.enterPlayPhase;
      W.NoaCharmSkills.enterPlayPhase = (...a) => { const r = orig(...a);
        W.__enterSpy.push({ ret: r, phase: W.state.battle?.phase,
          locked: W.state.battle?.locked }); return r; }; });
    await p.locator('[data-chelsea-phantom-done]').click();
    await sleep(2200);
    const P3 = await p.evaluate(() => { const W = window, b = W.state.battle;
      return { hand: !!b.chelseaPhantomHand, locked: b.locked, phase: b.phase,
        choice: !!b.chelseaPhantomChoice, activeUid: b.activeUid,
        startToken: b._startPhaseToken, turn: b.turn,
        enterPlay: typeof W.NoaCharmSkills?.enterPlayPhase,
        enterSpy: W.__enterSpy, logs: (W.state.battleLog || []).map(String).slice(0, 10),
        log: (W.state.battleLog || []).map(String).find(x => /共获得/.test(x)) || "" }; });
    ck("S13 神影手·完成：挂起态清空、解锁、收口到出牌阶段（phase 4）、战报写明共获得 2 张",
      !P3.hand && !P3.locked && P3.phase === 4 && !P3.choice
      && /共获得2张手牌/.test(P3.log), P3);
    // 跳过路径：同回合重新询问需清掉 queue 的 _chelseaDrawPhaseToken（真实新回合会重置 turn）。
    await p.evaluate(() => { const W = window;
      W.__mk = (n, x = {}) => ({ name: n, suit: "♠", type: "tactic",
        uid: "s" + Math.random().toString(36).slice(2), ...x }); });
    const skip2 = await p.evaluate(() => { const W = window, st = W.state, b = st.battle;
      const C = b.allies.find(u => u.ref === "chelsea");
      b.locked = false; b.chelseaPhantomHand = null; b.chelseaPhantomChoice = null;
      delete b._chelseaDrawPhaseToken;
      st.battleLog = []; C.hand = [];
      C.pileStats.deck = [1,2,3,4].map(i => W.__mk("跳牌" + i));
      C.deck = C.pileStats.deck;
      const q = W.ChelseaDrawPhase.queue(st, C);
      W.render?.();
      return { q, skipBtn: document.querySelectorAll("[data-chelsea-phantom-skip]").length,
        locked: b.locked }; });
    ck("S14 神影手·跳过路径：可点「跳过（不发动，正常摸牌）」按钮",
      skip2.q && skip2.skipBtn === 1 && skip2.locked, skip2);
    await p.locator('[data-chelsea-phantom-skip]').click();
    await sleep(1200);
    const P4 = await p.evaluate(() => { const W = window, b = W.state.battle;
      const C = b.allies.find(u => u.ref === "chelsea");
      return { choice: !!b.chelseaPhantomChoice, hand: !!b.chelseaPhantomHand,
        drawn: C.hand.length, locked: b.locked,
        log: (W.state.battleLog || []).map(String).find(x => /跳过怪盗神影手/.test(x)) || "" }; });
    ck("S15 神影手·点跳过：正常摸 4 张、不进入选敌态、解锁并写「跳过」战报",
      !P4.choice && !P4.hand && P4.drawn === 4 && !P4.locked
      && /正常摸4张牌/.test(P4.log), P4);
    const bad = HELP.relevantErrors(errors).filter(e => !/favicon|404|ERR_FILE_NOT_FOUND/.test(e));
    ck("S16 全程零 JS 错误（含 finishPrepare 默认值修复后的收口链）", bad.length === 0, bad);
  } catch (e) { console.log("FATAL " + String(e.stack || e).slice(0, 3000)); fail++; }
  finally { await br.close(); }
  console.log("\n697 连续判定断续 / 全量副作用 / 神影手流程实机  " + pass + " 通过 / " + fail + " 失败");
  if (fail) process.exit(1);
})();
