// 451 专项：↑【尸鬼进化】「持续整个副本 run」全副本矩阵 + 测试战斗结束链。
// A. 遍历 GameData.missions × difficulties 的全部组合，真实 BattleSetup.create
//    开副本节点战斗，验证 battleStart 重放、afterAnyDeath 写回 state.explore。
// B. 测试战斗（context.test）不重放、不写 explore；胜利 / 撤退 / 全军覆没
//    三条结束链都不误清副本 run 的累计层数。
// C. 副本 run 真正清除：全军覆没 / 撤退 / 通关三处 state.explore=null；
//    换副本新 run 从 0 开始，不串台；层数随存档落盘、读档不丢。
process.env.PLAYWRIGHT_BROWSERS_PATH = process.env.PLAYWRIGHT_BROWSERS_PATH
  || "/data/workspace/.pw-browsers";
const path = require("path");
const { chromium } = require("playwright");
const HELP = require(path.join(__dirname, "..", "tests", "helpers", "preview-game.js"));
const MAIN_KEY = "succubus-kill-save-v1";
let pass = 0, fail = 0;
const check = (name, ok, extra) => {
  if (ok) { pass += 1; console.log(`✅ ${name}`); }
  else { fail += 1; console.log(`❌ ${name}${extra !== undefined ? "  ← " + JSON.stringify(extra) : ""}`); }
};

(async () => {
  const browser = await chromium.launch({ headless: true, args: ["--no-sandbox"] });
  const page = await browser.newPage({ viewport: { width: 1600, height: 1000 } });
  const errors = HELP.collectErrors(page);
  try {
    await HELP.openGame(page);
    await HELP.startFreshGame(page);
    await HELP.dismissOpeningStory(page);
    await HELP.startRegressionBattle(page);
    await page.waitForFunction(() => {
      const W = window, b = W.state?.battle;
      return !W.BattleEffects?.animating && !W.BattleEffects?.draining
        && !(b?.animQueue?.length);
    }, { timeout: 20000 });

    const R = await page.evaluate(async () => {
      const W = window, st = W.state;
      // 副本结算的远端补偿（bankRun / shopRefresh）不在本专项范围内，
      // 统一 stub 成成功，避免真实 local core 的「商店刷新未完成」噪声。
      W.ServerCore.call = async () => ({ ok: true, stale: false });
      if (W.DungeonNodeRewards) W.DungeonNodeRewards.retryPending = async () => true;
      const tplBefore = JSON.stringify(W.GameData.characters.find(c => c.id === "muzan")?.stats || {});
      const m = st.chars.find(c => c.id === "muzan");
      m.locked = false; m.hp = 500;
      m.stats = { ...m.stats, attack: 20, magic: 30, maxHp: 500 };
      st.party = ["muzan"];
      W.GameAssets.preloadBattle = async () => {};
      const setup = W.BattleSetup();
      const enemies = () => [0, 1, 2].map(i => ({
        id: "test_enemy_" + i, name: "测试敌人" + i, type: "normal", ai: "succubus",
        hp: 300, attack: 10, magic: 10, speed: 10,
      }));
      const KILL = () => ({ name: "杀（普攻）", type: "slash", suit: "♠",
        scale: "attack", ignoreResponse: true });
      const runFor = (mission, diff, stacks) => ({
        focusId: `run-451-${mission}-${diff}`, missionId: mission, difficultyId: diff,
        party: ["muzan"], activeParty: ["muzan"],
        layers: [[{ id: "n1-0", type: "start", done: true, next: [] },
          { id: "n1-1", type: "normal", done: false, next: [] }]],
        current: "n1-0",
        earned: { gold: 0, essence: 0, relics: [], cards: [] },
        pending: null, lastReward: null, complete: false,
        muzanEvolutionStacks: stacks,
      });
      const newBattle = async (context, mission) => {
        st.battleLog = [];
        await setup.create(st, mission, () => {}, context);
        const b = st.battle;
        b.locked = false; b.animQueue = []; b._damageDepth = 0;
        b.pendingVictory = false; b.pendingDefeat = false; b.victoryScreen = false;
        b.defeat = false; b.failedTriggered = false;
        return b;
      };
      const unit = () => st.battle?.allies?.find(u => u.ref === "muzan");
      const snap = () => {
        const u = unit();
        return { a: u?.stats?.attack, magic: u?.stats?.magic,
          stacks: u?.muzanEvolutionStacks || 0,
          explore: st.explore?.muzanEvolutionStacks ?? null,
          exploration: !!st.battle?.exploration,
          test: !!st.battle?.test,
          log: (st.battleLog || []).filter(t => /尸鬼进化/.test(String(t))).join(" | ") };
      };
      const kill = n => {
        const b = st.battle, u = unit();
        for (let i = 0; i < n; i++)
          W.BattleSystem.damage(st, b.enemies[i], 9999, "451 诊断", u, KILL());
        W.MuzanSkills.afterAnyDeath(st);
      };
      const res = { tplBefore, matrix: [], bad: [] };

      // ── A. 全副本 × 全难度：每个组合都重放 + 写回 ──
      const missions = (W.GameData.missions || []).filter(x => x?.id && !x.devLocked);
      const diffs = Object.keys(W.GameData.difficulties || {});
      for (const mission of missions) for (const diff of diffs) {
        st.explore = runFor(mission.id, diff, 2);
        await newBattle({ exploration: true, nodeType: "normal", enemies: enemies() }, mission.id);
        const opened = snap();
        kill(1);
        const grown = snap();
        const ok = opened.a === 24 && opened.magic === 36 && opened.stacks === 2
          && opened.exploration === true && opened.log.includes("重放")
          && grown.a === 27 && grown.magic === 40
          && grown.explore === 3 && grown.stacks === 3;
        res.matrix.push({ mission: mission.id, diff, ok });
        if (!ok) res.bad.push({ mission: mission.id, diff, opened, grown });
      }
      res.matrixTotal = res.matrix.length;
      res.matrixOk = res.matrix.filter(x => x.ok).length;

      // ── B. 测试战斗：开战不重放、阵亡不写 explore、三条结束链不误清 ──
      const TEST_STACKS = 3;
      st.explore = runFor(missions[0].id, diffs[0], TEST_STACKS);
      await newBattle({ test: true, allyIds: ["muzan"], enemies: enemies() }, "test-451");
      const tOpen = snap();
      kill(1);
      const tGrown = snap();
      // 胜利
      await W.BattleSystem.continueVictory(st);
      const tWin = { explore: st.explore?.muzanEvolutionStacks ?? null,
        battleNull: !st.battle, view: st.view, hallModal: st.hallModal };
      // 撤退（重新开一场测试战斗）
      st.view = "battle";
      await newBattle({ test: true, allyIds: ["muzan"], enemies: enemies() }, "test-451");
      W.BattleSystem.retreat(st);
      const tRetreat = { explore: st.explore?.muzanEvolutionStacks ?? null,
        battleNull: !st.battle, view: st.view, hallModal: st.hallModal };
      // 全军覆没返回据点（测试战斗）
      st.view = "battle";
      await newBattle({ test: true, allyIds: ["muzan"], enemies: enemies() }, "test-451");
      st.battle.defeat = true;
      st.battle.failedTriggered = true;
      W.ServerCore.call = async () => ({ ok: true, stale: false });
      await W.BattleSystem.returnHall(st);
      const tDefeat = { explore: st.explore?.muzanEvolutionStacks ?? null,
        battleNull: !st.battle, view: st.view };
      res.test = { tOpen, tGrown, tWin, tRetreat, tDefeat, stacks: TEST_STACKS };

      // ── C. 副本 run 真正清除：全军覆没 / 撤退 / 通关 + 换副本不串台 ──
      st.explore = runFor(missions[0].id, diffs[0], 3);
      st.view = "battle";
      await newBattle({ exploration: true, nodeType: "normal", enemies: enemies() }, missions[0].id);
      st.battle.defeat = true; st.battle.failedTriggered = true;
      await W.BattleSystem.returnHall(st);
      res.clearDefeat = { exploreNull: st.explore === null, view: st.view };

      st.explore = runFor(missions[0].id, diffs[0], 3);
      st.view = "dungeon"; st.battle = null;
      res.clearRetreat = { ok: await W.DungeonSystem.retreat(st),
        exploreNull: st.explore === null, view: st.view };

      st.explore = runFor(missions[0].id, diffs[0], 3);
      st.explore.complete = true; st.view = "dungeon"; st.battle = null;
      await W.DungeonSystem.finish(st);
      res.clearFinish = { exploreNull: st.explore === null, view: st.view };

      // 换副本：A run 清掉后 B run 从 0 开始
      const missionB = missions[missions.length - 1] || missions[0];
      st.explore = runFor(missionB.id, diffs[diffs.length - 1] || diffs[0], 0);
      await newBattle({ exploration: true, nodeType: "normal", enemies: enemies() }, missionB.id);
      res.newRun = { ...snap(), mission: missionB.id };

      // 存档：层数随 explore 落盘、读档不丢、局外 chars 不存 stats
      st.explore.muzanEvolutionStacks = 4;
      const S = JSON.parse(JSON.stringify(st));
      S.view = "dungeon"; S.battle = null;
      W.GameStoreCompact.stripTransientUiState(S);
      const raw = W.GameStoreCompact.compactSaveData(W.GameStoreCompact.stripTemporaryCards(S));
      raw.saveEpoch = W.GameSaveEpoch.current();
      raw.updatedAt = 1; raw._saveVersion = 1;
      W.GameSaveEpoch.mark(raw);
      localStorage.setItem("succubus-kill-save-v1", JSON.stringify(raw));
      const loaded = await W.GameStore.load();
      res.save = { raw: raw.explore?.muzanEvolutionStacks,
        loaded: loaded?.explore?.muzanEvolutionStacks,
        charsHasStats: "stats" in ((raw.chars || []).find(c => c.id === "muzan") || {}) };
      res.tplAfter = JSON.stringify(W.GameData.characters.find(c => c.id === "muzan")?.stats || {});
      return res;
    });

    check("A1 全副本 × 全难度矩阵：每个组合都从 state.explore 重放成长",
      R.matrixTotal >= 10 && R.matrixOk === R.matrixTotal && R.bad.length === 0,
      { total: R.matrixTotal, ok: R.matrixOk, bad: R.bad.slice(0, 3) });
    check("A2 矩阵中每个组合阵亡后层数写回 state.explore（24/36 → 27/40）",
      R.matrixTotal >= 10 && R.matrixOk === R.matrixTotal, R.matrix.slice(0, 4));

    const T = R.test;
    check("B1 测试战斗开战不重放（20/30、stacks=0、test=true、exploration=false）",
      T.tOpen.a === 20 && T.tOpen.magic === 30 && T.tOpen.stacks === 0
      && T.tOpen.test === true && T.tOpen.exploration === false, T.tOpen);
    check("B2 测试战斗内阵亡只在当场成长，不写 state.explore（仍为 3）",
      T.tGrown.a === 22 && T.tGrown.magic === 33 && T.tGrown.stacks === 1
      && T.tGrown.explore === T.stacks, T.tGrown);
    check("B3 测试战斗胜利不清除副本 run 层数（explore=3、回大厅测试弹窗）",
      T.tWin.explore === T.stacks && T.tWin.battleNull
      && T.tWin.view === "hall" && T.tWin.hallModal === "testBattle", T.tWin);
    check("B4 测试战斗撤退不清除副本 run 层数",
      T.tRetreat.explore === T.stacks && T.tRetreat.battleNull
      && T.tRetreat.view === "hall" && T.tRetreat.hallModal === "testBattle", T.tRetreat);
    check("B5 测试战斗全军覆没返回据点不清除副本 run 层数",
      T.tDefeat.explore === T.stacks && T.tDefeat.battleNull
      && T.tDefeat.view === "hall", T.tDefeat);

    check("C1 副本全军覆没 → state.explore=null（层数清除）",
      R.clearDefeat.exploreNull && R.clearDefeat.view === "hall", R.clearDefeat);
    check("C2 副本撤退 → state.explore=null（层数清除）",
      R.clearRetreat.ok === true && R.clearRetreat.exploreNull
      && R.clearRetreat.view === "hall", R.clearRetreat);
    check("C3 副本通关 → state.explore=null（层数清除）",
      R.clearFinish.exploreNull && R.clearFinish.view === "hall", R.clearFinish);
    check("C4 换副本新 run 从 0 开始，不串台（20/30、stacks=0、explore=0）",
      R.newRun.a === 20 && R.newRun.magic === 30 && R.newRun.stacks === 0
      && R.newRun.explore === 0 && R.newRun.exploration === true, R.newRun);
    check("C5 层数随 state.explore 落盘、GameStore.load 读回不丢，局外 chars 不存 stats",
      R.save.raw === 4 && R.save.loaded === 4 && !R.save.charsHasStats, R.save);
    check("C6 全矩阵结束后 GameData.characters 模板逐字节不变",
      R.tplBefore === R.tplAfter, { before: R.tplBefore, after: R.tplAfter });

    check("Z 全程零 JS 错误", errors.length === 0, errors.slice(0, 3));
  } finally { await browser.close(); }
  console.log(`\n451 尸鬼进化全副本矩阵 + 测试战斗结束链 通过 ${pass} / ${pass + fail}`);
  if (fail) process.exit(1);
})().catch(e => { console.error("FATAL", e.stack); process.exit(1); });
