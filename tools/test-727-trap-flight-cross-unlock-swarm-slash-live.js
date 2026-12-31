// 727 专项实机（真实 publish 浏览器）：
// ① 触手陷阱「原牌飞牌动画」：代价红牌必须推 discardBatch + b.played 弃置快照，
//    归属守恒（敌方来源牌归敌方堆）、出牌区转换产物与限一次口径不动；
// ② 全副本难度独立解锁：6 个正式副本 × 5 档矩阵，任一副本解锁不污染其它副本；
//    老存档全局外溢由 migrate 按通关记录回收，派生字段只是并集不作判据；
// ③ 齐攻 × 鬼斩 × 命运邪眼改判/不发动：群尸齐攻同帧交错、三头齐攻额外结算、
//    组合进攻连击三条链各双路径，验「挂起期零偷偷结算 / 收口后全段落地 /
//    不卡住 / 无残留」。
process.env.PLAYWRIGHT_BROWSERS_PATH = process.env.PLAYWRIGHT_BROWSERS_PATH || "/data/workspace/.pw-browsers";
const path = require("path");
const { chromium } = require(require.resolve("playwright", { paths: [__dirname, "/data/workspace/repo"] }));
const HELP = require(path.join(__dirname, "..", "tests", "helpers", "preview-game.js"));
let pass = 0, fail = 0;
const ck = (n, ok, d) => { if (ok) { pass++; console.log("OK " + n); } else { fail++; console.log("FAIL " + n + (d !== undefined ? " ← " + JSON.stringify(d).slice(0, 3200) : "")); } };
(async () => {
  const br = await chromium.launch({ headless: true, args: ["--no-sandbox"] });
  const p = await br.newPage({ viewport: { width: 1600, height: 1000 } });
  const errors = HELP.collectErrors(p);
  try {
    await HELP.startRegressionBattle(p);
    const O = await p.evaluate(async () => {
      const W = window, st = W.state, out = { trap: {}, unlock: {}, chains: [] };
      const sleep = ms => new Promise(r => setTimeout(r, ms));
      let sq = 0;
      const mk = (n, suit, x = {}) => ({ name: n, suit, type: "tactic", power: 0,
        uid: "e727_" + (sq++) + "_" + Math.random().toString(36).slice(2), ...x });
      const pool = () => (W.GameData.enemies.machine_factory || []).filter(e => e.type === "normal");
      const idle = async (ms = 4000) => { try { await Promise.race([W.BattleEffects.whenIdle(), sleep(ms)]); } catch (_) {} };
      // ── A 触手陷阱原牌飞牌动画 ──
      {
        const enemies = pool().slice(0, 2);
        await W.BattleSetup().create(st, "machine_factory", () => {}, { test: true,
          allyIds: ["emil", "chelsea", "lokar"], enemies });
        const b = st.battle, E = b.allies.find(u => u.ref === "emil"), F = b.enemies;
        const red = (n, x = {}) => ({ name: n, suit: "♠", type: "tactic",
          uid: "t727_" + Math.random().toString(36).slice(2), ...x });
        b.allies.concat(b.enemies).forEach(u => { u.hand = []; u.statuses = [];
          u.hp = u.maxHp = 5000; delete u.usedEmilTentacleTrap; delete u.skipPlayPhase;
          if (u.pileStats) { u.pileStats.discard = []; u.pileStats.consumed = []; } });
        b.animQueue = []; b.played = []; b.shownPlayed = []; st.battleLog = [];
        b.locked = false; b.phase = 4; b.activeUid = E.uid;
        b.selectedCardIndex = null; b.selectedSkillCard = null; b.pendingTargetUid = null;
        E.hand = [red("敌源红", { suit: "♥", stolenFromUid: F[0].uid, originSide: "enemy" }),
          red("黑牌", { suit: "♣" })];
        const idx = W.UICommon.skillsOf(E).findIndex(s => s.name === "触手陷阱");
        const sel = W.BattleSystem.selectSkill(st, idx);
        const black = W.BattleSystem.selectCard(st, 1);
        const choose = W.BattleSystem.selectCard(st, 0);
        const grey = [...document.querySelectorAll(".active-hand .play-card")]
          .filter(el => el.classList.contains("disabled")
            || getComputedStyle(el).filter.includes("grayscale")).length;
        const target = W.BattleSystem.chooseTarget(st, F[1].uid);
        const played = W.BattleSystem.playSelectedCard(st);
        const batches = (b.animQueue || []).filter(e => e.type === "discardBatch");
        out.trap = { idx, sel, black, choose, target, played, grey,
          batches: batches.map(e => ({ count: e.count, cards: (e.cards || []).map(c => c.name),
            toPublic: e.toPublic })),
          playedSnap: (b.played || []).map(c => ({ name: c.name, action: c._playedAction,
            side: c._destinationSide, pile: c._destinationPile })),
          shownPlayed: (b.shownPlayed || []).map(c => ({ name: c.name, action: c._playedAction })),
          enemyPile: (F[0].pileStats?.discard || []).map(c => ({ name: c.name, origin: c.originSide })),
          allyPile: (E.pileStats?.discard || []).map(c => c.name),
          f1Hand: F[1].hand.map(c => c.name), used: !!E.usedEmilTentacleTrap,
          logs: (st.battleLog || []).map(String).filter(x => /触手陷阱|束缚陷阱/.test(x)) };
      }
      // ── B 全副本难度独立解锁 ──
      {
        const U = W.DungeonUnlocks;
        const missions = U.missions().map(m => m.id);
        const diffs = Object.keys(W.GameData.difficulties || {});
        const save = { ...st };
        st.dungeonUnlocks = {}; st.unlockedDifficulties = ["normal"];
        const start = Object.fromEntries(missions.map(id => [id, U.list(st, id).join()]));
        const matrix = [], cross = [];
        for (const id of missions) {
          const before = Object.fromEntries(missions.map(m => [m, U.list(st, m).join()]));
          const steps = [];
          for (let i = 0; i < diffs.length - 1; i++) {
            const cur = U.list(st, id);
            const next = U.unlockNext(st, id, cur[cur.length - 1]);
            const rest = missions.filter(m => m !== id);
            const others = rest.map(m => U.list(st, m).join());
            steps.push({ id, next, own: U.list(st, id).join(), others });
            if (others.some((x, k) => x !== before[rest[k]]))
              cross.push({ id, next, others });
          }
          matrix.push({ id, steps, final: U.list(st, id).join() });
        }
        const own = U.table(st);
        const legacy = [...(st.unlockedDifficulties || [])];
        // 老存档外溢：所有副本都被写入全档难度，但通关记录只有机械工厂
        const feats = ["clear:machine_factory@normal", "clear:machine_factory@adventure"];
        const polluted = { ...st, dungeonUnlocks: Object.fromEntries(missions.map(
          id => [id, [...diffs]])), unlockedDifficulties: [...diffs], butlerFeats: feats };
        U.migrate(polluted);
        const reclaimed = Object.fromEntries(missions.map(id => [id, U.list(polluted, id).join()]));
        out.unlock = { missions, diffs, start, matrix, cross, legacy,
          own: Object.fromEntries(Object.entries(own).map(([k, v]) => [k, v.join()])),
          reclaimed, feats: polluted.butlerFeats.length,
          hasGate: missions.every(id => U.has(st, id, "normal")) };
        st.dungeonUnlocks = save.dungeonUnlocks;
        st.unlockedDifficulties = save.unlockedDifficulties;
      }
      // ── C 齐攻 × 鬼斩 × 命运邪眼（改判 / 不发动）──
      const setup = async () => {
        await W.BattleSetup().create(st, "machine_factory", () => {}, { test: true,
          allyIds: ["emil", "chiyo", "fused_girl"], enemies: [pool()[0], pool()[1]] });
        return st.battle;
      };
      const clear = b => {
        b.animQueue = []; b.played = []; b.shownPlayed = []; st.battleLog = [];
        b.locked = false; b.judgement = null; b.fateEyePrompt = null;
        b.phase = 4; b.turn = 141; b._fateEyePendingResumes = [];
        b._fateEyeReplacementUids = []; b.reactionQueue = null;
        b.thinkingUid = null; b.comboPartnerUid = null;
        ["_fateEyeForced", "_fateEyePass", "_fateEyePassAll", "_fateEyePhaseResume",
          "_fateEyePrepareResume", "_fateEyeTurnResume", "_fateEyeAdvanceResume",
          "_fateEyeAttackResumes", "_fateEyeCardFinalizes", "_fateEyeEndPhaseResume",
          "_fateEyeEnemyPlayResume", "_fateEyeEnemyPlayCapture", "_startPhaseToken",
          "_chiyoJudgeCtx", "_shadowDanceCtx", "_fateEyeNextJudge",
          "_fateEyeJudgeDeferToken", "ghoulSwarmResume", "_deferSharePrompts"]
          .forEach(k => delete b[k]);
        b.allies.concat(b.enemies).forEach(u => {
          u.hp = u.maxHp = 5000; u.hand = []; u.statuses = []; u.intent = 9;
          u.block = 0; u.playedSlashThisTurn = false; u.skipPlayPhase = false;
          u.noResponse = false; u.ghoulBodies = 0;
          if (u.pileStats) { u.pileStats.deck = []; u.pileStats.discard = []; u.pileStats.consumed = []; }
          u.deck = u.pileStats?.deck || []; u.discard = u.pileStats?.discard || [];
        });
      };
      const setDeck = (u, cards) => { u.pileStats.deck = cards; u.deck = cards;
        u.pileStats.discard = []; u.discard = u.pileStats.discard;
        u.pileStats.consumed = []; u.consumed = u.pileStats.consumed; };
      const run = async (mode, kind) => {
        const b = await setup(); clear(b);
        const M = b.allies.find(u => u.ref === "emil"), C = b.allies.find(u => u.ref === "chiyo"),
          G = b.allies.find(u => u.ref === "fused_girl"), T = b.enemies[0];
        M.skills = [{ name: "命运邪眼" }];
        M.hand = [mk("改判红", "♥", { type: "slash" }), mk("改判红2", "♦", { type: "slash" })];
        setDeck(M, [mk("我方牌库", "♥"), mk("我方牌库2", "♦")]);
        setDeck(C, [mk("备", "♦"), mk("判红1", "♥"), mk("判黑", "♠")]);
        setDeck(G, [mk("备", "♦"), mk("判黑", "♠")]);
        setDeck(T, [mk("备", "♦"), mk("判黑", "♠")]);
        const kill = mk("杀", "♠", { type: "slash", scale: "attack", power: 0 });
        if (kind === "swarm+slash") {
          C.skills = (C.skills || []).concat([{ name: "六体女尸" }, { name: "群尸齐攻" }]);
          C.ref = "fused_girl";
        }
        if (kind === "cerberus+slash") kill.gatlingRepeats = 3;
        if (kind === "combo+slash") { kill.comboAttack = true; b.comboPartnerUid = G.uid; }
        C.hand = [kill];
        W.render();
        W.BattleSystem.useCard(st, C, T, kill);
        for (let i = 0; i < 120 && !b.fateEyePrompt; i++) { W.render(); await sleep(25); }
        const logs = () => (st.battleLog || []).map(String);
        const hang = { prompt: !!b.fateEyePrompt, locked: !!b.locked,
          hp: b.enemies.map(u => u.hp),
          dmg: logs().filter(x => /造成\d+伤害/.test(x)).length,
          rq: (b.reactionQueue || []).length,
          queue: (b._fateEyePendingResumes || []).length,
          swarm: !!b.ghoulSwarmResume,
          atk: (b._fateEyeAttackResumes || []).length,
          fin: (b._fateEyeCardFinalizes || []).length };
        let picks = 0;
        for (let i = 0; i < 60 && (b.fateEyePrompt || b.locked); i++) {
          if (b.fateEyePrompt) { W.EmilFateEye.pick(st, mode === "改判" ? 0 : null); picks++; }
          W.render(); await sleep(25);
        }
        await idle(6000);
        for (let i = 0; i < 200 && (b.animQueue?.length || b.locked
          || b._fateEyeNextJudge || b.ghoulSwarmResume); i++) { W.render(); await sleep(25); }
        const dmgLogs = logs().filter(x => /造成\d+伤害/.test(x));
        const final = { prompt: !!b.fateEyePrompt, locked: !!b.locked,
          phase: b.phase, turn: b.turn, hp: b.enemies.map(u => u.hp),
          anim: b.animQueue?.length, rq: (b.reactionQueue || []).length,
          queue: (b._fateEyePendingResumes || []).length,
          atk: (b._fateEyeAttackResumes || []).length,
          fin: (b._fateEyeCardFinalizes || []).length,
          swarm: !!b.ghoulSwarmResume, next: !!b._fateEyeNextJudge,
          resumes: { phase: !!b._fateEyePhaseResume, prep: !!b._fateEyePrepareResume,
            turn: !!b._fateEyeTurnResume, adv: !!b._fateEyeAdvanceResume } };
        return { mode, kind, picks, hang, final,
          dmgLogs, dmgCount: dmgLogs.length,
          hpLoss: 5000 - b.enemies[0].hp,
          swarmLogs: logs().filter(x => /群尸齐攻/.test(x)).length,
          swarmResumeLogs: logs().filter(x => /群尸齐攻续算/.test(x)).length,
          extraLogs: logs().filter(x => /本次杀将额外使用/.test(x)).length,
          judgeLogs: logs().filter(x => /红缨连鬼斩判定/.test(x)).length,
          eyeLogs: logs().filter(x => /命运邪眼/.test(x)).length };
      };
      for (const kind of ["swarm+slash", "cerberus+slash", "combo+slash"])
        for (const mode of ["改判", "不发动"]) out.chains.push(await run(mode, kind));
      return out;
    });
    const { trap: T, unlock: U, chains: C } = O;
    // A
    ck("S1 触手陷阱真实出牌链：技能栏/红牌可选/黑牌不可选/黑牌置灰/目标可选/发动成功/限一次",
      T.idx >= 0 && T.sel && T.choose && !T.black && T.target && T.played
      && T.used && T.f1Hand.join() === "眩晕" && T.grey >= 1, T);
    ck("S2 727 原牌飞牌动画：代价红牌推 discardBatch（明弃）+ b.played「弃置了」快照，出牌区仍显示束缚陷阱转换产物",
      T.batches.length === 1 && T.batches[0].count === 1
      && T.batches[0].cards.join() === "敌源红" && T.batches[0].toPublic
      && T.playedSnap.some(c => c.name === "敌源红" && c.action === "弃置了"
        && c.side === "enemy" && c.pile === "discard")
      && T.shownPlayed.some(c => c.name === "束缚陷阱"), T);
    ck("S3 归属守恒不变：敌方来源代价牌与转换产物都归敌方共享堆、我方堆零污染（686/723/725 同口径）",
      T.enemyPile.length === 2
      && T.enemyPile.every(c => c.origin === "enemy")
      && T.enemyPile.map(c => c.name).join() === "敌源红,束缚陷阱"
      && T.allyPile.length === 0 && T.logs.length >= 1, T);
    // B
    ck("S4 全副本独立解锁：6 个正式副本初始均只普通级、5 档难度链完整",
      U.missions.length === 6 && U.diffs.length === 5
      && Object.values(U.start).every(x => x === "normal")
      && U.matrix.every(m => m.final === U.diffs.join())
      && U.matrix.every(m => m.steps.length === 4)
      && U.hasGate, { missions: U.missions, diffs: U.diffs, start: U.start });
    ck("S5 无「一个副本解锁、其它副本同时错误解锁」BUG：6×4=24 次逐档解锁，其它副本难度链逐次零外溢",
      U.cross.length === 0
      && U.matrix.every(m => m.steps.every(s => s.others.every(x => x === "normal")
        || s.others.every(x => x.length > 0)))
      && U.legacy.length === 5 && Object.keys(U.own).length === 6,
      { cross: U.cross, legacy: U.legacy, own: U.own });
    ck("S6 老存档全局外溢按通关记录回收：机械工厂按两条通关记录递推到勇士级，其余副本锁回普通级；派生字段只是并集",
      U.reclaimed.machine_factory === "normal,adventure,warrior"
      && U.missions.filter(id => id !== "machine_factory")
        .every(id => U.reclaimed[id] === "normal")
      && U.feats === 2, U.reclaimed);
    // C
    ck("S7 齐攻 × 鬼斩 6 例（三链 × 改判/不发动）全部真实触发命运邪眼挂起：上锁、挂起期零偷偷结算、判定牌未落地",
      C.length === 6 && C.every(c => c.picks >= 1 && c.hang.prompt && c.hang.locked
        && c.hang.hp.join() === "5000,5000" && c.hang.dmg === 0
        && c.hang.queue === 0),
      C.map(c => ({ kind: c.kind, mode: c.mode, hang: c.hang })));
    const swarm = C.filter(c => c.kind === "swarm+slash");
    ck("S8 群尸齐攻 × 鬼斩：挂起期整批登记 ghoulSwarmResume，改判/不发动后两位队友虚拟杀续算全部落地、无断续",
      swarm.length === 2 && swarm.every(c => c.hang.swarm && c.swarmResumeLogs === 2
        && c.final.swarm === false
        && c.dmgLogs.length >= 3
        && c.hpLoss >= (c.mode === "改判" ? 39 : 15)
        && c.extraLogs === (c.mode === "改判" ? 1 : 0)),
      swarm.map(c => ({ mode: c.mode, swarmResumeLogs: c.swarmResumeLogs,
        dmgLogs: c.dmgLogs, hpLoss: c.hpLoss, final: c.final })));
    ck("S9 三头齐攻 / 组合进攻 × 鬼斩：改判与不发动都完整落地主杀与连击段，判定链逐张询问、无卡住",
      C.filter(c => c.kind !== "swarm+slash").length === 4
      && C.filter(c => c.kind !== "swarm+slash").every(c => c.hpLoss > 0
        && c.final.prompt === false && c.final.locked === false
        && c.final.phase === 4 && c.judgeLogs >= 1 && c.eyeLogs >= 1),
      C.filter(c => c.kind !== "swarm+slash").map(c => ({ kind: c.kind,
        mode: c.mode, hpLoss: c.hpLoss, judgeLogs: c.judgeLogs, final: c.final })));
    ck("S10 6 例收口后无残留：锁/挂起/排队链/闭包/齐攻续算态/预览暂存/动画队列全清，零卡住",
      C.every(c => !c.final.prompt && !c.final.locked && !c.final.queue
        && !c.final.atk && !c.final.fin && !c.final.swarm && !c.final.next
        && c.final.anim === 0 && c.final.rq === 0
        && Object.values(c.final.resumes).every(v => !v)),
      C.filter(c => c.final.prompt || c.final.locked || c.final.swarm
        || c.final.next || c.final.anim || c.final.atk || c.final.fin)
        .map(c => ({ kind: c.kind, mode: c.mode, final: c.final })));
    const bad = errors.filter(e => !/favicon|net::ERR_FILE_NOT_FOUND/.test(e));
    ck("S11 全程零 JS 错误", bad.length === 0, bad.slice(0, 5));
  } catch (e) {
    fail++; console.log("FATAL " + (e && e.stack || e));
  } finally {
    await br.close();
  }
  console.log(`\n727 触手陷阱原牌飞牌 / 全副本难度独立 / 齐攻×鬼斩命运双路径实机  ${pass} 通过 / ${fail} 失败`);
  process.exit(fail ? 1 : 0);
})();
