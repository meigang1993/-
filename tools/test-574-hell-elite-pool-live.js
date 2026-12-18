// 574 四大将普雷希英雄级怪物池 · 真实 publish 浏览器实机（file://，不改产品代码）
// 验收：英雄级精英固定组合与 300% 缩放、掉落饰品挂载、技能与饰品真实效果链、
// 角色普雷希技能清单、「调教」标记专属徽章、零 JS 错误。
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
    const A = await page.evaluate(() => {
      const W = window, G = W.DungeonEnemyGroups, run = { missionId: "demon_castle", difficultyId: "hell" };
      const base = (W.GameDataDemonCastleElite || [])[0];
      const pool = G.enemiesFor(run, "elite", W.state);
      const boss = G.enemiesFor(run, "boss", W.state);
      const diff = W.GameData.difficulties.hell;
      return { meta: document.querySelector('meta[name="game-build"]')?.content || "",
        ids: pool.map(e => e.id), labels: pool.map(e => e.label),
        hp: pool.map(e => e.hp), attack: pool[0]?.attack, magic: pool[0]?.magic,
        baseHp: base.hp, baseAttack: base.attack, baseMagic: base.magic,
        relics: pool.map(e => e.battleRelics || []), pct: diff.enemy.elite.power,
        ref: pool[0]?.ref, ai: pool[0]?.ai, enemyRelicsFlag: !!diff.enemyRelics,
        bossIds: boss.map(e => e.id),
        mfIds: (W.GameData.enemies.machine_factory || []).map(e => e.id) };
    });
    ck("A1 英雄级精英池：4 只固定组合 / 300% 缩放 / 仅普雷希带 2 件掉落饰品 / BOSS 仍临时池",
      A.ids.join() === "four_general_preshi,demon_queen_thrall,demon_queen_thrall,succubus_nurse"
      && A.labels.join() === ",A,B," && A.pct === 300
      && A.hp[0] === A.baseHp * 3 && A.attack === A.baseAttack * 3 && A.magic === Math.round(A.baseMagic * 3)
      && A.relics[0].length === 2 && A.relics.slice(1).every(r => !r.length)
      && A.enemyRelicsFlag && A.ref === "preshi" && A.ai === "four_general_preshi"
      && A.bossIds.every(id => A.mfIds.includes(id)), A);

    const B = await page.evaluate(async () => {
      const W = window, st = W.state;
      const enemies = W.DungeonEnemyGroups.enemiesFor(
        { missionId: "demon_castle", difficultyId: "hell" }, "elite", st);
      const saved = st.battle;
      try {
        await W.BattleSetup().create(st, "demon_castle", () => {},
          { test: true, enemies, allyIds: ["lokar"] });
        const b = st.battle, p = b.enemies[0];
        const skillNames = b.enemies.map(u => (u.skills || []).map(s => s.name));
        const relicSkills = W.RelicSystem.skillsForNames(p.battleRelics || []).map(s => s.name);
        W.render?.();
        const dom = { frames: document.querySelectorAll(".unit-frame").length,
          relicBadges: [...document.querySelectorAll(".enemy-relic-badge")].map(e => e.textContent),
          enemyNames: [...document.querySelectorAll(".unit-name b")].map(e => e.textContent) };
        return { enemyCount: b.enemies.length, refs: b.enemies.map(u => u.ref),
          labels: b.enemies.map(u => u.label), skillNames, relicSkills,
          battleRelics: p.battleRelics, relicStats: p.relicStats,
          bgm: b.battleBgm, dom,
          charSkills: (W.GameData.characters.find(c => c.id === "preshi")?.skills || []).map(s => s.name),
          charCount: (W.GameData.characters.find(c => c.id === "preshi")?.skills || []).length };
      } finally { st.battle = saved; }
    });
    ck("A2 英雄级真实装配：4 敌 + 我方、普雷希 4 技能（含霸王色抗性）、2 件饰品技能入技能页、饰×2 徽章渲染",
      B.enemyCount === 4 && B.refs[0] === "preshi" && B.labels.join() === ",A,B,"
      && B.skillNames[0].join() === "女王威压,女王榨取,女王调教,霸王色抗性"
      && B.skillNames[1].includes("精华喷射") && B.skillNames[2].includes("精华喷射")
      && B.skillNames[3].includes("打针")
      && B.relicSkills.join() === "魅魔女王鞭,魅魔女王母乳"
      && B.dom.relicBadges.join() === "饰×2"
      && B.bgm.includes("four-general-preshi"), B);

    const C = await page.evaluate(() => {
      const W = window, st = W.state, saved = st.battle;
      try {
        const enemies = W.DungeonEnemyGroups.enemiesFor(
          { missionId: "demon_castle", difficultyId: "hell" }, "elite", st);
        // 轻量战斗态：真实模块 + 真实 DOM 渲染链，不 mock 结算。
        st.battle = { allies: [{ uid: "a1", side: "ally", ref: "lokar", hp: 900, maxHp: 900,
          hand: [], stats: { maxHp: 900, attack: 10, magic: 10, speed: 10, bloodlust: 1, handLimit: 4 },
          statuses: [], skills: [], block: 0, intent: 0, actionCount: 0 }],
          enemies: enemies.map((e, i) => ({ ...e, uid: "e" + i, side: "enemy",
            hp: e.hp, maxHp: e.hp, hand: [], statuses: [], block: 0, intent: 0,
            actionCount: 0, skills: (e.skills || []), relicStats: {} })),
          activeUid: "e0", phase: 3, animQueue: [], played: [], shownPlayed: [],
          roundNo: 1, turn: 0, combo: 0, locked: false, test: true };
        const b = st.battle, p = b.enemies[0], foe = b.allies[0];
        const log0 = (st.battleLog || []).length;
        const trained = W.DemonCastleEliteSkills.useQueenTraining(st, p, foe, { queenTraining: true });
        W.render?.();
        const dom = { badges: [...document.querySelectorAll(".status-icon.training-mark")].map(e => e.textContent),
          tips: [...document.querySelectorAll(".status-icon.training-mark")].map(e => e.title),
          anyMark: document.body.innerHTML.includes("调教") };
        return { trained, trainedBy: foe.trainedBy, preshiUid: p.uid,
          used: p.usedQueenTraining, log0, dom };
      } finally { st.battle = saved; }
    });
    ck("A3 女王调教真实发动并渲染「调教」专属徽章（标记可见、悬停说明完整）",
      C.trained && C.trainedBy === C.preshiUid && C.used === true
      && C.dom.badges.length === 1 && C.dom.badges[0].includes("调")
      && C.dom.tips[0].includes("调教"), C);

    const D = await page.evaluate(() => {
      const W = window, st = W.state, saved = st.battle;
      try {
        const enemies = W.DungeonEnemyGroups.enemiesFor(
          { missionId: "demon_castle", difficultyId: "hell" }, "elite", st);
        const p = { ...enemies[0], uid: "e0", side: "enemy", hand: [],
          statuses: [], intent: 0, stats: { ...enemies[0].stats || {}, maxHp: enemies[0].hp,
            handLimit: 4, bloodlust: 1, magic: 195 } };
        const foe = { uid: "a1", side: "ally", hp: 900, hand: [], statuses: [], stats: {} };
        st.battle = { allies: [foe], enemies: [p], animQueue: [], played: [], shownPlayed: [],
          phase: 3, activeUid: "e0", turn: 0, roundNo: 1, combo: 0, locked: false, test: true };
        const E = W.DemonCastleCardEffects, C = W.DemonCastleEliteSkills;
        // 魅魔女王鞭：实体单体【杀】造成伤害后追加虚拟【淫杀】
        const slash = { name: "杀（普攻）", type: "slash", slash: true, target: "single" };
        const whipLogs = [];
        const origWhip = E.pleasureKill;
        E.pleasureKill = () => origWhip();
        p.battleRelics = ["魅魔女王鞭"];
        const dmgCalls = [];
        E.whipAfterDamage(st, p, foe, slash, 20, (s, t, amount, name, src, card) => dmgCalls.push({ amount, name }));
        // 魅魔女王母乳：生成 2 张虚无【淫杀】，限一次，回合清零
        p.battleRelics = ["魅魔女王母乳"];
        const before = p.hand.length;
        const milk = E.queenMilk(st, p, { name: "魅魔女王母乳", type: "tactic", queenMilk: true }, {});
        const generated = p.hand.filter(c => c.void && c.name === "淫杀");
        const milkTwice = E.queenMilk(st, p, { name: "魅魔女王母乳", type: "tactic", queenMilk: true }, {});
        W.BattleTurnState.resetBeginTurn(p, st.battle, 0);
        const reset = !p.usedQueenMilk;
        // AI：榨取优先友方男性 → 调教标记 → 蓄力/单体杀追击
        const mate = { uid: "e1", side: "enemy", hp: 100, gender: "male", hand: [], statuses: [] };
        st.battle.enemies.push(mate);
        const m1 = C.aiMove(st, p, [mate], [foe], [{ name: "杀（普攻）", type: "slash", slash: true }], () => true, {});
        p.usedPreshiDrain = true;
        const m2 = C.aiMove(st, p, [], [foe], [], () => true, {});
        const afterTraining = C.useQueenTraining(st, p, foe, { queenTraining: true });
        const charge = { name: "蓄力", type: "tactic", charge: true };
        const m3 = C.aiMove(st, p, [], [foe], [charge, slash], () => true, {});
        const m4 = C.aiMove(st, p, [], [foe], [slash], () => true, {});
        return { whipDamage: dmgCalls, milk, before, generated: generated.length,
          voidFlags: generated.map(c => !!c.void), milkTwice, reset,
          heroic: W.BattleAIHelpers.heroic(p),
          m1: m1?.card?.preshiDrain && m1.target === mate,
          m2: m2?.card?.queenTraining, m3: !!afterTraining && m3?.card === charge,
          m4: m4?.target === foe };
      } finally { st.battle = saved; }
    });
    ck("A4 英雄级饰品与技能效果：女王鞭追加虚拟淫杀 / 母乳 2 张虚无淫杀且限一次清零 / AI 榨取→调教→蓄力追击",
      D.milk && D.generated === 2 && D.voidFlags.every(Boolean) && !D.milkTwice && D.reset
      && D.heroic && D.m1 && D.m2 && D.m3 && D.m4, D);

    const E = await page.evaluate(() => {
      const W = window;
      const c = W.GameData.characters.find(x => x.id === "preshi");
      const elite = (W.GameDataDemonCastleElite || [])[0];
      return { charSkills: (c?.skills || []).map(s => s.name),
        charLocked: c?.locked, eliteSkills: (elite?.skills || []).map(s => s.name),
        charInState: W.state.chars.find(x => x.id === "preshi")?.skills?.length };
    });
    ck("A5 575 起角色普雷希补上【女王调教】（3 技能）；精英怪与角色共用该新技能",
      E.charSkills.join() === "女王威压,女王榨取,女王调教" && E.charInState === 3
      && E.charLocked === true && E.eliteSkills.includes("女王调教"), E);
  } catch (e) {
    ck("FATAL 574 实机", false, e.message + " " + (e.stack || "").slice(0, 400));
  }
  const rel = HELP.relevantErrors(errors);
  ck("E1 浏览器零相关 JS 错误", rel.length === 0, rel.slice(0, 4));
  const pass = R.filter(r => r[1]).length;
  console.log(`\n574 英雄级精英池实机 ${pass} / ${R.length} 通过`);
  await browser.close();
  process.exit(pass === R.length ? 0 : 1);
})();
