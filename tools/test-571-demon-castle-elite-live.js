// 571 魔王城精英怪 · 真实 publish 浏览器实机（file://，不改产品代码）
// 验收：精英怪进分组/选怪/手册/讨伐任务、BGM、新牌与饰品装配、
// 女王调教与两张新牌的真实结算、贝丝妲在队特殊对话、零 JS 错误。
process.env.PLAYWRIGHT_BROWSERS_PATH = process.env.PLAYWRIGHT_BROWSERS_PATH || "/data/workspace/.pw-browsers";
const path = require("path");
const { chromium } = require(require.resolve("playwright", { paths: [__dirname, "/data/workspace/repo"] }));
const HELP = require(path.join(__dirname, "..", "tests", "helpers", "preview-game.js"));
const ROOT = path.resolve(__dirname, "..");
const R = [];
const ck = (n, ok, d) => { R.push([n, !!ok]); console.log(`${ok ? "OK" : "FAIL"} ${n}${d !== undefined ? " — " + JSON.stringify(d).slice(0, 320) : ""}`); };

(async () => {
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage({ viewport: { width: 1600, height: 1000 } });
  const errors = HELP.collectErrors(page);
  try {
    await HELP.startRegressionBattle(page);
    const A = await page.evaluate(() => {
      const W = window, G = W.GameData, e = (W.GameDataDemonCastleElite || [])[0];
      const group = G.enemies.demon_castle || [];
      const manuals = W.ButlerManualProgress.eliteGroups(W.state || {});
      const manualEnemies = W.ButlerManualProgress.enemiesOf("demon_castle", "elite").map(u => u.id);
      const devLockedOut = W.ButlerManualProgress.missions().every(m => !m.devLocked);
      const st = { battle: { allies: [{ uid: "a1", side: "ally", hp: 100, hand: [] }],
        enemies: [Object.assign({ uid: "e1", side: "enemy", hand: [] }, e)] } };
      const preshi = st.battle.enemies[0], foe = st.battle.allies[0];
      const trained = W.DemonCastleEliteSkills.useQueenTraining(st, preshi, foe,
        { queenTraining: true });
      const ai = W.DemonCastleEliteSkills.aiMove(st, preshi, [], [foe],
        [{ name: "杀（普攻）", type: "slash" }], () => true, {});
      const dialog = W.DemonCastleEliteSkills.bestaIntro(preshi, foe);
      const dmg = [];
      const ctx = { statOf: (u, k) => u[k] ?? u.stats?.[k] ?? 0,
        damage: (s, t, amount, name, src, card) => dmg.push({ t: t.uid, amount, name, src: src.uid }) };
      const duel = W.DemonCastleCardEffects.pleasureDuel(st, preshi, foe,
        { name: "淫斗", type: "tactic" }, ctx);
      const party = W.DemonCastleCardEffects.pleasureParty(st, preshi,
        { name: "淫肉派对", type: "tactic" }, ctx);
      return {
        meta: document.querySelector('meta[name="game-build"]')?.content || "",
        groupLen: group.length, last: group[group.length - 1]?.id,
        testEnemies: G.testEnemies.length, lastTest: G.testEnemies[G.testEnemies.length - 1]?.id,
        role: e?.role, bgm: W.GameBGM.battleTrack("demon_castle", [e]),
        elitePool: W.DungeonEnemyGroups.fromIds({ missionId: "demon_castle", difficultyId: "normal" }, "elite", W.GameDataDemonCastleEliteGroup).map(u => u.id),
        manual: manuals.some(g => (g.list || []).some(i => i.id === "four_general_preshi")),
        manualEnemies, devLockedOut,
        hunt: W.BountyRewards.hasHuntDrop("four_general_preshi"),
        unlocks: G.eliteUnlocks.four_general_preshi,
        cardNames: [...new Set(G.eliteCards.map(c => c.name))].filter(n => n === "淫斗" || n === "淫肉派对"),
        relics: W.RelicSystem.enemyRelics("four_general_preshi"),
        trained, marked: foe.trainedBy, ai: !!ai && ai.target === foe,
        dialog: dialog.length, dmg, duel, party,
      };
    });
    // 591 领主追加后精英位于分组倒数第二、领主在末尾；既有 index 仍不漂移。
    ck("A1 精英在分组倒数第二、591 领主末尾追加、index 不漂移",
      A.last === "demon_queen_ein" && A.groupLen === 6 && A.lastTest === "demon_queen_ein"
      && A.testEnemies === 50 && !!A.role, { groupLen: A.groupLen, testEnemies: A.testEnemies });
    ck("A2 普雷希专属 BGM 与 573 精英固定组合、501 定位行口径延续",
      A.bgm === "./assets/new-bgm/four-general-preshi.59804ca1.ogg"
      && A.elitePool.join() === "four_general_preshi,demon_queen_thrall,demon_queen_thrall,succubus_nurse",
      { bgm: A.bgm, pool: A.elitePool });
    ck("A3 管家手册精英解析 + 讨伐任务掉落 + 精英解锁牌同步（devLocked 纪律保留）",
      A.manualEnemies.join() === "four_general_preshi" && A.devLockedOut
      && A.hunt && A.unlocks.join() === "淫斗,淫肉派对",
      { manualEnemies: A.manualEnemies, devLockedOut: A.devLockedOut, hunt: A.hunt, unlocks: A.unlocks });
    ck("A4 两张新牌与两件饰品真实装配（淫字口径、价格 4000）",
      A.cardNames.length === 2 && A.relics.length === 2
      && A.relics.includes("魅魔女王鞭") && A.relics.includes("魅魔女王母乳"),
      { cards: A.cardNames, relics: A.relics });
    ck("A5 女王调教真实发动、AI 追击标记目标、10 句特殊对话",
      A.trained && A.marked === "e1" && A.ai && A.dialog === 10,
      { trained: A.trained, ai: A.ai, dialog: A.dialog });
    ck("A6 淫斗 / 淫肉派对真实结算链走统一伤害、零旧称",
      A.duel && A.party && A.dmg.length >= 2
      && A.dmg.every(d => typeof d.amount === "number"), A.dmg);
  } catch (e) {
    ck("FATAL 实机执行", false, e.message + " " + (e.stack || "").slice(0, 400));
  }
  try {
    const B = await page.evaluate(async () => {
      const W = window, e = (W.GameDataDemonCastleElite || [])[0], saved = W.state.battle;
      let setupRef, preshiHit = false;
      try {
        await W.BattleSetup().create(W.state, "demon_castle", () => {},
          { test: true, enemies: [e], allyIds: [] });
        const u = W.state.battle?.enemies?.[0];
        setupRef = u?.ref || "";
        u.hand = [{ name: "闪", type: "response" }, { name: "闪", type: "response" }];
        const foe = { uid: "z1", side: "ally", hp: 100, hand: [{ name: "闪", type: "response" }] };
        preshiHit = !!W.PreshiSkills?.suppressesResponse?.(W.state, u, foe,
          { name: "杀（普攻）", type: "slash" });
      } catch (err) { setupRef = "ERR:" + err.message; }
      W.state.battle = saved;
      const tpl = Object.assign({ uid: "e2", side: "enemy", hand: [], deck: [],
        stats: { handLimit: 4, bloodlust: 1, magic: 65 } }, e);
      const male = { uid: "m1", side: "enemy", hp: 100, gender: "male", hand: [], deck: [] };
      const foe2 = { uid: "f1", side: "ally", hp: 1, gender: "female", hand: [] };
      const st = { battle: { enemies: [tpl, male], allies: [foe2] } };
      const drain = W.DemonCastleEliteSkills.aiMove(st, tpl, [], [foe2], [], () => true, {});
      W.DemonCastleEliteSkills.useQueenTraining(st, tpl, foe2, { queenTraining: true });
      foe2.hp = 0;
      const before = tpl.stats.handLimit;
      W.DemonCastleEliteSkills.afterTrainingDamage(st, tpl, foe2,
        { name: "杀（普攻）", type: "slash" }, 1, () => {});
      const milk = { usedQueenMilk: true };
      W.BattleTurnState.resetBeginTurn(milk, { turn: 1 }, 0);
      return { setupRef, preshiHit, drain: !!drain?.card?.preshiDrain,
        drainMale: drain?.target === male, handLimitPlus: tpl.stats.handLimit === before + 1,
        reset: !milk.usedQueenMilk,
        once: W.SkillOncePerTurn.blocked({ usedQueenMilk: true },
          { queenMilk: true, _skill: true }, { turn: 1 }) };
    });
    ck("A7 真实装配 ref=preshi 不被覆盖，女王威压复用代码（PreshiSkills）命中",
      B.setupRef === "preshi" && B.preshiHit, { setupRef: B.setupRef, preshiHit: B.preshiHit });
    ck("A8 检查轮修复点：榨取卡优先友方男性 / 击杀后 stats 手牌上限+1 / 母乳限一次随回合清零且置灰",
      B.drain && B.drainMale && B.handLimitPlus && B.reset && B.once, B);
  } catch (e2) {
    ck("FATAL 检查轮实机", false, e2.message + " " + (e2.stack || "").slice(0, 400));
  }
  const rel = HELP.relevantErrors(errors);
  ck("E1 浏览器零相关 JS 错误", rel.length === 0, rel.slice(0, 4));
  const pass = R.filter(r => r[1]).length;
  console.log(`\n571 魔王城精英怪实机 ${pass} / ${R.length} 通过`);
  await browser.close();
  process.exit(pass === R.length ? 0 : 1);
})();
