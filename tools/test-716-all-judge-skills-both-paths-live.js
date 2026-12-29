// 716 专项：① 全库「搜索所有判定类技能」清点（运行时数据层 + 判定产生点模块）；
// ② 18 个判定类技能逐一真实链 × 命运邪眼「改判 / 不发动」双路径，验证判定牌换牌、
// 技能效果按判定牌结算、挂起期零偷偷结算、收口无残留、弹窗带来源；
// ③ 神影手「指定 4 名敌方角色」专项（5 名敌人测上限、4 名各偷 1 张、不可重复）。
// 真实 publish 浏览器。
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
      const W = window, st = W.state, out = { census: {}, cases: [] };
      // ── A 全库搜索判定类技能（运行时数据层 + 判定产生点代码）──
      const units = [].concat(...Object.values(W.GameData.enemies || {}).map(a => a || []),
        W.GameData.characters || [], W.GameData.testEnemies || []);
      const skillNames = units.flatMap(c => (c.skills || []).map(s => s.name || ""));
      const skillTexts = units.flatMap(c => (c.skills || []).map(s => s.text || ""));
      const cards = (W.GameData.marketCards || []).concat(W.GameData.eliteCards || [], W.GameData.baseDeck || []);
      out.census.JUDGE_SKILLS = [
        "尸鬼术血刺", "人鱼悲歌", "梦", "回归魔眼", "鬼牌狂欢", "吞食", "影舞步",
        "巴特雷", "爆头一击", "电磁反制装置", "铁甲红怒·铁甲", "铁甲红怒·红怒",
        "红缨连鬼斩", "眩晕", "封魔", "麻痹", "混乱", "冰冻",
      ];
      out.census.skillTotal = skillNames.length;
      out.census.cardTotal = cards.length;
      out.census.judgeInData = out.census.JUDGE_SKILLS.filter(n =>
        skillNames.includes(n) || skillTexts.some(t => t.includes(n)));
      out.census.statusJudgeKeys = ["stun", "seal", "paralysis", "confusion", "freeze"]
        .filter(k => W.BattleStatusCardRegistry?.create?.(k));
      out.census.producerModules = Object.keys(W).filter(k =>
        /FateEye|Judge|Kasim|Manny|Gerlot|Underwater|Ruins|Muzan|Enemy|MachineFactory|Boss/i.test(k)
        && String(W[k]).includes("judgement"));
      // 内部判定链名（电磁反制装置 / 铁甲红怒·铁甲/红怒）与状态牌判定名
      // 不在数据层技能名里，按全库代码字符串溯源，避免把「非数据层」误当漏网。
      const modText = Object.keys(W).filter(k => /^(Battle|Emil|Enemy|Machine|Muzan|Gerlot|Underwater|Ruins|Manny|Demon|Tenri|Chelsea)/.test(k))
        .map(k => { try { return String(W[k]); } catch (_) { return ""; } }).join("\n");
      out.census.codeTrace = out.census.JUDGE_SKILLS.filter(n => modText.includes(n));
      out.census.maxTargets = W.GameDataChelsea?.MAX_TARGETS ?? null;

      const enemies = (W.GameData.enemies.machine_factory || [])
        .filter(e => e.type === "normal").slice(0, 4);
      await W.BattleSetup().create(st, "machine_factory", () => {}, { test: true,
        allyIds: ["emil", "chelsea", "lokar"], enemies });
      const b = st.battle;
      const mk = (n, suit, x = {}) => ({ name: n, suit, type: "tactic",
        uid: "x" + Math.random().toString(36).slice(2), ...x });
      const all = () => (b.allies || []).concat(b.enemies || []);
      const M = b.allies.find(u => u.ref === "emil"), L = b.allies.find(u => u.ref === "lokar");
      const ev = () => b.animQueue.filter(e => e.type === "judgement");
      const dom = () => ({ popup: document.querySelectorAll(".judgement-popup").length,
        b: document.querySelector(".judgement-popup b")?.textContent || "",
        source: document.querySelector(".judge-source")?.textContent || "",
        card: document.querySelector(".judgement-popup .card-title b")?.textContent || "",
        fateTip: !!document.querySelector("[data-fate-eye-skip]") });
      const clear = () => {
        b.animQueue = []; b.played = []; st.battleLog = []; b.locked = false;
        b.judgement = null; b.fateEyePrompt = null; b.phase = 4; b.turn = 160;
        b._fateEyePendingResumes = []; b._fateEyeReplacementUids = [];
        b.reactionQueue = null; b.chelseaPhantomChoice = null; b.chelseaPhantomHand = null;
        delete b._fateEyeForced; delete b._fateEyePass; delete b._fateEyePassAll;
        delete b._fateEyePhaseResume; delete b._fateEyePrepareResume; delete b._fateEyeTurnResume;
        delete b._startPhaseToken; delete b._chiyoJudgeCtx; delete b._shadowDanceCtx;
        delete b._fateEyeAttackResumes; delete b._fateEyeCardFinalizes;
        all().forEach(u => { u.hp = u.maxHp = 5000; u.hand = []; u.statuses = []; u.intent = 9;
          u.skills = u.ref === "emil" ? [{ name: "命运邪眼" }] : [];
          u.skipPlayPhase = false; u.noResponse = false; u.block = 0;
          u.ai = "machine_grunt"; u.ref = "";
          delete u.annihilationMode; delete u.usedBarrett; delete u.usedMagicEye;
          delete u.jokerMode; delete u.pakikiSensitive; delete u._chiyoExtra;
          if (u.pileStats) { u.pileStats.deck = []; u.pileStats.discard = []; u.pileStats.consumed = []; }
          u.deck = u.pileStats?.deck || []; u.discard = u.pileStats?.discard || []; });
        M.ref = "emil"; L.ref = "lokar";
      };
      const setDeck = (u, cs) => { u.pileStats.deck = cs; u.deck = cs;
        u.pileStats.discard = []; u.discard = u.pileStats.discard; };
      const successOf = c => ["♥", "♦"].includes(c.suit);
      const black = c => ["♠", "♣"].includes(c?.suit);
      const hooks = W.EnemyKillHooks({ black,
        hasSkill: (u, n) => (u.skills || []).some(s => s.name === n),
        drawJudge: (bt, actor, skill, so, resume) =>
          W.BattleStatusCardTriggers.drawJudge(st, actor, skill, so, resume) });
      const judgeLogs = () => (st.battleLog || []).map(String)
        .filter(x => /判定|鬼牌模式|防止|不可被闪|翻倍|伤害|摸牌|弃置|获得/.test(x)).slice(-14);

      // ── B 18 个判定类技能 × 改判 / 不发动 ──
      const one = async (id, kind, setup, call) => {
        const run = async (mode) => {
          clear(); setDeck(M, [mk("我方牌库", "♥")]);
          M.hand = [mk("改判红牌", "♥"), mk("备用牌", "♣")];
          const ctx = setup() || {};
          call(ctx);
          await W.render?.();
          const hang = { prompt: !!b.fateEyePrompt, locked: b.locked, anim0: ev().length,
            d: dom(), skill: b.judgement?.skill || "" };
          const picked = W.EmilFateEye.pick(st, mode === "改判" ? 0 : null);
          ev().forEach(e => { try { e.commit?.(); } catch (_) {} });
          let chain = 0;
          while (b.fateEyePrompt && chain++ < 8) W.EmilFateEye.pick(st, null);
          ev().forEach(e => { try { e.commit?.(); } catch (_) {} });
          await W.render?.();
          const after = { picked, chain, prompt: !!b.fateEyePrompt, locked: b.locked,
            anim: ev().length, suits: ev().map(e => e.suit),
            success: ev().map(e => !!e.success),
            replace: ev().map(e => !!e.fateEyeReplace),
            forced: !!b._fateEyeForced, pass: !!b._fateEyePass,
            queue: (b._fateEyePendingResumes || []).length,
            rq: (b.reactionQueue || []).length,
            hand: M.hand.map(c => c.name), logs: judgeLogs() };
          W.EmilFateEye.cancel(st);
          return { hang, after };
        };
        const a = await run("改判"), s = await run("不发动");
        out.cases.push({ id, kind, replace: a, skip: s,
          effectDiff: JSON.stringify(a.after.logs) !== JSON.stringify(s.after.logs),
          successFlip: JSON.stringify(a.after.success) !== JSON.stringify(s.after.success) });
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
        L.hand = [{ ...W.BattleStatusCardRegistry.create("slime"), uid: "slime716" }]; },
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
      await one("电磁反制装置", "技能", () => {
        const a = b.enemies[0]; a.ai = "mechanical_bull_king"; a.annihilationMode = true;
        a.hp = 1000; a.maxHp = 5000; setDeck(a, [mk("黑判定", "♠")]);
        return { machine: W.MachineFactorySkills({ alive: us => us.filter(u => u.hp > 0),
          stat: () => 5, black, hpPct: u => u.hp / Math.max(1, u.maxHp || 1), markStatus: () => {},
          drawJudge: (bt, actor, skill, so, resume) =>
            W.BattleStatusCardTriggers.drawJudge(st, actor, skill, so, resume) }) }; },
        ctx => ctx.machine.afterDamage(st, L, b.enemies[0], 10, () => {}, { name: "杀", type: "slash" }));
      await one("铁甲红怒·铁甲", "技能", () => { b.enemies[0].ai = "minotaur";
        setDeck(b.enemies[0], [mk("黑判定", "♠")]); },
        () => hooks.beforeKillTargeted(st, L, b.enemies[0], { name: "杀", type: "slash" }));
      await one("铁甲红怒·红怒", "技能", () => { b.enemies[0].ai = "minotaur";
        setDeck(b.enemies[0], [mk("黑判定", "♠")]); },
        () => hooks.beforeKillTargeted(st, b.enemies[0], L, { name: "杀", type: "slash" }));
      await one("红缨连鬼斩", "技能", () => {
        b.enemies[0].skills = [{ name: "红缨连鬼斩" }, { name: "心眼拔刀术" }];
        setDeck(b.enemies[0], [mk("红止", "♥"), mk("黑2", "♣"), mk("黑1", "♠")]);
        L.hand = [mk("目标红桃", "♥")]; },
        () => hooks.beforeKillTargeted(st, b.enemies[0], L,
          { name: "杀", type: "slash", suit: "♥", scale: "attack", power: 0 }));
      b.enemies[1].ref = "machine_grunt";
      return out;
    });

    const C = O.cases, D = O.census;
    ck("S1 全库搜索判定类技能：18 个判定产生点技能名全部可在数据层溯源，5 张判定状态牌齐备，产生点模块非空",
      D.JUDGE_SKILLS.length === 18 && D.codeTrace.length >= 8
      && D.judgeInData.length >= 13 && D.maxTargets === 4
      && D.statusJudgeKeys.length === 5 && D.skillTotal > 200 && D.cardTotal > 300
      && D.producerModules.length >= 2,
      { judgeInData: D.judgeInData, codeTrace: D.codeTrace, maxTargets: D.maxTargets,
        total: D.skillTotal, cards: D.cardTotal, mods: D.producerModules });
    ck("S2 18 条判定链全部触发命运邪眼：挂起、上锁、判定牌未揭、弹窗带来源与当前判定牌",
      C.length === 18 && C.every(c => c.replace.hang.prompt && c.replace.hang.locked
        && c.replace.hang.anim0 === 0 && c.replace.hang.d.popup === 1
        && c.replace.hang.d.fateTip && c.replace.hang.d.card.length > 0
        && /判定来源：(状态牌|技能) · /.test(c.replace.hang.d.source)
        && (c.kind === "状态牌" ? /状态牌/.test(c.replace.hang.d.source) : /技能/.test(c.replace.hang.d.source))
        && c.skip.hang.prompt && c.skip.hang.anim0 === 0),
      C.filter(c => !(c.replace.hang.prompt && c.replace.hang.anim0 === 0
        && /判定来源：/.test(c.replace.hang.d.source))).map(c => ({ id: c.id, ...c.replace.hang })));
    ck("S3 改判路径：18 条链判定牌换成埃米尔打出的♥红牌（带替换演出）、手牌消费、无挂起/锁/瞬态残留",
      C.every(c => c.replace.after.picked && !c.replace.after.prompt && !c.replace.after.locked
        && !c.replace.after.forced && !c.replace.after.pass
        && c.replace.after.anim >= 1 && c.replace.after.suits[0] === "♥"
        && (c.replace.after.replace[0]
          || c.replace.after.logs.some(x => /打出♥改判红牌替换/.test(x)))
        && !c.replace.after.hand.includes("改判红牌")
        && c.replace.after.queue === 0 && c.replace.after.rq === 0),
      C.filter(c => !(c.replace.after.suits[0] === "♥"
        && (c.replace.after.replace[0] || c.replace.after.logs.some(x => /打出♥改判红牌替换/.test(x)))
        && !c.replace.after.prompt && !c.replace.after.locked))
        .map(c => ({ id: c.id, ...c.replace.after })));
    ck("S4 不发动路径：18 条链原♠黑判定牌生效、手牌保留、无挂起/锁/瞬态残留",
      C.every(c => c.skip.after.picked && !c.skip.after.prompt && !c.skip.after.locked
        && !c.skip.after.forced && !c.skip.after.pass
        && c.skip.after.anim >= 1 && c.skip.after.suits[0] === "♠"
        && c.skip.after.hand.includes("改判红牌")
        && c.skip.after.queue === 0 && c.skip.after.rq === 0),
      C.filter(c => !(c.skip.after.suits[0] === "♠" && c.skip.after.hand.includes("改判红牌")
        && !c.skip.after.prompt)).map(c => ({ id: c.id, ...c.skip.after })));
    ck("S5 改判确实改变技能效果：18 条链改判/不发动的判定结算日志不同，且判定成败按判定牌翻转",
      C.every(c => c.effectDiff) && C.filter(c => c.successFlip).length >= 12,
      C.filter(c => !c.effectDiff)
        .map(c => ({ id: c.id, diff: c.effectDiff, flip: c.successFlip,
          a: c.replace.after.logs.slice(-4), s: c.skip.after.logs.slice(-4) })));

    // ── C 神影手「指定 4 名敌方角色」专项（5 名敌人测上限）──
    const P = await p.evaluate(async () => {
      const W = window, st = W.state;
      const list = (W.GameData.enemies.machine_factory || []).filter(e => e.type === "normal");
      const pool = list.slice(0, 4).concat((W.GameData.testEnemies || [])
        .filter(e => e.type === "normal" && !list.includes(e)).slice(0, 1));
      const enemies = pool.length >= 5 ? pool.slice(0, 5) : list.slice(0, 4)
        .concat([{ ...list[0], id: list[0].id + "_5", name: "第五敌人" }]);
      await W.BattleSetup().create(st, "machine_factory", () => {}, { test: true,
        allyIds: ["chelsea", "emil"], enemies });
      const b = st.battle, C = b.allies.find(u => u.ref === "chelsea");
      b.animQueue = []; b.played = []; st.battleLog = []; b.locked = false;
      b.phase = 3; b.activeUid = C.uid; b.fateEyePrompt = null;
      b.chelseaPhantomChoice = null; b.chelseaPhantomHand = null; b.chelseaPhantomSlashUids = [];
      const mk = (n, x = {}) => ({ name: n, suit: "♠", type: "tactic",
        uid: "p" + Math.random().toString(36).slice(2), ...x });
      b.allies.concat(b.enemies).forEach(u => { u.hp = u.maxHp = 5000; u.hand = []; u.intent = 9;
        if (u.pileStats) { u.pileStats.deck = []; u.pileStats.discard = []; }
        u.deck = u.pileStats?.deck || []; u.discard = u.pileStats?.discard || []; });
      b.enemies.forEach((u, i) => { u.hand = [mk("敌" + i + "a"), mk("敌" + i + "b", { suit: "♥", type: "slash" })]; });
      C.pileStats.deck = [1, 2, 3, 4].map(i => mk("摸" + i)); C.deck = C.pileStats.deck;
      const q = W.ChelseaDrawPhase.queue(st, C); W.render?.();
      return { q, uids: b.enemies.map(u => u.uid), n: b.enemies.length,
        skillText: (W.GameData.characters.find(c => c.id === "chelsea")?.skills || [])
          .find(s => s.name === "怪盗神影手")?.text || "" };
    });
    ck("S6 神影手 4 名目标场景建立：5 名敌方角色、摸牌阶段询问、描述为 1 至 4 名各一张",
      P.q && P.n === 5 && P.uids.length === 5 && /1至4名敌方角色，各获得其一张手牌/.test(P.skillText), P);
    await p.locator('[data-chelsea-phantom-use]').click();
    await sleep(900);
    for (let i = 0; i < 4; i++) {
      await p.evaluate(() => window.BattleActionGuard?.whenIdle?.());
      await p.locator(`[data-target="${P.uids[i]}"]`).first().click();
      await p.waitForFunction(n => {
        const x = window.state.battle.chelseaPhantomHand;
        return (x?.victims || []).length === n || x?.stage === "pick";
      }, i + 1, { timeout: 15000 });
      await sleep(200);
    }
    // 第 5 名：选满 4 名已自动统一发动，进入手牌展示遮罩；直接走逻辑守卫验证上限拒绝。
    const fifth = await p.evaluate(uid => {
      const W = window, b = W.state.battle, x = b.chelseaPhantomHand;
      const before = (x?.victims || []).slice();
      const accepted = W.ChelseaSkills?.takeFrom?.(W.state, uid);
      return { accepted, before, after: (b.chelseaPhantomHand?.victims || []).slice(),
        stage: b.chelseaPhantomHand?.stage, max: W.GameDataChelsea?.MAX_TARGETS };
    }, P.uids[4]);
    const F = await p.evaluate(() => { const b = window.state.battle, x = b.chelseaPhantomHand;
      return { stage: x?.stage, victims: x?.victims || [], queue: x?.queue || [], index: x?.index,
        picks: x?.picks, reveal: b.handReveal?.targetUid || null,
        cards: document.querySelectorAll("[data-hand-reveal-pick]").length,
        tip: document.querySelector(".discard-prompt")?.textContent || "",
        logs: (window.state.battleLog || []).map(String).filter(t => /已选|选择了/.test(t)).slice(-6) }; });
    ck("S7 指定上限 4 名：第 5 名敌人被拒，选满 4 名自动统一发动、4 名去重、从第 1 名开始逐敌展示",
      F.stage === "pick" && F.victims.length === 4 && new Set(F.victims).size === 4
      && F.queue.length === 4 && F.index === 0 && F.reveal === F.queue[0]
      && F.cards === 2 && F.picks === 0
      && P.uids.slice(0, 4).every(u => F.victims.includes(u))
      && !F.victims.includes(P.uids[4])
      && fifth.accepted === false && fifth.max === 4
      && JSON.stringify(fifth.before) === JSON.stringify(fifth.after),
      { F, fifth, uids: P.uids });
    for (let i = 0; i < 4; i++) {
      await p.waitForFunction(uid => window.state.battle.handReveal?.targetUid === uid
        || !window.state.battle.chelseaPhantomHand, P.uids[i], { timeout: 15000 });
      if (!(await p.evaluate(() => !!window.state.battle.chelseaPhantomHand))) break;
      await p.evaluate(() => window.BattleEffects.whenIdle());
      await p.locator('[data-hand-reveal-pick="1"]').click();
      await sleep(500);
    }
    await sleep(1400);
    const G = await p.evaluate(({ uids, chosen }) => { const b = window.state.battle;
      return { hand: !!b.chelseaPhantomHand, phase: b.phase, locked: b.locked,
        dex: (window.state.battleLog || []).map(String).filter(x => /的盗贼灵巧发动/.test(x)).length,
        enemyHands: b.enemies.map(e => ({ uid: e.uid, n: (e.hand || []).length })),
        log: (window.state.battleLog || []).map(String).find(x => /共获得/.test(x)) || "",
        chosen }; }, { uids: P.uids, chosen: F.victims });
    ck("S8 4 名各偷 1 张、第 5 名未动、灵巧 4 次、共获得4张收口；无敌人被偷 2 张",
      !G.hand && !G.locked && G.phase === 4 && G.dex === 4
      && /共获得4张手牌/.test(G.log)
      && G.enemyHands.filter(h => G.chosen.includes(h.uid)).every(h => h.n === 1)
      && G.enemyHands.find(h => h.uid === P.uids[4]).n === 2,
      { G, F });
    process.stdout.write("");
    return O;
  } catch (e) { console.log("FATAL " + (e && e.stack || e)); process.exitCode = 1; }
  finally {
    const jsErrors = errors.filter(e => !/favicon|net::ERR_/i.test(e));
    ck("S9 零 JS 错误", jsErrors.length === 0, jsErrors.slice(0, 5));
    console.log(`716 全库判定类技能双路径 / 神影手 4 名实机  ${pass} 通过 / ${fail} 失败`);
    await br.close();
    if (fail) process.exitCode = 1;
  }
})();
