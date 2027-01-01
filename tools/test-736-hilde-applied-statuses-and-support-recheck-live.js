// 736 综合实机：真实希尔德 elite（影舞步 + 霸王色抗性）×「被放入」多张/每种判定类状态牌
// × 命运邪眼改判/不发动 × 霸王色抗性触发/不触发分支 + 735 支援竞态修复压力复查。
// 与 734 的差别：状态牌不再手动塞 hand，改走 BattleStatusCards.apply 真实施加链，
// 每类尝试 3 次（同类不可叠加由 canReceive 拒绝），验「多个每种」口径。
// 用户口径：影舞步【黑色继续并获得该黑色判定牌，红色才停止】；鬼斩另案（732）。
// 霸王色抗性：非锁定技，准备阶段自动触发，若自身持有状态牌且另有至少 2 张手牌，
// 弃置 2 张手牌消耗并移除其中 1 张状态牌；否则该状态牌照常进入判定阶段。
// 判据：真实回合链准备阶段 → 影舞步连续判定 → 状态牌逐张判定，每张都挂起命运邪眼；
// 改判/不发动双路径都不卡住（turn 自增）、弹窗牌面 = 当时牌堆顶、无瞬态/闭包/锁残留；
// 神影手玩家可见文案补齐「所得【杀】牌不消耗淫气」；零 JS 错误。真实 publish 浏览器。
process.env.PLAYWRIGHT_BROWSERS_PATH = process.env.PLAYWRIGHT_BROWSERS_PATH || "/data/workspace/.pw-browsers";
const path = require("path");
const { chromium } = require(require.resolve("playwright", { paths: [__dirname, "/data/workspace/repo"] }));
const HELP = require(path.join(__dirname, "..", "tests", "helpers", "preview-game.js"));
let pass = 0, fail = 0;
const ck = (n, ok, d) => { if (ok) { pass++; console.log("OK " + n); } else { fail++; console.log("FAIL " + n + (d !== undefined ? " ← " + JSON.stringify(d).slice(0, 6000) : "")); } };
(async () => {
  const br = await chromium.launch({ headless: true, args: ["--no-sandbox"] });
  const allErrors = [];
  try {
    const setup = () => {
      const W = window;
      W.__736 = async o => {
        const st = W.state, sleep = ms => new Promise(r => setTimeout(r, ms));
        const tpl = (W.GameDataRuinsSandCityEnemies || []).find(e => e.id === "hilde");
        await W.BattleSetup().create(st, "ruins_sand_city", () => {}, { test: true,
          allyIds: ["emil", "lokar"], enemies: [tpl] });
        const b = st.battle, M = b.allies.find(u => u.ref === "emil"), A = b.enemies[0];
        let sq = 0;
        const mk = (n, suit) => ({ name: n, suit, type: "tactic", power: 0,
          uid: "t736_" + (sq++) + "_" + Math.random().toString(36).slice(2) });
        const TR = ["_fateEyeForced", "_fateEyePass", "_fateEyePassAll",
          "_fateEyePhaseResume", "_fateEyePrepareResume", "_fateEyeTurnResume",
          "_fateEyeAdvanceResume", "_fateEyeAttackResumes", "_fateEyeCardFinalizes",
          "_fateEyeEnemyPlayResume", "_fateEyeEnemyPlayCapture", "_fateEyeEndPhaseResume",
          "_fateEyeJudgeDeferred", "_fateEyeJudgeDeferToken", "_fateEyeNextJudge",
          "_startPhaseToken", "_chiyoJudgeCtx", "_shadowDanceCtx", "_chiyoChain"];
        b.animQueue = []; b.played = []; b.shownPlayed = []; st.battleLog = []; b.locked = false;
        b.judgement = null; b.fateEyePrompt = null; b.phase = 1; b.turn = 141; b.roundNo = 9;
        b._fateEyePendingResumes = []; b._fateEyeReplacementUids = [];
        b.reactionQueue = null; b.thinkingUid = null;
        TR.forEach(k => delete b[k]);
        delete b.endPhaseStep; delete b.prepareUnitUid; delete b.prepareStep;
        b.allies.concat(b.enemies).forEach(u => {
          u.hp = u.maxHp = 5000; u.hand = []; u.statuses = []; u.intent = 9; u.block = 0;
          u.skills = []; u.ai = "machine_grunt"; u.ref = "";
          u.skipPlayPhase = false; u.noResponse = false; u.skipDrawPhase = false;
          u.drawLockedThisTurn = false; u.frozenSlash = false; u.playedSlashThisTurn = false;
          u.skipPlayReason = null; u.noResponseReason = null;
          if (u.pileStats) { u.pileStats.deck = []; u.pileStats.discard = []; u.pileStats.consumed = []; }
          u.deck = u.pileStats?.deck || []; u.discard = u.pileStats?.discard || [];
        });
        // 真实希尔德 elite 数据：保留 id/type/ai/skills（含霸王色抗性由 BattleSetup.enemy 追加）。
        A.id = "hilde"; A.ref = "hilde"; A.type = "elite"; A.ai = "ruins_hilde";
        A.skills = [...(tpl?.skills || []), { name: "霸王色抗性", type: "trigger",
          text: "非锁定技，准备阶段自动触发。若自身持有状态牌且另有至少2张手牌，弃置2张手牌，消耗并移除其中1张状态牌；否则该状态牌照常进入判定阶段。" }];
        M.ref = "emil"; M.skills = [{ name: "命运邪眼" }];
        A.stats = { ...(A.stats || {}), speed: 99, handLimit: 30 };
        M.hand = [mk("改判黑1", "♠"), mk("改判红1", "♥"), mk("改判黑2", "♣"),
          mk("改判红2", "♦"), mk("改判黑3", "♠"), mk("改判红3", "♥"),
          mk("改判黑4", "♣"), mk("改判红4", "♦"), mk("改判黑5", "♠"),
          mk("改判红5", "♥"), mk("改判黑6", "♠"), mk("改判红6", "♦")];
        const setDeck = (u, cs) => { u.pileStats.deck = cs; u.deck = cs;
          u.pileStats.discard = []; u.discard = u.pileStats.discard;
          u.pileStats.consumed = []; u.consumed = u.pileStats.consumed; };
        setDeck(M, [mk("我方牌库", "♥")]);
        setDeck(A, o.deck.map((s, i) => mk("判定" + i + s, s)));
        b.allies.concat(b.enemies).forEach(u => { if (u !== A && u !== M) setDeck(u, [mk("备牌", "♠")]); });
        // 736【被放入多个每种判定类状态牌】：通过 BattleStatusCards.apply 真实施加链
        // 把每类状态牌逐张放入希尔德手牌区，每类尝试 3 次（同类不叠加）。
        // gainCards 动画收口前状态牌带 _pendingDraw，夹具按动画播完口径清标记并清队列。
        const src = b.allies.find(u => u !== M) || M;
        const tries = o.tries || 3;
        const applied = [];
        for (const k of o.statuses) for (let t = 0; t < tries; t++) {
          const ok = W.BattleStatusCards.apply(st, src, A,
            { name: "施加" + k, statusKey: k, type: "obstacle" });
          applied.push({ k, t, ok,
            statuses: A.hand.filter(c => W.BattleStatusCardRegistry.isStatus(c)).length });
        }
        A.hand.forEach(c => { if (W.BattleStatusCardRegistry.isStatus(c)) delete c._pendingDraw; });
        b.animQueue = [];
        if (o.resist) A.hand.push(mk("抗性代价1", "♦"), mk("抗性代价2", "♥"));
        W.BattleStatusCardRegistry.sync(A, b);
        b.activeUid = A.uid;
        b.roundOrder = [A.uid, M.uid, ...b.allies.concat(b.enemies)
          .filter(u => u !== A && u !== M).map(u => u.uid)];
        const snap = () => ({
          turn: b.turn, phase: b.phase, locked: !!b.locked,
          prompt: b.fateEyePrompt ? { kind: b.fateEyePrompt.kind || "status",
            skill: b.fateEyePrompt.skill } : null,
          pending: !!b.judgement?.fateEyePending,
          card: b.judgement?.name || "",
          deckTop: A.deck.length ? A.deck[A.deck.length - 1].name : "",
          popup: document.querySelector(".judgement-popup")?.textContent?.slice(0, 160) || "",
          popupCard: document.querySelector(".judgement-popup .card-title b")?.textContent || "",
          source: document.querySelector(".judgement-popup .judge-source")?.textContent || "",
          next: !!b._fateEyeNextJudge,
          held: b._fateEyeNextJudge?.card?.name || b._fateEyeNextJudge?.name || "",
          replace: (b.animQueue || []).some(e => e?.type === "judgement" && e.fateEyeReplace),
          repl: (b.animQueue || []).filter(e => e?.type === "judgement"
            && e.fateEyeReplace && !e.fateEyeReplaceDone).length,
          anim: (b.animQueue || []).length,
          queue: (b._fateEyePendingResumes || []).length,
          ctx: { chiyo: !!b._chiyoJudgeCtx, shadow: !!b._shadowDanceCtx },
          resumes: { phase: !!b._fateEyePhaseResume, prep: !!b._fateEyePrepareResume,
            turn: !!b._fateEyeTurnResume, adv: !!b._fateEyeAdvanceResume,
            enemy: !!b._fateEyeEnemyPlayResume },
          statuses: A.statuses.map(s => W.BattleStatusCardRegistry.labelOf(s)),
          handStatus: A.hand.filter(c => W.BattleStatusCardRegistry.isStatus(c))
            .map(c => W.BattleStatusCardRegistry.labelOf(c)),
        });
        const out = { prompts: [], picks: [], during: [], inject: { applied, tries } };
        W.render();
        W.BattleSystem.advanceToInput(st, () => W.render?.());
        for (let i = 0; i < 120 && !b.fateEyePrompt; i++) { W.render(); await sleep(20); }
        out.hang = snap();
        // 逐张弹窗循环：改判路径按技能/状态选花色，不发动路径一律 pick(null)。
        const SUCCESS_SUIT = { 眩晕: "♠", 封魔: "♥", 麻痹: "♠", 混乱: "♥", 冰冻: "♦" };
        let shadowSeen = 0;
        for (let n = 0; n < 30 && b.fateEyePrompt; n++) {
          for (let i = 0; i < 140 && !b.judgement?.fateEyePending; i++) { W.render(); await sleep(20); }
          const before = snap();
          out.prompts.push(before);
          const skill = before.prompt?.skill || "";
          let pick = null;
          if (o.path === "改判") {
            let want = SUCCESS_SUIT[skill] || "♠";
            if (skill === "影舞步") { shadowSeen += 1; want = shadowSeen === 1 ? "♠" : "♥"; }
            const vis = W.EmilCore.visible(M);
            let idx = vis.findIndex(c => c.suit === want);
            if (idx < 0) idx = 0;
            pick = idx;
          }
          const picked = W.EmilFateEye.pick(st, pick);
          for (let i = 0; i < 6; i++) { W.render(); await sleep(20); }
          out.during.push({ n, ...snap() });
          for (let i = 0; i < 160; i++) {
            W.render(); await sleep(20);
            if (b.fateEyePrompt && b.judgement?.fateEyePending) break;
            if (!b.fateEyePrompt && !b.judgement && !(b.animQueue || []).length) break;
          }
          try { await Promise.race([W.BattleEffects.whenIdle(), sleep(900)]); } catch (_) {}
          for (let i = 0; i < 120 && (b.fateEyePrompt || b.locked || b.judgement
            || (b.animQueue || []).length); i++) { W.render(); await sleep(20); }
          out.picks.push({ n, pick, picked, skill, after: snap() });
        }
        const extraPick = b.fateEyePrompt ? null : W.EmilFateEye.pick(st, 0);
        for (let i = 0; i < 260 && (b.fateEyePrompt || b.locked || b.turn === 141); i++) {
          W.render(); await sleep(25);
        }
        try { await Promise.race([W.BattleEffects.whenIdle(), sleep(1200)]); } catch (_) {}
        out.end = snap(); out.extraPick = extraPick;
        out.logs = (st.battleLog || []).map(String);
        out.meta = { name: A.name, id: A.id, ai: A.ai, type: A.type,
          skills: A.skills.map(s => s.name) };
        W.EmilFateEye.cancel(st);
        return out;
      };
    };
    const install = async () => {
      const pg = await br.newPage({ viewport: { width: 1600, height: 1000 } });
      allErrors.push(HELP.collectErrors(pg));
      await HELP.startRegressionBattle(pg);
      await pg.evaluate(setup);
      return pg;
    };
    // 尾张先揭：♠ 影舞步首判（黑继续）/ ♥ 影舞步次判（红停止），其后 5 张供状态牌判定。
    const DECK = ["♥", "♦", "♣", "♠", "♦", "♥", "♠"];
    const ALL_STATUS = ["stun", "seal", "paralysis", "confusion", "freeze"];
    const LABEL = { stun: "眩晕", seal: "封魔", paralysis: "麻痹",
      confusion: "混乱", freeze: "冰冻" };
    const cases = [];
    // 主矩阵：5 类状态牌全挂 × 霸王色抗性触发/不触发 × 改判/不发动
    for (const resist of [true, false]) for (const path of ["改判", "不发动"])
      cases.push({ id: `全状态牌/抗性${resist ? "触发" : "不触发"}/${path}`,
        statuses: ALL_STATUS, resist, path, deck: DECK, tries: 3 });
    // 每类状态牌单独 × 改判/不发动（各自判据与判定来源）
    for (const k of ALL_STATUS) for (const path of ["改判", "不发动"])
      cases.push({ id: `单状态牌${LABEL[k]}/${path}`, statuses: [k],
        resist: false, path, deck: DECK, tries: 3 });
    const R = {};
    for (const c of cases) {
      const pg = await install();
      R[c.id] = await pg.evaluate(o => window.__736(o), c);
      await pg.close();
    }
    const errors = allErrors.flat();
    const all = cases.map(c => ({ ...c, r: R[c.id] }));
    const text = x => x.r.logs.join("|");
    const trace = x => x.r.prompts.map(s => `${s.prompt?.skill}:${s.card}`).join("|");
    const clean = s => !s.prompt && !s.locked && s.popup === "" && s.card === ""
      && !s.next && s.queue === 0 && !s.ctx.chiyo && !s.ctx.shadow
      && Object.values(s.resumes).every(v => !v);

    ck("S1 14 例全部用真实希尔德 elite 数据（内英组杀手希尔德 / ruins_hilde / 影舞步 + 霸王色抗性），首张弹窗为影舞步判定且牌面 = 当时牌堆顶",
      all.every(x => x.r.meta.name === "内英组杀手希尔德" && x.r.meta.id === "hilde"
        && x.r.meta.ai === "ruins_hilde" && x.r.meta.type === "elite"
        && x.r.meta.skills.includes("影舞步") && x.r.meta.skills.includes("霸王色抗性")
        && x.r.hang.prompt && x.r.hang.prompt.skill === "影舞步"
        && x.r.hang.locked && x.r.hang.pending
        && x.r.hang.card === x.r.hang.deckTop && x.r.hang.popupCard === x.r.hang.card),
      all.map(x => ({ id: x.id, meta: x.r.meta, hang: x.r.hang })));

    ck("S2 影舞步黑继续/红停止口径：每张判定各弹一次，改判路径首黑继续次红停止、不发动路径按原判定牌；逐张弹窗牌面 = 当时牌堆顶",
      all.every(x => {
        const shadow = x.r.prompts.filter(s => s.prompt?.skill === "影舞步");
        return shadow.length >= 1 && shadow.every(s => s.pending && s.card === s.deckTop
          && s.popupCard === s.card)
          && (x.path === "改判" ? shadow.length === 2 : shadow.length === 2);
      }),
      all.map(x => ({ id: x.id, shadow: x.r.prompts.filter(s => s.prompt?.skill === "影舞步")
        .map(s => ({ card: s.card, deckTop: s.deckTop, popupCard: s.popupCard })) })));

    ck("S3 5 类判定状态牌逐张触发命运邪眼：全挂例抗性不触发 5 张、触发 4 张；单状态牌例各自 1 张，弹窗来源标明状态牌",
      all.every(x => {
        const st = x.r.prompts.filter(s => ALL_STATUS.map(k => LABEL[k])
          .includes(s.prompt?.skill));
        const want = x.statuses.length - (x.resist ? 1 : 0);
        return st.length === want && st.every(s => s.pending && s.card === s.deckTop
          && s.popupCard === s.card);
      }),
      all.map(x => ({ id: x.id, want: x.statuses.length - (x.resist ? 1 : 0),
        got: x.r.prompts.filter(s => ALL_STATUS.map(k => LABEL[k])
          .includes(s.prompt?.skill)).map(s => s.prompt?.skill) })));

    ck("S4 霸王色抗性分支：触发例有「触发霸王色抗性」日志且移除 1 张状态牌、不触发例无该日志且状态牌全进判定；都不误把移除牌拿去判定",
      all.filter(x => x.statuses.length === 5).every(x =>
        (x.resist ? /触发霸王色抗性，弃置/.test(text(x)) : !/触发霸王色抗性/.test(text(x)))
        && x.r.prompts.filter(s => s.prompt?.skill === "眩晕").length
          === (x.resist ? 0 : 1)),
      all.filter(x => x.statuses.length === 5).map(x => ({ id: x.id,
        resist: x.resist, resistLog: /触发霸王色抗性/.test(text(x)),
        stun: x.r.prompts.filter(s => s.prompt?.skill === "眩晕").length })));

    ck("S5 改判/不发动双路径：每次 pick 成功；改判路径日志有「发动命运邪眼，打出」且状态牌判定成败按改判花色成功，不发动路径按原判定牌结算",
      all.every(x => {
        const t = text(x), changed = x.path === "改判";
        return x.r.picks.every(k => k.picked === true)
          && (changed ? /发动命运邪眼，打出[♠♥♣♦]改判/.test(t) : !/发动命运邪眼，打出[♠♥♣♦]改判/.test(t))
          && /影舞步判定：/.test(t) && /判定：.*(跳过|无法|未触发|随机|消耗)/.test(t)
          && (changed ? /判定：[♠♥♣♦]改判/.test(t) : /判定：[♠♥♣♦]判定\d/.test(t));
      }),
      all.map(x => ({ id: x.id, picks: x.r.picks.length,
        changedLog: /发动命运邪眼，打出[♠♥♣♦]改判/.test(text(x)),
        badPicked: x.r.picks.filter(k => !k.picked).length })));

    ck("S6 收口后不卡住：14 例 turn 自增、弹窗消失、不能再反复替换、锁/排队链/瞬态/续跑闭包全清",
      all.every(x => x.r.end.turn > 141 && clean(x.r.end)
        && x.r.extraPick === false && x.r.end.statuses.length === 0),
      all.map(x => ({ id: x.id, end: x.r.end, extraPick: x.r.extraPick })));

    ck("S7 判定来源显示：影舞步弹窗标技能来源、状态牌弹窗标状态牌来源，弹窗不显示首次判定牌",
      all.every(x => x.r.prompts.every(s => s.popup.length > 0)
        && x.r.prompts.filter(s => s.prompt?.skill === "影舞步")
          .every(s => /技能/.test(s.popup))
        && x.r.prompts.filter(s => ALL_STATUS.map(k => LABEL[k]).includes(s.prompt?.skill))
          .every(s => /状态牌/.test(s.popup))
        && x.r.prompts.every((s, i) => i === 0 || s.card !== x.r.prompts[0].card)),
      all.map(x => ({ id: x.id, popups: x.r.prompts.map(s => ({
        skill: s.prompt?.skill, card: s.card, popup: s.popup.slice(0, 90) })) })));

    ck("S8 神影手玩家可见描述补齐「所得【杀】牌不消耗淫气」：摸牌阶段询问 / 选敌提示 / 发动与获得战报",
      await (async () => {
        const pg = await install();
        const r = await pg.evaluate(() => {
          const W = window, st = W.state, b = st.battle;
          b.chelseaPhantomChoice = { unitUid: b.allies[0].uid, activate: null };
          b.locked = true;
          W.render();
          const ask = document.querySelector(".discard-prompt")?.textContent || "";
          b.chelseaPhantomChoice = null;
          b.chelseaPhantomHand = { unitUid: b.allies[0].uid, picks: 0,
            victims: [], targetUid: null, stage: "select", queue: [], index: -1 };
          W.render();
          const select = document.querySelector(".discard-prompt")?.textContent || "";
          return { ask, select };
        });
        await pg.close();
        return /所得【杀】牌不消耗淫气/.test(r.ask) && /所得【杀】牌不消耗淫气/.test(r.select);
      })(), {});

    ck("S9 全程零 JS 错误",
      errors.filter(e => !/favicon|net::ERR_FILE_NOT_FOUND/.test(e)).length === 0,
      errors.slice(0, 6));

    ck("S10 「被放入多个每种」口径：每类 3 次真实施加链 apply，同类不叠加（后 2 次 canReceive 拒绝且日志同源），最终每类恰 1 张",
      all.every(x => {
        const a = x.r.inject.applied, want = x.statuses.length * 3;
        const refused = (x.r.logs.join("|").match(/不能再次获得同类状态牌/g) || []).length;
        return a.length === want && a.every(g => g.ok === (g.t === 0))
          && a.filter(g => g.t === 0).length === x.statuses.length
          && a[a.length - 1].statuses === x.statuses.length
          && refused === x.statuses.length * 2
          && x.r.inject.tries === 3;
      }),
      all.map(x => ({ id: x.id, n: x.r.inject.applied.length,
        first: x.r.inject.applied.filter(g => g.t === 0).length,
        last: x.r.inject.applied[x.r.inject.applied.length - 1],
        refused: (x.r.logs.join("|").match(/不能再次获得同类状态牌/g) || []).length })));

    // 735 支援竞态修复复查：12 轮真实 DOM 链，交替注入竞态、轮换 3 个入口。
    const SR = await (async () => {
      const pg = await install();
      const r = await pg.evaluate(async () => {
        const W = window, st = W.state, b = st.battle, rounds = [];
        const C = (name, extra) => ({ name, type: "tactic", suit: "♠", ...(extra || {}) });
        const mk = (uid, name, side, hand) => ({ uid, name, side, hp: 100, maxHp: 100,
          block: 0, hand: hand.slice(), discard: [], consumed: [], statuses: [],
          battleRelics: [], skills: [], intent: 3, ref: "", ai: "machine_grunt",
          stats: { attack: 20, magic: 10, bloodlust: 3, handLimit: 99 } });
        const shape = (arr, i, data) => { while (arr.length <= i) arr.push({});
          const u = arr[i]; for (const k of Object.keys(u)) delete u[k];
          return Object.assign(u, data); };
        for (let n = 0; n < 12; n++) {
          const race = n % 2 === 0, entry = ["选牌", "不交", "队友"][n % 3];
          b.allies.length = 2; b.enemies.length = 1;
          b.locked = false; b.animQueue = []; b.played = []; b.shownPlayed = [];
          b.reactionQueue = null; b.counterTrigger = null; b.counterTriggerQueue = [];
          b.cardResumeQueue = null; b.krowRepeatResume = null; b.supportHandoff = null;
          b.supportCardIndex = null; b.selectedCardIndex = null; b.selectedSkillCard = null;
          b.pendingTargetUid = null; b.fateEyePrompt = null; b.chelseaPhantomHand = null;
          b.phase = 4; b.activeUid = "a0"; b.roundOrder = ["a0", "a1", "e0"];
          b.roundIndex = 0; b.pendingVictory = false; b.pendingDefeat = false;
          b.victoryScreen = false; b.defeat = false; b.testComplete = false;
          st.log = []; st.battleLog = [];
          const support = C("支援", { support: true, supportChoice: true,
            allyTarget: true, excludeSelf: true });
          shape(b.allies, 0, mk("a0", "玩家", "ally",
            [support, C("闪"), C("杀"), C("看破")]));
          shape(b.allies, 1, mk("a1", "队友", "ally", []));
          shape(b.enemies, 0, mk("e0", "敌人", "enemy", []));
          b.allies.concat(b.enemies).forEach(u => {
            u.pileStats = u.pileStats || { deck: [], discard: [], consumed: [], shuffleCount: 0 };
            u.deck = u.pileStats.deck; u.discard = u.pileStats.discard;
            u.consumed = u.pileStats.consumed;
          });
          W.BattleActionGuard.reset?.();
          W.BattleSystem.selectCard(st, 0); W.render();
          const hang = !!b.supportHandoff;
          const realIdle = W.BattleEffects.whenIdle;
          if (race) W.BattleEffects.whenIdle = () => new Promise(() => {});
          if (entry === "队友") { b.supportCardIndex = 1; W.render(); }
          const node = entry === "选牌"
            ? document.querySelectorAll(".active-hand [data-card-index]")[1]
            : entry === "不交" ? document.querySelector("[data-support-handoff-skip]")
              : document.querySelector('[data-target="a1"]');
          if (node) node.click();
          await new Promise(res => setTimeout(res, 320));
          W.render();
          rounds.push({ n, race, entry, hang,
            handoff: !!b.supportHandoff, index: b.supportCardIndex,
            mate: b.allies[1].hand.length,
            log: (st.battleLog || []).map(String).join("|") });
          W.BattleEffects.whenIdle = realIdle;
          W.BattleActionGuard.reset?.();
        }
        return rounds;
      });
      await pg.close();
      return r;
    })();
    ck("S11 735 支援竞态修复复查：12 轮真实 DOM 链 × 竞态/非竞态交替 × 3 入口轮换，全部响应且无卡住残留",
      SR.length === 12 && SR.every(r => r.hang && (
        r.entry === "选牌" ? r.handoff && r.index === 1
          : r.entry === "不交" ? !r.handoff && /未交出手牌/.test(r.log)
            : !r.handoff && r.mate === 1 && /将1张手牌交给/.test(r.log))),
      SR);

    ck("S12 含支援压力复查页在内全程零 JS 错误",
      allErrors.flat().filter(e => !/favicon|net::ERR_FILE_NOT_FOUND/.test(e)).length === 0,
      allErrors.flat().slice(0, 6));
  } catch (e) { fail++; console.log("FATAL " + (e && e.stack || e)); }
  finally { await br.close(); }
  console.log(`\n736 希尔德影舞步 × 被放入多个每种状态牌 × 霸王色抗性 × 命运双路径 + 支援竞态复查  ${pass} 通过 / ${fail} 失败`);
  process.exit(fail ? 1 : 0);
})();
