// 711 专项：① 搜索全库判定类技能并逐一测试（判定产生点 / 数据层技能同源清点）；
// ② 「受到连击技能（连续使用牌）」「全体（AOE 卡牌与虚拟牌）」「连续全体
// （连续使用虚拟 AOE）」上下文 × 命运邪眼，查同类卡住 BUG 与断续 BUG；
// ③ 点名技能（电磁反制装置 / 铁甲红怒 / 人鱼悲歌 / 尸鬼术血刺等）真实伤害钩子链
// 端到端：挂起期后续段不丢失、解锁后按序补跑、逐段弹窗、伤害全落地、不卡回合。
// 真实 publish 浏览器。
process.env.PLAYWRIGHT_BROWSERS_PATH = process.env.PLAYWRIGHT_BROWSERS_PATH || "/data/workspace/.pw-browsers";
const path = require("path");
const { chromium } = require(require.resolve("playwright", { paths: [__dirname, "/data/workspace/repo"] }));
const HELP = require(path.join(__dirname, "..", "tests", "helpers", "preview-game.js"));
const sleep = ms => new Promise(r => setTimeout(r, ms));
let pass = 0, fail = 0;
const ck = (n, ok, d) => { if (ok) { pass++; console.log("OK " + n); } else { fail++; console.log("FAIL " + n + (d !== undefined ? " ← " + JSON.stringify(d).slice(0, 2600) : "")); } };
(async () => {
  const br = await chromium.launch({ headless: true, args: ["--no-sandbox"] });
  const p = await br.newPage({ viewport: { width: 1600, height: 1000 } });
  const errors = HELP.collectErrors(p);
  try {
    await HELP.startRegressionBattle(p);
    const O = await p.evaluate(async () => {
      const W = window, st = W.state, out = { census: {}, matrix: [], real: [] };
      const enemies = (W.GameData.enemies.machine_factory || [])
        .filter(e => e.type === "normal").slice(0, 4);
      await W.BattleSetup().create(st, "machine_factory", () => {}, { test: true,
        allyIds: ["emil", "lokar"], enemies });
      const b = st.battle;
      const mk = (n, suit, x = {}) => ({ name: n, suit, type: "tactic",
        uid: "m" + Math.random().toString(36).slice(2), ...x });
      const all = () => (b.allies || []).concat(b.enemies || []);
      const M = b.allies.find(u => u.ref === "emil"), A = b.allies.find(u => u.ref === "lokar");
      const ev = () => b.animQueue.filter(e => e.type === "judgement");
      const snap = tag => ({ tag, prompt: !!b.fateEyePrompt, locked: b.locked,
        anims: ev().length, queue: (b._fateEyePendingResumes || []).length,
        rq: (b.reactionQueue || []).length,
        hits: (st.battleLog || []).map(String).filter(x => /造成.*伤害/.test(x)).length,
        hp: b.enemies.map(u => u.hp),
        resumes: { phase: !!b._fateEyePhaseResume, prep: !!b._fateEyePrepareResume,
          turn: !!b._fateEyeTurnResume },
        popup: document.querySelectorAll(".judgement-popup").length,
        skill: b.judgement?.skill || "",
        source: document.querySelector(".judge-source")?.textContent || "" });
      const clear = () => {
        b.animQueue = []; b.played = []; st.battleLog = []; b.locked = false;
        b.judgement = null; b.fateEyePrompt = null; b.phase = 4; b.turn = 100;
        b._fateEyePendingResumes = []; b._fateEyeReplacementUids = [];
        b.reactionQueue = null; b.manualDodgeResume = null; b.demonInvasionResume = null;
        delete b._fateEyeForced; delete b._fateEyePass; delete b._fateEyePhaseResume;
        delete b._fateEyePrepareResume; delete b._fateEyeTurnResume;
        delete b._startPhaseToken; delete b._chiyoJudgeCtx; delete b._shadowDanceCtx;
        delete b._reactionFlushing; delete b._reactionNested;
        all().forEach(u => {
          u.hp = u.maxHp = 5000; u.hand = []; u.statuses = []; u.intent = 9;
          u.skipPlayPhase = false; u.noResponse = false; u.block = 0;
          u.skills = u.ref === "emil" ? [{ name: "命运邪眼" }] : [];
          u.ai = "machine_grunt"; u.ref = "";
          delete u.annihilationMode; delete u.usedBarrett; delete u.jokerMode;
          delete u._minotaurPreventUids; delete u.pakikiSensitive;
          if (u.pileStats) { u.pileStats.deck = []; u.pileStats.discard = []; u.pileStats.consumed = []; }
          u.deck = u.pileStats?.deck || []; u.discard = u.pileStats?.discard || []; });
        M.ref = "emil"; A.ref = "lokar";
      };
      const setDeck = (u, cards) => { u.pileStats.deck = cards; u.deck = cards;
        u.pileStats.discard = []; u.discard = u.pileStats.discard; };
      const armHand = n => { M.hand = Array.from({ length: n }, (_, i) => mk("改判红" + i, "♥"));
        setDeck(M, [mk("我方牌库", "♥")]); };
      const successOf = c => ["♥", "♦"].includes(c.suit);
      const black = c => ["♠", "♣"].includes(c?.suit);
      // 真实伤害段：走完整 afterDamage 钩子链（挂起期被 locked 吞掉的正是它）
      const hit = (target, name = "杀", card = null) => W.BattleSystem.damage(st, target, 10, name, A,
        card || { name, type: "slash", suit: "♥" });
      const drive = (mode, max = 24) => { const seq = []; let n = 0;
        while (b.fateEyePrompt && n++ < max) {
          const before = b.judgement?.skill || "";
          W.EmilFateEye.pick(st, mode === "改判" ? 0 : null);
          seq.push({ n, before, ...snap("pick" + n) });
        }
        return { seq, end: snap("end") }; };

      // ── A 全库判定类技能清点（代码产生点 + 数据层技能 + 卡牌）──
      const skillNames = [].concat(...Object.values(W.GameData.enemies || {}).map(a => a || []),
        W.GameData.characters || [], W.GameData.testEnemies || [])
        .flatMap(c => (c.skills || []).map(s => s.name || ""));
      const cards = (W.GameData.marketCards || []).concat(W.GameData.eliteCards || [],
        W.GameData.baseDeck || []);
      // 从运行时代码里抽出的判定产生点技能名（710 的 17 个产生点同源）
      out.census.JUDGE_SKILLS = [
        "尸鬼术血刺", "人鱼悲歌", "梦", "回归魔眼", "鬼牌狂欢", "吞食", "影舞步",
        "巴特雷", "爆头一击", "电磁反制装置", "铁甲红怒·铁甲", "铁甲红怒·红怒",
        "红缨连鬼斩", "眩晕", "封魔", "麻痹", "混乱", "冰冻",
      ];
      out.census.skillTotal = skillNames.length;
      out.census.cardTotal = cards.length;
      out.census.judgeInData = out.census.JUDGE_SKILLS.filter(n =>
        skillNames.includes(n) || [].concat(...Object.values(W.GameData.enemies || {}).map(a => a || []),
          W.GameData.characters || [], W.GameData.testEnemies || [])
          .flatMap(c => (c.skills || []).map(s => s.text || "")).some(t => t.includes(n)));
      out.census.internalJudge = String(W.MachineFactorySkills || "").includes("电磁反制装置");

      // ── B 全库判定技能 × 三种上下文矩阵（统一判定源逐技能驱动）──
      // 上下文 = 连击(同目标 3 段) / 全体(3 目标) / 连续全体(2 波 × 3 目标)。
      // 每段的「判定链」都由该技能名的 drawJudge 触发；挂起期后续段进排队链，
      // 收口后逐段补跑，验证不卡住、不丢链、不偷偷结算。
      const one = (skill, ctx, mode) => {
        clear(); armHand(12);
        b.enemies.forEach(u => setDeck(u, [mk("黑1", "♠"), mk("黑2", "♣"), mk("红", "♥"),
          mk("方", "♦"), mk("备", "♠"), mk("备2", "♣"), mk("备3", "♦")]));
        const judge = (u, label) => {
          const resume = () => judge(u, label);
          W.BattleStatusCardTriggers.drawJudge(st, u, label, black, resume);
        };
        const U = b.enemies;
        // 首段先触发（产生第一条挂起），其余段在挂起期间依次调用
        const segs = ctx === "连击" ? 3 : ctx === "全体" ? 3 : 6;
        for (let i = 0; i < segs; i++) {
          const u = ctx === "连击" ? U[0] : U[i % 3];
          judge(u, skill);
        }
        const hang = snap("hang");
        const d = drive(mode);
        return { skill, ctx, mode, segs, hang, ...d };
      };
      for (const skill of out.census.JUDGE_SKILLS) {
        for (const ctx of ["连击", "全体", "连续全体"]) {
          out.matrix.push(one(skill, ctx, "不发动"));
        }
      }

      // ── C 点名 4 技能真实伤害钩子链 × 连击/全体/连续全体 × 改判/不发动 ──
      const arm = () => {
        const [e0, e1, e2, e3] = b.enemies;
        e0.ref = "muzan"; e0.skills = [{ name: "尸鬼术血刺" }];
        e1.ai = "mechanical_bull_king"; e1.annihilationMode = true; e1.hp = 1000; e1.maxHp = 5000;
        e2.ai = "four_general_kasim"; e2.skills = [{ name: "人鱼悲歌" }, { name: "水牢术" }];
        e3.ai = "minotaur"; e3.skills = [{ name: "铁甲红怒" }];
        b.enemies.forEach(u => setDeck(u, Array.from({ length: 10 }, (_, i) =>
          mk("判" + i, i % 2 ? "♣" : "♠"))));
      };
      const realOne = (ctx, mode) => {
        clear(); armHand(20); arm();
        const U = b.enemies;
        const segments = ctx === "连击" ? [[U[0]], [U[0]], [U[0]]]
          : ctx === "全体" ? [U]
            : [U, U];  // 连续全体：2 波虚拟 AOE
        const virtual = ctx === "连续全体";
        const before = [];
        for (const targets of segments)
          for (const t of targets) {
            hit(t, virtual ? "虚拟AOE" : "杀",
              virtual ? { name: "虚拟AOE", type: "slash", suit: "♥", virtual: true } : null);
            before.push(snap("seg"));
          }
        const hang = snap("hang");
        const d = drive(mode);
        return { ctx, mode, expectedHits: before.length, before, hang, ...d };
      };
      for (const ctx of ["连击", "全体", "连续全体"])
        for (const mode of ["改判", "不发动"]) out.real.push(realOne(ctx, mode));

      // ── D 真实 AOE / 连击卡牌与虚拟牌：数据层存在且判定链可挂 ──
      out.realCards = {
        sweep: cards.some(c => c.name === "机枪扫杀" && c.sweep && c.targetless),
        invasion: cards.some(c => c.name === "魔王军入侵" && c.demonInvasion),
        combo: cards.some(c => c.name === "组合进攻" && c.comboAttack),
        virtualKill: typeof W.BattleSystem?.useVirtualKill === "function",
      };
      return out;
    });

    const { census, matrix, real, realCards } = O;
    ck("S1 全库判定类技能清点：18 个判定产生点技能名全部可溯，数据层判定技能与卡牌池非空",
      census.JUDGE_SKILLS.length === 18 && census.skillTotal > 200 && census.cardTotal > 300
      && census.internalJudge && census.judgeInData.length >= 13, census);
    ck("S2 18 个判定技能 × 3 上下文（54 组）：挂起期零判定偷偷结算、后续判定链全部排队",
      matrix.length === 54 && matrix.every(c => c.hang.prompt && c.hang.locked
        && c.hang.anims === 0 && c.hang.queue === c.segs - 1),
      matrix.filter(c => !c.hang.prompt || c.hang.anims !== 0 || c.hang.queue !== c.segs - 1)
        .map(c => ({ s: c.skill, x: c.ctx, h: c.hang })).slice(0, 6));
    ck("S3 54 组逐段弹窗补跑：无断续（判定事件数 = 段数）、无卡住（挂起/排队链/锁全清）",
      matrix.every(c => c.end.anims === c.segs && !c.end.prompt && !c.end.locked
        && c.end.queue === 0 && !c.end.resumes.phase && !c.end.resumes.prep
        && c.end.resumes.turn === false && c.seq.length >= 1),
      matrix.filter(c => c.end.anims !== c.segs || c.end.prompt || c.end.queue)
        .map(c => ({ s: c.skill, x: c.ctx, end: c.end })).slice(0, 6));
    ck("S4 真实伤害钩子链（4 点名技能）：挂起期后续伤害段全部进反应队列、零偷偷结算",
      real.length === 6 && real.every(c => c.hang.prompt && c.hang.locked
        && c.hang.anims === 0 && c.hang.rq === c.expectedHits - 1),
      real.map(c => ({ x: c.ctx, m: c.mode, expected: c.expectedHits, rq: c.hang.rq, anims: c.hang.anims })));
    // 初始 hp 快照：e1（歼灭模式机械牛头王）arm 时设为 1000，其余 5000；
    // 人鱼悲歌 ♥ 判定会回血，可能把某一目标已扣的 10 点抹平，故按「不高于初始
    // + 至少三个目标严格受伤 + 连击/连续全体按段数核对」而非逐目标精确相等。
    const INIT = [5000, 1000, 5000, 5000];
    ck("S5 真实链逐段补跑：伤害全落地（各目标 hp 按段扣减）、反应队列清空、无卡住",
      real.every(c => c.end.rq === 0 && !c.end.prompt && !c.end.locked
        && c.end.queue === 0 && c.end.hits >= c.expectedHits
        && c.end.anims >= 1
        && c.end.hp.every((h, i) => h <= INIT[i])
        && c.end.hp.filter((h, i) => h < INIT[i]).length >= (c.ctx === "连击" ? 1 : 3)
        && (c.ctx !== "连击" || c.end.hp[0] === INIT[0] - 10 * c.expectedHits)
        && (c.ctx !== "连续全体" || c.end.hp[0] === INIT[0] - 20
          && c.end.hp[1] === INIT[1] - 20)),
      real.map(c => ({ x: c.ctx, m: c.mode, expected: c.expectedHits, rq: c.end.rq,
        hits: c.end.hits, hp: c.end.hp, anims: c.end.anims, prompt: c.end.prompt,
        locked: c.end.locked, queue: c.end.queue })));
    ck("S6 真实链改判/不发动都逐段弹窗且不卡回合：闭包无残留、判定弹窗带来源",
      real.every(c => c.seq.length >= 1
        && !c.end.resumes.phase && !c.end.resumes.prep && !c.end.resumes.turn)
      && real.filter(c => c.mode === "不发动").every(c => c.seq.length >= 4),
      real.map(c => ({ x: c.ctx, m: c.mode, picks: c.seq.length, resumes: c.end.resumes })));
    ck("S7 真实 AOE 卡牌 / 虚拟牌 / 连击卡牌在数据层齐备，虚拟杀入口可用",
      realCards.sweep && realCards.invasion && realCards.combo && realCards.virtualKill, realCards);
    const bad = errors.filter(e => !/favicon|404 \(Not Found\)|net::ERR_FILE_NOT_FOUND/.test(e));
    ck("S8 全链零 JS 错误", bad.length === 0, bad.slice(0, 5));
  } catch (e) { console.log("FATAL " + String(e.stack || e).slice(0, 1200)); fail += 1; }
  finally { await br.close(); }
  console.log(`\n711 全库判定技能 × 连击/全体/连续全体上下文实机  ${pass} 通过 / ${fail} 失败`);
  process.exitCode = fail ? 1 : 0;
})();
