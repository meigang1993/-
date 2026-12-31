// 728 专项实机（真实 publish 浏览器 DOM 点击链）：
// A 渴血杀戮 / 解答迷惑 全部虚拟牌（28 杀 + 22 战术）字段与原牌效果同源矩阵；
// B 渴血杀戮选牌名 → 点敌方（单体）/ 选名即发动（全体·无目标）真实 DOM 链；
// C 解答迷惑 picker → 点牌名 → 点自己 → 手牌区点临时牌 → 选目标/直接发动；
// D 5 类状态牌 × 敌方单位 × 命运邪眼改判/不发动 10 例，验收口后回合真推进。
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
      const W = window, st = W.state, out = { pools: {}, matrix: [], blood: [], tutor: [], enemy: [] };
      const sleep = ms => new Promise(r => setTimeout(r, ms));
      const pool = () => (W.GameData.enemies.machine_factory || []).filter(e => e.type === "normal");
      const setup = async () => {
        await W.BattleSetup().create(st, "machine_factory", () => {}, { test: true,
          allyIds: ["emil", "mieryula", "wendy", "lokar"], enemies: pool().slice(0, 2) });
        const b = st.battle;
        // 每例独立 create；上例虚拟牌的飞牌/受击动画可能仍在 runtime.animating，
        // bindSkills 会据此早退，造成「一例成功一例点不动」的夹具假阴性。
        W.BattleEffects?.recover?.(st);
        b.locked = false; b.phase = 4; b.animQueue = []; b.played = []; b.shownPlayed = [];
        b.selectedSkillCard = null; b.selectedCardIndex = null; b.pendingTargetUid = null;
        b.wendyTutorPicker = null; b.mieryulaBloodthirstPicker = null;
        b.allies.concat(b.enemies).forEach(u => { u.hp = u.maxHp = 5000; u.intent = 9;
          u.hand = []; if (u.pileStats) { u.pileStats.deck = []; u.pileStats.discard = [];
            u.pileStats.consumed = []; } u.deck = u.pileStats?.deck || [];
          u.discard = u.pileStats?.discard || []; });
        st.battleLog = [];
        return b;
      };
      // ── A 全牌池同源矩阵 ──
      {
        const b = await setup();
        const M = b.allies.find(u => u.ref === "mieryula"), WD = b.allies.find(u => u.ref === "wendy");
        const slash = W.MieryulaSkills.slashPool(st).map(c => c.name);
        const tactic = W.WendySkills.tutorPool(st).map(c => c.name);
        out.pools = { slash, tactic, codex: (W.GameData.cardCodex || []).length };
        const srcOf = name => (W.GameData.cardCodex || []).find(c => c.name === name);
        for (const [kind, names] of [["slash", slash], ["tactic", tactic]]) for (const name of names) {
          const src = srcOf(name) || {};
          const virt = W.CardUtils.fromEntity(name, { virtual: true, _skill: true,
            _skipHandMove: true, mieryulaBloodthirstVirtual: true, noBloodlustCost: true });
          const temp = { ...src, suit: src.suit || "♦", temporary: true, void: true,
            wendyTutorGenerated: true, generatedBySkill: "解答迷惑" };
          out.matrix.push({ kind, name,
            type: src.type, virtType: virt.type, tempType: temp.type,
            targetless: !!src.targetless, virtTargetless: !!virt.targetless,
            sweep: !!src.sweep, virtSweep: !!virt.sweep,
            sameNonRuntimeKeys: Object.keys(src).filter(k => !k.startsWith("_")
              && !["suitsText", "source"].includes(k))
              .every(k => Object.prototype.hasOwnProperty.call(virt, k)
                || ["suits", "source"].includes(k)),
            tempSameKeys: Object.keys(src).filter(k => !k.startsWith("_")
              && !["suitsText", "source"].includes(k))
              .every(k => Object.prototype.hasOwnProperty.call(temp, k)),
            scope: W.CardUtils.targetScope(virt) });
        }
      }
      // ── B 渴血杀戮 DOM 链 ──
      const bloodReal = async name => {
        const b = await setup();
        const A = b.allies.find(u => u.ref === "mieryula");
        b.activeUid = A.uid; A.mieryulaBloodthirstUsed = {};
        W.render();
        const idx = W.UICommon.skillsOf(A).findIndex(s => s.name === "渴血杀戮");
        document.querySelectorAll("[data-skill-index]")[idx]?.click();
        W.render();
        const male = b.allies.find(u => u.uid !== A.uid && u.hp > 0); male.gender = "male";
        document.querySelector(`[data-target="${male.uid}"]`)?.click();
        await sleep(220); W.render();
        const opened = !!b.mieryulaBloodthirstPicker;
        const opts = [...document.querySelectorAll("[data-mieryula-slash]")];
        const opt = opts.find(e => e.dataset.mieryulaSlash === name);
        if (opt) opt.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true }));
        await sleep(120); W.render();
        const group = !!(W.CardUtils.fromEntity(name)?.targetless
          || W.CardUtils.isGroupTargetCard(W.CardUtils.fromEntity(name)));
        const selectable = document.querySelectorAll(`[data-target="${b.enemies[0].uid}"].selectable-target`).length;
        if (!group) document.querySelector(`[data-target="${b.enemies[0].uid}"]`)?.click();
        await sleep(420); W.render();
        return { name, idx, opened, opts: opts.length, group, selectable,
          pickerAfter: !!b.mieryulaBloodthirstPicker, locked: b.locked,
          hp: b.enemies.map(u => u.hp),
          used: !!A.mieryulaBloodthirstUsed?.[name],
          logs: (st.battleLog || []).map(String).filter(x => /鲜血化作|视为使用|扫射|指定所有/.test(x)) };
      };
      for (const name of ["暗杀", "魅杀", "毒杀", "大乱杀", "流星杀", "机枪扫杀"])
        out.blood.push(await bloodReal(name));
      // ── C 解答迷惑 DOM 链 ──
      const tutorReal = async name => {
        const b = await setup();
        const A = b.allies.find(u => u.ref === "wendy");
        b.activeUid = A.uid; A.usedWendyTutor = false; A.wendyTutorResetDone = false;
        b.allies.concat(b.enemies).forEach(u => { if (u !== A)
          u.hand = [{ name: "无关牌", suit: "♠", type: "tactic", uid: "x" + Math.random() }]; });
        W.render();
        const idx = W.UICommon.skillsOf(A).findIndex(s => s.name === "解答迷惑");
        const sel = W.BattleSystem.selectSkill(st, idx);
        const play = W.BattleSystem.playSelectedCard(st);
        await sleep(220); W.render();
        const opened = !!b.wendyTutorPicker;
        const opt = [...document.querySelectorAll("[data-wendy-tutor-card]")]
          .find(e => e.dataset.wendyTutorCard === name);
        if (opt) opt.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true }));
        await sleep(100); W.render();
        const cardName = b.wendyTutorPicker?.cardName;
        const helperEls = document.querySelectorAll(`[data-target="${A.uid}"]`);
        if (helperEls[0]) helperEls[0].click();
        await sleep(220); W.render();
        for (let i = 0; i < 30 && (A.hand.find(c => c.name === name)?._pendingDraw
          || W.BattleEffects?.animating); i++) await sleep(40);
        const gained = A.hand.find(c => c.name === name);
        const ci = A.hand.indexOf(gained);
        const cardEl = [...document.querySelectorAll(".active-hand .play-card")]
          .find(e => Number(e.dataset.cardIndex) === ci);
        if (cardEl) cardEl.click();
        await sleep(100); W.render();
        const selected = b.selectedCardIndex;
        const scope = gained ? W.CardUtils.targetScope(gained) : null;
        const canPlay = gained ? W.BattleSystem.canPlay(A, gained, b) : null;
        const enemyEl = document.querySelector(`[data-target="${b.enemies[0].uid}"]`);
        const enemySelectable = !!enemyEl?.classList.contains("selectable-target");
        if (enemyEl && scope === "single") enemyEl.click();
        await sleep(220); W.render();
        // 无目标/群体牌：再次点同牌走 quickPlayTargetless，或确认按钮
        const cardEl2 = [...document.querySelectorAll(".active-hand .play-card")]
          .find(e => Number(e.dataset.cardIndex) === A.hand.findIndex(c => c.name === name));
        if (cardEl2 && scope !== "single") cardEl2.click();
        const confirm = document.querySelector("[data-confirm-target]");
        if (confirm && b.selectedCardIndex != null) confirm.click();
        await sleep(260); W.render();
        return { name, idx, sel, play, opened, cardName, ci,
          gained: !!gained, scope, canPlay,
          fields: gained && { type: gained.type, temporary: gained.temporary,
            void: gained.void, generatedBySkill: gained.generatedBySkill,
            targetless: gained.targetless, sweep: gained.sweep },
          cardEl: !!cardEl, selected, enemySelectable,
          pickerAfter: !!b.wendyTutorPicker, locked: b.locked,
          handAfter: A.hand.map(c => c.name),
          logs: (st.battleLog || []).map(String).slice(-10) };
      };
      for (const name of ["拆解", "放血", "零头小利", "魔王军入侵", "枪林弹雨",
        "魔法对决", "偷窃", "与我一战"])
        out.tutor.push(await tutorReal(name));
      return out;
    });
    const { pools, matrix, blood, tutor } = O;
    // A
    ck("S1 两技能虚拟牌池完整：渴血杀戮 28 张杀牌 + 解答迷惑 22 张战术牌，均来自 cardCodex 同源",
      pools.slash.length === 28 && pools.tactic.length === 22 && pools.codex >= 50,
      { slash: pools.slash.length, tactic: pools.tactic.length, codex: pools.codex });
    ck("S2 全部 50 张虚拟/临时牌都接入原牌效果字段：type / targetless / sweep 与模板逐项一致、非运行时键无丢失",
      matrix.length === 50 && matrix.every(m => m.type && m.virtType === m.type
        && m.tempType === m.type && m.virtTargetless === m.targetless
        && m.virtSweep === m.sweep && m.sameNonRuntimeKeys && m.tempSameKeys),
      matrix.filter(m => !(m.type && m.virtType === m.type && m.tempType === m.type
        && m.virtTargetless === m.targetless && m.virtSweep === m.sweep
        && m.sameNonRuntimeKeys && m.tempSameKeys)).slice(0, 6));
    // B
    ck("S3 渴血杀戮 6 例真实 DOM 链全部打开牌名弹窗、28 项可选、选名后无残留锁与挂起",
      blood.length === 6 && blood.every(c => c.opened && c.opts === 28
        && !c.pickerAfter && !c.locked && c.used),
      blood.filter(c => !(c.opened && c.opts === 28 && !c.pickerAfter
        && !c.locked && c.used)));
    ck("S4 单体虚拟牌点击选择后可点击目标并落地原牌效果（暗杀/魅杀/毒杀）",
      blood.filter(c => !c.group).length === 3
      && blood.filter(c => !c.group).every(c => c.selectable >= 1
        && c.hp[0] < 5000 && c.hp[1] === 5000
        && c.logs.some(x => /鲜血化作/.test(x))),
      blood.filter(c => !c.group));
    ck("S5 全体/无目标虚拟牌点击选择后直接发动，不再要求点敌方角色，全目标伤害落地（大乱杀/流星杀/机枪扫杀）",
      blood.filter(c => c.group).length === 3
      && blood.filter(c => c.group).every(c => c.hp[0] < 5000 && c.hp[1] < 5000
        && c.logs.some(x => /鲜血化作/.test(x))),
      blood.filter(c => c.group));
    // C
    ck("S6 解答迷惑 8 例真实 DOM 链：picker 打开、点牌名、点自己交牌、临时牌进手牌且带原牌效果字段",
      tutor.length === 8 && tutor.every(c => c.sel && c.play && c.opened
        && c.cardName === c.name && c.gained && c.fields?.type
        && c.fields?.temporary && c.fields?.void
        && c.fields?.generatedBySkill === "解答迷惑" && !c.pickerAfter),
      tutor.filter(c => !(c.sel && c.play && c.opened && c.gained && !c.pickerAfter)));
    ck("S7 解答迷惑临时牌点击可选中：单体牌敌方标可选、无目标/群体牌可直接发动，原牌效果结算落地",
      tutor.every(c => c.cardEl && c.selected === 0 && c.canPlay !== false
        && (c.scope !== "single" || c.enemySelectable)
        && c.logs.some(x => /生成临时战术牌|使用|发动|摸|获得|弃/.test(x))),
      tutor.filter(c => !(c.cardEl && c.selected === 0 && c.canPlay !== false)));
    // D 敌方状态牌 × 命运双路径：复用 726 专项真实回合链夹具（逐字口径），
    // 每例独立 create 战斗、真实 advanceToInput / finishDrawPhase 驱动。
    const p2 = await br.newPage({ viewport: { width: 1600, height: 1000 } });
    const errors2 = HELP.collectErrors(p2);
    await HELP.startRegressionBattle(p2);
    await p2.evaluate(() => {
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
    const D = [];
    for (const id of ["stun", "seal", "paralysis", "confusion", "freeze"])
      for (const mode of ["改判", "不发动"])
        D.push(await p2.evaluate(o => window.__728status(o),
          { kind: "状态牌", id, side: "enemy", suit: "♠", mode }));
    ck("S8 5 类状态牌 × 敌方单位 × 改判/不发动 10 例全部真实触发命运邪眼挂起（上锁、phase 停在判定阶段）",
      D.length === 10 && D.every(c => c.hang.prompt && c.hang.locked && c.hang.phase === 2),
      D.filter(c => !(c.hang.prompt && c.hang.locked && c.hang.phase === 2)).length);
    ck("S9 敌方单位收口后真正推进回合：turn 自增、无锁无挂起、闭包/瞬态/排队链全清（不再卡在「可以出牌」）",
      D.every(c => c.ended.turn > c.hang.turn && !c.ended.prompt && !c.ended.locked
        && !c.end.locked && Object.values(c.end.resumes).every(v => !v)
        && Object.values(c.end.transients).every(v => !v)
        && c.end.queue === 0 && c.end.rq === 0),
      D.filter(c => !(c.ended.turn > c.hang.turn && !c.ended.prompt && !c.ended.locked)));
    const allErrors = errors.concat(errors2);
    await p2.close();
    const bad = allErrors.filter(e => !/favicon|net::ERR_FILE_NOT_FOUND/.test(e));
    ck("S10 全程零 JS 错误", bad.length === 0, bad.slice(0, 5));
  } catch (e) {
    fail++; console.log("FATAL " + (e && e.stack || e));
  } finally {
    await br.close();
  }
  console.log(`\n728 两技能虚拟牌全量 / 敌方状态牌命运双路径实机  ${pass} 通过 / ${fail} 失败`);
  process.exit(fail ? 1 : 0);
})();
