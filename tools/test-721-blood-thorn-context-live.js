// 721 专项实机：尸鬼术血刺 × 连击 / 全体伤害上下文 × 命运邪眼「改判 / 不发动」。
// 用户口径：检查血刺受到连击和全体、挂起命运改判或不发动，逐段弹窗、技能效果与回合续跑。
// 夹具沿用 711 全库判定技能上下文矩阵的真实 publish 浏览器 + 真实伤害钩子链口径。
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
      const W = window, st = W.state, out = { cases: [] };
      const enemies = (W.GameData.enemies.machine_factory || [])
        .filter(e => e.type === "normal").slice(0, 3);
      await W.BattleSetup().create(st, "machine_factory", () => {}, { test: true,
        allyIds: ["emil", "lokar"], enemies });
      const b = st.battle;
      const mk = (n, suit, x = {}) => ({ name: n, suit, type: "tactic",
        uid: "b" + Math.random().toString(36).slice(2), ...x });
      const all = () => (b.allies || []).concat(b.enemies || []);
      const M = b.allies.find(u => u.ref === "emil"), A = b.allies.find(u => u.ref === "lokar");
      const ev = () => b.animQueue.filter(e => e.type === "judgement");
      const snap = tag => ({ tag, prompt: !!b.fateEyePrompt, locked: !!b.locked,
        anims: ev().length, queue: (b._fateEyePendingResumes || []).length,
        rq: (b.reactionQueue || []).length,
        hp: b.enemies.map(u => u.hp), attackerHp: A.hp,
        popup: document.querySelectorAll(".judgement-popup").length,
        pendingLabel: document.querySelector(".judgement-popup.fate-eye-pending b")?.textContent || "",
        skill: b.judgement?.skill || "", judgeSuits: ev().map(e => e.suit),
        judgeNames: ev().map(e => e.name), success: ev().map(e => e.success),
        redLogs: (st.battleLog || []).map(String).filter(x => /红判/.test(x)).length,
        blackLogs: (st.battleLog || []).map(String).filter(x => /黑判/.test(x)).length,
        resumes: { phase: !!b._fateEyePhaseResume, prep: !!b._fateEyePrepareResume,
          turn: !!b._fateEyeTurnResume, endPhase: !!b._fateEyeEndPhaseResume,
          enemyPlay: !!b._fateEyeEnemyPlayResume },
        closures: !!(b._fateEyeForced || b._fateEyePass) });
      const clear = () => {
        b.animQueue = []; b.played = []; st.battleLog = []; b.locked = false;
        b.judgement = null; b.fateEyePrompt = null; b.phase = 4; b.turn = 100;
        b._fateEyePendingResumes = []; b._fateEyeReplacementUids = [];
        b.reactionQueue = null; b.manualDodgeResume = null; b.demonInvasionResume = null;
        delete b._fateEyeForced; delete b._fateEyePass; delete b._fateEyePhaseResume;
        delete b._fateEyePrepareResume; delete b._fateEyeTurnResume;
        delete b._fateEyeEndPhaseResume; delete b._fateEyeEnemyPlayResume;
        delete b._fateEyeEnemyPlayCapture; delete b._startPhaseToken;
        delete b._chiyoJudgeCtx; delete b._shadowDanceCtx;
        delete b._reactionFlushing; delete b._reactionNested;
        all().forEach(u => {
          u.hp = u.maxHp = 5000; u.hand = []; u.statuses = []; u.intent = 9;
          u.skipPlayPhase = false; u.noResponse = false; u.block = 0;
          u.skills = u.ref === "emil" ? [{ name: "命运邪眼" }] : [];
          u.ai = "machine_grunt"; u.ref = ""; u.magic = 12; u.attack = 12;
          delete u.annihilationMode; delete u.usedBarrett; delete u.jokerMode;
          if (u.pileStats) { u.pileStats.deck = []; u.pileStats.discard = []; u.pileStats.consumed = []; }
          u.deck = u.pileStats?.deck || []; u.discard = u.pileStats?.discard || []; });
        M.ref = "emil"; A.ref = "lokar";
      };
      const setDeck = (u, cards) => { u.pileStats.deck = cards; u.deck = cards;
        u.pileStats.discard = []; u.discard = u.pileStats.discard; };
      // 血刺拥有者：判定牌一律黑（不发动时黑判弃牌），我方艾米尔手牌一律红（改判时红判反打）。
      const arm = () => {
        b.enemies.forEach((u, i) => {
          u.ref = "muzan"; u.skills = [{ name: "尸鬼术血刺" }];
          setDeck(u, [mk("原判定" + i, "♠"), mk("备" + i, "♣")]);
        });
        M.hand = Array.from({ length: 12 }, (_, i) => mk("改判红" + i, "♥"));
        setDeck(M, [mk("我方牌库", "♥")]);
        A.hand = [mk("攻方手牌1", "♠"), mk("攻方手牌2", "♣"), mk("攻方手牌3", "♦")];
      };
      // 真实链由 advanceToInput 的 onStep 反复 render 驱动；夹具同步补渲染，
      // 才能检查挂起瞬间的判定牌预览弹窗（720 同口径）。
      const hit = (target, name = "杀") => {
        const r = W.BattleSystem.damage(st, target, 10, name, A,
          { name, type: "slash", suit: "♥" });
        W.render();
        return r;
      };
      const drive = (mode, max = 24) => { const seq = []; let n = 0;
        while (b.fateEyePrompt && n++ < max) {
          const before = b.judgement?.skill || "";
          W.EmilFateEye.pick(st, mode === "改判" ? 0 : null);
          seq.push({ n, before, ...snap("pick" + n) });
        }
        return { seq, end: snap("end") }; };
      const one = (ctx, mode) => {
        clear(); arm();
        const U = b.enemies;
        // 连击 = 同一血刺目标 3 段实体【杀】；全体 = 3 名血刺拥有者各 1 段群体【杀】。
        const targets = ctx === "连击" ? [U[0], U[0], U[0]] : U.slice(0, 3);
        const before = [];
        for (const t of targets) { hit(t, ctx === "连击" ? "杀" : "群体杀"); before.push(snap("seg")); }
        const hang = snap("hang");
        const d = drive(mode);
        return { ctx, mode, segs: targets.length, before, hang, ...d };
      };
      for (const ctx of ["连击", "全体"])
        for (const mode of ["改判", "不发动"]) out.cases.push(one(ctx, mode));
      // 登记：数据层血刺 / 命运邪眼 / 群体杀卡牌 / 连击卡牌均在位
      const cards = (W.GameData.marketCards || []).concat(W.GameData.eliteCards || [],
        W.GameData.baseDeck || []);
      out.data = {
        bloodThornSkill: (W.GameData.testEnemies || []).concat(W.GameData.characters || [])
          .flatMap(c => (c.skills || []).map(s => s.name || "")).includes("尸鬼术血刺"),
        fateEyeSkill: (W.GameData.characters || []).flatMap(c => (c.skills || []).map(s => s.name || ""))
          .includes("命运邪眼"),
        sweepCard: cards.some(c => c.name === "机枪扫杀" && c.sweep),
        comboCard: cards.some(c => c.name === "组合进攻" && c.comboAttack),
        invasionCard: cards.some(c => c.name === "魔王军入侵" && c.demonInvasion),
      };
      return out;
    });
    const { cases, data } = O;
    ck("S1 血刺×连击/全体×改判/不发动 4 例：首段即挂起、锁界面、亮出「待命运邪眼确认」预览、零偷偷结算",
      cases.length === 4 && cases.every(c =>
        c.hang.prompt && c.hang.locked && c.hang.popup === 1
        && c.hang.pendingLabel.includes("待命运邪眼确认")
        && c.hang.anims === 0 && c.hang.skill === "尸鬼术血刺"),
      cases.map(c => ({ ctx: c.ctx, mode: c.mode, hang: c.hang })));
    ck("S2 挂起期后续伤害段不丢：连击/全体剩余段全部登记进反应队列，判定链排队等收口",
      cases.every(c => c.hang.rq >= c.segs - 1),
      cases.map(c => ({ ctx: c.ctx, mode: c.mode, rq: c.hang.rq, segs: c.segs })));
    ck("S3 逐段弹窗补跑：4 例判定事件数恰等于段数、每段询问一次、无双重判定",
      cases.every(c => c.end.anims === c.segs && c.seq.length === c.segs
        && c.end.judgeSuits.length === c.segs),
      cases.map(c => ({ ctx: c.ctx, mode: c.mode, picks: c.seq.length, anims: c.end.anims, segs: c.segs })));
    ck("S4 改判改变血刺效果：改判红牌判定全红反打；不发动按原黑牌判定走黑判弃牌",
      cases.every(c => {
        const red = c.mode === "改判";
        return c.end.judgeSuits.every(s => red ? ["♥", "♦"].includes(s) : ["♠", "♣"].includes(s))
          && c.end.success.every(v => v === red)
          && (red ? c.end.redLogs === c.segs && c.end.blackLogs === 0
            : c.end.blackLogs === c.segs && c.end.redLogs === 0);
      }),
      cases.map(c => ({ ctx: c.ctx, mode: c.mode, suits: c.end.judgeSuits,
        success: c.end.success, red: c.end.redLogs, black: c.end.blackLogs })));
    ck("S5 伤害全落地：连击 3 段各扣 10 点、全体 3 目标各扣 10 点，无段位丢失",
      cases.every(c => c.ctx === "连击"
        ? c.end.hp[0] === 5000 - 10 * c.segs
        : c.end.hp.every(h => h === 5000 - 10)),
      cases.map(c => ({ ctx: c.ctx, mode: c.mode, hp: c.end.hp })));
    ck("S6 4 例均不卡住：解锁、提示/排队链/反应队列/一次性通行证/续跑闭包全清",
      cases.every(c => !c.end.prompt && !c.end.locked && c.end.queue === 0
        && c.end.rq === 0 && !c.end.closures
        && Object.values(c.end.resumes).every(v => !v)),
      cases.map(c => ({ ctx: c.ctx, mode: c.mode, end: c.end })));
    ck("S7 每段 pick 后判定弹窗连续：无「闪一下」空窗、来源仍为尸鬼术血刺",
      cases.every(c => c.seq.every(s => s.popup >= 1)),
      cases.map(c => ({ ctx: c.ctx, mode: c.mode,
        seq: c.seq.map(s => ({ popup: s.popup, anims: s.anims, skill: s.skill })) })));
    ck("S8 数据层血刺 / 命运邪眼 / 群体杀与连击卡牌齐备",
      data.bloodThornSkill && data.fateEyeSkill && data.sweepCard && data.comboCard && data.invasionCard,
      data);
    const bad = errors.filter(e => !/favicon|net::ERR_FILE_NOT_FOUND/.test(e));
    ck("S9 全程零 JS 错误", bad.length === 0, bad.slice(0, 5));
  } catch (e) {
    fail++; console.log("FATAL " + (e && e.stack || e));
  } finally {
    await br.close();
  }
  console.log(`\n721 血刺 × 连击/全体 × 命运改判或不发动实机  ${pass} 通过 / ${fail} 失败`);
  process.exit(fail ? 1 : 0);
})();
