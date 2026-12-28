// 698 专项：① 红缨连鬼斩 / 影舞步 连续判定「每张判定牌生效前都询问」，
// 改判或不发动都能触发下一次弹窗；②【命运邪眼】替换演出真实 DOM；
// ③ 全量覆盖后的 BUG/副作用严格扫描（前置不重复 / 牌库守恒 / 落盘 / 排队链）。
// 真实 publish 浏览器，非静态断言。
process.env.PLAYWRIGHT_BROWSERS_PATH = process.env.PLAYWRIGHT_BROWSERS_PATH || "/data/workspace/.pw-browsers";
const path = require("path");
const { chromium } = require(require.resolve("playwright", { paths: [__dirname, "/data/workspace/repo"] }));
const HELP = require(path.join(__dirname, "..", "tests", "helpers", "preview-game.js"));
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
        uid: "q" + Math.random().toString(36).slice(2), ...x });
      const all = () => b.allies.concat(b.enemies);
      const clear = () => {
        b.animQueue = []; b.played = []; st.battleLog = []; b.locked = false;
        b.judgement = null; b.fateEyePrompt = null;
        delete b._fateEyeForced; delete b._fateEyePass; delete b._fateEyePassAll;
        b._fateEyePendingResumes = []; b._fateEyeReplacementUids = [];
        delete b._chiyoJudgeCtx; delete b._shadowDanceCtx;
        all().forEach(u => { u.hp = u.maxHp = 5000; u.hand = []; u.statuses = [];
          u.intent = 9; u.skipPlayPhase = false; u.noResponse = false;
          delete u._chiyoExtra; delete u.annihilationMode; delete u.pakikiDream;
          delete u.pakikiSensitive; delete u.usedBarrett;
          if (u.ai === "mechanical_bull_king" || u.ai === "four_general_kasim"
            || u.ai === "minotaur" || u.ai === "raff_assassin"
            || u.ai === "ruins_shadow_dancer" || u.ai === "terror_slime") u.ai = "machine_grunt";
          if (u.ref === "muzan") u.ref = "machine_grunt";
          u.skills = u.ref === "emil" ? [{ name: "命运邪眼" }] : [];
          if (u.pileStats) { u.pileStats.deck = []; u.pileStats.discard = []; u.pileStats.consumed = []; }
          u.deck = u.pileStats?.deck || []; u.discard = u.pileStats?.discard || []; });
      };
      const setDeck = (u, cards) => { if (u.pileStats) { u.pileStats.deck = cards; u.deck = cards; } else u.deck = cards; };
      const ev = () => b.animQueue.filter(e => e.type === "judgement");
      const setupEye = (extra = []) => { setDeck(M, [mk("我方牌库", { suit: "♥" })]);
        M.hand = [mk("改判红牌", { suit: "♥" }), ...extra]; };
      const snapshot = () => ({ prompt: !!b.fateEyePrompt, locked: b.locked,
        anim: ev().length, suits: ev().map(e => e.suit),
        success: ev().map(e => e.success),
        queue: (b._fateEyePendingResumes || []).length,
        chiyoCtx: !!b._chiyoJudgeCtx, danceCtx: !!b._shadowDanceCtx,
        forcedLeft: !!b._fateEyeForced, passLeft: !!b._fateEyePass,
        passAll: !!b._fateEyePassAll,
        eyeButtonCount: (W.EmilCore?.visible(M) || []).length });
      const hooks = W.EnemyKillHooks({ black: c => ["♠", "♣"].includes(c?.suit),
        hasSkill: (u, n) => (u.skills || []).some(s => s.name === n),
        drawJudge: (bt, actor, skill, so, resume) =>
          W.BattleStatusCardTriggers.drawJudge(st, actor, skill, so, resume) });

      // ── A 红缨连鬼斩：改判 → 下一张弹窗 → 不发动 → 收口 ──
      clear(); setupEye([mk("备用黑牌", { suit: "♠" })]);
      const A = F[0]; A.skills = [{ name: "红缨连鬼斩" }, { name: "心眼拔刀术" }];
      // pop 顺序：♠黑止、♣黑2、♥红止
      setDeck(A, [mk("判定红止", { suit: "♥" }), mk("判定黑2", { suit: "♣" }), mk("判定黑止", { suit: "♠" })]);
      L.hand = [mk("目标红桃", { suit: "♥" })];
      const kill = { name: "杀", type: "slash", suit: "♥", scale: "attack", power: 0 };
      hooks.beforeKillTargeted(st, A, L, kill);
      const a1 = snapshot();
      const a1pick = W.EmilFateEye.pick(st, 0);   // 改判♥ → 继续
      const a2 = snapshot();                      // 应再次挂起
      const a2pick = W.EmilFateEye.pick(st, null); // 不发动 → 揭♠黑止 → 停止
      const a3 = snapshot();
      out.chiyo = { a1, a1pick, a2, a2pick, a3, extra: kill._chiyoExtra,
        mindLogs: (st.battleLog || []).map(String).filter(x => /心眼拔刀术/.test(x)).length,
        eyeLogs: (st.battleLog || []).map(String).filter(x => /命运邪眼/.test(x)).length };
      W.EmilFateEye.cancel(st);

      // ── B 红缨连鬼斩：全程「不发动」也要逐张弹窗 ──
      clear(); setupEye();
      const A2 = F[0]; A2.skills = [{ name: "红缨连鬼斩" }, { name: "心眼拔刀术" }];
      setDeck(A2, [mk("B红止", { suit: "♥" }), mk("B黑2", { suit: "♣" }), mk("B黑止", { suit: "♠" })]);
      const kill2 = { name: "杀", type: "slash", suit: "♥", scale: "attack", power: 0 };
      hooks.beforeKillTargeted(st, A2, L, kill2);
      const b1 = snapshot();
      const b1pick = W.EmilFateEye.pick(st, null); // 不发动：揭♠黑止 → 直接停止
      const b2 = snapshot();
      out.chiyoSkip = { b1, b1pick, b2, extra: kill2._chiyoExtra };
      W.EmilFateEye.cancel(st);

      // ── C 影舞步：不发动逐张推进，每张都弹窗 ──
      clear(); setupEye();
      const S = F[0]; S.ai = "ruins_shadow_dancer";
      setDeck(S, [mk("影舞红止", { suit: "♥" }), mk("影舞黑2", { suit: "♣" }), mk("影舞黑1", { suit: "♠" })]);
      W.RuinsElitePrepareSkills.shadowDance(st, S);
      const c = [snapshot()];
      const picks = [];
      for (let i = 0; i < 6 && c[c.length - 1].prompt; i += 1) {
        picks.push(W.EmilFateEye.pick(st, null));
        c.push(snapshot());
      }
      out.dance = { steps: c, picks, hand: S.hand.map(x => x.name),
        discard: S.discard.map(x => x.name), deckLeft: S.deck.length,
        gainEvents: b.animQueue.filter(e => e.type === "gainCards").length };
      W.EmilFateEye.cancel(st);

      // ── D 影舞步：改判成♥立即停止，再下一张不该弹窗 ──
      clear(); setupEye();
      const S2 = F[0]; S2.ai = "ruins_shadow_dancer";
      setDeck(S2, [mk("D红止", { suit: "♥" }), mk("D黑1", { suit: "♠" })]);
      W.RuinsElitePrepareSkills.shadowDance(st, S2);
      const d1 = snapshot();
      const d1pick = W.EmilFateEye.pick(st, 0);
      const d2 = snapshot();
      out.danceReplace = { d1, d1pick, d2, hand: S2.hand.length,
        deckLeft: S2.deck.length };
      W.EmilFateEye.cancel(st);

      // ── E 前置副作用：改判重入不重复台词 / 敏感递减 ──
      clear(); setupEye();
      const T = W.BattleDamageTriggers({
        deps: { draw: () => 0, isKillCard: () => false, hasSkill: () => false },
        ctx: { hasSkill: () => false, pushFloat: () => {} },
        damage: () => 0, directDamage: () => 0,
      });
      const mz = F[0]; mz.ref = "muzan"; mz.skills = [{ name: "尸鬼术血刺" }];
      mz.pakikiSensitive = 2;
      setDeck(mz, [mk("血刺黑2", { suit: "♣" }), mk("血刺黑1", { suit: "♠" })]);
      const slash = { name: "杀", type: "slash", suit: "♥" };
      T.afterDamage(st, L, mz, slash, 10, 0);
      const e1 = snapshot();
      W.EmilFateEye.pick(st, 0);
      const e2 = snapshot();
      out.preEffect = { e1, e2, sensitive: mz.pakikiSensitive,
        logs: (st.battleLog || []).map(String).filter(x => /尸鬼术血刺|快乐梦境/.test(x)).length };
      W.EmilFateEye.cancel(st);

      // ── F 落盘瞬态 + 排队链（696 纪律在新口径下仍成立）──
      clear(); setupEye();
      F[0].ai = "raff_assassin"; setDeck(F[0], [mk("黑判定", { suit: "♠" })]);
      W.UnderwaterTrainSkills.prepare(st, F[0], () => {});
      const so = c => ["♥", "♦"].includes(c.suit);
      const r3 = () => W.BattleStatusCardTriggers.drawJudge(st, F[1], "排队链", so, r3);
      W.BattleStatusCardTriggers.drawJudge(st, F[1], "排队链", so, r3);
      const queuedBefore = (b._fateEyePendingResumes || []).length;
      const data = { chars: [], deck: [], shopCards: [], bounties: [], pendingBountyRewards: [],
        battle: JSON.parse(JSON.stringify(b)) };
      W.GameStoreCompact.compactSaveData(data);
      out.compact = { queuedBefore,
        keys: { prompt: !!data.battle.fateEyePrompt, forced: !!data.battle._fateEyeForced,
          pass: !!data.battle._fateEyePass, passAll: !!data.battle._fateEyePassAll,
          queue: data.battle._fateEyePendingResumes,
          repl: data.battle._fateEyeReplacementUids,
          chiyo: !!data.battle._chiyoJudgeCtx, dance: !!data.battle._shadowDanceCtx,
          locked: data.battle.locked } };
      const picked = W.EmilFateEye.pick(st, 0);
      out.queueAfter = { picked, ...snapshot(),
        animSuits: ev().map(e => e.suit) };
      W.EmilFateEye.cancel(st);
      return out;
    });
    const { chiyo, chiyoSkip, dance, danceReplace, preEffect, compact, queueAfter } = O;
    ck("S1 红缨连鬼斩：第 1 张判定挂起、改判♥后不是直接收口，而是第 2 张判定再次弹窗",
      chiyo.a1.prompt && chiyo.a1.locked && chiyo.a1.anim === 0 && chiyo.a1pick
      && chiyo.a2.prompt && chiyo.a2.locked && chiyo.a2.anim === 1
      && chiyo.a2.suits[0] === "♥" && chiyo.a2.eyeButtonCount === 1, chiyo);
    ck("S2 红缨连鬼斩：第 2 次弹窗「不发动」也能继续链，本张正常揭牌后停止、连击数=1、整链收口",
      // 702：原判定牌改判后已取下回弃牌堆，后续判定从剩余牌堆揭牌（♣）。
      chiyo.a2pick && chiyo.a3.anim === 2 && chiyo.a3.suits[1] === "♣"
      && chiyo.a3.success[1] === false && chiyo.extra === 1
      && !chiyo.a3.prompt && !chiyo.a3.locked && !chiyo.a3.chiyoCtx
      && chiyo.a3.queue === 0 && !chiyo.a3.forcedLeft && !chiyo.a3.passLeft
      && !chiyo.a3.passAll, chiyo.a3);
    ck("S3 红缨连鬼斩无前置重复：【心眼拔刀术】恰好 1 次，改判日志 2 次（发动+不发动）",
      // 2 次询问 + 发动 1 次 + 不发动 1 次 = 4 条命运邪眼战报。
      chiyo.mindLogs === 1 && chiyo.eyeLogs === 4, chiyo);
    ck("S4 红缨连鬼斩全程不发动：首张判定正常揭牌、按规则停止，无残留弹窗/循环状态",
      chiyoSkip.b1.prompt && chiyoSkip.b1pick && chiyoSkip.b2.anim === 1
      && chiyoSkip.b2.suits[0] === "♠" && !chiyoSkip.b2.prompt
      && !chiyoSkip.b2.chiyoCtx && chiyoSkip.extra === undefined, chiyoSkip);
    const ds = dance.steps;
    ck("S5 影舞步：连续判定逐张弹窗（3 张判定各 1 次），每次「不发动」都推进到下一张",
      ds.length === 4 && ds.slice(0, 3).every(s => s.prompt)
      && !ds[3].prompt && dance.picks.length === 3
      && dance.picks.every(Boolean) && ds[3].anim === 3
      && ds[3].suits.join("") === "♠♣♥" && dance.hand.length === 2
      && dance.gainEvents === 1 && dance.deckLeft === 0
      && !ds[3].danceCtx && ds[3].queue === 0, dance);
    // 702：预览翻开的原判定牌在改判时恰好消耗一次，牌堆由 2 变 1。
    ck("S6 影舞步：改判成♥红牌按规则立即停止，不再对下一张弹窗、不获得牌、原判定牌已取下",
      danceReplace.d1.prompt && danceReplace.d1pick
      && danceReplace.d2.anim === 1 && danceReplace.d2.suits[0] === "♥"
      && !danceReplace.d2.prompt && !danceReplace.d2.danceCtx
      && danceReplace.hand === 0 && danceReplace.deckLeft === 1, danceReplace);
    ck("S7 严格副作用：改判重入不重跑前置（敏感层数/台词不重复），且无瞬态残留",
      preEffect.e1.prompt && preEffect.sensitive === 2
      && !preEffect.e2.prompt && !preEffect.e2.forcedLeft
      && !preEffect.e2.passLeft && !preEffect.e2.passAll, preEffect);
    ck("S8 落盘瞬态：挂起/改判牌名单/排队队列/循环状态全清且释放 locked",
      compact.queuedBefore === 1 && !compact.keys.prompt && !compact.keys.forced
      && !compact.keys.pass && !compact.keys.passAll
      && Array.isArray(compact.keys.queue) && compact.keys.queue.length === 0
      && Array.isArray(compact.keys.repl) && compact.keys.repl.length === 0
      && !compact.keys.chiyo && !compact.keys.dance && !compact.keys.locked, compact);
    ck("S9 改判后排队链不丢、不绕过改判：新挂起出现或按序补跑，无残留瞬态",
      queueAfter.picked && (queueAfter.prompt || queueAfter.anim >= 2)
      && queueAfter.queue === 0 && !queueAfter.forcedLeft && !queueAfter.passAll, queueAfter);

    // ─── G 替换演出：真实 DOM ───
    const G = await p.evaluate(async () => {
      const W = window, st = W.state, b = st.battle;
      const M = b.allies.find(u => u.ref === "emil"), F = b.enemies;
      const mk = (n, x = {}) => ({ name: n, suit: "♠", type: "tactic",
        uid: "g" + Math.random().toString(36).slice(2), ...x });
      b.animQueue = []; b.played = []; st.battleLog = []; b.locked = false;
      b.judgement = null; b.fateEyePrompt = null;
      delete b._fateEyeForced; delete b._fateEyePass; delete b._fateEyePassAll;
      b._fateEyePendingResumes = []; b._fateEyeReplacementUids = [];
      delete b._chiyoJudgeCtx; delete b._shadowDanceCtx;
      b.allies.concat(b.enemies).forEach(u => { u.hp = u.maxHp = 5000; u.hand = [];
        if (u.pileStats) { u.pileStats.deck = []; u.pileStats.discard = []; }
        u.deck = u.pileStats?.deck || []; u.discard = u.pileStats?.discard || []; });
      M.skills = [{ name: "命运邪眼" }];
      M.hand = [mk("改判红牌", { suit: "♥" })];
      F[0].ai = "raff_assassin";
      F[0].pileStats.deck = [mk("原黑判定", { suit: "♠" })]; F[0].deck = F[0].pileStats.deck;
      W.UnderwaterTrainSkills.prepare(st, F[0], () => {});
      const hang = { prompt: !!b.fateEyePrompt, popup: document.querySelectorAll(".judgement-popup").length };
      W.EmilFateEye.pick(st, 0);
      const event = b.animQueue.find(e => e.type === "judgement");
      const marked = { replace: !!event?.fateEyeReplace,
        replaceCard: event?.replaceCard?.name, discardTo: !!event?.discardTo,
        card: event?.card?.name, suit: event?.suit };
      b.animQueue.splice(b.animQueue.indexOf(event), 1);
      const runner = W.BattleEffectEventRunner(W.BattleEffectHandlers);
      let dom = null;
      const poll = setInterval(() => {
        const el = document.querySelector(".judgement-popup");
        if (!el) return;
        const fly = el.querySelector(".judge-replace-fly");
        dom = { cls: el.className, text: el.textContent,
          finalCard: el.querySelector(".judge-card-wrap > .play-card")?.textContent || "",
          fly: !!fly, flyCard: fly?.textContent || "",
          flyAnim: fly ? getComputedStyle(fly).animationName : "",
          backAnim: getComputedStyle(el.querySelector(".judge-card-wrap"), "::before").animationName,
          finalAnim: getComputedStyle(el.querySelector(".judge-card-wrap > .play-card")).animationName };
      }, 20);
      await runner.runEvent(st, event, () => W.render?.(), () => {}, () => true);
      clearInterval(poll);
      return { hang, marked, dom, cleared: !b.judgement,
        enemyDiscard: b.enemies.map(u => u.discard.map(c => c.name)),
        allyDiscard: b.allies.map(u => u.discard.map(c => c.name)) };
    });
    ck("S10 替换演出·挂起期判定牌弹窗仍暂停，点牌后判定事件带替换标记且 discardTo 已摘",
      G.hang.prompt && G.hang.popup === 0 && G.marked.replace
      && G.marked.replaceCard === "改判红牌" && G.marked.card === "改判红牌"
      && G.marked.suit === "♥" && !G.marked.discardTo, G);
    ck("S11 替换演出·判定弹窗出现「飞入换牌」层与专属动画，最终显示的判定牌就是改判牌",
      G.dom && /fate-eye-replace/.test(G.dom.cls) && G.dom.fly
      && /改判红牌/.test(G.dom.flyCard) && /改判红牌/.test(G.dom.finalCard)
      && G.dom.flyAnim === "fateEyeReplaceFly"
      && G.dom.backAnim === "fateEyeBackSwap"
      && G.dom.finalAnim === "fateEyeReveal", G.dom);
    ck("S12 替换演出是纯视觉：动画后判定弹窗清除、改判牌经归属守卫恰好入我方堆 1 次、不重复入敌方堆",
      G.cleared && G.allyDiscard.flat().filter(x => x === "改判红牌").length === 1
      && G.enemyDiscard.flat().filter(x => x === "改判红牌").length === 0, G);
    // ─── H 真实 DOM 点击：连续判定逐张弹窗确实能选牌 ───
    const domSetup = await p.evaluate(async () => {
      const W = window, st = W.state, b = st.battle;
      const M = b.allies.find(u => u.ref === "emil"), F = b.enemies;
      const mk = (n, x = {}) => ({ name: n, suit: "♠", type: "tactic",
        uid: "h" + Math.random().toString(36).slice(2), ...x });
      b.animQueue = []; b.played = []; st.battleLog = []; b.locked = false;
      b.judgement = null; b.fateEyePrompt = null;
      delete b._fateEyeForced; delete b._fateEyePass; delete b._fateEyePassAll;
      b._fateEyePendingResumes = []; b._fateEyeReplacementUids = [];
      delete b._chiyoJudgeCtx; delete b._shadowDanceCtx;
      b.allies.concat(b.enemies).forEach(u => { u.hp = u.maxHp = 5000; u.hand = [];
        u.skills = [];
        if (u.pileStats) { u.pileStats.deck = []; u.pileStats.discard = []; }
        u.deck = u.pileStats?.deck || []; u.discard = u.pileStats?.discard || []; });
      M.skills = [{ name: "命运邪眼" }];
      M.hand = [mk("改判红牌", { suit: "♥" }), mk("备用黑牌", { suit: "♠" })];
      const S = F[0]; S.ai = "ruins_shadow_dancer";
      S.pileStats.deck = [mk("H红止", { suit: "♥" }), mk("H黑2", { suit: "♣" }), mk("H黑1", { suit: "♠" })];
      S.deck = S.pileStats.deck;
      W.RuinsElitePrepareSkills.shadowDance(st, S);
      W.render?.();
      return { prompt: !!b.fateEyePrompt, locked: b.locked,
        pickBtns: [...document.querySelectorAll(".active-hand .fate-eye-pickable .card-title b")].map(x => x.textContent),
        skipBtn: document.querySelectorAll("[data-fate-eye-skip]").length };
    });
    ck("S14 真实 DOM：连续判定第 1 张挂起命运邪眼，手牌区列出两张可见手牌与「不发动」",
      domSetup.prompt && domSetup.locked && domSetup.pickBtns.length === 2
      && domSetup.pickBtns[0] === "改判红牌" && domSetup.skipBtn === 1, domSetup);
    await p.locator('[data-fate-eye-skip]').click();
    const dom2 = await p.evaluate(() => {
      const W = window, b = W.state.battle;
      return { prompt: !!b.fateEyePrompt, locked: b.locked,
        pickBtns: [...document.querySelectorAll(".active-hand .fate-eye-pickable .card-title b")].map(x => x.textContent),
        anim: b.animQueue.filter(e => e.type === "judgement").length };
    });
    // 真实点击会驱动动画 drain，已播的判定事件会被移出 animQueue，故只核弹窗本身。
    ck("S15 真实 DOM：第 1 张「不发动」后第 2 张判定立刻再弹窗，仍可选手牌",
      dom2.prompt && dom2.locked && dom2.pickBtns.length === 2, dom2);
    await p.locator('.active-hand [data-card-index="0"]').click();
    const dom3 = await p.evaluate(() => {
      const W = window, b = W.state.battle, evs = b.animQueue.filter(e => e.type === "judgement");
      return { prompt: !!b.fateEyePrompt, locked: b.locked,
        suits: evs.map(e => e.suit), replaceCount: evs.filter(e => e.fateEyeReplace).length,
        hand: b.allies.find(u => u.ref === "emil").hand.map(c => c.name),
        danceCtx: !!b._shadowDanceCtx };
    });
    ck("S16 真实 DOM：第 2 张选手牌改判♥后按规则停止，改判事件带替换演出标记、循环状态收口",
      !dom3.prompt && !dom3.locked && dom3.suits.length === 1
      && dom3.suits[0] === "♥" && dom3.replaceCount === 1
      && !dom3.hand.includes("改判红牌") && !dom3.danceCtx, dom3);
    const bad = HELP.relevantErrors(errors).filter(e => !/favicon|404|ERR_FILE_NOT_FOUND/.test(e));
    ck("S13 全程零 JS 错误", bad.length === 0, bad);
  } catch (e) { console.log("FATAL " + String(e.stack || e).slice(0, 3000)); fail++; }
  finally { await br.close(); }
  console.log("\n698 连续判定逐张弹窗 / 替换演出 / 全量副作用实机  " + pass + " 通过 / " + fail + " 失败");
  if (fail) process.exit(1);
})();
