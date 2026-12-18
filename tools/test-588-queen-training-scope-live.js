// 588 女王调教作用域 + 击杀重置后 AI 复查 · 真实 publish 浏览器实机
// A：发动调教后，实体单体【杀】打无标记角色（含击杀）不得触发摸牌/淫气/重置/手牌上限。
// B：击杀标记目标重置限定技后，AI 是否再次发动女王调教、目标选择是否正确。
process.env.PLAYWRIGHT_BROWSERS_PATH = process.env.PLAYWRIGHT_BROWSERS_PATH || "/data/workspace/.pw-browsers";
const path = require("path");
const { chromium } = require(require.resolve("playwright", { paths: [__dirname, "/data/workspace/repo"] }));
const HELP = require(path.join(__dirname, "..", "tests", "helpers", "preview-game.js"));
const R = [];
const ck = (n, ok, d) => { R.push([n, !!ok]); console.log(`${ok ? "OK" : "FAIL"} ${n}${d !== undefined ? " — " + JSON.stringify(d).slice(0, 420) : ""}`); };
const TRAIN_LOG = /调教标记生效|女王调教摸牌|击杀调教目标|手牌上限\+1/;

const INJECT = () => {
  window.__SH = {
    SETUP: async (W) => {
      const st = W.state;
      const pool = W.DungeonEnemyGroups.enemiesFor(
        { missionId: "demon_castle", difficultyId: "hell" }, "elite", st);
      await W.BattleSetup().create(st, "demon_castle", () => {},
        { test: true, enemies: pool, allyIds: ["lokar", "preshi"] });
      const b = st.battle;
      b.phase = 4; b.locked = false; b.animQueue = [];
      const p = b.enemies[0];
      b.activeUid = p.uid; p.intent = 3; p.usedPreshiDrain = true;
      return { st, b, p, marked: b.allies[0], plain: b.allies[1] };
    },
    SNAP: (p, st) => ({ intent: p.intent, hand: p.hand.length,
      limit: p.stats?.handLimit, used: p.usedQueenTraining,
      logN: (st.battleLog || []).length }),
    // BattleLog.push 用 unshift（最新在头部），新增日志 = 头部 (当前长度 - 旧长度) 条
    LOGS: (st, from) => (st.battleLog || []).slice(0,
      Math.max(0, (st.battleLog || []).length - from)).join(" "),
    KILL: () => ({ name: "杀（普攻）", type: "slash", slash: true, suit: "♠", scale: "attack" }),
    TRAIN_LOG: /调教标记生效|女王调教摸牌|击杀调教目标|手牌上限\+1/,
  };
};

(async () => {
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage({ viewport: { width: 1600, height: 1000 } });
  const errors = HELP.collectErrors(page);
  try {
    await HELP.startRegressionBattle(page);
    await page.evaluate(INJECT);
    const A = await page.evaluate(async () => {
      const W = window, { SETUP, SNAP, LOGS, KILL, TRAIN_LOG } = W.__SH;
      const saved = W.state.battle;
      try {
        const { st, b, p, marked, plain } = await SETUP(W);
        const ok = W.DemonCastleEliteSkills.useQueenTraining(st, p, marked, { queenTraining: true });
        b.animQueue = [];
        const card = KILL(); p.hand.push(card);
        const before = SNAP(p, st);
        W.BattleSystem.useCard(st, p, plain, card);
        const after = SNAP(p, st);
        return { ok, uid: p.uid, markedBy: marked.trainedBy, plainBy: plain.trainedBy || null,
          before, after, log: LOGS(st, before.logN),
          lines: b.animQueue.filter(e => e.type === "targetLine").map(e => e.castName),
          hp: plain.hp };
      } finally { W.state.battle = saved; }
    });
    ck("A1 真实出牌链：调教发动后打无标记角色不摸牌/不回淫气/不重置/不加手牌上限/无调教战报",
      A.ok && A.markedBy === A.uid && A.plainBy === null
      && !TRAIN_LOG.test(A.log) && A.after.used === A.before.used
      && A.after.limit === A.before.limit && A.after.hand === A.before.hand - 1
      && A.after.intent === A.before.intent - 1
      && !A.lines.some(x => /女王调教/.test(x || "")), A);
    const B = await page.evaluate(async () => {
      const W = window, { SETUP, SNAP, LOGS, KILL } = W.__SH, saved = W.state.battle;
      try {
        const { st, b, p, marked } = await SETUP(W);
        W.DemonCastleEliteSkills.useQueenTraining(st, p, marked, { queenTraining: true });
        marked.hp = 9999; b.animQueue = [];
        const card = KILL(); p.hand.push(card);
        const t0 = SNAP(p, st);
        W.BattleSystem.useCard(st, p, marked, card);
        return { t0, t1: SNAP(p, st), log: LOGS(st, t0.logN),
          lines: b.animQueue.filter(e => e.type === "targetLine").map(e => e.castName),
          hp: marked.hp };
      } finally { W.state.battle = saved; }
    });
    ck("A2 对照组：打有标记目标正常触发摸牌+回淫气（作用域没被整体关掉）",
      /调教标记生效/.test(B.log) && /女王调教摸牌/.test(B.log) && B.hp > 0
      && B.t1.hand === B.t0.hand && B.t1.used === true && B.t1.limit === B.t0.limit, B);
    const C = await page.evaluate(async () => {
      const W = window, { SETUP, SNAP, LOGS, KILL, TRAIN_LOG } = W.__SH, saved = W.state.battle;
      try {
        const { st, b, p, marked, plain } = await SETUP(W);
        W.DemonCastleEliteSkills.useQueenTraining(st, p, marked, { queenTraining: true });
        plain.hp = 1; plain.block = 0; b.animQueue = [];
        const card = KILL(); p.hand.push(card);
        const t0 = SNAP(p, st);
        W.BattleSystem.useCard(st, p, plain, card);
        return { t0, t1: SNAP(p, st), log: LOGS(st, t0.logN), hp: plain.hp };
      } finally { W.state.battle = saved; }
    });
    ck("A3 边界：击杀无标记角色也不重置限定技、不加手牌上限、无击杀调教战报",
      C.hp <= 0 && C.t1.used === true && C.t1.limit === C.t0.limit
      && !TRAIN_LOG.test(C.log), C);
    const D = await page.evaluate(async () => {
      const W = window, { SETUP, SNAP, LOGS, KILL } = W.__SH, saved = W.state.battle;
      try {
        const { st, b, p, marked, plain } = await SETUP(W);
        W.DemonCastleEliteSkills.useQueenTraining(st, p, marked, { queenTraining: true });
        marked.hp = 1; marked.block = 0; b.animQueue = [];
        const card = KILL(); p.hand.push(card);
        const t0 = SNAP(p, st);
        W.BattleSystem.useCard(st, p, marked, card);
        const t1 = SNAP(p, st);
        const foes = [marked, plain], hand = [KILL()];
        const mv = W.DemonCastleEliteSkills.aiMove(st, p, [], foes, hand, () => true, {});
        return { t0, t1, log: LOGS(st, t0.logN), hp: marked.hp, hpPlain: plain.hp,
          mvCard: mv?.card?.name || null, queen: !!mv?.card?.queenTraining,
          mvTarget: mv?.target?.uid || null, plainUid: plain.uid,
          markedByDead: marked.trainedBy, plainBy: plain.trainedBy || null };
      } finally { W.state.battle = saved; }
    });
    ck("A4 真实击杀标记目标重置限定技：次数清空、手牌上限+1、战报明确",
      D.hp <= 0 && D.t1.used === false && D.t1.limit === D.t0.limit + 1
      && /击杀调教目标/.test(D.log), D);
    ck("B1 重置后 AI 再次发动女王调教，目标是存活且未标记的角色（不选已死标记目标）",
      D.queen && D.mvCard === "女王调教" && D.mvTarget === D.plainUid
      && D.plainBy === null && D.hpPlain > 0, D);
    const E = await page.evaluate(async () => {
      const W = window, { SETUP, KILL } = W.__SH, saved = W.state.battle;
      try {
        const { st, p, marked, plain } = await SETUP(W);
        W.DemonCastleEliteSkills.useQueenTraining(st, p, marked, { queenTraining: true });
        p.usedQueenTraining = true;
        const mv = W.DemonCastleEliteSkills.aiMove(st, p, [], [plain, marked],
          [KILL()], () => true, {});
        return { mvCard: mv?.card?.name || null, queen: !!mv?.card?.queenTraining,
          mvTarget: mv?.target?.uid || null, markedUid: marked.uid };
      } finally { W.state.battle = saved; }
    });
    ck("B2 仍有存活标记目标时 AI 不重复发动调教，改为单体【杀】追击被标记者",
      !E.queen && E.mvCard === "杀（普攻）" && E.mvTarget === E.markedUid, E);
  } catch (e) {
    ck("FATAL 588 实机", false, e.message + " " + (e.stack || "").slice(0, 400));
  }
  const rel = HELP.relevantErrors(errors);
  ck("E1 浏览器零相关 JS 错误", rel.length === 0, rel.slice(0, 4));
  const pass = R.filter(r => r[1]).length;
  console.log(`\n588 女王调教作用域与 AI 实机 ${pass} / ${R.length} 通过`);
  await browser.close();
  process.exit(pass === R.length ? 0 : 1);
})();
