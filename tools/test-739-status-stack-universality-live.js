// 739 综合实机：736「希尔德被放入多个每种判定类状态牌 × 命运改判/不发动」是否
// **通用所有角色和怪物**。736 只构造了「敌方希尔德 elite + 我方埃米尔」一种组合；
// 本轮用真实 BattleSetup.create 逐例重建战斗，覆盖 6 个副本敌人表、normal/elite/boss
// 三档、我方/敌方两侧、多个可玩角色（含埃米尔本人），每例走 5 类状态牌 × 每类 3 次
// BattleStatusCards.apply 真实施加链 × 改判/不发动双路径，验逐张命运邪眼、弹窗来源、
// 收口推进与状态牌守恒，零 JS 错误。真实 publish 浏览器。
process.env.PLAYWRIGHT_BROWSERS_PATH = process.env.PLAYWRIGHT_BROWSERS_PATH || "/data/workspace/.pw-browsers";
const path = require("path");
const { chromium } = require(require.resolve("playwright", { paths: [__dirname, "/data/workspace/repo"] }));
const HELP = require(path.join(__dirname, "..", "tests", "helpers", "preview-game.js"));
let pass = 0, fail = 0;
const ck = (n, ok, d) => { if (ok) { pass++; console.log("OK " + n); } else { fail++; console.log("FAIL " + n + (d !== undefined ? " ← " + JSON.stringify(d).slice(0, 8000) : "")); } };
(async () => {
  const br = await chromium.launch({ headless: true, args: ["--no-sandbox"] });
  const allErrors = [];
  try {
    const setup = () => {
      const W = window;
      W.__739 = async o => {
        const st = W.state, sleep = ms => new Promise(r => setTimeout(r, ms));
        const pool = (W.GameData.enemies[o.missionId] || []);
        const tpl = pool.find(e => e.id === o.enemyId)
          || W.GameData.testEnemies.find(e => e.id === o.enemyId);
        if (!tpl) return { fatal: "模板不存在 " + o.missionId + "/" + o.enemyId };
        // 同一单位的两条路径复用同一次真实 create（逐例清场即可），避免
        // 单页内重复 preload 素材；不同副本/编队/模板仍各自真实重建。
        (W.__739Cache ||= {});
        const key = [o.missionId, o.enemyId, o.allyIds.join("+")].join("/");
        if (W.__739Cache[key]) st.battle = W.__739Cache[key];
        else {
          await W.BattleSetup().create(st, o.missionId, () => {},
            { test: true, allyIds: o.allyIds, enemies: [tpl] });
          W.__739Cache[key] = st.battle;
        }
        const b = st.battle, M = b.allies.find(u => u.ref === "emil" || u.id === "emil");
        if (!M) return { fatal: "编队缺埃米尔" };
        const A = o.targetSide === "ally"
          ? b.allies.find(u => u.ref === o.targetRef || u.id === o.targetRef)
          : b.enemies[0];
        if (!A) return { fatal: "目标单位不存在 " + o.targetSide + "/" + o.targetRef };
        let sq = 0;
        const mk = (n, suit) => ({ name: n, suit, type: "tactic", power: 0,
          uid: "t739_" + (sq++) + "_" + Math.random().toString(36).slice(2) });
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
        delete b.enemyPrepareUnitUid; delete b.enemyPrepareStep;
        delete b.enemyPrepareHandled;
        // 同单位两路径复用同一次 create：逐例把回合游标归零，否则
        // beginTurn→nextRoundUnit 会取 roundOrder 下一位而不是目标单位。
        b.roundIndex = 0;
        b.allies.concat(b.enemies).forEach(u => {
          u.hp = u.maxHp = 5000; u.hand = []; u.statuses = []; u.intent = 9; u.block = 0;
          u.skills = []; u.ai = "machine_grunt";
          u.skipPlayPhase = false; u.noResponse = false; u.skipDrawPhase = false;
          u.drawLockedThisTurn = false; u.frozenSlash = false; u.playedSlashThisTurn = false;
          u.skipPlayReason = null; u.noResponseReason = null;
          u.skipDrawPhase = false; u.usedMillerSlot = false;
          if (u.pileStats) { u.pileStats.deck = []; u.pileStats.discard = []; u.pileStats.consumed = []; }
          u.deck = u.pileStats?.deck || []; u.discard = u.pileStats?.discard || [];
        });
        // 只保留两类真实数据：目标单位的模板技能/ai/type，埃米尔的命运邪眼。
        // 其余单位一概清成空壳，避免各角色/怪物的准备阶段主动技干扰状态牌判定链。
        if (o.targetSide === "enemy") {
          A.id = tpl.id; A.ref = tpl.id; A.type = tpl.type; A.ai = tpl.ai;
          A.skills = [...(tpl.skills || [])];
        }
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
          replace: (b.animQueue || []).some(e => e?.type === "judgement" && e.fateEyeReplace),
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
        const out = { prompts: [], picks: [], inject: { applied, tries } };
        W.render();
        W.BattleSystem.advanceToInput(st, () => W.render?.());
        for (let i = 0; i < 120 && !b.fateEyePrompt; i++) { W.render(); await sleep(20); }
        out.hang = snap();
        const SUCCESS_SUIT = { 眩晕: "♠", 封魔: "♥", 麻痹: "♠", 混乱: "♥", 冰冻: "♦" };
        for (let n = 0; n < 30 && b.fateEyePrompt; n++) {
          for (let i = 0; i < 140 && !b.judgement?.fateEyePending; i++) { W.render(); await sleep(20); }
          const before = snap();
          out.prompts.push(before);
          const skill = before.prompt?.skill || "";
          let pick = null;
          if (o.path === "改判") {
            const want = SUCCESS_SUIT[skill] || "♠";
            const vis = W.EmilCore.visible(M);
            let idx = vis.findIndex(c => c.suit === want);
            if (idx < 0) idx = 0;
            pick = idx;
          }
          const picked = W.EmilFateEye.pick(st, pick);
          for (let i = 0; i < 6; i++) { W.render(); await sleep(20); }
          for (let i = 0; i < 160; i++) {
            W.render(); await sleep(20);
            if (b.fateEyePrompt && b.judgement?.fateEyePending) break;
            if (!b.fateEyePrompt && !b.judgement && !(b.animQueue || []).length) break;
          }
          try { await Promise.race([W.BattleEffects.whenIdle(), sleep(900)]); } catch (_) {}
          for (let i = 0; i < 120 && (b.fateEyePrompt || b.locked || b.judgement
            || (b.animQueue || []).length); i++) { W.render(); await sleep(20); }
          out.picks.push({ n, pick, picked, skill });
        }
        const extraPick = b.fateEyePrompt ? null : W.EmilFateEye.pick(st, 0);
        for (let i = 0; i < 260 && (b.fateEyePrompt || b.locked || b.turn === 141); i++) {
          W.render(); await sleep(25);
        }
        try { await Promise.race([W.BattleEffects.whenIdle(), sleep(1200)]); } catch (_) {}
        out.end = snap(); out.extraPick = extraPick;
        out.logs = (st.battleLog || []).map(String);
        out.meta = { side: A.side, name: A.name, id: A.id, ref: A.ref,
          type: A.type, ai: A.ai, missionId: o.missionId,
          skills: A.skills.map(s => s.name), allyIds: o.allyIds };
        W.EmilFateEye.cancel(st);
        return out;
      };
    };
    const pg = await br.newPage({ viewport: { width: 1600, height: 1000 } });
    allErrors.push(HELP.collectErrors(pg));
    await HELP.startRegressionBattle(pg);
    await pg.evaluate(setup);
    const DECK = ["♥", "♦", "♣", "♠", "♦", "♥", "♠"];
    const ALL = ["stun", "seal", "paralysis", "confusion", "freeze"];
    const LABEL = { stun: "眩晕", seal: "封魔", paralysis: "麻痹",
      confusion: "混乱", freeze: "冰冻" };
    // 6 个副本敌人表 × normal/elite/boss（含机械牛头王 boss）+ 4 个可玩角色
    const UNITS = [
      { missionId: "ruins_sand_city", enemyId: "noble_soldier", targetSide: "enemy", allyIds: ["emil", "lokar"] },
      { missionId: "machine_factory", enemyId: "mechanical_goblin", targetSide: "enemy", allyIds: ["emil", "lokar"] },
      { missionId: "underwater_train", enemyId: "terror_slime", targetSide: "enemy", allyIds: ["emil", "lokar"] },
      { missionId: "tenri_institute", enemyId: "tenri_assault", targetSide: "enemy", allyIds: ["emil", "lokar"] },
      { missionId: "demon_castle", enemyId: "demon_queen_thrall", targetSide: "enemy", allyIds: ["emil", "lokar"] },
      { missionId: "orc_dungeon", enemyId: "suicide_drone", targetSide: "enemy", allyIds: ["emil", "lokar"] },
      { missionId: "ruins_sand_city", enemyId: "hilde", targetSide: "enemy", allyIds: ["emil", "lokar"] },
      { missionId: "machine_factory", enemyId: "armored_carrier", targetSide: "enemy", allyIds: ["emil", "lokar"] },
      { missionId: "machine_factory", enemyId: "mechanical_bull_king", targetSide: "enemy", allyIds: ["emil", "lokar"] },
      { missionId: "underwater_train", enemyId: "shark_pirate_crew", targetSide: "enemy", allyIds: ["emil", "lokar"] },
      { missionId: "ruins_sand_city", enemyId: "noble_soldier", targetSide: "ally", targetRef: "lokar", allyIds: ["emil", "lokar"] },
      { missionId: "machine_factory", enemyId: "mechanical_goblin", targetSide: "ally", targetRef: "chelsea", allyIds: ["emil", "chelsea"] },
      { missionId: "tenri_institute", enemyId: "tenri_assault", targetSide: "ally", targetRef: "mieryula", allyIds: ["emil", "mieryula"] },
      { missionId: "ruins_sand_city", enemyId: "noble_soldier", targetSide: "ally", targetRef: "emil", allyIds: ["emil", "lokar"] },
    ];
    const cases = [];
    for (const u of UNITS) for (const p of ["改判", "不发动"])
      cases.push({ ...u, path: p, statuses: ALL, deck: DECK, tries: 3,
        id: `${u.targetSide}/${u.targetRef || u.enemyId}/${u.missionId}/${p}` });
    const R = [];
    for (let ci = 0; ci < cases.length; ci++) {
      console.log(`ROUND ${ci + 1}/${cases.length} ${cases[ci].id}`);
      R.push(await pg.evaluate(o => window.__739(o), cases[ci]));
    }
    const all = cases.map((c, i) => ({ ...c, r: R[i] }));
    const text = x => (x.r.logs || []).join("|");
    const clean = s => !s.prompt && !s.locked && s.popup === "" && s.card === ""
      && !s.next && s.queue === 0 && !s.ctx.chiyo && !s.ctx.shadow
      && Object.values(s.resumes).every(v => !v);
    const labels = ALL.map(k => LABEL[k]);

    ck("S1 28 例全部真实重建战斗：6 个副本、normal/elite/boss 三档、ally/enemy 两侧、4 个可玩角色（含埃米尔本人），无模板缺失/编队缺失",
      !all.some(x => x.r.fatal)
      && new Set(all.map(x => x.r.meta.missionId)).size === 6
      && new Set(all.filter(x => x.targetSide === "enemy").map(x => x.r.meta.type))
        .size >= 2
      && all.some(x => x.r.meta.type === "normal") && all.some(x => x.r.meta.type === "elite")
      && all.some(x => x.r.meta.type === "boss")
      && new Set(all.filter(x => x.targetSide === "ally").map(x => x.r.meta.ref)).size === 4
      && all.every(x => x.r.meta.allyIds.includes("emil")),
      { fatal: all.filter(x => x.r.fatal).map(x => x.id),
        missions: [...new Set(all.map(x => x.r.meta.missionId))],
        types: [...new Set(all.filter(x => x.targetSide === "enemy").map(x => x.r.meta.type))],
        allyRefs: [...new Set(all.filter(x => x.targetSide === "ally").map(x => x.r.meta.ref))],
        sample: all.slice(0, 3).map(x => ({ id: x.id, meta: x.r.meta })) });

    ck("S2 每例 5 类状态牌 × 每类 3 次真实施加链 apply：同类不叠加（后 2 次被 canReceive 拒绝），最终每类恰 1 张",
      all.every(x => {
        const a = x.r.inject?.applied || [], want = 15;
        const refused = ((text(x).match(/不能再次获得同类状态牌/g) || []).length);
        return a.length === want && a.every(g => g.ok === (g.t === 0))
          && a[a.length - 1]?.statuses === 5 && refused === 10;
      }),
      all.filter(x => (x.r.inject?.applied || []).length !== 15
        || (text(x).match(/不能再次获得同类状态牌/g) || []).length !== 10)
        .map(x => ({ id: x.id, n: x.r.inject?.applied?.length,
          refused: (text(x).match(/不能再次获得同类状态牌/g) || []).length })));

    ck("S3 通用性核心：所有角色/怪物每例 5 类状态牌逐张触发命运邪眼，弹窗 skill 与牌面 = 当时牌堆顶、来源标状态牌、不显示首次判定牌",
      all.every(x => {
        const ps = x.r.prompts || [], st = ps.filter(s => labels.includes(s.prompt?.skill));
        const extra = ps.filter(s => !labels.includes(s.prompt?.skill));
        return st.length === 5 && labels.every(l => st.some(s => s.prompt?.skill === l))
          && st.every(s => s.pending && s.card === s.deckTop && s.popupCard === s.card
            && /状态牌/.test(s.popup))
          // 状态牌弹窗不得复现首次状态牌判定牌
          && st.every((s, i) => i === 0 || s.card !== st[0].card)
          // 希尔德影舞步等设计内技能判定：来源标「技能」，牌面同样=当时牌堆顶
          && extra.every(s => /技能/.test(s.popup) && s.card === s.deckTop)
          && x.r.hang?.prompt && x.r.hang.locked && x.r.hang.pending;
      }),
      all.map(x => ({ id: x.id, n: (x.r.prompts || []).length,
        skills: (x.r.prompts || []).map(s => s.prompt?.skill),
        bad: (x.r.prompts || []).filter(s => s.card !== s.deckTop
          || !(labels.includes(s.prompt?.skill) ? /状态牌/.test(s.popup)
            : /技能/.test(s.popup)))
          .map(s => ({ skill: s.prompt?.skill, card: s.card, deckTop: s.deckTop,
            popup: s.popup.slice(0, 60) })) })));

    ck("S4 改判/不发动双路径所有单位一致：每次 pick 成功、改判有「发动命运邪眼，打出」、不发动无，状态牌判定日志按各自花色口径",
      all.every(x => {
        const t = text(x), changed = x.path === "改判";
        return (x.r.picks || []).every(k => k.picked === true)
          && (changed ? /发动命运邪眼，打出[♠♥♣♦]改判/.test(t)
            : !/发动命运邪眼，打出[♠♥♣♦]改判/.test(t))
          && /判定：.*(跳过|无法|未触发|随机|消耗)/.test(t);
      }),
      all.filter(x => (x.r.picks || []).some(k => !k.picked)
        || (x.path === "改判" ? !/发动命运邪眼，打出[♠♥♣♦]改判/.test(text(x))
          : /发动命运邪眼，打出[♠♥♣♦]改判/.test(text(x))))
        .map(x => ({ id: x.id, picks: (x.r.picks || []).length,
          bad: (x.r.picks || []).filter(k => !k.picked).length,
          log: text(x).slice(0, 200) })));

    ck("S5 收口后所有单位都不卡住：turn 自增、弹窗消失、不能再反复替换、锁/排队链/瞬态/续跑闭包全清、状态牌全消耗",
      all.every(x => x.r.end?.turn > 141 && clean(x.r.end)
        && x.r.extraPick === false && x.r.end.handStatus.length === 0),
      all.filter(x => !(x.r.end?.turn > 141) || !clean(x.r.end || { resumes: {}, ctx: {} }))
        .map(x => ({ id: x.id, end: x.r.end, extraPick: x.r.extraPick })));

    ck("S6 霸王色抗性按设计只属 elite/boss 且需 2 张非状态牌代价；本轮一律无代价故所有单位都不触发，不误移除状态牌",
      all.every(x => !/触发霸王色抗性/.test(text(x))
        && (x.r.prompts || []).filter(s => s.prompt?.skill === "眩晕").length === 1),
      all.filter(x => /触发霸王色抗性/.test(text(x)))
        .map(x => ({ id: x.id, log: text(x).slice(0, 160) })));

    ck("S7 全程零 JS 错误",
      allErrors.flat().filter(e => !/favicon|net::ERR_FILE_NOT_FOUND/.test(e)).length === 0,
      allErrors.flat().slice(0, 6));
  } catch (e) { fail++; console.log("FATAL " + (e && e.stack || e)); }
  finally { await br.close(); }
  console.log(`\n739 状态牌全量验收通用性（6 副本 × 三档 × 敌我 × 多角色 × 命运双路径）  ${pass} 通过 / ${fail} 失败`);
  process.exit(fail ? 1 : 0);
})();
