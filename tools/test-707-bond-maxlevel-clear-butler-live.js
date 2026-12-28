// 707 实机：① 全部可玩角色的羁绊任务池与任务有效性；
// ② 全部角色升满级后管家手册「魅魔目标」点亮；
// ③ 全部副本 × 全难度通关后「探索目标」点亮（走真实结算链）。
// 附带核对历史红项已处理的夹具口径。真实 publish 浏览器，非静态断言。
process.env.PLAYWRIGHT_BROWSERS_PATH = process.env.PLAYWRIGHT_BROWSERS_PATH || "/data/workspace/.pw-browsers";
const path = require("path");
const { chromium } = require(require.resolve("playwright", { paths: [__dirname, "/data/workspace/repo"] }));
const HELP = require(path.join(__dirname, "..", "tests", "helpers", "preview-game.js"));
let pass = 0, fail = 0;
const ck = (n, ok, d) => { if (ok) { pass++; console.log("OK " + n); } else { fail++; console.log("FAIL " + n + (d !== undefined ? " ← " + JSON.stringify(d).slice(0, 2400) : "")); } };
(async () => {
  const br = await chromium.launch({ headless: true, args: ["--no-sandbox"] });
  const p = await br.newPage({ viewport: { width: 1600, height: 1000 } });
  const errors = HELP.collectErrors(p);
  try {
    await HELP.startRegressionBattle(p);
    const O = await p.evaluate(async () => {
      const W = window, st = W.state, out = {};
      const enemies = (W.GameData.enemies.machine_factory || []).filter(e => e.type === "normal").slice(0, 2);
      await W.BattleSetup().create(st, "machine_factory", () => {}, { test: true,
        allyIds: ["emil", "chelsea", "lokar"], enemies });
      const b = st.battle, P = W.ButlerManualProgress, T = W.BountyTasks;
      const G = W.BountyTaskGenerator({ prepareTask: T.prepareTask });
      const tpls = W.GameData.characters || [];
      const chars = st.chars || [];
      const missions = P.missions();
      out.meta = { templates: tpls.length, chars: chars.length, missions: missions.map(m => m.id),
        diffs: P.DIFFS.slice(), maxLevel: W.CharacterProgression?.maxLevel,
        heroTotal: P.heroList(st).length, exploreRows: P.exploreList(st).reduce((n, m) => n + m.diffs.length, 0) };

      // ─── A 全部可玩角色羁绊任务 ───
      // 未解锁角色不入池（真实池口径），解锁后每个模板角色都必须能抽到。
      const locked0 = chars.filter(c => c.locked).length;
      const lockedIds = chars.filter(c => c.locked).map(c => c.id);
      const seenLocked = new Set();
      for (let i = 0; i < 600; i++) {
        const t = T.generate(st, { hunt: new Set(), bond: new Set() });
        if (t?.type === "bond") seenLocked.add(t.charId);
      }
      out.bondLocked = { locked0, leaked: lockedIds.filter(id => seenLocked.has(id)) };
      chars.forEach(c => { c.locked = false; });
      st.bounties = [];
      W.BountySystem?.ensure?.(st);
      const cur = st.bounties.map(t => ({ type: t.type, charId: t.charId,
        missionId: t.missionId, valid: t.type === "bond" ? !!G.isUnlockedBond(st, t) : true }));
      const seen = new Set(); let bad = 0, bondCount = 0;
      for (let i = 0; i < 3000; i++) {
        const t = T.generate(st, { hunt: new Set(), bond: new Set() });
        if (!t) continue;
        if (t.type === "bond") { bondCount++; seen.add(t.charId); if (!G.isUnlockedBond(st, t)) bad++; }
      }
      out.bond = { seen: seen.size, all: [...seen], bad, bondCount,
        missing: tpls.map(t => t.id).filter(id => !seen.has(id)),
        currentBonds: cur.filter(t => t.type === "bond").length,
        allCurrentValid: cur.every(t => t.valid),
        withinLimit: st.bounties.length <= T.maxCount(st),
        limit: T.maxCount(st) };

      // ─── B 升满级点亮管家手册 ───
      const before = P.overall(st);
      const grant = chars.map(c => W.CharacterProgression.grant(c, 1e9,
        tpls.find(t => t.id === c.id) || c));
      const heroList = P.heroList(st);
      const after = P.overall(st);
      st.view = "hall"; st.butlerManual = true; st.butlerTab = "hero"; W.render?.();
      const grid = [...document.querySelectorAll(".butler-hero-grid .butler-hero")];
      out.maxed = { grantOk: grant.every(g => g.level === W.CharacterProgression.maxLevel),
        levels: [...new Set(chars.map(c => c.level))],
        maxedInList: heroList.filter(h => h.maxed).length, total: heroList.length,
        overallBefore: before.heroes.done, overallAfter: after.heroes.done,
        pctBefore: before.pct, pctAfter: after.pct,
        domCount: grid.length, domMaxed: grid.filter(g => g.classList.contains("maxed")).length,
        sum: document.querySelector(".butler-sum")?.textContent || "" };

      // ─── C 全部副本 × 全难度通关点亮 ───
      // 走真实 queueDungeonCompletion → retryPending → recordButlerClear 结算链。
      let enqueued = 0, clearAdds = 0, clearErr = "";
      try {
        for (const m of missions) for (const d of P.DIFFS) {
          const beforeFeats = (st.butlerFeats || []).length;
          W.DungeonSettlementActions.queueDungeonCompletion(st, {
            complete: true, missionId: m.id, difficultyId: d,
            party: [], activeParty: [],
          });
          enqueued++;
          await W.DungeonSettlementActions.retryPending(st);
          if ((st.butlerFeats || []).length > beforeFeats) clearAdds++;
        }
      } catch (e) { clearErr = String(e.message || e); }
      const explore = P.exploreList(st);
      const clearRows = explore.filter(m => !m.tutorial).flatMap(m => m.diffs.map(d => ({ id: m.id, diff: d.id, done: d.done })));
      st.flags = st.flags || {};
      st.flags.onboarding = { ...(st.flags.onboarding || {}), completed: true };
      const explore2 = P.exploreList(st);
      st.butlerTab = "explore"; W.render?.();
      const rows = [...document.querySelectorAll(".butler-row")];
      out.clear = { enqueued, clearAdds, clearErr,
        doneClear: clearRows.filter(r => r.done).length, totalClear: clearRows.length,
        missing: clearRows.filter(r => !r.done),
        feats: (st.butlerFeats || []).filter(k => k.startsWith("clear:")).length,
        tutorial: explore2.find(m => m.tutorial)?.diffs[0]?.done,
        domRows: rows.length, domDone: rows.filter(r => r.classList.contains("all-done")).length,
        overall: P.overall(st) };
      return out;
    });
    const { meta, bondLocked, bond, maxed, clear } = O;
    ck("S1 同源元数据：42 个角色模板 / 6 个正式副本 / 5 难度 / 30 级上限",
      meta.templates === 42 && meta.chars === 42 && meta.missions.length === 6
      && meta.diffs.join() === "normal,adventure,warrior,king,hell"
      && meta.maxLevel === 30 && meta.heroTotal === 42 && meta.exploreRows === 31, meta);
    ck("S2 羁绊任务·未解锁角色不入池", bondLocked.locked0 > 0 && bondLocked.leaked.length === 0, bondLocked);
    ck("S3 羁绊任务·全部 42 个可玩角色都能生成 bond 任务且 isUnlockedBond 全有效",
      bond.seen === 42 && bond.missing.length === 0 && bond.bad === 0
      && bond.bondCount > 1000 && bond.allCurrentValid && bond.withinLimit, bond);
    ck("S4 升满级·真实 grant 链把 42 名角色全部升到 30 级，管家手册分母 42 且全点亮",
      maxed.grantOk && maxed.levels.join() === "30" && maxed.total === 42
      && maxed.maxedInList === 42 && maxed.overallBefore === 0 && maxed.overallAfter === 42
      && maxed.domCount === 42 && maxed.domMaxed === 42
      && /已满级：42 \/ 42/.test(maxed.sum) && maxed.pctAfter > maxed.pctBefore, maxed);
    ck("S5 全部副本通关·30 条 clear 记录经真实结算链写入、探索目标 30/30 完成",
      clear.enqueued === 30 && clear.clearAdds === 30 && !clear.clearErr
      && clear.doneClear === 30 && clear.totalClear === 30 && clear.missing.length === 0
      && clear.feats === 30, clear);
    ck("S6 通关点亮·新手引导首战 + 30 条 DOM 行全 all-done、总完成度相应抬升",
      clear.tutorial === true && clear.domRows === 31 && clear.domDone === 31
      && clear.overall.explore.done === 31 && clear.overall.heroes.done === 42
      && clear.overall.pct === 50, clear);
    const bad = HELP.relevantErrors(errors).filter(e => !/favicon|404|ERR_FILE_NOT_FOUND/.test(e));
    ck("S7 全程零 JS 错误", bad.length === 0, bad);
  } catch (e) { console.log("FATAL " + String(e.stack || e).slice(0, 3000)); fail++; }
  finally { await br.close(); }
  console.log("\n707 羁绊任务 / 满级点亮 / 全副本通关点亮实机  " + pass + " 通过 / " + fail + " 失败");
  if (fail) process.exit(1);
})();
