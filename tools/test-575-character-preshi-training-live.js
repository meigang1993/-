// 575 角色普雷希补【女王调教】· 真实 publish 浏览器实机（file://，不改产品代码）
// 验收：角色 3 技能 / 技能卡真实结算链 / 台词与 478 指向线 / 调教徽章 /
// 玩家侧追伤与限定技重置 / 技能卡守卫与 AI 链 / 零 JS 错误。
process.env.PLAYWRIGHT_BROWSERS_PATH = process.env.PLAYWRIGHT_BROWSERS_PATH || "/data/workspace/.pw-browsers";
const path = require("path");
const { chromium } = require(require.resolve("playwright", { paths: [__dirname, "/data/workspace/repo"] }));
const HELP = require(path.join(__dirname, "..", "tests", "helpers", "preview-game.js"));
const R = [];
const ck = (n, ok, d) => { R.push([n, !!ok]); console.log(`${ok ? "OK" : "FAIL"} ${n}${d !== undefined ? " — " + JSON.stringify(d).slice(0, 340) : ""}`); };

(async () => {
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage({ viewport: { width: 1600, height: 1000 } });
  const errors = HELP.collectErrors(page);
  try {
    await HELP.startRegressionBattle(page);
    const A = await page.evaluate(async () => {
      const W = window, st = W.state, saved = st.battle;
      try {
        await W.BattleSetup().create(st, "demon_castle", () => {},
          { test: true, enemies: [{ id: "demon_queen_thrall", name: "魔后的精奴", hp: 400 }], allyIds: ["preshi"] });
        const b = st.battle, me = b.allies[0];
        const names = (me.skills || []).map(s => s.name);
        const training = (me.skills || []).find(s => s.name === "女王调教");
        W.render?.();
        return { meta: document.querySelector('meta[name="game-build"]')?.content || "",
          ref: me.ref, names, card: training?.card || null,
          desc: training?.text || "", roleSkills: W.UICommon.skillsOf(me).map(s => s.name),
          charInState: st.chars.find(c => c.id === "preshi")?.skills?.length,
          domSkills: [...document.querySelectorAll(".skill-name")].map(e => e.textContent).slice(0, 8) };
      } finally { st.battle = saved; }
    });
    ck("A1 真实装配角色普雷希：3 技能含【女王调教】/ 技能卡 queenTraining / 限定技描述",
      A.ref === "preshi" && A.names.join() === "女王威压,女王榨取,女王调教"
      && A.card?.queenTraining === true && A.card?.noIntentCost === true
      && A.desc.includes("限定技") && A.desc.includes("手牌上限+1")
      && A.roleSkills.includes("女王调教") && A.charInState === 3, A);

    const B = await page.evaluate(async () => {
      const W = window, st = W.state, saved = st.battle;
      try {
        await W.BattleSetup().create(st, "demon_castle", () => {},
          { test: true, enemies: [{ id: "demon_queen_thrall", name: "魔后的精奴", hp: 400 }], allyIds: ["preshi"] });
        const b = st.battle, me = b.allies[0], en = b.enemies[0];
        b.phase = 4; b.activeUid = me.uid; b.locked = false;
        b.animQueue = []; b.targetLines = [];
        const card = { ...(me.skills.find(s => s.name === "女王调教").card),
          _skill: true, skillName: "女王调教" };
        const guard = W.CharacterSkillAccess.canResolve(st, me, en, card, () => true);
        const log0 = (st.battleLog || []).length;
        const ok = W.DemonCastleCardEffects.resolve(st, me, en, card, {});
        const captions = (b.skillCaptions || []).map(c => c.text);
        const lines = (b.animQueue || []).filter(e => e.type === "targetLine").length;
        W.render?.();
        return { guard, ok, trainedBy: en.trainedBy, used: me.usedQueenTraining,
          log: (st.battleLog || []).slice(0, (st.battleLog || []).length - log0).join(" "),
          captions, lines,
          dom: [...document.querySelectorAll(".status-icon.training-mark")].map(e => e.textContent) };
      } finally { st.battle = saved; }
    });
    ck("A2 真实结算链：技能卡守卫通过 → resolve → useQueenTraining，标记/限定技/战报/字幕/478 线/徽章",
      B.guard && B.ok && B.trainedBy === "a0" && B.used === true
      && B.log.includes("女王调教") && !B.log.includes("undefined") && B.captions.some(t => t.includes("女王调教"))
      && B.lines >= 1 && B.dom.length === 1 && B.dom[0].includes("调"), B);

    const C = await page.evaluate(() => {
      const W = window, st = W.state, saved = st.battle;
      try {
        const me = { uid: "a0", side: "ally", ref: "preshi", name: "普雷希", hp: 100,
          hand: [], deck: [{ name: "摸到的牌", type: "slash" }], discard: [], consumed: [],
          pileStats: {}, intent: 0, usedQueenTraining: true, statuses: [],
          stats: { bloodlust: 1, handLimit: 4, magic: 10 },
          skills: (W.GameData.characters.find(c => c.id === "preshi")?.skills || []) };
        const en = { uid: "e0", side: "enemy", name: "敌方", hp: 100, trainedBy: "a0",
          hand: [], statuses: [] };
        st.battle = { allies: [me], enemies: [en], animQueue: [], played: [], shownPlayed: [],
          phase: 4, activeUid: "a0", turn: 0, roundNo: 1, combo: 0, locked: false, test: true };
        const E = W.DemonCastleEliteSkills, card = { name: "杀（普攻）", type: "slash", single: true };
        const before = { intent: me.intent, limit: me.stats.handLimit, hand: me.hand.length };
        E.afterTrainingDamage(st, me, en, card, 20, {}, me);
        const mid = { intent: me.intent, hand: me.hand.length, used: me.usedQueenTraining };
        en.hp = 0;
        E.afterTrainingDamage(st, me, en, card, 20, {}, me);
        return { before, mid, after: { used: me.usedQueenTraining, limit: me.stats.handLimit,
          bonus: me.handLimitBonus, log: (st.battleLog || []).length } };
      } finally { st.battle = saved; }
    });
    ck("A3 玩家侧追伤真实模块：摸1牌+恢复1淫气，击杀重置限定技且本场手牌上限+1",
      C.mid.intent === C.before.intent + 1 && C.mid.hand === C.before.hand + 1
      && C.mid.used === true && C.after.used === false
      && C.after.limit === C.before.limit + 1 && C.after.bonus === 1, C);

    const D = await page.evaluate(() => {
      const W = window, st = W.state, saved = st.battle;
      try {
        const me = { uid: "a0", side: "ally", ref: "preshi", hp: 100, hand: [],
          usedPreshiDrain: false, usedQueenTraining: false, statuses: [],
          skills: (W.GameData.characters.find(c => c.id === "preshi")?.skills || []) };
        const mate = { uid: "a1", side: "ally", gender: "male", hp: 100, hand: [], skills: [] };
        const en = { uid: "e0", side: "enemy", hp: 100, hand: [], statuses: [] };
        st.battle = { allies: [me, mate], enemies: [en], phase: 4, activeUid: "a0",
          animQueue: [], locked: false, test: true };
        const card = { ...(me.skills.find(s => s.name === "女王调教").card), _skill: true, skillName: "女王调教" };
        const A1 = W.CharacterSkillAccess.canResolve(st, me, en, card, () => true);
        const A2 = W.CharacterSkillAccess.canResolve(st, me, mate, card, () => true);
        st.battle.phase = 3;
        const A3 = W.CharacterSkillAccess.canResolve(st, me, en, card, () => true);
        st.battle.phase = 4;
        const mv1 = W.DemonCastleEliteSkills.aiMove(st, me, [mate], [en], [], () => true, {});
        me.usedPreshiDrain = true;
        const mv2 = W.DemonCastleEliteSkills.aiMove(st, me, [], [en], [], () => true, {});
        return { A1, A2, A3, drain: mv1?.card?.preshiDrain && mv1.target === mate,
          training: !!mv2?.card?.queenTraining,
          def: W.CharacterSkillAccess.definitions.some(d => d.name === "女王调教" && d.target === "enemy") };
      } finally { st.battle = saved; }
    });
    ck("A4 技能卡守卫与角色 AI 链：敌方通过 / 友方与非出牌阶段拒绝 / 榨取优先后接调教",
      D.A1 && !D.A2 && !D.A3 && D.drain && D.training && D.def, D);
  } catch (e) {
    ck("FATAL 575 实机", false, e.message + " " + (e.stack || "").slice(0, 400));
  }
  const rel = HELP.relevantErrors(errors);
  ck("E1 浏览器零相关 JS 错误", rel.length === 0, rel.slice(0, 4));
  const pass = R.filter(r => r[1]).length;
  console.log(`\n575 角色普雷希新技能实机 ${pass} / ${R.length} 通过`);
  await browser.close();
  process.exit(pass === R.length ? 0 : 1);
})();
