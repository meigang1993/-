// 573 魔王城开放链 · 真实 publish 浏览器实机（file://，不改产品代码）
// 594 回锁口径：入口 devLocked「未开发完成」不进手册；剧情完成不再锁普雷希，
// 573 开放期误锁老档由 syncOpenState / 迁移 / 击败精英结算自动恢复（等级强化保留）；
// 精英固定组合四处同源 / 四大将普雷希技能·卡牌·饰品在新组合下无串扰 / 零 JS 错误。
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

    // 639 同步：历史实机仍验收 594 回锁期语义，纯内存临时回锁隔离
    // （639 开放态由 test-639-demon-castle-reopen-live.js 专项验收）。
    await page.evaluate(() => {
      const m = (window.GameData?.missions || []).find(x => x.id === "demon_castle");
      if (m) { m.devLocked = true; m.devHint = "未开发完成（怪物设计中）"; }
    });
    const A = await page.evaluate(() => {
      const W = window, m = (W.GameData.missions || []).find(x => x.id === "demon_castle");
      const G = W.DungeonEnemyGroups, run = { missionId: "demon_castle", difficultyId: "normal" };
      const elite = G.enemiesFor(run, "elite", W.state).map(e => ({ id: e.id, label: e.label }));
      const bounty = G.eliteGroup(W.GameData.enemies.demon_castle, W.GameData.difficulties.normal, "four_general_preshi", W.state).map(e => e.id);
      const from = G.fromIds(run, "elite", W.GameDataDemonCastleEliteGroup, W.state).map(e => e.id);
      return { meta: document.querySelector('meta[name="game-build"]')?.content || "",
        devLocked: m?.devLocked, devHint: m?.devHint, requiresFlag: m?.requiresFlag,
        layers: m?.route?.layers, manual: W.ButlerManualProgress.missions().some(x => x.id === "demon_castle"),
        group: W.GameDataDemonCastleEliteGroup, elite, bounty, from };
    });
    ck("A1 594 入口回锁：devLocked/devHint 在位、requiresFlag 与 18 层不动、不进管家手册、版本戳 596",
      A.devLocked === true && A.devHint === "未开发完成（怪物设计中）"
      && A.requiresFlag === "demonCastleUnlocked"
      && A.layers === 18 && !A.manual && Number(A.meta.split("-")[1]) >= 691, A);
    ck("A2 精英池四处同源（592 后节点池动态、赏金/fromIds 仍为固定组合）",
      A.group.join() === "four_general_preshi,demon_queen_thrall,demon_queen_thrall,succubus_nurse"
      && A.elite.length >= 3 && A.elite.every(e => e.id)
      && A.bounty.join() === A.group.join() && A.from.join() === A.group.join(),
      { group: A.group, elite: A.elite, bounty: A.bounty, from: A.from });

    const B = await page.evaluate(async () => {
      const W = window, st = W.state, c = st.chars.find(x => x.id === "preshi");
      c.locked = false; c.level = 12; c.exp = 37;
      c.enhance = { maxHp: 2, attack: 3, magic: 1, speed: 0 };
      c.stats = { ...(c.stats || {}), maxHp: 160, attack: 20 };
      c.hp = 120; st.party = ["preshi", "lokar"];
      st.flags.demonCastleUnlocked = false; st.flags.demonCastleUnlockSeen = false;
      delete st.flags.preshiDemonCastleLock;
      st.flags.demonCastleUnlockPending = true;
      const before = JSON.stringify({ level: c.level, exp: c.exp, enhance: c.enhance });
      const ok = await W.ServerCore.call("unlockEvent", { id: "demon_castle" }, st);
      const after = st.chars.find(x => x.id === "preshi");
      const tpl = W.GameData.characters.find(x => x.id === "preshi");
      const expected = W.CharacterEnhance.withBonus({ ...W.GameStore.baseStats(),
        ...W.CharacterProgression.statsAt(tpl, after.level) }, after);
      return { ok: !!ok?.ok, locked: after.locked, open: !!st.flags.demonCastleUnlocked,
        seen: !!st.flags.demonCastleUnlockSeen, pending: !!st.flags.demonCastleUnlockPending,
        flag: !!st.flags.preshiDemonCastleLock,
        before, after: JSON.stringify({ level: after.level, exp: after.exp, enhance: after.enhance }),
        statsDerived: JSON.stringify(after.stats) === JSON.stringify(expected) };
    });
    ck("A3 594 回锁期真实 ServerCore 剧情完成：不锁普雷希、不写锁定标记、等级与属性强化一字不动",
      B.ok && B.locked === false && !B.flag && B.open && B.seen && !B.pending
      && B.before === B.after && B.statsDerived, B);

    const C = await page.evaluate(async () => {
      const W = window, st = W.state, c = st.chars.find(x => x.id === "preshi");
      // 594 回锁期剧情不再锁人：手工摆出 573 开放期的误锁老档，
      // 继续验证「首次击败四大将普雷希自动重新解锁」这条既有链仍然完好。
      c.locked = true; st.flags.preshiDemonCastleLock = true;
      const before = JSON.stringify({ level: c.level, exp: c.exp, enhance: c.enhance, stats: c.stats });
      const log0 = st.log.length;
      W.SettlementRecovery.enqueue(st, { id: "573-a4-once", type: "battleUnlock",
        data: { defeatedEnemyIds: ["four_general_preshi"] } });
      await W.DungeonSettlementActions.retryPending(st);
      const mid = { locked: c.locked, flag: !!st.flags.preshiDemonCastleLock,
        log: st.log.slice(0, 2), defeated: st.defeatedElites.includes("four_general_preshi"),
        unlocks: st.unlockedShopCards.filter(n => n === "淫斗" || n === "淫肉派对") };
      const log1 = st.log.length;
      W.SettlementRecovery.enqueue(st, { id: "573-a4-twice", type: "battleUnlock",
        data: { defeatedEnemyIds: ["four_general_preshi"] } });
      await W.DungeonSettlementActions.retryPending(st);
      return { before, after: JSON.stringify({ level: c.level, exp: c.exp, enhance: c.enhance, stats: c.stats }),
        mid, log0, log1, log2: st.log.length,
        relockLogs: st.log.filter(t => t.includes("重新解锁")).length,
        hp: c.hp, maxHp: c.stats.maxHp };
    });
    ck("A4 573 开放期误锁老档经首次击败四大将普雷希真实客户端结算：自动重新解锁、等级强化保留、幂等",
      C.mid.locked === false && !C.mid.flag && C.mid.defeated && C.mid.unlocks.length === 2
      && C.mid.log.some(t => t.includes("重新解锁"))
      && C.before === C.after && C.log1 > C.log0 && C.relockLogs === 1
      && C.hp === C.maxHp, C);

    const D = await page.evaluate(() => {
      const W = window, st = W.state, c = st.chars.find(x => x.id === "preshi");
      c.locked = false; delete st.flags.preshiDemonCastleLock;
      st.defeatedElites = st.defeatedElites.filter(id => id !== "four_general_preshi");
      const synced = W.DemonCastlePreshiLock.syncOpenState(st);
      const listed = W.StoreMigrationsUnlocks && !!W.StoreUnlockMigrations.syncDemonCastlePreshiLock;
      W.StoreUnlockMigrations.syncDemonCastlePreshiLock(st);
      const noLock = !c.locked && !st.flags.preshiDemonCastleLock;
      c.locked = true; st.flags.preshiDemonCastleLock = true;
      const restored = W.DemonCastlePreshiLock.syncOpenState(st);
      return { synced, restored, noLock, locked: c.locked, flag: !!st.flags.preshiDemonCastleLock, listed };
    });
    ck("A5 594 回锁期老档迁移：不新增锁定、误锁老档由 syncOpenState 恢复、迁移链登记在位",
      !D.synced && D.noLock && D.restored && !D.locked && !D.flag && D.listed, D);

    const E = await page.evaluate(async () => {
      const W = window, G = W.DungeonEnemyGroups, run = { missionId: "demon_castle", difficultyId: "normal" };
      const enemies = G.enemiesFor(run, "elite", W.state);
      const saved = W.state.battle;
      let setup, skills = null, cards = null, relics = null;
      try {
        await W.BattleSetup().create(W.state, "demon_castle", () => {},
          { test: true, enemies, allyIds: [] });
        const b = W.state.battle, units = b.enemies;
        setup = { len: units.length, refs: units.map(u => u.ref), labels: units.map(u => u.label),
          skillNames: units.map(u => (u.skills || []).map(s => s.name)) };
        const preshi = units[0];
        skills = { isElite: preshi.ai === "four_general_preshi",
          training: !!W.DemonCastleEliteSkills.useQueenTraining(
            { battle: b }, preshi, b.allies[0] || { uid: "z1", side: "ally", hp: 100, hand: [] },
            { queenTraining: true }) };
        const ctx = { statOf: (u, k) => u[k] ?? u.stats?.[k] ?? 0, damage: () => {} };
        cards = { duel: !!W.DemonCastleCardEffects.pleasureDuel({ battle: b }, preshi,
            { uid: "z1", side: "ally", hp: 100, hand: [] }, { name: "淫斗", type: "tactic" }, ctx),
          party: !!W.DemonCastleCardEffects.pleasureParty({ battle: b }, preshi,
            { name: "淫肉派对", type: "tactic" }, ctx) };
        relics = { whips: W.RelicSystem.enemyRelics("four_general_preshi"),
          milkCard: !!W.DemonCastleCardEffects.resolve };
      } catch (err) { setup = { ERR: err.message }; }
      W.state.battle = saved;
      return { setup, skills, cards, relics };
    });
    ck("A6 真实装配：592 后动态精英组合下技能与两饰品两卡牌仍可执行",
      !E.setup?.ERR && E.setup.len >= 3 && E.setup.refs.every(Boolean)
      && E.setup.skillNames.every(list => Array.isArray(list) && list.length)
      && E.cards?.duel && E.cards?.party
      && E.relics?.whips.length === 2 && E.relics?.milkCard, E);
  } catch (e) {
    ck("FATAL 573 实机", false, e.message + " " + (e.stack || "").slice(0, 400));
  }
  const rel = HELP.relevantErrors(errors);
  ck("E1 浏览器零相关 JS 错误", rel.length === 0, rel.slice(0, 4));
  const pass = R.filter(r => r[1]).length;
  console.log(`\n573 魔王城开放链（594 回锁口径）实机 ${pass} / ${R.length} 通过`);
  await browser.close();
  process.exit(pass === R.length ? 0 : 1);
})();
