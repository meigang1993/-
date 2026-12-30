// 720 专项（真实 publish 浏览器）：
// ① 敌方完整 6 阶段（准备/判定/摸牌/出牌/弃牌/结束）× 命运邪眼挂起改判/不发动
//    12 例：不卡住、不提前收口回合、弹窗不闪空窗；
// ② 通用 AI【拆解】不再对空手 / 只有状态牌的对手出牌；
// ③ 触手陷阱不能指定持【眩晕】状态牌的敌方角色；
// ④ 触手爱抚具备快乐攻击特效；
// ⑤ 神影手不能指定没有牌的敌方角色。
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
    // ── A 敌方 6 阶段矩阵（每例独立 evaluate，避免上例异步回合链干扰）──
    const phases = [];
    for (const phase of [1, 2, 3, 4, 5, 6]) for (const mode of ["改判", "不发动"])
      phases.push(await p.evaluate(async ({ phase, mode }) => {
        const W = window, st = W.state, sleep = ms => new Promise(r => setTimeout(r, ms));
        const pool = (W.GameData.enemies.machine_factory || []).filter(e => e.type === "normal");
        await W.BattleSetup().create(st, "machine_factory", () => {}, { test: true,
          allyIds: ["emil", "lokar"], enemies: [pool[0], pool[1]] });
        const b = st.battle;
        const M = b.allies.find(u => u.ref === "emil"), E = b.enemies[0];
        let sq = 0;
        const mk = (n, suit, x = {}) => ({ name: n, suit, type: "tactic", power: 0,
          uid: "t720_" + (sq++) + "_" + Math.random().toString(36).slice(2), ...x });
        b.animQueue = []; b.played = []; st.battleLog = []; b.locked = false;
        b.judgement = null; b.fateEyePrompt = null; b.phase = 4; b.turn = 141;
        b._fateEyePendingResumes = []; b._fateEyeReplacementUids = [];
        b.reactionQueue = null; b.thinkingUid = null; b.comboPartnerUid = null;
        b.demonInvasionResume = null; b.manualDodgeResume = null;
        ["_fateEyeForced", "_fateEyePass", "_fateEyePhaseResume", "_fateEyePrepareResume",
          "_fateEyeTurnResume", "_fateEyeAttackResumes", "_fateEyeCardFinalizes",
          "_fateEyeEnemyPlayResume", "_fateEyeEnemyPlayCapture", "_fateEyeEndPhaseResume",
          "_startPhaseToken", "_chiyoJudgeCtx", "_shadowDanceCtx", "_chelseaPhantomAdvanceToken"]
          .forEach(k => delete b[k]);
        b.allies.concat(b.enemies).forEach(u => {
          u.hp = u.maxHp = 5000; u.hand = []; u.statuses = []; u.intent = 9; u.block = 0;
          u.playedSlashThisTurn = false; u.skipPlayPhase = false; u.noResponse = false;
          u.skills = u === M ? [{ name: "命运邪眼" }] : [];
          u.ai = "machine_grunt"; u.ref = "";
          if (u.pileStats) { u.pileStats.deck = []; u.pileStats.discard = []; u.pileStats.consumed = []; }
          u.deck = u.pileStats?.deck || []; u.discard = u.pileStats?.discard || [];
        });
        M.ref = "emil";
        M.hand = [mk("改判红", "♥", { type: "slash" }), mk("备用", "♣")];
        const setDeck = (u, cards) => {
          u.pileStats.deck = cards; u.deck = cards;
          u.pileStats.discard = []; u.discard = u.pileStats.discard;
          u.pileStats.consumed = []; u.consumed = u.pileStats.consumed;
        };
        setDeck(M, [mk("我方牌库", "♥"), mk("我方牌库2", "♦")]);
        setDeck(E, [mk("敌判定黑", "♠"), mk("敌判定红", "♥"), mk("备", "♦")]);
        b.enemies.forEach(u => { if (u !== E) setDeck(u, [mk("备牌", "♠")]); });
        E.stats = { ...(E.stats || {}), speed: 99 };
        b.activeUid = E.uid; b.phase = phase;
        W.render();
        const resumes = () => ({ phase: !!b._fateEyePhaseResume, prep: !!b._fateEyePrepareResume,
          turn: !!b._fateEyeTurnResume, enemy: !!b._fateEyeEnemyPlayResume,
          endPhase: !!b._fateEyeEndPhaseResume,
          atk: (b._fateEyeAttackResumes || []).length, fin: (b._fateEyeCardFinalizes || []).length,
          rq: (b.reactionQueue || []).length });
        const snap = tag => ({ tag, phase: b.phase, turn: b.turn, activeUid: b.activeUid,
          prompt: !!b.fateEyePrompt, locked: !!b.locked, resumes: resumes(),
          popup: document.querySelector(".judgement-popup")?.textContent?.slice(0, 100) || "",
          endPhaseStep: b.endPhaseStep ?? null, prepareStep: b.prepareStep ?? null,
          anim: (b.animQueue || []).length, logs: (st.battleLog || []).map(String).slice(-8) });
        // phase setter 在阶段入口同步注入一次真实拦截层挂起（与真实 guardDraw 同形）。
        let injected = false, resumeCalls = 0, injection = null;
        const setterLog = [];
        let _phase = b.phase;
        Object.defineProperty(b, "phase", { configurable: true, get: () => _phase,
          set: v => {
            _phase = v;
            if (!injected && v === phase) setterLog.push({ v, uid: b.activeUid, E: E.uid,
              locked: !!b.locked, turn: b.turn });
            if (injected || v !== phase || b.activeUid !== E.uid || b.locked) return;
            const I = W.EmilFateEyeIntercept;
            const resume = state => {
              resumeCalls++;
              const forced = I.forcedCard(state);
              const card = forced || E.deck?.pop() || { suit: "♠", name: "判定" };
              b.animQueue.push({ id: W.GameRandom?.id?.("j") || "j" + Math.random(),
                type: "judgement", skill: "阶段注入判定", suit: card.suit, name: card.name,
                card, uid: E.uid, success: ["♥", "♦"].includes(card.suit),
                discardTo: E.pileStats?.discard || [] });
              return true;
            };
            if (I.shouldAsk(st, E, "阶段注入判定", resume)) {
              injected = true; injection = snap("injected");
            }
          } });
        const popups = [];
        const timer = setInterval(() => popups.push(
          document.querySelector(".judgement-popup")?.textContent?.slice(0, 100) || ""), 30);
        W.BattleSystem.advanceToInput(st, () => W.render?.());
        const waitFor = async (cond, max = 200) => {
          for (let i = 0; i < max && !cond(); i++) await sleep(30);
        };
        await waitFor(() => injected);
        const hang = snap("hang");
        let picks = 0;
        while (b.fateEyePrompt && picks < 8) {
          W.EmilFateEye.pick(st, mode === "改判" ? 0 : null); picks++;
        }
        await waitFor(() => b.turn > 141 || (!b.locked && b.phase >= 6), 100);
        // 725 收口：改判/不发动后下一单位还要 await waitEffects() 才把 phase 推到 4，
        // 固定 sleep 在改判路径会偶发拍到 phase 3（夹具时序漂移，非产品 BUG）。
        // 改为条件等待「turn 已推进 + 回到出牌阶段」，等待期间同步 render 驱动 drain。
        for (let i = 0; i < 200 && !(b.turn > 141 && b.phase === 4 && !b.locked); i++) {
          W.render(); await sleep(30);
        }
        await sleep(300);
        try { await Promise.race([W.BattleEffects.whenIdle(), sleep(1500)]); } catch (_) {}
        // 不发动路径的判定动画要等 JUDGEMENT_WAIT_MS 才消费事件，观察窗需覆盖；
        // 真实链由 advanceToInput 的 onStep 反复 render 驱动 drain，夹具同步补上。
        for (let i = 0; i < 150 && (b.animQueue?.length
          || document.querySelector(".judgement-popup")); i++) {
          W.render(); await sleep(30);
        }
        const final = snap("final");
        clearInterval(timer);
        const first = popups.findIndex(x => x !== "");
        const last = popups.length - 1 - [...popups].reverse().findIndex(x => x !== "");
        return { phase, mode, injected, setterLog, injection, hang, final, picks,
          resumeCalls, gap: first >= 0 && popups.slice(first, last + 1).some(x => x === ""),
          popupCount: popups.filter(x => x !== "").length };
      }, { phase, mode }));

    ck("S1 敌方 6 阶段 × 改判/不发动 12 例均在目标阶段命中挂起",
      phases.length === 12 && phases.every(c => c.injected
        && c.setterLog.some(x => x.v === c.phase && x.uid === x.E && !x.locked)),
      phases.map(c => ({ p: c.phase, m: c.mode, inj: c.injected, setter: c.setterLog })));
    ck("S2 挂起态：每例锁界面、亮出判定牌预览与「待命运邪眼确认」",
      phases.every(c => c.hang.prompt && c.hang.locked
        && /阶段注入判定/.test(c.hang.popup) && /待命运邪眼确认/.test(c.hang.popup)),
      phases.filter(c => !c.hang.prompt || !/待命运邪眼确认/.test(c.hang.popup)).map(c => c.hang));
    const late = phases.filter(c => c.phase >= 5);
    ck("S3 弃牌/结束阶段：挂起时回合不提前收口、endPhaseStep 保留",
      late.every(c => c.injection?.turn === 141 && c.hang.turn === 141
        && c.hang.endPhaseStep !== null && c.hang.phase === 6),
      late.map(c => ({ p: c.phase, m: c.mode, inj: c.injection, hang: c.hang })));
    ck("S4 12 例改判/不发动均不卡住：解锁、判定链只跑一次、无残留闭包/动画/弹窗",
      phases.every(c => !c.final.prompt && !c.final.locked && c.resumeCalls === 1
        && c.final.anim === 0 && c.final.endPhaseStep === null
        && Object.values(c.final.resumes).every(v => !v) && c.final.popup === ""),
      phases.filter(c => c.final.locked || c.resumeCalls !== 1 || c.final.anim
        || c.final.popup || Object.values(c.final.resumes).some(v => v)).map(c => c.final));
    ck("S5 弃牌/结束阶段收口后才推进回合：turn 141→142 且回到出牌阶段",
      late.every(c => c.final.turn === 142 && c.final.phase === 4),
      late.map(c => ({ p: c.phase, m: c.mode, f: { turn: c.final.turn, phase: c.final.phase } })));
    ck("S6 六阶段判定弹窗连续显示，无「闪一下」空窗",
      phases.every(c => !c.gap && c.popupCount > 0),
      phases.filter(c => c.gap).map(c => ({ p: c.phase, m: c.mode, gap: c.gap })));

    // ── B 通用 AI 拆解 / 触手陷阱 / 触手爱抚 / 神影手 ──
    const O = await p.evaluate(async () => {
      const W = window, st = W.state, out = { ai: [], trap: [], caress: {}, phantom: [] };
      const sleep = ms => new Promise(r => setTimeout(r, ms));
      let sq = 0;
      const mk = (n, suit, x = {}) => ({ name: n, suit, type: "tactic", power: 0,
        uid: "c720_" + (sq++) + "_" + Math.random().toString(36).slice(2), ...x });
      const pool = () => (W.GameData.enemies.machine_factory || []).filter(e => e.type === "normal");
      const setup = async (allyIds, enemies) => {
        await W.BattleSetup().create(st, "machine_factory", () => {}, { test: true, allyIds, enemies });
        return st.battle;
      };
      const clear = b => {
        b.animQueue = []; b.played = []; st.battleLog = []; b.locked = false;
        b.judgement = null; b.fateEyePrompt = null; b.phase = 4; b.turn = 141;
        b._fateEyePendingResumes = []; b._fateEyeReplacementUids = [];
        b.reactionQueue = null; b.thinkingUid = null; b.comboPartnerUid = null;
        b.demonInvasionResume = null; b.manualDodgeResume = null;
        b.handReveal = null; b.selectedCardIndex = null; b.selectedSkillCard = null;
        b.chelseaPhantomHand = null; b.chelseaPhantomChoice = null;
        ["_fateEyeForced", "_fateEyePass", "_fateEyePhaseResume", "_fateEyePrepareResume",
          "_fateEyeTurnResume", "_fateEyeAttackResumes", "_fateEyeCardFinalizes",
          "_fateEyeEnemyPlayResume", "_fateEyeEnemyPlayCapture", "_fateEyeEndPhaseResume",
          "_startPhaseToken", "_chiyoJudgeCtx", "_shadowDanceCtx", "_chelseaPhantomAdvanceToken",
          "_chelseaDrawPhaseToken"].forEach(k => delete b[k]);
        (b.allies || []).concat(b.enemies || []).forEach(u => {
          u.hp = u.maxHp = 5000; u.hand = []; u.statuses = []; u.intent = 9; u.block = 0;
          u.playedSlashThisTurn = false; u.skipPlayPhase = false; u.noResponse = false;
          delete u.pakikiDream; delete u.annihilationMode; delete u._minotaurPreventUids;
          delete u.usedEmilTentacleTrap; delete u.chelseaPhantomActive;
          if (u.pileStats) { u.pileStats.deck = []; u.pileStats.discard = []; u.pileStats.consumed = []; }
          u.deck = u.pileStats?.deck || []; u.discard = u.pileStats?.discard || [];
        });
      };
      const setDeck = (u, cards) => {
        u.pileStats.deck = cards; u.deck = cards;
        u.pileStats.discard = []; u.discard = u.pileStats.discard;
        u.pileStats.consumed = []; u.consumed = u.pileStats.consumed;
      };
      const status = (name, flag) => ({ name, type: "status", [flag]: true, statusKey: flag,
        text: "状态牌", uid: "st720_" + (sq++) });
      const dismantle = () => ({ ...(W.GameData.marketCards || []).concat(W.GameData.baseDeck || [])
        .find(c => c.name === "拆解" && c.discardTarget) || { name: "拆解", type: "tactic",
          discardTarget: true, price: 800, text: "指定一名有手牌的其他角色为目标，弃置其1张手牌；状态牌被拆除后立即进入消耗牌堆。" },
        uid: "dis720_" + (sq++) });

      // ── ① 通用 AI 拆解 ──
      const aiCase = async (id, hands, opts = {}) => {
        const b = await setup(["emil", "lokar", "gerlot"], [pool()[0], pool()[1]]);
        clear(b);
        const A = b.enemies[0], mate = b.enemies[1];
        A.ai = "machine_grunt"; mate.ai = "machine_grunt";
        b.allies.forEach((u, i) => { u.hand = hands[i] || []; });
        A.hand = [dismantle()];
        if (opts.mateStatus) mate.hand = [status("粘液", "slime")];
        b.allies.forEach(u => setDeck(u, [mk("我方牌库", "♥")]));
        b.enemies.forEach(u => setDeck(u, [mk("敌方牌库", "♠")]));
        W.render();
        const canPlay = (actor, card) => W.BattleSystem?.canPlay?.(actor, card, b);
        const move = W.BattleAI?.choose?.(b, A, canPlay);
        let exec = null;
        if (move?.card?.name === "拆解" && move.target) {
          const before = b.allies.map(u => u.hand.length);
          W.BattleSystem.useCard(st, A, move.target, move.card);
          exec = { target: move.target.name, side: move.target.side, before,
            after: b.allies.map(u => u.hand.length),
            logs: (st.battleLog || []).map(String).slice(-6) };
        }
        return { id, move: move ? { card: move.card.name, target: move.target?.name,
          side: move.target?.side, score: move.score } : null, exec };
      };
      out.ai.push(await aiCase("我方全空手", [[], [], []]));
      out.ai.push(await aiCase("我方只有状态牌", [[status("眩晕", "stun")], [], []]));
      out.ai.push(await aiCase("我方有普通牌", [[mk("普通牌", "♥")], [], []]));
      out.ai.push(await aiCase("敌方队友有状态牌", [[], [], []], { mateStatus: true }));

      // ── ② 触手陷阱 × 持眩晕状态牌敌人 ──
      {
        const b = await setup(["emil", "lokar"], [pool()[0], pool()[1]]);
        clear(b);
        const M = b.allies.find(u => u.ref === "emil"), E = b.enemies;
        M.skills = [{ name: "命运邪眼" }, { name: "触手陷阱" }, { name: "触手爱抚" }];
        M.hand = [mk("红色牌", "♥", { type: "tactic" })];
        setDeck(M, [mk("我方牌库", "♥")]);
        E[0].hand = [status("眩晕", "stun")];
        E[1].hand = [mk("敌方普通牌", "♠")];
        const card = { name: "触手陷阱", type: "skill", emilTentacleTrap: true,
          noIntentCost: true, icon: "⚔️", _skill: true };
        b.selectedCardIndex = 0; b.selectedSkillCard = card;
        W.render();
        const ui = W.GameUIBattleTargeting;
        const allowed = E.map(u => ui?.targetAllowed?.({ side: u.side, uid: u.uid, hp: u.hp,
          hand: u.hand, gender: u.gender }, b, M, card));
        const has = E.map(u => W.BattleStatusCards?.has?.(u, "stun"));
        const before = E.map(u => u.hand.length);
        const ok = W.EmilTrap?.handleSkillCard?.(st, M, E[0], card,
          { checkDefeat: W.BattleSystem?.checkDefeat, checkEnd: W.BattleSystem?.checkEnd });
        out.trap.push({ id: "持眩晕敌人", allowed, has, ok, before,
          after: E.map(u => u.hand.length), used: !!M.usedEmilTentacleTrap });
        const ok2 = W.EmilTrap?.handleSkillCard?.(st, M, E[1], card,
          { checkDefeat: W.BattleSystem?.checkDefeat, checkEnd: W.BattleSystem?.checkEnd });
        out.trap.push({ id: "无眩晕敌人（对照）", ok: ok2,
          after: E.map(u => u.hand.length), used: !!M.usedEmilTentacleTrap });
      }

      // ── ③ 触手爱抚 快乐攻击特效 ──
      {
        const b = await setup(["emil", "lokar"], [pool()[0]]);
        clear(b);
        const M = b.allies.find(u => u.ref === "emil"), E = b.enemies[0];
        M.skills = [{ name: "触手爱抚" }];
        M.stats = { ...(M.stats || {}), attack: 30, magic: 20 };
        E.hand = [status("眩晕", "stun")];
        setDeck(E, [mk("判定黑", "♠")]);
        setDeck(M, [mk("我方牌库", "♥"), mk("我方牌库2", "♦")]);
        W.render();
        const payload = W.EmilCore?.payload?.();
        const attrs = W.BattleDamageAttributes?.resolve?.(payload);
        const hp0 = E.hp;
        const fired = W.EmilCaress?.onStatusEffect?.(st, E, E.hand[0], true);
        const floats = (b.animQueue || []).filter(e => e.type === "float");
        W.render();
        const peak = { hearts: 0, pleasureFloat: 0, fx: 0, magicFx: 0 };
        for (let i = 0; i < 30; i++) {
          await sleep(50); W.render();
          peak.hearts = Math.max(peak.hearts, document.querySelectorAll(".damage-heart").length);
          peak.pleasureFloat = Math.max(peak.pleasureFloat,
            document.querySelectorAll(".float-num.damage-type-pleasure").length);
          peak.fx = Math.max(peak.fx, document.querySelectorAll(".damage-attribute-fx").length);
          peak.magicFx = Math.max(peak.magicFx, document.querySelectorAll(".damage-magic-fx").length);
        }
        out.caress = { fired, payload, attrs, hp0, hp: E.hp,
          floats: floats.map(f => ({ kind: f.kind, damageTypes: f.damageTypes,
            magicDamage: f.magicDamage, value: f.value })), peak,
          logs: (st.battleLog || []).map(String).slice(-8) };
      }

      // ── ④ 神影手 × 无牌敌人 ──
      {
        const b = await setup(["chelsea", "lokar"], [pool()[0], pool()[1]]);
        clear(b);
        const C = b.allies.find(u => u.ref === "chelsea");
        C.skills = [{ name: "怪盗神影手" }, { name: "盗贼灵巧" }];
        const E = b.enemies;
        E[0].hand = []; E[1].hand = [mk("敌方普通牌", "♠")];
        b.phase = 3; b.activeUid = C.uid;
        b.chelseaPhantomHand = { unitUid: C.uid, picks: 0, victims: [], targetUid: null,
          stage: "select", queue: [], index: -1 };
        b.locked = true;
        W.render();
        const ui = W.GameUIBattleTargeting;
        const ready = E.map(u => ui?.prepareTargetReady?.({ side: u.side, uid: u.uid,
          hp: u.hp, hand: u.hand }, b));
        const picks = E.map(u => !!W.ChelseaSkills?.takeFrom?.(st, u.uid));
        const selectable = E.map(u => !!document.querySelector(`[data-target="${u.uid}"].selectable-target`));
        out.phantom.push({ id: "无牌敌人", ready, picks, selectable,
          victims: (b.chelseaPhantomHand?.victims || []).slice() });
        E[0].hand = [mk("敌方补牌", "♥")];
        W.render();
        out.phantom.push({ id: "补牌后（对照）",
          ready: E.map(u => ui?.prepareTargetReady?.({ side: u.side, uid: u.uid,
            hp: u.hp, hand: u.hand }, b)),
          picks: E.map(u => !!W.ChelseaSkills?.takeFrom?.(st, u.uid)),
          victims: (b.chelseaPhantomHand?.victims || []).slice() });
      }
      return out;
    });

    const A0 = O.ai[0], A1 = O.ai[1], A2 = O.ai[2], A3 = O.ai[3];
    ck("S7 通用 AI 拆解：空手 / 只有状态牌的对手都不出牌，不再反向帮忙卸状态牌",
      !A0.move && !A1.move, { A0, A1 });
    ck("S8 通用 AI 拆解：有普通牌照常拆；同阵营队友状态牌仍优先拆（112 分）",
      A2.move?.card === "拆解" && A2.move.side === "ally" && /弃置.*普通牌/.test(A2.exec?.logs.join("") || "")
      && A3.move?.card === "拆解" && A3.move.side === "enemy" && A3.move.score === 112,
      { A2, A3 });
    const T0 = O.trap[0], T1 = O.trap[1];
    ck("S9 触手陷阱不能指定持【眩晕】状态牌的敌方角色（UI 与结算双路径）",
      T0.has[0] === true && T0.allowed[0] === false && !T0.ok && !T0.used
      && T0.after[0] === T0.before[0] && T0.allowed[1] === true
      && T1.ok === true && T1.used === true && T1.after[1] === 2, { T0, T1 });
    const Ca = O.caress;
    ck("S10 触手爱抚有快乐攻击特效：快乐属性载荷 + 爱心粒子 + 粉色飘字 + 伤害落地",
      Ca.fired && Ca.attrs?.length === 1 && Ca.attrs[0] === "pleasure"
      && Ca.floats.some(f => (f.damageTypes || []).includes("pleasure"))
      && Ca.peak.hearts >= 5 && Ca.peak.pleasureFloat >= 1 && Ca.peak.fx >= 1
      && Ca.hp === Ca.hp0 - 50, Ca);
    const P0 = O.phantom[0], P1 = O.phantom[1];
    ck("S11 神影手不能指定没有牌的敌方角色（高亮/点击/名单三层），补牌后可选",
      P0.ready[0] === false && P0.picks[0] === false && P0.selectable[0] === false
      && !P0.victims.includes("e0") && P0.ready[1] === true && P0.picks[1] === true
      && P1.ready[0] === true && P1.picks[0] === true && P1.victims.includes("e0"), { P0, P1 });
    const bad = HELP.relevantErrors(errors).filter(e => !/favicon|404|ERR_FILE_NOT_FOUND/.test(e));
    ck("S12 全程零 JS 错误", bad.length === 0, bad);
  } catch (e) { console.log("FATAL " + String(e.stack || e).slice(0, 3000)); fail++; }
  finally { await br.close(); }
  console.log("\n720 敌方六阶段 / 通用AI拆解 / 触手陷阱 / 快乐特效 / 神影手实机  " + pass + " 通过 / " + fail + " 失败");
  if (fail) process.exit(1);
})();
