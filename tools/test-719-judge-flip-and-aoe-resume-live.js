// 719 专项（真实 publish 浏览器 DOM 点击链）：
// ① 命运邪眼触发后判定弹窗不再第二次播「牌背翻正面」，替换演出只播一次；
// ② 我方角色同类检查：我方回合/出牌阶段判定挂起改判、不发动均不卡住、弹窗不闪空窗；
// ③ 铁甲红怒 × 全体杀牌 × 命运挂起：改判/不发动都不断续（3 目标全落地）、不卡住。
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
    const O = await p.evaluate(async () => {
      const W = window, st = W.state, out = { aoe: [], ally: [], anim: [] };
      const sleep = ms => new Promise(r => setTimeout(r, ms));
      let sq = 0;
      const mk = (n, suit, x = {}) => ({ name: n, suit, type: "tactic", power: 0,
        uid: "e719_" + (sq++) + "_" + Math.random().toString(36).slice(2), ...x });
      const pool = () => (W.GameData.enemies.machine_factory || []).filter(e => e.type === "normal");
      const waitFor = async (cond, max = 200) => {
        for (let i = 0; i < max && !cond(); i++) await sleep(40);
      };
      const idle = async () => { try { await W.BattleEffects.whenIdle(); } catch (_) {} };
      const setup = async enemies => {
        await W.BattleSetup().create(st, "machine_factory", () => {}, { test: true,
          allyIds: ["emil", "lokar"], enemies });
        return st.battle;
      };
      const clear = b => {
        b.animQueue = []; b.played = []; st.battleLog = []; b.locked = false;
        b.judgement = null; b.fateEyePrompt = null; b.phase = 4; b.turn = 141;
        b._fateEyePendingResumes = []; b._fateEyeReplacementUids = [];
        b.reactionQueue = null; b.thinkingUid = null; b.comboPartnerUid = null;
        b.demonInvasionResume = null; b.manualDodgeResume = null;
        ["_fateEyeForced", "_fateEyePass", "_fateEyePhaseResume", "_fateEyePrepareResume",
          "_fateEyeTurnResume", "_fateEyeAttackResumes", "_fateEyeCardFinalizes",
          "_fateEyeEnemyPlayResume", "_fateEyeEnemyPlayCapture", "_startPhaseToken",
          "_chiyoJudgeCtx", "_shadowDanceCtx", "_chelseaPhantomAdvanceToken"]
          .forEach(k => delete b[k]);
        (b.allies || []).concat(b.enemies || []).forEach(u => {
          u.hp = u.maxHp = 5000; u.hand = []; u.statuses = []; u.intent = 9; u.block = 0;
          u.playedSlashThisTurn = false; u.skipPlayPhase = false; u.noResponse = false;
          delete u.pakikiDream; delete u.annihilationMode; delete u._minotaurPreventUids;
          if (u.pileStats) { u.pileStats.deck = []; u.pileStats.discard = []; u.pileStats.consumed = []; }
          u.deck = u.pileStats?.deck || []; u.discard = u.pileStats?.discard || [];
        });
      };
      const setDeck = (u, cards) => {
        u.pileStats.deck = cards; u.deck = cards;
        u.pileStats.discard = []; u.discard = u.pileStats.discard;
        u.pileStats.consumed = []; u.consumed = u.pileStats.consumed;
      };
      // 采样器：动画事件序列 + 每次 render 重建后动画的 currentTime/playState，
      // 用来区分「真重播（0 起 running）」与「被 finishRepeatedAnimations 跳过（700 paused）」。
      const startProbe = b => {
        const S = { starts: [], states: [], popups: [] };
        const onStart = e => {
          const n = e.animationName || "";
          if (/judge|fateEye/i.test(n)) S.starts.push(n);
        };
        document.addEventListener("animationstart", onStart, true);
        const timer = setInterval(() => {
          const wrap = document.querySelector(".judge-card-wrap");
          S.states.push([...(wrap?.getAnimations?.({ subtree: true }) || [])]
            .map(a => ({ n: a.animationName, t: Math.round(a.currentTime || 0), s: a.playState })));
          S.popups.push(document.querySelector(".judgement-popup")?.textContent?.slice(0, 110) || "");
        }, 30);
        return { S, stop: () => { clearInterval(timer); document.removeEventListener("animationstart", onStart, true); } };
      };
      const gaps = seq => {
        const first = seq.findIndex(x => x !== "");
        const last = seq.length - 1 - [...seq].reverse().findIndex(x => x !== "");
        return first >= 0 && seq.slice(first, last + 1).some(x => x === "");
      };
      const snap = (b, tag) => ({ tag, prompt: !!b.fateEyePrompt, locked: !!b.locked,
        phase: b.phase, turn: b.turn,
        judgement: b.judgement ? { skill: b.judgement.skill, pending: !!b.judgement.fateEyePending,
          revealed: !!b.judgement.fateEyeRevealed, done: !!b.judgement.fateEyeReplaceDone,
          suit: b.judgement.suit, name: b.judgement.name } : null,
        popup: document.querySelectorAll(".judgement-popup").length,
        popupText: document.querySelector(".judgement-popup")?.textContent?.slice(0, 110) || "",
        anim: (b.animQueue || []).map(e => e.type), rq: (b.reactionQueue || []).length,
        demon: b.demonInvasionResume?.nextTargetIndex ?? null,
        resumes: { phase: !!b._fateEyePhaseResume, prep: !!b._fateEyePrepareResume,
          turn: !!b._fateEyeTurnResume, atk: (b._fateEyeAttackResumes || []).length,
          fin: (b._fateEyeCardFinalizes || []).length, enemy: !!b._fateEyeEnemyPlayResume },
        hp: (b.allies || []).concat(b.enemies || []).map(u => u.hp),
        logs: (st.battleLog || []).map(String).slice(-14) });

      // ── A+C 铁甲红怒 × 全体杀牌（我方角色打群体杀，命运邪眼挂起）──
      const aoeCase = async mode => {
        const foes = pool();
        const mino = foes.find(e => e.ai === "minotaur") || foes[0];
        const b = await setup([{ ...mino }, foes[1], foes[2]]);
        clear(b);
        const M = b.allies.find(u => u.ref === "emil"), A = b.allies.find(u => u.ref === "lokar");
        const T = b.enemies[0]; T.ai = "minotaur";
        M.skills = [{ name: "命运邪眼" }];
        M.hand = [mk("改判红", "♥", { type: "slash" })];
        setDeck(T, [mk("铁甲判黑", "♠"), mk("备", "♥"), mk("备2", "♦")]);
        setDeck(M, [mk("我方牌库", "♥")]);
        const card = mk("机枪扫杀", "♠", { type: "slash", sweep: true, allTargets: true,
          targetUids: b.enemies.map(u => u.uid), scale: "attack" });
        A.hand = [card];
        W.render();
        const probe = startProbe(b);
        W.BattleSystem.useCard(st, A, T, card);
        await waitFor(() => !!b.fateEyePrompt, 120);
        const hang = snap(b, "hang");
        let picks = 0;
        for (let i = 0; i < 20 && b.fateEyePrompt; i++) {
          W.EmilFateEye.pick(st, mode === "改判" ? 0 : null); picks++;
        }
        await sleep(2600);
        await idle();
        const final = snap(b, "final");
        probe.stop();
        return { mode, picks, hang, final, probe: probe.S,
          gap: gaps(probe.S.popups),
          hitLogs: (st.battleLog || []).map(String).filter(x => /造成.*伤害/.test(x)),
          judgeLogs: (st.battleLog || []).map(String).filter(x => /判定|命运邪眼/.test(x)) };
      };
      out.aoe.push(await aoeCase("改判"));
      out.aoe.push(await aoeCase("不发动"));

      // ── B 我方角色同类：我方出牌阶段状态牌判定挂起（真实回合推进链）──
      const allyCase = async mode => {
        const b = await setup([pool()[0]]);
        clear(b);
        const M = b.allies.find(u => u.ref === "emil"), L = b.allies.find(u => u.ref === "lokar");
        M.skills = [{ name: "命运邪眼" }];
        M.hand = [mk("改判红", "♥", { type: "slash" })];
        setDeck(L, [mk("眩晕判黑", "♠"), mk("备", "♥")]);
        setDeck(M, [mk("我方牌库", "♥")]);
        // 状态牌判定挂起走 status 分支；真实 DOM 点击链（手牌区 / 不发动按钮）。
        const black = c => ["♠", "♣"].includes(c?.suit);
        const judge = () => W.BattleStatusCardTriggers.drawJudge(st, L, "眩晕", black, judge);
        const probe = startProbe(b);
        W.render();
        judge();
        await waitFor(() => !!b.fateEyePrompt, 120);
        // 夹具同步：真实链的挂起点自带 render，这里直接调 drawJudge 需补一次
        // 让预览弹窗与埃米尔手牌区渲染出来，DOM 点击才有落点。
        W.render();
        const hang = snap(b, "hang");
        if (mode === "改判") document.querySelector('.active-hand [data-card-index="0"]')?.click();
        else document.querySelector("[data-fate-eye-skip]")?.click();
        await waitFor(() => !b.fateEyePrompt, 120);
        await sleep(1500);
        await idle();
        const final = snap(b, "final");
        probe.stop();
        return { mode, hang, final, gap: gaps(probe.S.popups),
          starts: probe.S.starts,
          judgeBackStarts: probe.S.starts.filter(x => x === "judgeBack").length,
          swapStarts: probe.S.starts.filter(x => x === "fateEyeBackSwap").length,
          states: probe.S.states };
      };
      out.ally.push(await allyCase("改判"));
      out.ally.push(await allyCase("不发动"));
      return out;
    });

    const A = O.aoe.find(x => x.mode === "改判"), S = O.aoe.find(x => x.mode === "不发动");
    ck("S1 铁甲红怒×全体杀挂起：判定牌预览态亮出技能/原牌、剩余目标进反应队列、无 demon 残留",
      [A, S].every(c => c.hang.prompt && c.hang.locked && c.hang.rq === 3
        && c.hang.demon === null && c.hang.judgement?.pending
        && c.hang.judgement?.skill === "铁甲红怒·铁甲"
        && !!c.hang.judgement?.suit), { A: A.hang, S: S.hang });
    ck("S2 改判/不发动都不断续：3 名敌方各掉 1 次伤害、反应队列与动画队列清空",
      [A, S].every(c => c.hitLogs.length === 3 && c.final.hp.slice(2).every(h => h < 5000)
        && c.final.rq === 0 && c.final.anim.length === 0),
      { A: { hits: A.hitLogs, hp: A.final.hp, rq: A.final.rq }, S: { hits: S.hitLogs, hp: S.final.hp } });
    ck("S3 改判/不发动都不卡住：解锁、留在出牌阶段、无续跑闭包/预览/demon 残留",
      [A, S].every(c => !c.final.prompt && !c.final.locked && c.final.phase === 4
        && c.final.judgement === null && c.final.demon === null
        && Object.values(c.final.resumes).every(v => !v)),
      { A: A.final, S: S.final });
    ck("S4 改判/不发动判定弹窗连续显示，无「闪一下」空窗",
      [A, S].every(c => !c.gap && c.probe.popups.some(x => /判定/.test(x))),
      { A: A.gap, S: S.gap, seqA: A.probe.popups.filter((x, i, a) => x !== a[i - 1]).slice(0, 5) });
    ck("S5 改判按♥改判红牌结算、不发动按原判定牌结算（技能效果跟随判定牌）",
      A.judgeLogs.some(x => /发动命运邪眼.*改判红/.test(x))
      && S.judgeLogs.some(x => /不发动命运邪眼/.test(x))
      && A.judgeLogs.some(x => /♥改判红/.test(x)),
      { A: A.judgeLogs, S: S.judgeLogs });
    // 719 主诉：接管态不再第二次播「牌背翻正面」；替换演出只播一次。
    const runningFromZero = (c, name, key = "probe") => (key === "probe" ? c.probe.states : c.states)
      .filter(st => st.some(a => a.n === name && a.s === "running" && a.t > 0 && a.t < 600)).length;
    const pausedAtEnd = (c, name, key = "probe") => (key === "probe" ? c.probe.states : c.states)
      .filter(st => st.some(a => a.n === name && a.s === "paused" && a.t >= 690)).length;
    ck("S6 不发动：命运邪眼触发后没有第二次判定牌背面翻正面动画（judgeBack 0 次）",
      S.probe.starts.filter(x => x === "judgeBack").length === 0
      && runningFromZero(S, "judgeBack") === 0,
      { starts: S.probe.starts });
    ck("S7 改判：替换演出完整存在且只播一次，后续重建均被跳到末尾暂停",
      A.probe.starts.filter(x => x === "fateEyeBackSwap").length >= 1
      && A.probe.starts.filter(x => x === "fateEyeReplaceFly").length >= 1
      && pausedAtEnd(A, "fateEyeBackSwap") >= 1
      && runningFromZero(O.ally[0], "fateEyeBackSwap", "states") <= 1,
      { starts: A.probe.starts });
    const G = O.ally.find(x => x.mode === "改判"), H = O.ally.find(x => x.mode === "不发动");
    ck("S8 我方角色同类：回合/出牌阶段状态牌判定挂起时弹窗亮出判定牌与提示",
      [G, H].every(c => c.hang.prompt && c.hang.locked
        && /眩晕/.test(c.hang.popupText) && /待命运邪眼确认/.test(c.hang.popupText)),
      { G: G.hang, H: H.hang });
    ck("S9 我方角色同类：改判/不发动都不卡住、弹窗不闪空窗、无残留",
      [G, H].every(c => !c.final.prompt && !c.final.locked && !c.gap
        && c.final.judgement === null && c.final.anim.length === 0),
      { G: G.final, H: H.final });
    ck("S10 我方角色同类：不发动路径同样没有第二次牌背翻正面动画",
      H.judgeBackStarts === 0
      && pausedAtEnd(G, "fateEyeBackSwap", "states") >= 1,
      { G: G.starts, H: H.starts });
    const bad = HELP.relevantErrors(errors).filter(e => !/favicon|404|ERR_FILE_NOT_FOUND/.test(e));
    ck("S11 全程零 JS 错误", bad.length === 0, bad);
  } catch (e) { console.log("FATAL " + String(e.stack || e).slice(0, 3000)); fail++; }
  finally { await br.close(); }
  console.log("\n719 判定翻牌动画 / 我方同类 / 铁甲红怒全体杀实机  " + pass + " 通过 / " + fail + " 失败");
  if (fail) process.exit(1);
})();
