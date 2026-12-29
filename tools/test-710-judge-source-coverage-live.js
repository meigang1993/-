// 710 专项：① 判定弹窗「状态牌 / 技能」来源显示（含命运邪眼触发的预览弹窗）；
// ② 命运邪眼 × 全库判定类技能同类 BUG 复核（挂起期间不偷偷结算 / 弹窗显示来源 /
// 改判与不发动都收口 / 准备阶段判定挂起后回合继续推进 / 连续判定逐张弹窗）；
// ③ 神影手摸牌阶段 + 判定挂起组合全链。真实 publish 浏览器。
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
      const W = window, st = W.state, out = { cases: [] };
      const enemies = (W.GameData.enemies.machine_factory || [])
        .filter(e => e.type === "normal").slice(0, 3);
      await W.BattleSetup().create(st, "machine_factory", () => {}, { test: true,
        allyIds: ["emil", "chelsea", "lokar"], enemies });
      const b = st.battle;
      const mk = (n, suit, x = {}) => ({ name: n, suit, type: "tactic",
        uid: "q" + Math.random().toString(36).slice(2), ...x });
      const all = () => (b.allies || []).concat(b.enemies || []);
      const M = b.allies.find(u => u.ref === "emil"), L = b.allies.find(u => u.ref === "lokar");
      const clear = () => {
        b.animQueue = []; b.played = []; st.battleLog = []; b.locked = false;
        b.judgement = null; b.fateEyePrompt = null; b.phase = 4;
        b._fateEyePendingResumes = []; b._fateEyeReplacementUids = [];
        delete b._fateEyeForced; delete b._fateEyePass; delete b._fateEyePhaseResume;
        delete b._fateEyePrepareResume; delete b._fateEyeTurnResume;
        delete b._chiyoJudgeCtx; delete b._shadowDanceCtx; delete b._startPhaseToken;
        b.chelseaPhantomChoice = null; b.chelseaPhantomHand = null;
        all().forEach(u => { u.hp = u.maxHp = 5000; u.hand = []; u.statuses = []; u.intent = 9;
          u.skills = u.ref === "emil" ? [{ name: "命运邪眼" }] : [];
          u.skipPlayPhase = false; u.noResponse = false;
          delete u._chiyoExtra; delete u.annihilationMode; delete u.jokerMode;
          delete u.usedBarrett; delete u.mannyBarrettSuit; delete u.pakikiSensitive;
          if (u.ai === "mechanical_bull_king" || u.ai === "four_general_kasim"
            || u.ai === "minotaur" || u.ai === "raff_assassin"
            || u.ai === "ruins_shadow_dancer" || u.ai === "terror_slime") u.ai = "machine_grunt";
          if (u.pileStats) { u.pileStats.deck = []; u.pileStats.discard = []; u.pileStats.consumed = []; }
          u.deck = u.pileStats?.deck || []; u.discard = u.pileStats?.discard || []; });
      };
      const setDeck = (u, cards) => { u.pileStats.deck = cards; u.deck = cards;
        u.pileStats.discard = []; u.discard = u.pileStats.discard; };
      const dom = () => ({ popup: document.querySelectorAll(".judgement-popup").length,
        b: document.querySelector(".judgement-popup b")?.textContent || "",
        source: document.querySelector(".judge-source")?.textContent || "",
        card: document.querySelector(".judgement-popup .card-title b")?.textContent || "",
        tip: document.querySelector(".hand-panel .discard-prompt")?.textContent || "",
        fateTip: !!document.querySelector("[data-fate-eye-skip]") });
      const ev = () => b.animQueue.filter(e => e.type === "judgement");
      const hooks = W.EnemyKillHooks({ black: c => ["♠", "♣"].includes(c?.suit),
        hasSkill: (u, n) => (u.skills || []).some(s => s.name === n),
        drawJudge: (bt, actor, skill, so, resume) =>
          W.BattleStatusCardTriggers.drawJudge(st, actor, skill, so, resume) });
      const successOf = c => ["♥", "♦"].includes(c.suit);

      // ── A 弹窗来源：状态牌 / 技能，正常动画与命运邪眼预览 ──
      clear(); setDeck(M, [mk("我方牌库", "♥")]); M.hand = [mk("改判红", "♥")];
      b.enemies[0].hand = [W.BattleStatusCardRegistry.create("stun")];
      setDeck(b.enemies[0], [mk("黑判定", "♠")]);
      W.BattleStatusCards.judgement(st, b.enemies[0]); await W.render?.();
      out.statusPreview = { ...dom(), prompt: !!b.fateEyePrompt, locked: b.locked,
        pending: !!b.judgement?.fateEyePending, skill: b.judgement?.skill,
        anim0: ev().length, deck: b.enemies[0].deck.length };
      // 不发动 → 正常判定动画真实播放
      W.EmilFateEye.pick(st, null);
      const jev = ev()[0];
      if (jev) { b.animQueue.splice(b.animQueue.indexOf(jev), 1);
        // 不 await：判定弹窗只在动画播放期间存在，handler 收尾会清掉。
        W.BattleEffectEventRunner(W.BattleEffectHandlers)
          .runEvent(st, jev, () => W.render?.(), () => W.render?.(), () => true); }
      await new Promise(r => setTimeout(r, 120));
      out.statusAnim = { ...dom(), prompt: !!b.fateEyePrompt, pending: !!b.judgement?.fateEyePending };
      out.statusAnimSource = out.statusAnim.source;
      // 技能预览：影舞步 / 人鱼悲歌
      clear(); setDeck(M, [mk("我方牌库", "♥")]); M.hand = [mk("改判红", "♥")];
      const S = b.enemies[0]; S.ai = "ruins_shadow_dancer";
      setDeck(S, [mk("影舞红止", "♥"), mk("影舞黑1", "♠")]);
      W.RuinsElitePrepareSkills.shadowDance(st, S); await W.render?.();
      out.skillPreview = { ...dom(), prompt: !!b.fateEyePrompt, pending: !!b.judgement?.fateEyePending,
        skill: b.judgement?.skill, anim0: ev().length };
      W.EmilFateEye.cancel(st);
      clear(); setDeck(M, [mk("我方牌库", "♥")]); M.hand = [mk("改判红", "♥")];
      setDeck(S, [mk("通用黑", "♠")]);
      W.BattleStatusCardTriggers.drawJudge(st, S, "人鱼悲歌", successOf, () => {});
      await W.render?.();
      out.skillGeneric = { ...dom(), prompt: !!b.fateEyePrompt, skill: b.judgement?.skill };
      W.EmilFateEye.cancel(st);

      // ── B 全库判定产生点 × 命运邪眼挂起矩阵（改判 / 不发动双路径）──
      const one = async (id, kind, setup, call) => {
        clear(); setDeck(M, [mk("我方牌库", "♥")]);
        M.hand = [mk("改判红牌", "♥"), mk("备用牌", "♣")];
        const ctx = setup() || {};
        call(ctx);
        await W.render?.();
        const hang = { id, kind, prompt: !!b.fateEyePrompt, locked: b.locked,
          anim0: ev().length, d: dom(), skill: b.judgement?.skill || "" };
        const picked = W.EmilFateEye.pick(st, 0);
        // 695 口径：爆头一击等把解锁挂在判定事件 commit 上。
        ev().forEach(e => { try { e.commit?.(); } catch (_) {} });
        // 连续判定链（红缨连鬼斩 / 影舞步）改判后下一张仍会询问，
        // 逐张「不发动」直到整链收口，验证不会卡在任何一张。
        let chainPicks = 0;
        while (b.fateEyePrompt && chainPicks++ < 6) W.EmilFateEye.pick(st, null);
        ev().forEach(e => { try { e.commit?.(); } catch (_) {} });
        await W.render?.();
        const after = { picked, chainPicks, prompt: !!b.fateEyePrompt, locked: b.locked,
          anim: ev().length, suits: ev().map(e => e.suit),
          forced: !!b._fateEyeForced, pass: !!b._fateEyePass,
          hand: M.hand.map(c => c.name) };
        W.EmilFateEye.cancel(st);
        // 不发动路径：同场景重来
        clear(); setDeck(M, [mk("我方牌库", "♥")]);
        M.hand = [mk("改判红牌", "♥")];
        const ctx2 = setup() || {};
        call(ctx2);
        await W.render?.();
        const hang2 = { prompt: !!b.fateEyePrompt, locked: b.locked, anim0: ev().length,
          d: dom(), skill: b.judgement?.skill || "" };
        const skipped = W.EmilFateEye.pick(st, null);
        ev().forEach(e => { try { e.commit?.(); } catch (_) {} });
        let skipChain = 0;
        while (b.fateEyePrompt && skipChain++ < 6) W.EmilFateEye.pick(st, null);
        ev().forEach(e => { try { e.commit?.(); } catch (_) {} });
        await W.render?.();
        const skipAfter = { skipped, skipChain, prompt: !!b.fateEyePrompt, locked: b.locked,
          anim: ev().length, suits: ev().map(e => e.suit),
          forced: !!b._fateEyeForced, pass: !!b._fateEyePass,
          hand: M.hand.map(c => c.name) };
        W.EmilFateEye.cancel(st);
        out.cases.push({ id, kind, hang, after, hang2, skipAfter });
      };
      for (const skill of ["尸鬼术血刺", "人鱼悲歌", "梦", "回归魔眼"]) {
        await one("通用判定源/" + skill, "技能", () => { setDeck(b.enemies[0], [mk("黑判定", "♠")]); },
          () => { const resume = () => W.BattleStatusCardTriggers.drawJudge(st, b.enemies[0], skill, successOf, resume);
            W.BattleStatusCardTriggers.drawJudge(st, b.enemies[0], skill, successOf, resume); });
      }
      for (const key of ["stun", "seal", "paralysis", "confusion", "freeze"]) {
        await one("状态牌/" + key, "状态牌", () => {
          b.enemies[0].hand = [W.BattleStatusCardRegistry.create(key)];
          setDeck(b.enemies[0], [mk("黑判定", "♠")]); },
          () => W.BattleStatusCards.judgement(st, b.enemies[0]));
      }
      await one("鬼牌狂欢", "技能", () => { b.enemies[0].ai = "raff_assassin";
        setDeck(b.enemies[0], [mk("黑判定", "♠")]); },
        () => W.UnderwaterTrainSkills.prepare(st, b.enemies[0], () => {}));
      await one("吞食", "技能", () => { b.enemies[0].ai = "terror_slime";
        setDeck(b.enemies[0], [mk("黑判定", "♠")]);
        L.hand = [{ ...W.BattleStatusCardRegistry.create("slime"), uid: "slime710" }]; },
        () => W.UnderwaterTrainSkills.prepare(st, b.enemies[0], () => {}));
      await one("影舞步", "技能", () => { b.enemies[0].ai = "ruins_shadow_dancer";
        setDeck(b.enemies[0], [mk("红止", "♥"), mk("黑1", "♠")]); },
        () => W.RuinsElitePrepareSkills.shadowDance(st, b.enemies[0]));
      await one("巴特雷", "技能", () => { setDeck(L, [mk("黑判定", "♠")]); L.usedBarrett = false; },
        () => W.MannySkills.barrett(st, L));
      await one("爆头一击", "技能", () => { const a = b.enemies[1]; a.ref = "gerlot";
        setDeck(a, [mk("黑判定", "♠")]);
        return { inst: W.GerlotRevengeSkills({ stat: () => 5, virtualCard: n => ({ name: n }),
          alive: () => true, line: () => {}, isKill: () => true, headshotCard: c => c }), a }; },
        ctx => ctx.inst.queueHeadshot(st, ctx.a, b.enemies[0], 5, ctx.a,
          { name: "杀", suit: "♥", type: "slash" }, () => {}));
      await one("歼灭模式·电磁反制装置", "技能", () => {
        const a = b.enemies[0]; a.ai = "mechanical_bull_king"; a.annihilationMode = true;
        a.hp = 1000; a.maxHp = 5000;
        setDeck(a, [mk("黑判定", "♠")]);
        return { machine: W.MachineFactorySkills({ alive: us => us.filter(u => u.hp > 0),
          stat: () => 5, black: c => ["♠", "♣"].includes(c?.suit),
          hpPct: u => u.hp / Math.max(1, u.maxHp || 1), markStatus: () => {},
          drawJudge: (bt, actor, skill, so, resume) =>
            W.BattleStatusCardTriggers.drawJudge(st, actor, skill, so, resume) }) }; },
        ctx => ctx.machine.afterDamage(st, L, b.enemies[0], 10, () => {}, { name: "杀", type: "slash" }));
      await one("铁甲红怒·铁甲", "技能", () => { b.enemies[0].ai = "minotaur";
        setDeck(b.enemies[0], [mk("黑判定", "♠")]); },
        () => hooks.beforeKillTargeted(st, L, b.enemies[0], { name: "杀", type: "slash" }));
      await one("红缨连鬼斩", "技能", () => {
        b.enemies[0].skills = [{ name: "红缨连鬼斩" }, { name: "心眼拔刀术" }];
        setDeck(b.enemies[0], [mk("红止", "♥"), mk("黑2", "♣"), mk("黑1", "♠")]);
        L.hand = [mk("目标红桃", "♥")]; },
        () => hooks.beforeKillTargeted(st, b.enemies[0], L,
          { name: "杀", type: "slash", suit: "♥", scale: "attack", power: 0 }));
      b.enemies[1].ref = "machine_grunt";
      return out;
    });

    const D = O;
    ck("S1 状态牌判定弹窗（正常动画 / 命运邪眼预览）都显示「状态牌 · 眩晕」来源与状态牌名",
      /判定来源：状态牌 · 眩晕/.test(D.statusPreview.source)
      && /状态牌【眩晕】判定/.test(D.statusPreview.b)
      && /待命运邪眼确认/.test(D.statusPreview.b)
      && /状态牌【眩晕】判定/.test(D.statusPreview.tip)
      && D.statusPreview.card === "黑判定" && D.statusPreview.anim0 === 0
      && D.statusPreview.deck === 1 && D.statusPreview.prompt && D.statusPreview.pending
      && /判定来源：状态牌 · 眩晕/.test(D.statusAnimSource)
      && /状态牌【眩晕】判定成功/.test(D.statusAnim.b), { a: D.statusPreview, b: D.statusAnim });
    ck("S2 技能判定弹窗（影舞步 / 人鱼悲歌）与命运邪眼提示条都显示「技能 · 名称」来源",
      /判定来源：技能 · 影舞步/.test(D.skillPreview.source)
      && /技能【影舞步】判定/.test(D.skillPreview.b)
      && /技能【影舞步】判定/.test(D.skillPreview.tip)
      && D.skillPreview.anim0 === 0 && D.skillPreview.prompt
      && /判定来源：技能 · 人鱼悲歌/.test(D.skillGeneric.source)
      && /技能【人鱼悲歌】判定/.test(D.skillGeneric.b), { a: D.skillPreview, b: D.skillGeneric });
    const C = D.cases;
    ck("S3 全库 17 个判定产生点：挂起时都弹带来源的判定弹窗、判定牌未生效（无偷偷结算）",
      C.length === 17 && C.every(c => c.hang.prompt && c.hang.locked && c.hang.anim0 === 0
        && c.hang.d.popup === 1 && c.hang.d.fateTip
        && /判定来源：(状态牌|技能) · /.test(c.hang.d.source)
        && (c.kind === "状态牌" ? /状态牌/.test(c.hang.d.source) : /技能/.test(c.hang.d.source))
        && c.hang.d.card.length > 0),
      C.filter(c => !(c.hang.prompt && c.hang.anim0 === 0 && /判定来源：/.test(c.hang.d.source))));
    ck("S4 17 条链改判收口：无挂起/锁/瞬态残留，判定牌换成埃米尔打出的红牌",
      C.every(c => c.after.picked && !c.after.prompt && !c.after.locked
        && !c.after.forced && !c.after.pass && c.after.anim >= 1
        && c.after.suits[0] === "♥" && !c.after.hand.includes("改判红牌")),
      C.filter(c => c.after.prompt || c.after.forced || c.after.suits[0] !== "♥"));
    ck("S5 17 条链「不发动」收口：原判定牌正常揭牌、挂起与锁释放、无偷偷结算",
      C.every(c => c.hang2.prompt && c.hang2.anim0 === 0
        && c.skipAfter.skipped && !c.skipAfter.prompt && !c.skipAfter.locked
        && !c.skipAfter.forced && !c.skipAfter.pass
        && c.skipAfter.anim >= 1 && c.skipAfter.suits[0] === "♠"
        && c.skipAfter.hand.includes("改判红牌")),
      C.filter(c => !(c.hang2.prompt && c.hang2.anim0 === 0
        && c.skipAfter.skipped && !c.skipAfter.prompt && !c.skipAfter.locked
        && !c.skipAfter.forced && !c.skipAfter.pass
        && c.skipAfter.anim >= 1 && c.skipAfter.suits[0] === "♠"
        && c.skipAfter.hand.includes("改判红牌"))).map(c => ({ id: c.id, ...c.skipAfter, hang2: c.hang2 })));

    // ── C 准备阶段技能判定挂起：709 同类 BUG 全链（真实 advanceToInput）──
    const P0 = await p.evaluate(async () => {
      const W = window, st = W.state;
      const enemies = (W.GameData.enemies.machine_factory || [])
        .filter(e => e.type === "normal").slice(0, 2).map((e, i) =>
          ({ ...e, ai: i === 0 ? "raff_assassin" : "machine_grunt" }));
      await W.BattleSetup().create(st, "machine_factory", () => {}, { test: true,
        allyIds: ["emil", "chelsea"], enemies });
      const b = st.battle;
      b.animQueue = []; b.played = []; st.battleLog = []; b.locked = false;
      b.judgement = null; b.fateEyePrompt = null; b.phase = 1; b.turn = 61;
      b._fateEyePendingResumes = []; b._fateEyeReplacementUids = [];
      delete b._fateEyeForced; delete b._fateEyePass; delete b._fateEyePhaseResume;
      delete b._fateEyePrepareResume; delete b._fateEyeTurnResume; delete b._startPhaseToken;
      const mk = (n, suit, x = {}) => ({ name: n, suit, type: "tactic",
        uid: "t" + Math.random().toString(36).slice(2), ...x });
      (b.allies || []).concat(b.enemies || []).forEach(u => {
        u.hp = u.maxHp = 5000; u.hand = []; u.statuses = []; u.intent = 9;
        if (u.pileStats) { u.pileStats.deck = []; u.pileStats.discard = []; u.pileStats.consumed = []; }
        u.deck = u.pileStats?.deck || []; u.discard = u.pileStats?.discard || []; });
      const M = b.allies.find(u => u.ref === "emil");
      M.hand = [mk("改判红", "♥")];
      M.pileStats.deck = [mk("我方牌库", "♥")]; M.deck = M.pileStats.deck;
      const raff = b.enemies.find(u => u.ai === "raff_assassin");
      raff.pileStats.deck = [mk("鬼牌黑判", "♠"), mk("摸1", "♥"), mk("摸2", "♦")];
      raff.deck = raff.pileStats.deck;
      b.activeUid = raff.uid; b.phase = 1; b.prepareUnitUid = raff.uid; b.prepareStep = 0;
      b.roundOrder = [raff.uid, ...b.allies.map(u => u.uid)]; b.roundIndex = 0;
      await W.BattleSystem.advanceToInput(st, () => W.render?.());
      await W.render?.();
      return { locked: b.locked, phase: b.phase, prompt: !!b.fateEyePrompt,
        turnResume: !!b._fateEyeTurnResume, popup: document.querySelectorAll(".judgement-popup").length,
        bTxt: document.querySelector(".judgement-popup b")?.textContent || "",
        source: document.querySelector(".judge-source")?.textContent || "" };
    });
    ck("S6 准备阶段技能判定挂起：真实回合链登记最外层续跑、预览弹窗带技能来源、未偷偷结算",
      P0.locked && P0.prompt && P0.turnResume && P0.popup === 1
      && /技能【鬼牌狂欢】判定/.test(P0.bTxt)
      && /判定来源：技能 · 鬼牌狂欢/.test(P0.source), P0);
    await p.locator('[data-fate-eye-skip]').click();
    await p.waitForFunction(() => /可以出牌/.test((window.state.battleLog || []).map(String).join("")),
      { timeout: 15000 }).catch(() => {});
    const P1 = await p.evaluate(() => { const W = window, b = W.state.battle;
      return { locked: b.locked, phase: b.phase, prompt: !!b.fateEyePrompt,
        turnResume: !!b._fateEyeTurnResume, resume: !!b._fateEyePhaseResume,
        prep: !!b._fateEyePrepareResume, anims: b.animQueue.filter(e => e.type === "judgement").length,
        logs: (W.state.battleLog || []).map(String).slice(-6) }; });
    ck("S7 同类 BUG 修复：不发动后回合继续推进到出牌阶段，无挂起/续跑闭包残留，判定效果已结算",
      !P1.locked && !P1.prompt && !P1.turnResume && !P1.resume && !P1.prep
      && P1.phase === 4
      && P1.logs.some(x => /鬼牌狂欢判定/.test(x))
      && P1.logs.some(x => /可以出牌/.test(x)), P1);

    // ── D 连续判定逐张弹窗 + 预览态保护 ──
    const J = await p.evaluate(async () => {
      const W = window, st = W.state;
      await W.BattleSetup().create(st, "machine_factory", () => {}, { test: true,
        allyIds: ["emil", "lokar"], enemies: (W.GameData.enemies.machine_factory || [])
          .filter(e => e.type === "normal").slice(0, 3) });
      const b = st.battle;
      b.animQueue = []; st.battleLog = []; b.locked = false; b.judgement = null;
      b.fateEyePrompt = null; b.phase = 4; b._fateEyePendingResumes = [];
      b._fateEyeReplacementUids = []; delete b._chiyoJudgeCtx; delete b._shadowDanceCtx;
      const mk = (n, suit, x = {}) => ({ name: n, suit, type: "tactic",
        uid: "j" + Math.random().toString(36).slice(2), ...x });
      (b.allies || []).concat(b.enemies || []).forEach(u => {
        u.hp = u.maxHp = 5000; u.hand = []; u.statuses = []; u.intent = 9;
        u.skills = u.ref === "emil" ? [{ name: "命运邪眼" }] : [];
        if (u.pileStats) { u.pileStats.deck = []; u.pileStats.discard = []; }
        u.deck = u.pileStats?.deck || []; u.discard = u.pileStats?.discard || []; });
      const M = b.allies.find(u => u.ref === "emil"), S = b.enemies[0];
      M.hand = [mk("改判红", "♥")]; M.pileStats.deck = [mk("我方牌库", "♥")]; M.deck = M.pileStats.deck;
      S.ai = "ruins_shadow_dancer";
      S.pileStats.deck = [mk("影舞红止", "♥"), mk("影舞黑2", "♣"), mk("影舞黑1", "♠")];
      S.deck = S.pileStats.deck;
      W.RuinsElitePrepareSkills.shadowDance(st, S); await W.render?.();
      const first = { prompt: !!b.fateEyePrompt, pending: !!b.judgement?.fateEyePending,
        source: document.querySelector(".judge-source")?.textContent || "",
        anims: b.animQueue.filter(e => e.type === "judgement").length };
      W.EmilFateEye.pick(st, null); await W.render?.();
      const second = { prompt: !!b.fateEyePrompt, pending: !!b.judgement?.fateEyePending,
        source: document.querySelector(".judge-source")?.textContent || "",
        anims: b.animQueue.filter(e => e.type === "judgement").length,
        ctx: !!b._shadowDanceCtx };
      // 真实播放已入队判定动画，验证下一张预览不被覆盖
      const evt = b.animQueue.find(e => e.type === "judgement");
      if (evt) { b.animQueue.splice(b.animQueue.indexOf(evt), 1);
        await W.BattleEffectEventRunner(W.BattleEffectHandlers)
          .runEvent(st, evt, () => W.render?.(), () => W.render?.(), () => true); }
      await W.render?.();
      const afterAnim = { prompt: !!b.fateEyePrompt, pending: !!b.judgement?.fateEyePending,
        source: document.querySelector(".judge-source")?.textContent || "",
        popup: document.querySelectorAll(".judgement-popup").length };
      W.EmilFateEye.cancel(st);
      return { first, second, afterAnim };
    });
    ck("S8 连续判定逐张弹窗：每张都显示技能来源，改判/不发动都能触发下一次弹窗，循环状态不丢",
      J.first.prompt && J.first.pending && /判定来源：技能 · 影舞步/.test(J.first.source)
      && J.first.anims === 0 && J.second.prompt && J.second.pending
      && /判定来源：技能 · 影舞步/.test(J.second.source) && J.second.ctx
      && J.afterAnim.prompt && J.afterAnim.pending && J.afterAnim.popup === 1
      && /判定来源：技能 · 影舞步/.test(J.afterAnim.source), J);

    // ── E 神影手 × 判定挂起组合：询问 → 发动 → 多选 → 逐敌选牌 → 收口 ──
    const H0 = await p.evaluate(async () => {
      const W = window, st = W.state;
      const enemies = (W.GameData.enemies.machine_factory || [])
        .filter(e => e.type === "normal").slice(0, 3);
      await W.BattleSetup().create(st, "machine_factory", () => {}, { test: true,
        allyIds: ["chelsea", "emil"], enemies });
      const b = st.battle;
      b.animQueue = []; b.played = []; st.battleLog = []; b.locked = false;
      b.judgement = null; b.fateEyePrompt = null; b.phase = 1; b.turn = 71;
      b.chelseaPhantomChoice = null; b.chelseaPhantomHand = null;
      delete b._startPhaseToken; delete b._chelseaDrawPhaseToken;
      delete b._fateEyePhaseResume; delete b._fateEyePrepareResume; delete b._fateEyeTurnResume;
      b._fateEyePendingResumes = []; b._fateEyeReplacementUids = [];
      const mk = (n, suit, x = {}) => ({ name: n, suit, type: "tactic",
        uid: "h" + Math.random().toString(36).slice(2), ...x });
      (b.allies || []).concat(b.enemies || []).forEach(u => {
        u.hp = u.maxHp = 5000; u.hand = []; u.statuses = []; u.intent = 9;
        if (u.pileStats) { u.pileStats.deck = []; u.pileStats.discard = []; u.pileStats.consumed = []; }
        u.deck = u.pileStats?.deck || []; u.discard = u.pileStats?.discard || []; });
      const C = b.allies.find(u => u.ref === "chelsea"), E = b.allies.find(u => u.ref === "emil");
      C.hand = [W.BattleStatusCardRegistry.create("stun")];
      const cards = [mk("黑判", "♠"), mk("摸1", "♥"), mk("摸2", "♦"), mk("摸3", "♣"), mk("摸4", "♠")];
      C.pileStats.deck = cards; C.deck = cards;
      E.hand = [mk("改判红", "♥")];
      b.enemies.forEach((u, i) => { u.hand = [mk("敌牌" + i + "a", "♠"), mk("敌牌" + i + "b", "♥")]; });
      b.activeUid = C.uid; b.roundOrder = [C.uid, E.uid, ...b.enemies.map(u => u.uid)];
      await W.BattleSystem.finishDrawPhase(st, C, () => W.render?.());
      await W.render?.();
      return { locked: b.locked, phase: b.phase, prompt: !!b.fateEyePrompt,
        resume: !!b._fateEyePhaseResume, prep: !!b._fateEyePrepareResume,
        popup: document.querySelectorAll(".judgement-popup").length,
        source: document.querySelector(".judge-source")?.textContent || "" };
    });
    ck("S9 神影手 × 状态牌判定：挂起暂停、弹窗显示状态牌来源、登记续跑闭包",
      H0.locked && H0.prompt && H0.resume && H0.prep && H0.popup === 1
      && /判定来源：状态牌 · 眩晕/.test(H0.source), H0);
    await p.locator('[data-fate-eye-skip]').click();
    await sleep(500);
    const H1 = await p.evaluate(() => { const b = window.state.battle;
      return { choice: !!b.chelseaPhantomChoice, locked: b.locked,
        useBtn: document.querySelectorAll("[data-chelsea-phantom-use]").length,
        skipBtn: document.querySelectorAll("[data-chelsea-phantom-skip]").length,
        tip: document.querySelector(".hand-panel .discard-prompt")?.textContent || "" }; });
    ck("S10 不发动后神影手摸牌阶段「发动 / 跳过」询问正常出现",
      H1.choice && H1.locked && H1.useBtn === 1 && H1.skipBtn === 1
      && /怪盗神影手（摸牌阶段）/.test(H1.tip), H1);
    await p.locator('[data-chelsea-phantom-use]').click();
    await sleep(500);
    const uidList = await p.evaluate(() => window.state.battle.enemies.map(u => u.uid));
    for (const uid of uidList.slice(0, 2)) {
      await p.locator(`[data-target="${uid}"]`).first().click(); await sleep(200);
    }
    await p.locator('[data-chelsea-phantom-confirm]').click();
    await sleep(500);
    const H2 = await p.evaluate(() => { const b = window.state.battle, h = b.chelseaPhantomHand;
      return { stage: h?.stage, queue: h?.queue || [], reveal: !!b.handReveal,
        cards: document.querySelectorAll("[data-hand-reveal-pick]").length,
        locked: b.locked, picks: h?.picks }; });
    ck("S11 神影手选 2 名敌人统一发动：队列固化为 2 个不同敌人、逐敌弹牌背展示",
      H2.stage === "pick" && H2.queue.length === 2
      && new Set(H2.queue).size === 2 && H2.reveal && H2.cards === 2
      && H2.locked && H2.picks === 0, H2);
    await p.evaluate(() => window.BattleEffects.whenIdle());
    await p.locator('[data-hand-reveal-pick="1"]').click();
    await p.waitForFunction(() => !!document.querySelector('[data-hand-reveal-pick="1"]'),
      { timeout: 10000 }).catch(() => {});
    await sleep(500);
    await p.evaluate(() => window.BattleEffects.whenIdle());
    await p.locator('[data-hand-reveal-pick="1"]').click();
    const H3 = { clicked: true };
    await p.waitForFunction(() => /共获得2张手牌/.test((window.state.battleLog || []).map(String).join("")),
      { timeout: 15000 }).catch(() => {});
    await p.waitForFunction(() => window.state.battle?.phase === 4,
      { timeout: 15000 }).catch(() => {});
    await sleep(200);
    const H4 = await p.evaluate(() => { const b = window.state.battle;
      return { hand: !!b.chelseaPhantomHand, choice: !!b.chelseaPhantomChoice,
        locked: b.locked, phase: b.phase, picks: b.chelseaPhantomHand?.picks,
        logs: (window.state.battleLog || []).map(String).filter(x => /共获得|各获得其一张|怪盗神影手获得/.test(x)) }; });
    ck("S12 神影手逐敌各取 1 张后自动收口：挂起清空、解锁、进入出牌阶段",
      !H4.hand && !H4.choice && !H4.locked && H4.phase >= 4
      && H4.logs.some(x => /共获得2张手牌/.test(x)), { H3, H4 });

    const bad = errors.filter(e => !/favicon|404 \(Not Found\)|net::ERR_FILE_NOT_FOUND/.test(e));
    ck("S13 全链零 JS 错误", bad.length === 0, bad.slice(0, 5));
  } catch (e) { console.log("FATAL " + String(e.stack || e).slice(0, 1000)); fail += 1; }
  finally { await br.close(); }
  console.log(`\n710 判定来源 / 全库判定类技能同类 BUG / 神影手实机  ${pass} 通过 / ${fail} 失败`);
  process.exitCode = fail ? 1 : 0;
})();
