// 673 真实 publish 浏览器实机：三决斗牌双方多杀收敛 / AI 不会一直打出，
// 以及「支援」偶发界面卡顿无响应（克罗研究记录补跑二次挂起）真 BUG 修复。
// 三决斗牌走真实 BattleSystem.useCard 结算链；支援走真实 selectCard → supportHandoff
// → supportCardIndex → resolveSupportHandoff → resumeInterruptedActions 链。
process.env.PLAYWRIGHT_BROWSERS_PATH = process.env.PLAYWRIGHT_BROWSERS_PATH || "/data/workspace/.pw-browsers";
const path = require("path");
const { chromium } = require(require.resolve("playwright", { paths: [__dirname, "/data/workspace/repo"] }));
const HELP = require(path.join(__dirname, "..", "tests", "helpers", "preview-game.js"));
const R = [];
const ck = (n, ok, d) => { R.push([n, !!ok]); console.log(`${ok ? "OK" : "FAIL"} ${n}${d !== undefined ? " — " + JSON.stringify(d).slice(0, 1200) : ""}`); };
const sleep = ms => new Promise(r => setTimeout(r, ms));

(async () => {
  const br = await chromium.launch({ headless: true });
  const page = await br.newPage({ viewport: { width: 1600, height: 1000 } });
  const errors = HELP.collectErrors(page);
  try {
    await HELP.startRegressionBattle(page);
    // ── A：三决斗牌，双方多杀，玩家发起 / AI 发起 ──
    const A = await page.evaluate(async () => {
      const W = window, st = W.state, b = st.battle;
      const out = {};
      const mk = (uid, name, side, over) => Object.assign({ uid, name, side,
        hp: 90000, maxHp: 90000, block: 0, hand: [], discard: [], consumed: [],
        statuses: [], battleRelics: [], skills: [], deck: [], intent: 3,
        stats: { attack: 210, magic: 186, speed: 10, bloodlust: 3, handLimit: 99 } }, over || {});
      const K = (name, scale, extra) => ({ name, type: "slash", suit: "♠", scale,
        noIntentCost: true, ignoreResponse: true, ...(extra || {}) });
      const reset = (myHand, foeHand) => {
        b.locked = false; b.animQueue = []; b.played = []; b.shownPlayed = [];
        b.reactionQueue = null; b.counterTrigger = null; b.counterTriggerQueue = [];
        b.cardResumeQueue = null; b.krowRepeatResume = null; b.supportHandoff = null;
        b.phase = 4; b.activeUid = "a0"; b.roundOrder = ["a0", "e0"]; b.roundIndex = 0;
        b.pendingVictory = false; b.pendingDefeat = false; b.victoryScreen = false;
        b.defeat = false; b.testComplete = false; b._damageDepth = 0;
        st.log = []; st.battleLog = [];
        while (b.allies.length < 2) b.allies.push({});
        while (b.enemies.length < 2) b.enemies.push({});
        const shape = (arr, i, data) => { const u = arr[i]; for (const k of Object.keys(u)) delete u[k]; Object.assign(u, data); return u; };
        const P = shape(b.allies, 0, mk("a0", "玩家", "ally", { hand: myHand.map(x => ({ ...x })) }));
        shape(b.allies, 1, mk("a1", "影", "ally", { hp: 0, maxHp: 0 }));
        const E = shape(b.enemies, 0, mk("e0", "AI", "enemy", { hand: foeHand.map(x => ({ ...x })) }));
        shape(b.enemies, 1, mk("e1", "影", "enemy", { hp: 0, maxHp: 0 }));
        return { P, E };
      };
      const logs = () => (st.log || []).map(x => String(x.text || x)).join(" | ");
      const runDuel = (name, card, myN, foeN, slash, actorSide) => {
        const hands = n => Array.from({ length: n }, (_, i) => slash(i));
        const { P, E } = reset(hands(myN), hands(foeN));
        const actor = actorSide === "enemy" ? E : P, target = actorSide === "enemy" ? P : E;
        const t0 = performance.now();
        let err = "";
        try { W.BattleSystem.useCard(st, actor, target, { ...card }); } catch (e) { err = String(e.message || e); }
        const ms = performance.now() - t0, L = logs();
        const seq = [...L.matchAll(/ (玩家|AI) 在[^。|]*?中打出/g)].map(m => m[1]);
        return { name, card: card.name, actorSide, myN, foeN, ms: Math.round(ms), err,
          seq, alt: seq.length > 1 && seq.every((x, i) => i === 0 || x !== seq[i - 1]),
          pPlays: seq.filter(x => x === "玩家").length, ePlays: seq.filter(x => x === "AI").length,
          handLeft: [P.hand.length, E.hand.length], anim: b.animQueue.length,
          duelEnd: /无法继续打出|无法使用或打出响应牌/.test(L), damage: /造成\d+伤害/.test(L) };
      };
      const ATK = i => K("杀（普攻）" + i, "attack");
      const MAG = i => K("魅杀" + i, "magic");
      const PL = i => ({ name: "淫杀" + i, type: "slash", suit: "♠", scale: "magic",
        pleasureKill: true, noIntentCost: true, ignoreResponse: true });
      const red = W.CardUtils.cloneEntity("与我一战", {});
      const black = W.CardUtils.cloneEntity("魔法对决", {});
      const ple = { name: "淫斗", type: "tactic", suit: "♥", pleasureDuel: true, ignoreResponse: true };
      out.cases = [
        runDuel("与我一战·玩家发起各12杀", red, 12, 12, ATK, "ally"),
        runDuel("与我一战·AI发起各12杀", red, 12, 12, ATK, "enemy"),
        runDuel("魔法对决·玩家发起各12杀", black, 12, 12, MAG, "ally"),
        runDuel("魔法对决·AI发起各12杀", black, 12, 12, MAG, "enemy"),
        runDuel("与我一战·双方各40杀", red, 40, 40, ATK, "ally"),
        runDuel("魔法对决·双方各40杀", black, 40, 40, MAG, "enemy"),
      ];
      // 淫斗独立收敛口径：99 轮硬上限、双方淫杀全部耗尽、单次伤害
      const pleasure = n => {
        const hands = k => Array.from({ length: k }, (_, i) => PL(i));
        const { P, E } = reset(hands(n), hands(n));
        const t0 = performance.now();
        W.BattleSystem.useCard(st, P, E, { ...ple });
        const L = logs();
        return { n, ms: Math.round(performance.now() - t0), rounds: Number((L.match(/（(\d+)轮拼杀）/) || [])[1] || 0),
          handLeft: [P.hand.length, E.hand.length], damage: /造成186伤害/.test(L),
          anim: b.animQueue.length, log: L.slice(0, 260) };
      };
      out.pleasure = [pleasure(12), pleasure(40), pleasure(60)];
      // AI 自动出牌：AI 手握三决斗牌 + 16 张杀，验证 48 步上限未触发且正常收敛
      const { E } = reset([], []);
      E.hand = [red, black, ple, ...Array.from({ length: 8 }, (_, i) => ATK(i)),
        ...Array.from({ length: 8 }, (_, i) => MAG(i))];
      E.intent = 99;
      let steps = 0, guardHit = false;
      const inst = W.BattleAutoEnemy({ combat: W.BattleSystem,
        record: (s, t) => { if (String(t).includes("达到上限")) guardHit = true; W.BattleLog.add(s, t); },
        wait: async () => {}, waitEffects: async () => {}, isCurrentState: () => true,
        reactionPending: () => !!(b.locked || b.reactionQueue?.length || b.counterTrigger),
        isKillCard: W.CardUtils.isKillCard, nextAnim: () => ++steps });
      const origPush = b.animQueue.push;
      b.animQueue.push = function (...es) {
        const r = origPush.apply(this, es);
        for (const e of es) if (e.type === "enemyPlay" && e.commit) {
          e.commit(); const i = this.indexOf(e); if (i >= 0) this.splice(i, 1);
        }
        return r;
      };
      const t0 = performance.now();
      await inst(st, E, null, null);
      b.animQueue.push = origPush;
      out.auto = { ms: Math.round(performance.now() - t0), steps, guardHit,
        duelsInLog: (logs().match(/发起与我一战|发起魔法对决|使用淫斗/g) || []).length,
        handLeft: E.hand.length, logTail: logs().slice(-260) };
      // AI 只剩决斗牌时的真实 BattleAI.choose：目标有对应杀（会反噬）不选、无对应杀才选，
      // 与 668 canClash 单一真相源同源 —— 也是「AI 不会一直打出决斗」的决策层证据。
      const chooseWith = foeHand => {
        const bb = { ...b, allies: [mk("a0", "玩家", "ally", { hand: foeHand })],
          enemies: [mk("e0", "AI", "enemy", { hand: [{ ...red }], intent: 3 })] };
        const mv = W.BattleAI.choose(bb, bb.enemies[0], () => true);
        return { card: mv?.card?.name || null, target: mv?.target?.name || null };
      };
      out.aiChoose = { danger: chooseWith([ATK(0)]), safe: chooseWith([K("风杀", "speed")]) };
      out.meta = document.querySelector('meta[name="game-build"]')?.content || "";
      return out;
    });
    const clash = A.cases;
    // st.log 只保留最近若干条战报，40 杀时打出序列会被截断；动画队列是全量真相源。
    ck("S1 三决斗牌双方 12/40 杀严格交替、同步收敛（≤200ms）、全量动画=双方杀数+2、手牌清空、单次伤害",
      clash.length === 6 && clash.every(c => !c.err && c.ms <= 200
        && c.alt && c.pPlays === c.ePlays && c.anim === c.myN + c.foeN + 2
        && c.handLeft.every(n => n === 0) && c.duelEnd && c.damage),
      clash.map(c => ({ n: c.name, ms: c.ms, alt: c.alt, p: c.pPlays, e: c.ePlays, anim: c.anim, err: c.err })));
    ck("S2 淫斗 99 轮硬上限：12/40/60 淫杀分别 24/80/99 轮收敛、前两组淫杀耗尽、60 组由上限截断",
      A.pleasure[0].rounds === 24 && A.pleasure[1].rounds === 80 && A.pleasure[2].rounds === 99
      && A.pleasure.slice(0, 2).every(p => p.handLeft.every(n => n === 0))
      && A.pleasure[2].handLeft.some(n => n > 0)
      && A.pleasure.every(p => p.damage && p.ms <= 200 && p.anim === 2),
      A.pleasure);
    ck("S3 AI 自动出牌链收敛：48 步上限未触发、决斗牌不反复发起、AI 决策按反噬风险选/弃决斗",
      A.auto.steps < 48 && !A.auto.guardHit && A.auto.handLeft === 0 && A.auto.ms <= 5000
      && A.aiChoose.danger.card === null && A.aiChoose.safe.card === "与我一战",
      { ...A.auto, aiChoose: A.aiChoose });
    ck("S4 版本戳为当前 build（≥751）", Number((A.meta.match(/-(\d+)$/) || [])[1] || 0) >= 751, A.meta);

    // ── B：支援挂起 / 克罗研究记录补跑，8 轮真实 UI 链 ──
    const B = await page.evaluate(async () => {
      const W = window, st = W.state, b = st.battle;
      const mk = (uid, name, side, hand, over) => Object.assign({ uid, name, side,
        hp: 100, maxHp: 100, block: 0, hand: hand.slice(), discard: [], consumed: [],
        statuses: [], battleRelics: [], skills: [], intent: 3,
        stats: { attack: 20, magic: 10, bloodlust: 3, handLimit: 99 } }, over || {});
      const C = (name, extra) => ({ name, type: "tactic", suit: "♠", ...(extra || {}) });
      const shape = (arr, i, data) => { while (arr.length <= i) arr.push({}); const u = arr[i]; for (const k of Object.keys(u)) delete u[k]; return Object.assign(u, data); };
      const reset = krow => {
        b.locked = false; b.animQueue = []; b.played = []; b.shownPlayed = [];
        b.reactionQueue = null; b.counterTrigger = null; b.counterTriggerQueue = [];
        b.cardResumeQueue = null; b.krowRepeatResume = null; b.supportHandoff = null;
        b.supportCardIndex = null; b.selectedCardIndex = null; b.selectedSkillCard = null;
        b.pendingTargetUid = null; b.phase = 4; b.activeUid = "a0";
        b.roundOrder = ["a0", "a1", "e0"]; b.roundIndex = 0;
        b.pendingVictory = false; b.pendingDefeat = false; b.victoryScreen = false;
        b.defeat = false; b.testComplete = false; b._damageDepth = 0;
        st.log = []; st.battleLog = [];
        const support = C("支援", { support: true, supportChoice: true, allyTarget: true, excludeSelf: true });
        const A0 = shape(b.allies, 0, mk("a0", "玩家", "ally",
          [support, C("闪"), C("杀")], { battleRelics: krow ? ["克罗研究记录"] : [] }));
        const M = shape(b.allies, 1, mk("a1", "队友", "ally", []));
        const E = shape(b.enemies, 0, mk("e0", "敌人", "enemy", []));
        return { A0, M, E };
      };
      const logs = () => (st.log || []).map(x => String(x.text || x)).join(" | ");
      // 738 后 waitEffects 走 whenIdleSafe：交互先落地、动画由后续 render 驱动，
      // 单次 600ms 快照可能拍在 drain 刚起步的时点；按真实链口径轮询到收口。
      const idleProbe = async () => {
        for (let i = 0; i < 60; i++) {
          const ok = await Promise.race([
            W.BattleEffects.whenIdle().then(() => true),
            new Promise(r => setTimeout(() => r(false), 40)),
          ]);
          if (ok) return true;
          W.render?.();
          await new Promise(r => setTimeout(r, 20));
        }
        return false;
      };
      const rounds = [];
      for (let n = 0; n < 8; n++) {
        const krow = n % 2 === 1;
        const { A0, M } = reset(krow);
        const r = { n, krow };
        let err = "";
        try {
          W.BattleSystem.selectCard(st, 0); // ① 点【支援】
          r.use = { handoff: !!b.supportHandoff, hand: A0.hand.map(c => c.name),
            krowPending: !!b.krowRepeatResume, anim: b.animQueue.length };
          b.supportCardIndex = 1; W.render?.(); // ② 手牌区选牌
          await W.resolveSupportHandoff(M.uid); // ③ 点队友
          r.done = { handoff: !!b.supportHandoff, krowPending: !!b.krowRepeatResume,
            matHand: M.hand.map(c => c.name), anim: b.animQueue.length,
            draining: W.BattleEffects.draining, animating: W.BattleEffects.animating,
            locked: !!b.locked, cardResume: b.cardResumeQueue?.length || 0 };
          r.idle = await idleProbe();
          await new Promise(res => setTimeout(res, 350));
          r.final = { handoff: !!b.supportHandoff, anim: b.animQueue.length,
            draining: W.BattleEffects.draining, animating: W.BattleEffects.animating,
            log: logs() };
        } catch (e) { err = String(e.stack || e).slice(0, 400); }
        r.err = err;
        rounds.push(r);
      }
      return { rounds };
    });
    const ok = r => !r.err && r.use?.handoff && r.use.krowPending === r.krow
      && r.done?.handoff === false && r.done?.krowPending === false
      && !r.done.locked && r.done.cardResume === 0 && r.idle === true
      && r.final?.handoff === false && !r.final.draining && !r.final.animating
      && (!r.krow ? r.done.matHand.length === 1
        : r.done.matHand.length === 2 && /克罗研究记录触发，支援额外结算一次/.test(r.final.log)
          && (r.final.log.match(/支援：玩家 将1张手牌交给队友。/g) || []).length === 2);
    ck("S5 支援 8 轮真实 UI 链：挂起必清、无残留动画/锁、克罗记录轮即时交第二张牌且不再二次挂起",
      B.rounds.length === 8 && B.rounds.every(ok),
      B.rounds.map(r => ({ n: r.n, krow: r.krow, handoff: r.done?.handoff,
        final: r.final?.handoff, mat: r.done?.matHand, idle: r.idle, err: r.err })));
    ck("S6 全程零 JS 错误", errors.length === 0, errors);
  } catch (e) {
    console.log("FATAL " + String(e.stack || e).slice(0, 900));
    R.push(["FATAL", false]);
  } finally { await br.close(); }
  const bad = R.filter(([, ok]) => !ok);
  console.log(`\n673 三决斗牌收敛与支援补跑挂起修复实机  ${R.length - bad.length} / ${R.length}`);
  if (bad.length) process.exitCode = 1;
})();
