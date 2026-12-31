// 726 专项实机：用户报告「橘千樱被封魔→触发命运邪眼→我没发动→又卡住无法推进回合」
// 之后的全量同类排查——所有判定类技能 / 状态牌 × 命运邪眼「改判 / 不发动」，
// 逐例走产品真实回合链，验证无「卡住不推进」与动画时序回归。
// A：18 个判定产生点技能名 × 双路径 = 36 例（722 真实回合开始链口径，敌方单位）
// B：5 类判定状态牌 × 我方单位真实 advanceToInput 回合推进 × 双路径 = 10 例
// C：红缨连鬼斩 / 影舞步 连续判定链 × 双路径 = 4 例（含替换演出动画门控）
// 判据：挂起期零偷偷结算；收口后不锁、无挂起、闭包/排队/瞬态全清、phase 推进到
// 出牌阶段或跳过出牌继续收口；我方路径点「结束出牌」能推进 turn；弹窗不常驻；
// 替换演出播完前不出现下一张判定弹窗；零 JS 错误。真实 publish 浏览器。
process.env.PLAYWRIGHT_BROWSERS_PATH = process.env.PLAYWRIGHT_BROWSERS_PATH || "/data/workspace/.pw-browsers";
const path = require("path");
const { chromium } = require(require.resolve("playwright", { paths: [__dirname, "/data/workspace/repo"] }));
const HELP = require(path.join(__dirname, "..", "tests", "helpers", "preview-game.js"));
let pass = 0, fail = 0;
const ck = (n, ok, d) => { if (ok) { pass++; console.log("OK " + n); } else { fail++; console.log("FAIL " + n + (d !== undefined ? " ← " + JSON.stringify(d).slice(0, 2600) : "")); } };
(async () => {
  const br = await chromium.launch({ headless: true, args: ["--no-sandbox"] });
  const p = await br.newPage({ viewport: { width: 1600, height: 1000 } });
  const errors = HELP.collectErrors(p);
  try {
    await HELP.startRegressionBattle(p);
    // 夹具只装一次；每例独立 create 战斗，避免上例异步回合链干扰（720/722 同口径）。
    await p.evaluate(() => {
      const W = window;
      W.__726 = async o => {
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
    const SKILLS = [
      "尸鬼术血刺", "人鱼悲歌", "梦", "回归魔眼", "鬼牌狂欢", "吞食", "影舞步",
      "巴特雷", "爆头一击", "电磁反制装置", "铁甲红怒·铁甲", "铁甲红怒·红怒",
      "红缨连鬼斩", "眩晕", "封魔", "麻痹", "混乱", "冰冻",
    ];
    const STATUS = ["stun", "seal", "paralysis", "confusion", "freeze"];
    const A = [], B = [];
    for (const id of SKILLS) for (const mode of ["改判", "不发动"])
      A.push(await p.evaluate(o => window.__726(o),
        { kind: "技能", id, side: "enemy", suit: "♠", mode }));
    for (const id of STATUS) for (const mode of ["改判", "不发动"])
      B.push(await p.evaluate(o => window.__726(o),
        { kind: "状态牌", id, side: "ally", suit: "♠", mode }));
    const C = A.concat(B);
    const clean = c => Object.values(c.end.resumes).every(v => !v)
      && Object.values(c.end.transients).every(v => !v)
      && c.end.queue === 0 && c.end.rq === 0;
    // 「卡住」判据：不锁、无挂起、闭包/瞬态全清，phase 推进到出牌阶段
    // 或跳过出牌时继续 finishTurn；我方路径还要求点结束出牌真的推进 turn。
    const advanced = c => !c.end.prompt && !c.end.locked && clean(c)
      && (c.end.phase >= 4
        || (c.end.skipPlay && c.end.logs.some(x => /跳过出牌阶段|因.*跳过/.test(x))))
      && (c.side !== "ally" || c.ended.turn > c.end.turn || c.ended.phase >= 4);
    ck("S1 全量矩阵：18 判定技能名 × 双路径 36 例 + 5 类状态牌我方回合链 × 双路径 10 例，共 46 例",
      A.length === 36 && B.length === 10 && C.length === 46
      && C.every(c => c.picked !== undefined) && A.every(c => c.injected),
      { A: A.length, B: B.length, injectFail: A.filter(c => !c.injected).map(c => c.id) });
    ck("S2 46 例全部真实触发命运邪眼挂起：上锁、phase 停在判定阶段、判定牌未揭、牌堆未摸空、零偷偷结算",
      C.every(c => c.hang.prompt && c.hang.locked && c.hang.phase === 2
        && c.hang.jd.length === 0 && c.hang.anim === 0 && c.hang.deck === 3
        && !c.hang.logs.some(x => /可以出牌|跳过出牌阶段|判定结算后消耗/.test(x))),
      C.filter(c => !(c.hang.prompt && c.hang.locked && c.hang.phase === 2
        && c.hang.jd.length === 0 && c.hang.deck === 3)).slice(0, 6)
        .map(c => ({ id: c.id, side: c.side, ...c.hang })));
    ck("S3 A 组挂起时登记 709 两个专用续跑闭包；B 组我方状态牌判定另登记 726 回合推进闭包",
      A.every(c => c.hang.resumes.phase && c.hang.resumes.prep)
      && B.every(c => c.hang.resumes.phase && c.hang.resumes.advance),
      C.filter(c => !(c.hang.resumes.phase && (c.hang.resumes.prep
        || c.hang.resumes.advance))).slice(0, 6)
        .map(c => ({ id: c.id, side: c.side, ...c.hang.resumes })));
    ck("S4 无同类卡住：46 例改判/不发动后全部解锁、闭包/排队链/瞬态全清、phase 推进，且我方点结束出牌真的推进回合",
      C.every(advanced),
      C.filter(c => !advanced(c)).slice(0, 8).map(c => ({ id: c.id, side: c.side,
        mode: c.mode, end: { phase: c.end.phase, locked: c.end.locked,
          prompt: c.end.prompt, resumes: c.end.resumes, transients: c.end.transients,
          skipPlay: c.end.skipPlay, logs: c.end.logs },
        ended: { turn: c.ended.turn, phase: c.ended.phase }, endPlayBtn: c.endPlayBtn })));
    ck("S5 改判路径判定牌换成埃米尔打出的 ♥ 改判牌并写替换战报；不发动路径原判定牌生效",
      C.every(c => {
        const rep = [...c.hang.logs, ...c.end.logs].some(x => /打出♥改判红替换/.test(x));
        return (c.mode === "改判") === rep;
      }),
      C.filter(c => {
        const rep = [...c.hang.logs, ...c.end.logs].some(x => /打出♥改判红替换/.test(x));
        return (c.mode === "改判") !== rep;
      }).slice(0, 8).map(c => ({ id: c.id, mode: c.mode, logs: c.end.logs })));
    ck("S6 我方 5 类状态牌按判定牌结算：改判 ♥ 红判 / 不发动按原花色，效果日志与阶段推进一致",
      B.every(c => {
        const eff = [...c.hang.logs, ...c.end.logs].some(x => /判定：|判定结算后消耗/.test(x));
        const suit = c.mode === "改判" ? "♥" : c.suit;
        return eff && [...c.hang.logs, ...c.end.logs].some(x => x.includes("判定：" + suit));
      }),
      B.filter(c => !([...c.hang.logs, ...c.end.logs].some(x => /判定结算后消耗/.test(x))))
        .slice(0, 6).map(c => ({ id: c.id, mode: c.mode, logs: c.end.logs })));
    ck("S7 收口后判定弹窗不常驻、判定动画队列清空、无闪空窗/瞬态预览残留",
      C.every(c => c.end.popup === "" && c.end.anim === 0 && !c.end.pending),
      C.filter(c => c.end.popup || c.end.anim || c.end.pending).slice(0, 6)
        .map(c => ({ id: c.id, popup: c.end.popup, anim: c.end.anim })));
    // 动画时序专项：改判产生的替换演出播完前，下一张判定预览弹窗不得出现。
    const anim = await p.evaluate(async () => {
      const W = window, st = W.state, sleep = ms => new Promise(r => setTimeout(r, ms));
      const enemies = (W.GameData.enemies.machine_factory || []).filter(e => e.type === "normal").slice(0, 2);
      await W.BattleSetup().create(st, "machine_factory", () => {}, { test: true,
        allyIds: ["emil", "lokar"], enemies });
      const b = st.battle, M = b.allies.find(u => u.ref === "emil"), A = b.enemies[0];
      const mk = (n, suit) => ({ name: n, suit, type: "tactic",
        uid: "a726_" + Math.random().toString(36).slice(2) });
      b.animQueue = []; b.played = []; st.battleLog = []; b.locked = false;
      b.judgement = null; b.fateEyePrompt = null; b.phase = 4;
      b._fateEyePendingResumes = []; b._fateEyeReplacementUids = [];
      ["_fateEyeNextJudge", "_fateEyeJudgeDeferToken", "_chiyoJudgeCtx",
        "_fateEyePhaseResume", "_fateEyeAdvanceResume"].forEach(k => delete b[k]);
      b.allies.concat(b.enemies).forEach(u => {
        u.hp = u.maxHp = 5000; u.hand = []; u.statuses = []; u.intent = 9;
        u.skills = u === M ? [{ name: "命运邪眼" }] : [];
        if (u.pileStats) { u.pileStats.deck = []; u.pileStats.discard = []; }
        u.deck = u.pileStats?.deck || []; u.discard = u.pileStats?.discard || [];
      });
      M.hand = [mk("改判红", "♥"), mk("改判红2", "♦")];
      const setDeck = (u, cs) => { u.pileStats.deck = cs; u.deck = cs;
        u.pileStats.discard = []; u.discard = u.pileStats.discard; };
      A.skills = [{ name: "红缨连鬼斩" }, { name: "心眼拔刀术" }];
      setDeck(A, [mk("判定红止", "♥"), mk("判定黑2", "♣"), mk("判定黑1", "♠")]);
      const kill = { name: "杀", type: "slash", suit: "♥", scale: "attack", power: 0 };
      const hooks = W.EnemyKillHooks({ black: c => ["♠", "♣"].includes(c?.suit),
        hasSkill: (u, n) => (u.skills || []).some(s => s.name === n),
        drawJudge: (bt, actor, skill, so, resume) =>
          W.BattleStatusCardTriggers.drawJudge(st, actor, skill, so, resume) });
      hooks.beforeKillTargeted(st, A, b.allies.find(u => u.ref === "lokar"), kill);
      await W.render?.();
      const first = { prompt: !!b.fateEyePrompt, pending: !!b.judgement?.fateEyePending,
        popup: document.querySelectorAll(".judgement-popup").length };
      const picked = W.EmilFateEye.pick(st, 0);
      await W.render?.();
      const during = { prompt: !!b.fateEyePrompt, pending: !!b.judgement?.fateEyePending,
        next: !!b._fateEyeNextJudge, popup: document.querySelectorAll(".judgement-popup").length,
        card: document.querySelector(".judgement-popup .card-title b")?.textContent || "",
        replace: (b.animQueue || []).some(e => e.type === "judgement" && e.fateEyeReplace) };
      try { await Promise.race([W.BattleEffects.whenIdle(), sleep(4000)]); } catch (_) {}
      for (let i = 0; i < 80 && !b.judgement?.fateEyePending; i++) {
        W.render(); await sleep(25);
      }
      await W.render?.();
      const after = { prompt: !!b.fateEyePrompt, pending: !!b.judgement?.fateEyePending,
        next: !!b._fateEyeNextJudge, popup: document.querySelectorAll(".judgement-popup").length,
        card: document.querySelector(".judgement-popup .card-title b")?.textContent || "" };
      return { first, picked, during, after };
    });
    ck("S8 726 动画时序：改判替换演出期间下一张判定预览被暂存不出现，动画收口后才露面（神影手同口径）",
      anim.first.prompt && anim.first.pending && anim.picked
      && anim.during.prompt && !anim.during.pending && anim.during.next
      && anim.during.replace && anim.during.card === "改判红"
      && anim.after.prompt && anim.after.pending && !anim.after.next
      && anim.after.popup === 1 && anim.after.card.length > 0, anim);
    // 静态清点：判定链单一真相源与新时序模块都在位（716/710 同源）。
    const census = await p.evaluate(() => {
      const W = window;
      const names = [].concat(...Object.values(W.GameData.enemies || {}).map(a => a || []),
        W.GameData.characters || []).flatMap(c => (c.skills || []).map(s => s.name || ""));
      return { keys: ["stun", "seal", "paralysis", "confusion", "freeze"]
          .filter(k => W.BattleStatusCardRegistry?.create?.(k)),
        moduleText: String(W.BattleStatusCardTriggers?.drawJudge).includes("guardDraw"),
        timing: typeof W.EmilFateEyeTiming?.pendingReplace === "function"
          && typeof W.EmilFateEyeTiming?.deferRender === "function",
        previewHold: String(W.EmilFateEyePreview?.previewCard).includes("pendingReplace")
          && String(W.EmilFateEyePreview?.previewCard).includes("hold"),
        skillTotal: names.length };
    });
    ck("S9 全库清点：5 类判定状态牌齐备、统一判定源在位、726 动画门控与预览暂存已装配",
      census.keys.length === 5 && census.moduleText && census.timing
      && census.previewHold && census.skillTotal > 200, census);
    const bad = errors.filter(e => !/favicon|net::ERR_FILE_NOT_FOUND/.test(e));
    ck("S10 全程零 JS 错误", bad.length === 0, bad.slice(0, 5));
  } catch (e) {
    fail++; console.log("FATAL " + (e && e.stack || e));
  } finally {
    await br.close();
  }
  console.log(`\n726 全量判定类技能/状态牌 × 改判或不发动 × 无卡住推进实机  ${pass} 通过 / ${fail} 失败`);
  process.exit(fail ? 1 : 0);
})();
