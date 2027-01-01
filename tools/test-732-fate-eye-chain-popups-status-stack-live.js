// 732 综合实机：连续判定弹窗 × 敌我双方 × 影舞步/鬼斩 × 多状态牌 × 命运邪眼
// 用户报告：影舞步 + 多状态牌时命运只触发一个；改判后下一张判定弹窗仍显示首次判定牌；
// 判定停止时弹窗不消失、还能继续替换判定牌；鬼斩同类连续判定 BUG；卡住不推进。
// 技能口径（用户 732 复查纠正）：影舞步【黑色继续并获得该黑色判定牌，红色才停止】，
// 命运邪眼改判成红牌是「阻止影舞步继续判定获得黑色牌」；鬼斩【红色继续，黑色才失败停止】。
// 判据：每张判定逐张弹窗且弹窗牌面 = 当时牌堆顶；替换演出播完才露下一张；改判成停止牌
// /不发动后弹窗消失、不能再反复替换、暂存/闭包/排队链全清、影舞步真实回合链 turn 自增；
// 敌我双方成对无差别（同场景 prompt 序列与牌面序列一致）；零 JS 错误。真实 publish 浏览器。
process.env.PLAYWRIGHT_BROWSERS_PATH = process.env.PLAYWRIGHT_BROWSERS_PATH || "/data/workspace/.pw-browsers";
const path = require("path");
const { chromium } = require(require.resolve("playwright", { paths: [__dirname, "/data/workspace/repo"] }));
const HELP = require(path.join(__dirname, "..", "tests", "helpers", "preview-game.js"));
let pass = 0, fail = 0;
const ck = (n, ok, d) => { if (ok) { pass++; console.log("OK " + n); } else { fail++; console.log("FAIL " + n + (d !== undefined ? " ← " + JSON.stringify(d).slice(0, 5000) : "")); } };
(async () => {
  const br = await chromium.launch({ headless: true, args: ["--no-sandbox"] });
  const allErrors = [];
  try {
    // 每例独立 page：8 例各自驱动完整准备/出牌/动画链，避免上例异步回合链
    // 与挂起态残留污染下例（连续跑时敌方鬼斩链会被前例的锁态吞掉）。
    const setup = () => {
      const W = window;
      W.__732 = async o => {
        const st = W.state, sleep = ms => new Promise(r => setTimeout(r, ms));
        const pool = (W.GameData.enemies.machine_factory || []).filter(e => e.type === "normal");
        await W.BattleSetup().create(st, "machine_factory", () => {}, { test: true,
          allyIds: ["emil", "lokar"], enemies: [pool[0], pool[1]] });
        const b = st.battle, M = b.allies.find(u => u.ref === "emil");
        // 下面夹具会统一清空 ref 防真实技能串味，敌侧鬼斩的杀目标必须先存引用，
        // 否则 b.allies.find(u => u.ref === "lokar") 取空、beforeKillTargeted 直接 return。
        const lokar = b.allies.find(u => u.ref === "lokar");
        const A = o.side === "ally" ? lokar : b.enemies[0];
        let sq = 0;
        const mk = (n, suit) => ({ name: n, suit, type: "tactic", power: 0,
          uid: "t732_" + o.side + "_" + (sq++) + "_" + Math.random().toString(36).slice(2) });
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
          u.skills = u === M ? [{ name: "命运邪眼" }] : [];
          u.ai = "machine_grunt"; u.ref = "";
          u.skipPlayPhase = false; u.noResponse = false; u.skipDrawPhase = false;
          u.drawLockedThisTurn = false; u.frozenSlash = false; u.playedSlashThisTurn = false;
          if (u.pileStats) { u.pileStats.deck = []; u.pileStats.discard = []; u.pileStats.consumed = []; }
          u.deck = u.pileStats?.deck || []; u.discard = u.pileStats?.discard || [];
        });
        M.ref = "emil";
        M.hand = [mk("改判黑1", "♠"), mk("改判红1", "♥"), mk("改判黑2", "♣"),
          mk("改判红2", "♦"), mk("改判黑3", "♠")];
        const setDeck = (u, cs) => { u.pileStats.deck = cs; u.deck = cs;
          u.pileStats.discard = []; u.discard = u.pileStats.discard;
          u.pileStats.consumed = []; u.consumed = u.pileStats.consumed; };
        setDeck(M, [mk("我方牌库", "♥")]);
        setDeck(A, o.deck.map((s, i) => mk("判定" + i + s, s)));
        b.allies.concat(b.enemies).forEach(u => { if (u !== A && u !== M) setDeck(u, [mk("备牌", "♠")]); });
        A.stats = { ...(A.stats || {}), speed: 99 };
        b.activeUid = A.uid;
        b.roundOrder = [A.uid, M.uid, ...b.allies.concat(b.enemies)
          .filter(u => u !== A && u !== M).map(u => u.uid)];
        if (o.chain === "影舞步") {
          A.ai = "ruins_hilde";
          A.hand = (o.statuses || []).map(k => W.BattleStatusCardRegistry.create(k));
          W.BattleStatusCardRegistry.sync(A, b);
        } else A.skills = [{ name: "红缨连鬼斩" }, { name: "心眼拔刀术" }];
        const snap = () => ({
          turn: b.turn, phase: b.phase, locked: !!b.locked,
          prompt: b.fateEyePrompt ? { kind: b.fateEyePrompt.kind || "status",
            skill: b.fateEyePrompt.skill } : null,
          pending: !!b.judgement?.fateEyePending,
          card: b.judgement?.name || "",
          deckTop: A.deck.length ? A.deck[A.deck.length - 1].name : "",
          popup: document.querySelector(".judgement-popup")?.textContent?.slice(0, 120) || "",
          popupCard: document.querySelector(".judgement-popup .card-title b")?.textContent || "",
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
          logs: (st.battleLog || []).map(String).slice(-8) });
        const out = { prompts: [], picks: [], during: [], traces: [] };
        if (o.chain === "影舞步") {
          W.render();
          W.BattleSystem.advanceToInput(st, () => W.render?.());
        } else {
          b.phase = 4;
          const kill = { name: "杀", type: "slash", suit: "♥", scale: "attack", power: 0 };
          const hooks = W.EnemyKillHooks({ black: c => ["♠", "♣"].includes(c?.suit),
            hasSkill: (u, n) => (u.skills || []).some(s => s.name === n),
            drawJudge: (bt, actor, skill, so, resume) =>
              W.BattleStatusCardTriggers.drawJudge(st, actor, skill, so, resume) });
          const target = o.side === "ally" ? b.enemies[0] : lokar;
          hooks.beforeKillTargeted(st, A, target, kill);
          W.render();
        }
        for (let i = 0; i < 100 && !b.fateEyePrompt; i++) { W.render(); await sleep(20); }
        out.hang = snap();
        for (let n = 0; n < (o.picks || []).length; n++) {
          if (!b.fateEyePrompt) break;
          for (let i = 0; i < 120 && !b.judgement?.fateEyePending; i++) { W.render(); await sleep(20); }
          const before = snap();
          out.prompts.push(before);
          const pick = o.picks[n];
          const picked = W.EmilFateEye.pick(st, pick === "不发动" ? null : pick);
          // 733：逐帧采样「换牌动画 → 下一张弹窗」全时序。替换演出未播完时
          // 下一张预览必须被暂存不露面，动画收口后弹窗才切到当时牌堆顶。
          const changed = pick !== null && pick !== "不发动";
          let frames = [];
          if (o.trace && changed) {
            for (let i = 0; i < 130; i++) {
              W.render(); frames.push(snap());
              const s = frames[frames.length - 1];
              if (i > 2 && !s.repl && !s.anim && s.pending
                && s.popupCard && s.popupCard === s.deckTop
                && s.popupCard.startsWith("判定")) break;
              if (!s.prompt && !s.locked && !s.anim && !s.card) break;
              await sleep(15);
            }
            out.traces.push({ n, pick, frames });
          }
          if (!frames.length) for (let i = 0; i < 8; i++) { W.render(); await sleep(20); }
          out.during.push({ n, ...(frames.length ? frames[0] : snap()) });
          for (let i = 0; i < 140; i++) {
            W.render(); await sleep(20);
            if (b.fateEyePrompt && b.judgement?.fateEyePending) break;
            if (!b.fateEyePrompt && !b.judgement && !(b.animQueue || []).length) break;
          }
          try { await Promise.race([W.BattleEffects.whenIdle(), sleep(900)]); } catch (_) {}
          for (let i = 0; i < 120 && (b.fateEyePrompt || b.locked || b.judgement
            || (b.animQueue || []).length); i++) { W.render(); await sleep(20); }
          out.picks.push({ n, pick, picked, after: snap() });
        }
        // 判定链已收口后不应还能再替换判定牌（用户报告「弹窗还能继续替换」）
        const extraPick = b.fateEyePrompt ? null : W.EmilFateEye.pick(st, 0);
        for (let i = 0; i < 240 && (b.fateEyePrompt || b.locked
          || (o.chain === "影舞步" && b.turn === 141)); i++) { W.render(); await sleep(25); }
        try { await Promise.race([W.BattleEffects.whenIdle(), sleep(1200)]); } catch (_) {}
        // 我方单位收口在出牌阶段等玩家点「结束出牌」（728 夹具同口径）；
        // 点掉才算回合真正推进，否则会误判成「卡在 phase 4」。
        if (o.chain === "影舞步" && o.side === "ally") {
          const btn = document.querySelector("[data-end-play]");
          if (btn) btn.click();
          for (let i = 0; i < 160 && b.turn === 141; i++) { W.render(); await sleep(25); }
        }
        out.end = snap(); out.extraPick = extraPick;
        out.logs = (st.battleLog || []).map(String);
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
    // 影舞步 + 3 张状态牌：真实回合链（准备阶段 → 判定阶段 → 摸牌 → 出牌）
    const SHADOW_DECK = ["♥", "♠", "♠", "♥", "♥", "♦", "♦", "♣"];
    // 尾张 ♣（黑）为影舞步首判：改判黑继续获得黑牌、第 2 张不发动按原 ♦（红）停止；
    // 另一路改判红（阻止继续判定获得黑色牌）当场停止，随后都接 3 张状态牌判定。
    const SHADOW_PICKS = [0, null, 2, "不发动", null, "不发动", null];
    const SHADOW_RED_PICKS = [1, 2, "不发动", null, "不发动", null];
    // 尾部先揭：♠ 为鬼斩停止牌（黑失败）。改判黑立即停止 / 改判红继续到下一张 ♠ 再停 /
    // 不发动按原 ♠ 停止，三条路径共用同一牌堆即可对齐比较。
    const GHOST_DECK = ["♥", "♥", "♠", "♠"];
    const cases = [];
    for (const side of ["ally", "enemy"]) {
      cases.push({ id: `影舞步+3状态牌/${side}`, chain: "影舞步", side,
        deck: SHADOW_DECK, statuses: ["stun", "seal", "freeze"], picks: SHADOW_PICKS,
        trace: true });
      cases.push({ id: `影舞步-改判红停止+3状态牌/${side}`, chain: "影舞步", side,
        deck: SHADOW_DECK, statuses: ["stun", "seal", "freeze"], picks: SHADOW_RED_PICKS });
    }
    for (const side of ["ally", "enemy"]) {
      cases.push({ id: `鬼斩-改判黑停止/${side}`, chain: "鬼斩", side,
        deck: GHOST_DECK, picks: [0] });
      cases.push({ id: `鬼斩-改判红继续再停/${side}`, chain: "鬼斩", side,
        deck: GHOST_DECK, picks: [1, "不发动"], trace: true });
      cases.push({ id: `鬼斩-不发动停止/${side}`, chain: "鬼斩", side,
        deck: GHOST_DECK, picks: ["不发动"] });
    }
    const R = {};
    for (const c of cases) {
      const pg = await install();
      R[c.id] = await pg.evaluate(o => window.__732(o), c);
      await pg.close();
    }
    const errors = allErrors.flat();
    const all = cases.map(c => ({ ...c, r: R[c.id] }));
    const traces = x => x.r.prompts.map(s => `${s.prompt?.skill}:${s.card}`).join("|");
    const clean = s => !s.prompt && !s.locked && s.popup === "" && s.card === ""
      && !s.next && s.queue === 0 && !s.ctx.chiyo && !s.ctx.shadow
      && Object.values(s.resumes).every(v => !v);

    ck("S1 10 例（影舞步/鬼斩 × 敌我双方 × 改判黑/红/不发动）全部真实触发命运邪眼挂起，首张弹窗 = 当时牌堆顶",
      all.every(x => x.r.hang.prompt && x.r.hang.locked && x.r.hang.pending
        && x.r.hang.card === x.r.hang.deckTop && x.r.hang.popupCard === x.r.hang.card
        && x.r.prompts.length >= 1),
      all.map(x => ({ id: x.id, hang: x.r.hang, prompts: x.r.prompts.length })));

    ck("S2 逐张弹窗牌面 = 该次判定时牌堆顶：不再显示首次判定牌（含鬼斩连续判定与多状态牌链）",
      all.every(x => x.r.prompts.every(s => s.pending && s.prompt
        && s.card === s.deckTop && s.popupCard === s.card && !s.next)),
      all.map(x => ({ id: x.id, bad: x.r.prompts.filter(s => !s.pending
        || s.card !== s.deckTop || s.popupCard !== s.card || s.next) })));

    ck("S3 影舞步 + 3 状态牌逐张触发命运邪眼：黑继续路径 影舞步×2、改判红当场停止路径 影舞步×1，敌我一致",
      ["ally", "enemy"].every(side =>
        traces(all.find(x => x.id === `影舞步+3状态牌/${side}`))
          .split("|").map(t => t.split(":")[0]).join(",") === "影舞步,影舞步,眩晕,封魔,冰冻"
        && traces(all.find(x => x.id === `影舞步-改判红停止+3状态牌/${side}`))
          .split("|").map(t => t.split(":")[0]).join(",") === "影舞步,眩晕,封魔,冰冻"),
      all.filter(x => x.chain === "影舞步").map(x => ({ id: x.id, trace: traces(x) })));

    ck("S4 鬼斩同类 BUG 全排查：改判黑立即停止 / 改判红继续到下一张 / 不发动按原牌停止，敌我双方弹窗序列一致",
      ["ally", "enemy"].every(side => {
        const g = k => all.find(x => x.id === `鬼斩-${k}/${side}`);
        return g("改判黑停止").r.prompts.length === 1
          && g("改判红继续再停").r.prompts.length === 2
          && g("不发动停止").r.prompts.length === 1
          && ["改判黑停止", "改判红继续再停", "不发动停止"].every(k =>
            g(k).r.prompts.every(s => s.prompt.skill === "红缨连鬼斩"));
      }),
      all.filter(x => x.chain === "鬼斩").map(x => ({ id: x.id, trace: traces(x) })));

    ck("S5 改判替换演出期间/刚播完时弹窗先显示改判牌、下一张预览被暂存（726/神影手同口径），敌我双方一致",
      all.filter(x => x.r.picks.some(k => k.pick !== null && k.pick !== "不发动")).every(x =>
        x.r.picks.every(k => k.pick === null || k.pick === "不发动"
          // 改判成停止牌且替换演出已播完时，不会暂存下一张预览（无后续判定）；
          // 只有「后面还有判定弹窗」才要求演出中或已暂存，避免把正确收口误判为红。
          || (!x.r.during[k.n].pending && x.r.during[k.n].card.startsWith("改判")
            && (x.r.prompts.length <= k.n + 1
              || x.r.during[k.n].replace || x.r.during[k.n].next)))),
      all.map(x => ({ id: x.id, during: x.r.during.map(d => ({ n: d.n,
        replace: d.replace, pending: d.pending, card: d.card, next: d.next })) })));

    ck("S6 按技能效果停止（影舞步红牌 / 鬼斩黑牌 / 不发动按原牌）后弹窗消失、不能再反复替换",
      all.every(x => clean(x.r.end) && x.r.extraPick === false),
      all.map(x => ({ id: x.id, end: x.r.end, extraPick: x.r.extraPick })));

    ck("S7 影舞步 + 多状态牌收口后 turn 真自增、phase 不卡在判定/摸牌阶段（732 卡住修复，敌我双方一致）",
      all.filter(x => x.chain === "影舞步")
        .every(x => x.r.end.turn > 141 && clean(x.r.end)),
      all.filter(x => x.chain === "影舞步").map(x => ({ id: x.id,
        end: { turn: x.r.end.turn, phase: x.r.end.phase, locked: x.r.end.locked } })));

    ck("S8 修复通用敌我双方：同场景配对弹窗序列、牌面序列与收口状态无差别",
      cases.filter(c => c.side === "ally").every(c => {
        const a = all.find(x => x.id === c.id);
        const e = all.find(x => x.id === c.id.replace("/ally", "/enemy"));
        return e && traces(a) === traces(e)
          && clean(a.r.end) === clean(e.r.end)
          && a.r.end.next === e.r.end.next
          && Object.keys(a.r.end.resumes).every(k =>
            a.r.end.resumes[k] === e.r.end.resumes[k]);
      }),
      cases.filter(c => c.side === "ally").map(c => ({ id: c.id,
        ally: traces(all.find(x => x.id === c.id)),
        enemy: traces(all.find(x => x.id === c.id.replace("/ally", "/enemy"))) })));

    ck("S9 双路径日志同源、每例 pick 成功、全程零 JS 错误",
      all.every(x => {
        const text = x.r.logs.join("|");
        const changed = x.r.picks.some(k => k.pick !== null && k.pick !== "不发动");
        return x.r.picks.every(k => k.picked === true)
          && (changed ? /发动命运邪眼，打出/.test(text)
            : /不发动命运邪眼|判定：/.test(text))
          && (/红缨连鬼斩判定：|影舞步判定：|的.*判定：/.test(text));
      })
      && errors.filter(e => !/favicon|net::ERR_FILE_NOT_FOUND/.test(e)).length === 0,
      { errors: errors.slice(0, 5),
        badPick: all.filter(x => x.r.picks.some(k => !k.picked)).map(x => x.id),
        badLogs: all.filter(x => {
          const t = x.r.logs.join("|");
          return x.r.picks.some(k => k.pick !== null && k.pick !== "不发动")
            ? !/发动命运邪眼，打出/.test(t) : !/不发动命运邪眼|判定：/.test(t);
        }).map(x => x.id) });

    ck("S10 技能口径纠偏：影舞步改判红 = 阻止继续判定获得黑色牌（无获得黑牌日志、影舞步只弹 1 张），鬼斩改判黑才失败停止；两路停止后弹窗消失、不能再替换、回合推进，敌我一致",
      ["ally", "enemy"].every(side => {
        const red = all.find(x => x.id === `影舞步-改判红停止+3状态牌/${side}`);
        const gBlack = all.find(x => x.id === `鬼斩-改判黑停止/${side}`);
        const noAct = all.find(x => x.id === `鬼斩-不发动停止/${side}`);
        const redText = red.r.logs.join("|");
        return red.r.prompts.filter(s => s.prompt.skill === "影舞步").length === 1
          && /影舞步判定：♥改判红1，停止。/.test(redText)
          && !/获得该黑色判定牌/.test(redText)
          && /发动命运邪眼，打出♥改判红1/.test(redText)
          && clean(red.r.end) && red.r.extraPick === false
          && red.r.end.turn > 141
          && /红缨连鬼斩判定：♠改判黑1，停止。/.test(gBlack.r.logs.join("|"))
          && /红缨连鬼斩判定：♠判定3♠，停止。/.test(noAct.r.logs.join("|"));
      }),
      all.filter(x => x.id.includes("改判红停止") || x.id.includes("鬼斩-改判黑停止")
        || x.id.includes("鬼斩-不发动停止"))
        .map(x => ({ id: x.id, trace: traces(x),
          endClean: clean(x.r.end), extraPick: x.r.extraPick,
          logs: x.r.logs.slice(-8) })));

    // 733 用户复查：「每张判定都会等换牌动画播完，才弹出下一张；每张弹窗显示的
    // 都是当时该显示的那张牌，不再显示首次判定牌」——逐帧采样验证真实时序门控。
    const traceOf = (pre, side) => all.find(x => x.id === `${pre}/${side}`)?.r?.traces?.[0];
    const gate = (pre, side) => {
      const x = all.find(y => y.id === `${pre}/${side}`);
      const tr = traceOf(pre, side);
      if (!x || !tr || tr.frames.length < 5) return null;
      const firstCard = x.r.prompts[0]?.card;
      const replFrames = tr.frames.filter(s => s.repl > 0);
      const firstNext = tr.frames.find(s => s.pending && s.popupCard.startsWith("判定"));
      return { firstCard, frameCount: tr.frames.length,
        replFrames: replFrames.length,
        // 演出未播完期间：弹窗只能是本次改判牌，下一张预览被暂存，绝不提前露面
        heldDuringReplace: replFrames.every(s => s.popupCard === s.card
          && s.popupCard.startsWith("改判") && !s.pending
          && s.held !== "" && s.popupCard !== s.deckTop),
        firstNext: firstNext ? { repl: firstNext.repl, anim: firstNext.anim,
          card: firstNext.popupCard, top: firstNext.deckTop,
          held: firstNext.held } : null,
        // 逐张弹窗牌面 = 当时牌堆顶，且从第二张起不再显示首次判定牌
        everyPopupAtItsTime: x.r.prompts.every((s, i) => s.card === s.deckTop
          && s.popupCard === s.card && (i === 0 || s.card !== firstCard)) };
    };
    const GATES = ["影舞步+3状态牌", "鬼斩-改判红继续再停"]
      .flatMap(pre => ["ally", "enemy"].map(side => ({ pre, side, g: gate(pre, side) })));
    ck("S11 逐帧门控（733 复查）：换牌动画播完前下一张预览被暂存不露面，队列清空后弹窗才切到当时牌堆顶；逐张牌面=当时该显示的牌、不再显示首次判定牌；敌我双方 × 影舞步/鬼斩一致",
      GATES.every(({ g }) => g && g.replFrames > 0 && g.heldDuringReplace
        && g.firstNext && g.firstNext.repl === 0 && g.firstNext.anim === 0
        && g.firstNext.card === g.firstNext.top && g.firstNext.held === ""
        && g.firstNext.card !== g.firstCard && g.everyPopupAtItsTime)
      && ["影舞步+3状态牌", "鬼斩-改判红继续再停"].every(pre => {
        const a = gate(pre, "ally"), e = gate(pre, "enemy");
        return a && e && a.replFrames > 0 && e.replFrames > 0
          && a.firstNext?.card === e.firstNext?.card
          && a.firstNext?.top === e.firstNext?.top
          && a.firstCard === e.firstCard
          && a.everyPopupAtItsTime === e.everyPopupAtItsTime;
      }),
      GATES);
  } catch (e) { fail++; console.log("FATAL " + (e && e.stack || e)); }
  finally { await br.close(); }
  console.log(`\n732 连续判定弹窗修复 × 敌我双方 × 鬼斩同类排查  ${pass} 通过 / ${fail} 失败`);
  process.exit(fail ? 1 : 0);
})();
