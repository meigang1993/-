// 728 全矩阵实机：命运邪眼「改判 / 不发动」× 敌我双方 × 全部判定类技能与状态牌
// A：18 个判定产生点技能名 × ally/enemy × 改判/不发动 = 72 例（726 真实回合链夹具口径）
// B：5 类判定状态牌 × ally/enemy × 改判/不发动 = 20 例
// 判据：挂起期上锁/phase 停在判定阶段/判定牌未揭/牌堆未摸空/零偷偷结算；
// 收口后无锁无挂起、闭包/瞬态/排队链全清、phase 推进、敌我双方 turn 都真自增、
// 我方点「结束出牌」有效、替换演出不残留、零 JS 错误。
process.env.PLAYWRIGHT_BROWSERS_PATH = process.env.PLAYWRIGHT_BROWSERS_PATH || "/data/workspace/.pw-browsers";
const path = require("path");
const { chromium } = require(require.resolve("playwright", { paths: [__dirname, "/data/workspace/repo"] }));
const HELP = require(path.join(__dirname, "..", "tests", "helpers", "preview-game.js"));
let pass = 0, fail = 0;
const ck = (n, ok, d) => { if (ok) { pass++; console.log("OK " + n); } else { fail++; console.log("FAIL " + n + (d !== undefined ? " ← " + JSON.stringify(d).slice(0, 4000) : "")); } };
const SKILLS = [
  "尸鬼术血刺", "人鱼悲歌", "梦", "回归魔眼", "鬼牌狂欢", "吞食", "影舞步",
  "巴特雷", "爆头一击", "电磁反制装置", "铁甲红怒·铁甲", "铁甲红怒·红怒",
  "红缨连鬼斩", "眩晕", "封魔", "麻痹", "混乱", "冰冻",
];
const STATUS = ["stun", "seal", "paralysis", "confusion", "freeze"];
(async () => {
  const br = await chromium.launch({ headless: true, args: ["--no-sandbox"] });
  const allErrors = [];
  const A = [], B = [];
  try {
    const install = async () => {
      const p = await br.newPage({ viewport: { width: 1600, height: 1000 } });
      const errors = HELP.collectErrors(p);
      allErrors.push(errors);
      await HELP.startRegressionBattle(p);
      await p.evaluate(() => {
        const W = window;
      W.__728status = async o => {
        const st = W.state, sleep = ms => new Promise(r => setTimeout(r, ms));
        const pool = (W.GameData.enemies.machine_factory || []).filter(e => e.type === "normal");
        await W.BattleSetup().create(st, "machine_factory", () => {}, { test: true,
          allyIds: ["emil", "chiyo"], enemies: [pool[0], pool[1]] });
        const b = st.battle, M = b.allies.find(u => u.ref === "emil");
        const A = o.side === "ally" ? b.allies.find(u => u.ref === "chiyo") : b.enemies[0];
        let sq = 0;
        const mk = (n, suit, x = {}) => ({ name: n, suit, type: "tactic", power: 0,
          uid: "t726_" + (sq++) + "_" + Math.random().toString(36).slice(2), ...x });
        const TRANSIENT = ["_fateEyeForced", "_fateEyePass", "_fateEyePassAll",
          "_fateEyePhaseResume", "_fateEyePrepareResume", "_fateEyeTurnResume",
          "_fateEyeAdvanceResume", "_fateEyeAttackResumes", "_fateEyeCardFinalizes",
          "_fateEyeEnemyPlayResume", "_fateEyeEnemyPlayCapture",
          "_fateEyeEndPhaseResume", "_fateEyeJudgeDeferred", "_fateEyeJudgeDeferToken",
          "_fateEyeNextJudge", "_startPhaseToken", "_chiyoJudgeCtx", "_shadowDanceCtx",
          "_chelseaPhantomAdvanceToken", "_chiyoChain", "_noaUltimateChain"];
        b.animQueue = []; b.played = []; b.shownPlayed = []; st.battleLog = []; b.locked = false;
        b.judgement = null; b.fateEyePrompt = null; b.phase = 1; b.turn = 141; b.roundNo = 9;
        b._fateEyePendingResumes = []; b._fateEyeReplacementUids = [];
        b.reactionQueue = null; b.thinkingUid = null; b.comboPartnerUid = null;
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
        setDeck(A, [mk("备2", "♣"), mk("备", "♦"), mk("原判定" + o.suit, o.suit)]);
        b.allies.concat(b.enemies).forEach(u => { if (u !== A && u !== M)
          setDeck(u, [mk("备牌", "♠")]); });
        A.stats = { ...(A.stats || {}), speed: 99 };
        b.activeUid = A.uid;
        b.roundOrder = [A.uid, M.uid, ...b.allies.concat(b.enemies)
          .filter(u => u !== A && u !== M).map(u => u.uid)];
        if (o.kind === "状态牌") {
          A.hand = [W.BattleStatusCardRegistry.create(o.id)];
          W.BattleStatusCardRegistry.sync(A, b);
        }
        let injected = false, _phase = b.phase;
        Object.defineProperty(b, "phase", { configurable: true, get: () => _phase,
          set: v => {
            _phase = v;
            if (o.kind !== "技能" || injected || v !== 2
              || b.activeUid !== A.uid || b.locked || b.fateEyePrompt) return;
            injected = true;
            const so = c => ["♥", "♦"].includes(c.suit);
            const resume = () => W.BattleStatusCardTriggers.drawJudge(st, A, o.id, so, resume);
            W.BattleStatusCardTriggers.drawJudge(st, A, o.id, so, resume);
          } });
        W.render();
        const snap = tag => ({ tag, turn: b.turn, phase: b.phase, activeUid: b.activeUid,
          prompt: !!b.fateEyePrompt, locked: !!b.locked,
          resumes: { phase: !!b._fateEyePhaseResume, prep: !!b._fateEyePrepareResume,
            turn: !!b._fateEyeTurnResume, advance: !!b._fateEyeAdvanceResume,
            endPhase: !!b._fateEyeEndPhaseResume, enemy: !!b._fateEyeEnemyPlayResume,
            atk: (b._fateEyeAttackResumes || []).length,
            fin: (b._fateEyeCardFinalizes || []).length },
          transients: { deferred: !!b._fateEyeJudgeDeferred, next: !!b._fateEyeNextJudge,
            forced: !!b._fateEyeForced, pass: !!b._fateEyePass },
          queue: (b._fateEyePendingResumes || []).length,
          rq: (b.reactionQueue || []).length,
          anim: (b.animQueue || []).length,
          jd: (b.animQueue || []).filter(e => e.type === "judgement")
            .map(e => ({ suit: e.suit, skill: e.skill, replace: !!e.fateEyeReplace })),
          popup: document.querySelector(".judgement-popup")?.textContent?.slice(0, 140) || "",
          pending: !!b.judgement?.fateEyePending,
          deck: A.deck.length,
          skipPlay: !!A.skipPlayPhase,
          logs: (st.battleLog || []).map(String).slice(-12) });
        if (o.side === "ally") W.BattleSystem.advanceToInput(st, () => W.render?.());
        else await W.BattleSystem.finishDrawPhase(st, A, () => W.render?.());
        for (let i = 0; i < 100 && !b.fateEyePrompt; i++) { W.render(); await sleep(25); }
        await W.render?.();
        const hang = snap("hang");
        const picked = W.EmilFateEye.pick(st, o.mode === "改判" ? 0 : null);
        // 收口后等真实阶段链推进：phase 2 → 3 → 4（或跳过出牌时 finishTurn 继续）。
        for (let i = 0; i < 200 && (b.fateEyePrompt || b.locked || b.phase < 4); i++) {
          W.render(); await sleep(25);
        }
        try { await Promise.race([W.BattleEffects.whenIdle(), sleep(1500)]); } catch (_) {}
        for (let i = 0; i < 100 && (b.animQueue?.length
          || document.querySelector(".judgement-popup")); i++) { W.render(); await sleep(25); }
        const end = snap("end");
        // 我方路径核心回归：点「结束出牌」必须真的推进回合，不再卡在 phase 3。
        const btn = document.querySelector("[data-end-play]");
        if (btn) btn.click();
        for (let i = 0; i < 120 && b.turn === end.turn; i++) { W.render(); await sleep(25); }
        const ended = snap("ended");
        return { ...o, injected, picked, hang, end, ended, endPlayBtn: !!btn };
      };
      });
      return p;
    };
    const pA = await install();
    for (const side of ["ally", "enemy"])
      for (const id of SKILLS)
        for (const mode of ["改判", "不发动"])
          A.push(await pA.evaluate(o => window.__728status(o),
            { kind: "技能", id, side, suit: "♠", mode }));
    await pA.close();
    const pB = await install();
    for (const side of ["ally", "enemy"])
      for (const id of STATUS)
        for (const mode of ["改判", "不发动"])
          B.push(await pB.evaluate(o => window.__728status(o),
            { kind: "状态牌", id, side, suit: "♠", mode }));
    await pB.close();
    const C = A.concat(B);
    const clean = c => Object.values(c.end.resumes).every(v => !v)
      && Object.values(c.end.transients).every(v => !v)
      && c.end.queue === 0 && c.end.rq === 0;
    const hungOk = c => c.hang.prompt && c.hang.locked && c.hang.phase === 2
      && c.hang.jd.length === 0 && c.hang.anim === 0 && c.hang.deck === 3
      && !c.hang.logs.some(x => /可以出牌|跳过出牌阶段|判定结算后消耗/.test(x));
    // 728 修复后敌方 AI 自动出牌收口更快，end 快照常已落在下一回合的 phase 3：
    // 此时 end.turn 已自增且日志里有「可以出牌」，是真正推进掉的证据，
    // 不能再套 726 的「end.phase>=4」快照口径把正常推进误判成卡住。
    const reachedPlay = c => c.end.logs.some(x => /可以出牌|跳过出牌阶段|因.*跳过/.test(x));
    const advanced = c => !c.end.prompt && !c.end.locked && clean(c)
      && reachedPlay(c)
      && (c.end.phase >= 4 || c.end.turn > c.hang.turn
        || (c.end.skipPlay && c.end.logs.some(x => /跳过出牌阶段|因.*跳过/.test(x))))
      && c.ended.turn > c.hang.turn && !c.ended.prompt && !c.ended.locked;
    ck("S1 全矩阵规模与注入：18 判定技能 × 敌我 × 双路径 72 例 + 5 状态牌 × 敌我 × 双路径 20 例 = 92 例",
      A.length === 72 && B.length === 20 && C.length === 92
      && A.every(c => c.injected) && C.every(c => c.picked === true),
      { A: A.length, B: B.length, injectFail: A.filter(c => !c.injected).map(c => c.id + "/" + c.side) });
    ck("S2 92 例全部真实触发命运邪眼挂起：上锁、phase 停在判定阶段、判定牌未揭、牌堆未摸空、零偷偷结算",
      C.every(hungOk),
      C.filter(c => !hungOk(c)).map(c => ({ id: c.id, side: c.side, mode: c.mode,
        hang: { phase: c.hang.phase, prompt: c.hang.prompt, locked: c.hang.locked,
          jd: c.hang.jd.length, anim: c.hang.anim, deck: c.hang.deck,
          logs: c.hang.logs } })).slice(0, 8));
    const settled = c => !c.end.prompt && !c.end.locked && clean(c)
      && reachedPlay(c)
      && (c.end.phase >= 4 || c.end.turn > c.hang.turn
        || (c.end.skipPlay && c.end.logs.some(x => /跳过出牌阶段|因.*跳过/.test(x))));
    ck("S3 92 例收口后闭包/瞬态/排队链全清，出牌阶段确曾到达且 phase/turn 推进（快照可落在下一回合 phase 3）",
      C.every(settled),
      C.filter(c => !settled(c)).map(c => ({ id: c.id, side: c.side, mode: c.mode,
        end: { turn: c.end.turn, phase: c.end.phase, prompt: c.end.prompt,
          locked: c.end.locked, resumes: c.end.resumes, queue: c.end.queue,
          logs: c.end.logs } })).slice(0, 6));
    ck("S4 敌我双方 turn 都真自增：我方点「结束出牌」有效、敌方 AI 出牌链不再卡在「可以出牌」",
      C.every(advanced),
      C.filter(c => !advanced(c)).map(c => ({ id: c.id, side: c.side, mode: c.mode,
        hangTurn: c.hang.turn, endPhase: c.end.phase, endTurn: c.end.turn,
        endedTurn: c.ended.turn, endedPhase: c.ended.phase,
        endPlayBtn: c.endPlayBtn, logs: c.end.logs })).slice(0, 10));
    const pathLogOk = c => {
      const text = (c.hang.logs.concat(c.end.logs)).join("|");
      // 状态牌真实回合链的「不发动」分支不写「不发动命运邪眼」台词，
      // 以「按原判定牌结算」的判定日志为证；两路径都不得误出现改判台词。
      return c.mode === "改判"
        ? /\s发动命运邪眼，打出/.test(text)
        : !/\s发动命运邪眼，打出/.test(text)
          && (/\s不发动命运邪眼/.test(text) || /判定：/.test(text));
    };
    ck("S5 双路径按各自口径落地：改判写「发动命运邪眼，打出…替换」；不发动无改判台词、按原判定牌结算（状态牌链无「不发动」台词属正常），敌我双方 46 组配对无差别",
      C.every(pathLogOk)
      && C.every(c => {
        const mate = C.find(x => x.kind === c.kind && x.id === c.id
          && x.side === c.side && x.mode !== c.mode);
        return mate && advanced(c) && advanced(mate);
      }),
      C.filter(c => !pathLogOk(c)).map(c => ({ id: c.id, side: c.side,
        mode: c.mode, logs: c.end.logs })).slice(0, 6));
    const bad = allErrors.flat().filter(e => !/favicon|net::ERR_FILE_NOT_FOUND/.test(e));
    ck("S6 全程零 JS 错误", bad.length === 0, bad.slice(0, 5));
  } catch (e) { fail++; console.log("FATAL " + (e && e.stack || e)); }
  finally { await br.close(); }
  console.log(`\n728 命运改判/不发动全矩阵（敌我双方 × 判定技能/状态牌）  ${pass} 通过 / ${fail} 失败`);
  process.exit(fail ? 1 : 0);
})();
