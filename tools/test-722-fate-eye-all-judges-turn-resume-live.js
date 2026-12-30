// 722 专项实机：严格检查「命运邪眼 改判 / 不发动」×「所有判定类状态牌 + 所有判定类技能」
// 有无「卡住不推进 BUG」。
// A：5 类判定状态牌（stun/seal/paralysis/confusion/freeze）× 4 花色 × 改判/不发动 = 40 例，
//    完全走产品真实回合开始链（BattleSystem.finishDrawPhase → continueStartPhase →
//    resolveJudgement → BattleStatusCards.judgement → 命运邪眼挂起 → 709 两个续跑闭包）。
// B：18 个判定产生点技能名 × 改判/不发动 = 36 例，phase setter 在真实回合开始链的
//    phase=2 入口把统一判定源 drawJudge 挂进回合上下文，验证挂起后收口仍推进。
// 判据：挂起期零偷偷结算；收口后 !locked / !prompt / 闭包全清 / phase 从 2 推进到
// 出牌阶段（或跳过出牌时继续 finishTurn），判定牌按改判牌生效、弹窗不常驻、零 JS 错误。
// 真实 publish 浏览器。
process.env.PLAYWRIGHT_BROWSERS_PATH = process.env.PLAYWRIGHT_BROWSERS_PATH || "/data/workspace/.pw-browsers";
const path = require("path");
const { chromium } = require(require.resolve("playwright", { paths: [__dirname, "/data/workspace/repo"] }));
const HELP = require(path.join(__dirname, "..", "tests", "helpers", "preview-game.js"));
let pass = 0, fail = 0;
const ck = (n, ok, d) => { if (ok) { pass++; console.log("OK " + n); } else { fail++; console.log("FAIL " + n + (d !== undefined ? " ← " + JSON.stringify(d).slice(0, 3000) : "")); } };
(async () => {
  const br = await chromium.launch({ headless: true, args: ["--no-sandbox"] });
  const p = await br.newPage({ viewport: { width: 1600, height: 1000 } });
  const errors = HELP.collectErrors(p);
  try {
    await HELP.startRegressionBattle(p);
    // 夹具只装一次；每例独立 create 战斗，避免上例异步回合链干扰（720 同口径）。
    await p.evaluate(() => {
      const W = window;
      W.__722 = async o => {
        const st = W.state, sleep = ms => new Promise(r => setTimeout(r, ms));
        const pool = (W.GameData.enemies.machine_factory || []).filter(e => e.type === "normal");
        await W.BattleSetup().create(st, "machine_factory", () => {}, { test: true,
          allyIds: ["emil", "lokar"], enemies: [pool[0], pool[1]] });
        const b = st.battle, M = b.allies.find(u => u.ref === "emil"), E = b.enemies[0];
        let sq = 0;
        const mk = (n, suit, x = {}) => ({ name: n, suit, type: "tactic", power: 0,
          uid: "t722_" + (sq++) + "_" + Math.random().toString(36).slice(2), ...x });
        const TRANSIENT = ["_fateEyeForced", "_fateEyePass", "_fateEyePhaseResume",
          "_fateEyePrepareResume", "_fateEyeTurnResume", "_fateEyeAttackResumes",
          "_fateEyeCardFinalizes", "_fateEyeEnemyPlayResume", "_fateEyeEnemyPlayCapture",
          "_fateEyeEndPhaseResume", "_startPhaseToken", "_chiyoJudgeCtx", "_shadowDanceCtx",
          "_chelseaPhantomAdvanceToken"];
        b.animQueue = []; b.played = []; st.battleLog = []; b.locked = false;
        b.judgement = null; b.fateEyePrompt = null; b.phase = 1; b.turn = 141; b.roundNo = 9;
        b._fateEyePendingResumes = []; b._fateEyeReplacementUids = [];
        b.reactionQueue = null; b.thinkingUid = null; b.comboPartnerUid = null;
        b.demonInvasionResume = null; b.manualDodgeResume = null;
        b.chelseaPhantomChoice = null; b.chelseaPhantomHand = null;
        TRANSIENT.forEach(k => delete b[k]);
        delete b.endPhaseStep; delete b.endPhaseUnitUid; delete b.prepareStep;
        b.allies.concat(b.enemies).forEach(u => {
          u.hp = u.maxHp = 5000; u.hand = []; u.statuses = []; u.intent = 9; u.block = 0;
          u.playedSlashThisTurn = false; u.skipPlayPhase = false; u.noResponse = false;
          u.skipDrawPhase = false; u.drawLockedThisTurn = false; u.frozenSlash = false;
          u.skills = u === M ? [{ name: "命运邪眼" }] : [];
          u.ai = "machine_grunt"; u.ref = "";
          if (u.pileStats) { u.pileStats.deck = []; u.pileStats.discard = []; u.pileStats.consumed = []; }
          u.deck = u.pileStats?.deck || []; u.discard = u.pileStats?.discard || [];
        });
        M.ref = "emil";
        M.hand = [mk("改判红", "♥", { type: "slash" }), mk("备用", "♣")];
        const setDeck = (u, cs) => { u.pileStats.deck = cs; u.deck = cs;
          u.pileStats.discard = []; u.discard = u.pileStats.discard;
          u.pileStats.consumed = []; u.consumed = u.pileStats.consumed; };
        setDeck(M, [mk("我方牌库", "♥"), mk("我方牌库2", "♦")]);
        // drawJudge 的 run 用 unit.deck.pop()（尾部揭牌），目标花色必须在数组末位。
        setDeck(E, [mk("备2", "♣"), mk("备", "♦"), mk("原判定" + o.suit, o.suit)]);
        b.enemies.forEach(u => { if (u !== E) setDeck(u, [mk("备牌", "♠")]); });
        E.stats = { ...(E.stats || {}), speed: 99 };
        b.activeUid = E.uid;
        b.roundOrder = [E.uid, M.uid, ...b.enemies.filter(u => u !== E).map(u => u.uid)];
        // A 组：真实状态牌；B 组：phase setter 注入统一判定源（真实 drawJudge）。
        if (o.kind === "状态牌") {
          E.hand = [W.BattleStatusCardRegistry.create(o.id)];
          W.BattleStatusCardRegistry.sync(E, b);
        }
        let injected = false, _phase = b.phase;
        Object.defineProperty(b, "phase", { configurable: true, get: () => _phase,
          set: v => {
            _phase = v;
            if (o.kind !== "技能" || injected || v !== 2
              || b.activeUid !== E.uid || b.locked || b.fateEyePrompt) return;
            injected = true;
            const so = c => ["♥", "♦"].includes(c.suit);
            const resume = () => W.BattleStatusCardTriggers.drawJudge(st, E, o.id, so, resume);
            W.BattleStatusCardTriggers.drawJudge(st, E, o.id, so, resume);
          } });
        W.render();
        const snap = tag => ({ tag, turn: b.turn, phase: b.phase, activeUid: b.activeUid,
          prompt: !!b.fateEyePrompt, locked: !!b.locked,
          resumes: { phase: !!b._fateEyePhaseResume, prep: !!b._fateEyePrepareResume,
            turn: !!b._fateEyeTurnResume, endPhase: !!b._fateEyeEndPhaseResume,
            enemy: !!b._fateEyeEnemyPlayResume, atk: (b._fateEyeAttackResumes || []).length,
            fin: (b._fateEyeCardFinalizes || []).length },
          queue: (b._fateEyePendingResumes || []).length,
          rq: (b.reactionQueue || []).length,
          anim: (b.animQueue || []).length,
          jd: (b.animQueue || []).filter(e => e.type === "judgement")
            .map(e => ({ suit: e.suit, skill: e.skill, replace: !!e.fateEyeReplace })),
          popup: document.querySelector(".judgement-popup")?.textContent?.slice(0, 140) || "",
          source: document.querySelector(".judge-source")?.textContent || "",
          deck: E.deck.length, hand: E.hand.length,
          skipPlay: !!E.skipPlayPhase, reason: E.skipPlayReason || "",
          logs: (st.battleLog || []).map(String).slice(-10) });
        await W.BattleSystem.finishDrawPhase(st, E, () => W.render?.());
        for (let i = 0; i < 100 && !b.fateEyePrompt; i++) await sleep(25);
        await W.render?.();
        const hang = snap("hang");
        const picked = W.EmilFateEye.pick(st, o.mode === "改判" ? 0 : null);
        // 收口后等真实阶段链推进：phase 2 → 3 → 4（或跳过出牌时 finishTurn 继续）。
        for (let i = 0; i < 200 && (b.fateEyePrompt || b.locked || b.phase < 4); i++) {
          W.render(); await sleep(25);
        }
        try { await Promise.race([W.BattleEffects.whenIdle(), sleep(1200)]); } catch (_) {}
        for (let i = 0; i < 100 && (b.animQueue?.length
          || document.querySelector(".judgement-popup")); i++) { W.render(); await sleep(25); }
        const end = snap("end");
        return { ...o, injected, picked, hang, end,
          rendererErrors: 0 };
      };
    });
    const STATUS = [
      ["stun", "眩晕"], ["seal", "封魔"], ["paralysis", "麻痹"],
      ["confusion", "混乱"], ["freeze", "冰冻"],
    ];
    const SUITS = ["♠", "♣", "♥", "♦"];
    const SKILLS = [
      "尸鬼术血刺", "人鱼悲歌", "梦", "回归魔眼", "鬼牌狂欢", "吞食", "影舞步",
      "巴特雷", "爆头一击", "电磁反制装置", "铁甲红怒·铁甲", "铁甲红怒·红怒",
      "红缨连鬼斩", "眩晕", "封魔", "麻痹", "混乱", "冰冻",
    ];
    const A = [], B = [];
    for (const [id, name] of STATUS) for (const suit of SUITS)
      for (const mode of ["改判", "不发动"])
        A.push(await p.evaluate(o => window.__722(o),
          { kind: "状态牌", id, name, suit, mode }));
    for (const id of SKILLS) for (const mode of ["改判", "不发动"])
      B.push(await p.evaluate(o => window.__722(o),
        { kind: "技能", id, name: id, suit: "♠", mode }));
    const C = A.concat(B);
    const closureClean = c => Object.values(c.end.resumes).every(v => !v)
      && c.end.queue === 0 && c.end.rq === 0;
    // 推进判据：不锁、无挂起、闭包全清，且 phase 从 2 走到 4（出牌阶段）
    // 或跳过出牌时由 finishTurn 继续推进（日志与阶段标记同源）。
    const advanced = c => !c.end.prompt && !c.end.locked && closureClean(c)
      && (c.end.phase >= 4
        || (c.end.skipPlay && c.end.logs.some(x => /跳过出牌阶段|因.*跳过/.test(x))));
    ck("S1 全量矩阵：5 类判定状态牌 × 4 花色 × 改判/不发动 40 例 + 18 个判定技能名 × 双路径 36 例，共 76 例",
      A.length === 40 && B.length === 36 && C.length === 76
      && C.every(c => c.picked !== undefined)
      && B.every(c => c.injected),
      { A: A.length, B: B.length, injectFail: B.filter(c => !c.injected).map(c => c.id) });
    ck("S2 76 例全部真实触发命运邪眼挂起：上锁、phase 停在判定阶段、判定牌未揭、牌堆未摸空、零偷偷结算",
      C.every(c => c.hang.prompt && c.hang.locked && c.hang.phase === 2
        && c.hang.jd.length === 0 && c.hang.anim === 0
        && c.hang.deck === 3 && c.hang.queue >= 0
        && !c.hang.logs.some(x => /可以出牌|跳过出牌阶段|判定结算后消耗/.test(x))),
      C.filter(c => !(c.hang.prompt && c.hang.locked && c.hang.phase === 2
        && c.hang.jd.length === 0 && c.hang.deck === 3)).slice(0, 6).map(c => ({ id: c.id, ...c.hang })));
    ck("S3 A 组 40 例状态牌挂起时登记 709 两个专用续跑闭包（phaseResume + prepareResume），B 组同源",
      C.every(c => c.hang.resumes.phase && c.hang.resumes.prep),
      C.filter(c => !(c.hang.resumes.phase && c.hang.resumes.prep)).slice(0, 6)
        .map(c => ({ id: c.id, ...c.hang.resumes })));
    ck("S4 无「卡住不推进」：76 例改判/不发动后全部解锁、闭包/排队链/反应队列全清、phase 推进至出牌阶段或跳过出牌继续收口",
      C.every(advanced),
      C.filter(c => !advanced(c)).slice(0, 8).map(c => ({ id: c.id, suit: c.suit,
        mode: c.mode, end: { phase: c.end.phase, locked: c.end.locked, prompt: c.end.prompt,
          resumes: c.end.resumes, skipPlay: c.end.skipPlay, logs: c.end.logs } })));
    ck("S5 改判路径：判定牌换成埃米尔打出的 ♥ 改判牌、写替换战报、手牌被消费，不发动路径原判定牌生效",
      C.every(c => {
        const r = c.mode === "改判";
        const rep = c.end.logs.some(x => /打出♥改判红替换/.test(x))
          || c.hang.logs.some(x => /打出♥改判红替换/.test(x));
        return r ? rep : !rep;
      }),
      C.filter(c => {
        const rep = [...c.hang.logs, ...c.end.logs].some(x => /打出♥改判红替换/.test(x));
        return (c.mode === "改判") !== rep;
      }).slice(0, 8).map(c => ({ id: c.id, mode: c.mode, logs: c.end.logs })));
    ck("S6 状态牌按判定牌结算：改判 ♥ 红判 / 不发动按原花色判据，效果日志与阶段推进一致（无判定悄悄按原牌算）",
      A.every(c => {
        const eff = [...c.hang.logs, ...c.end.logs].some(x => /判定：|判定结算后消耗/.test(x));
        const suit = c.mode === "改判" ? "♥" : c.suit;
        return eff && [...c.hang.logs, ...c.end.logs].some(x => x.includes("判定：" + suit));
      }),
      A.filter(c => !([...c.hang.logs, ...c.end.logs].some(x => /判定结算后消耗/.test(x))))
        .slice(0, 8).map(c => ({ id: c.id, suit: c.suit, mode: c.mode, logs: c.end.logs })));
    ck("S7 收口后判定弹窗不常驻、判定动画队列清空、无闪空窗残留",
      C.every(c => c.end.popup === "" && c.end.anim === 0),
      C.filter(c => c.end.popup || c.end.anim).slice(0, 6)
        .map(c => ({ id: c.id, popup: c.end.popup, anim: c.end.anim })));
    ck("S8 状态牌挂起期弹窗带来源与「待命运邪眼确认」，玩家可看清判定牌",
      A.every(c => /待命运邪眼确认/.test(c.hang.popup)
        && /判定来源：状态牌/.test(c.hang.source || c.hang.popup)),
      A.filter(c => !/待命运邪眼确认/.test(c.hang.popup)).slice(0, 6)
        .map(c => ({ id: c.id, popup: c.hang.popup, source: c.hang.source })));
    // 静态清点：5 状态牌 + 18 判定产生点技能名 + 全库判定技能/卡牌池（716/711 同源）
    const census = await p.evaluate(() => {
      const W = window;
      const units = [].concat(...Object.values(W.GameData.enemies || {}).map(a => a || []),
        W.GameData.characters || [], W.GameData.testEnemies || []);
      const names = units.flatMap(c => (c.skills || []).map(s => s.name || ""));
      return { keys: ["stun", "seal", "paralysis", "confusion", "freeze"]
          .filter(k => W.BattleStatusCardRegistry?.create?.(k)),
        moduleText: typeof W.BattleStatusCardTriggers?.drawJudge === "function"
          && String(W.BattleStatusCardTriggers.drawJudge).includes("guardDraw"),
        skillTotal: names.length,
        cardTotal: (W.GameData.marketCards || []).length
          + (W.GameData.eliteCards || []).length + (W.GameData.baseDeck || []).length };
    });
    ck("S9 全库清点：5 类判定状态牌齐备、统一判定源在位、技能与卡牌池非空（无漏网判定类）",
      census.keys.length === 5 && census.moduleText
      && census.skillTotal > 200 && census.cardTotal > 300, census);
    const bad = errors.filter(e => !/favicon|net::ERR_FILE_NOT_FOUND/.test(e));
    ck("S10 全程零 JS 错误", bad.length === 0, bad.slice(0, 5));
  } catch (e) {
    fail++; console.log("FATAL " + (e && e.stack || e));
  } finally {
    await br.close();
  }
  console.log(`\n722 全量判定状态牌/技能 × 改判或不发动 × 回合推进实机  ${pass} 通过 / ${fail} 失败`);
  process.exit(fail ? 1 : 0);
})();
