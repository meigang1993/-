// 476【尸鬼进化】双方阵亡 / 复活二次阵亡 / 470 连带退场 · 真实 publish 实机
// 全部走真实 BattleSetup.create + BattleSystem.damage 伤害链，不手动调 afterAnyDeath 伪造成长。
process.env.PLAYWRIGHT_BROWSERS_PATH = process.env.PLAYWRIGHT_BROWSERS_PATH
  || "/data/workspace/.pw-browsers";
const path = require("path");
const { chromium } = require("playwright");
const HELP = require(path.join(__dirname, "..", "tests", "helpers", "preview-game.js"));
let pass = 0, fail = 0;
const check = (name, ok, extra) => {
  if (ok) { pass += 1; console.log(`✅ ${name}`); }
  else { fail += 1; console.log(`❌ ${name}${extra !== undefined ? "  ← " + JSON.stringify(extra).slice(0, 300) : ""}`); }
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
    const R = await page.evaluate(async () => {
      const W = window, st = W.state, out = { cases: {} };
      const m = st.chars.find(c => c.id === "muzan");
      if (m) { m.locked = false; m.hp = 500; m.stats = { ...m.stats, attack: 20, magic: 30, maxHp: 500 }; }
      st.party = ["muzan"];
      W.GameAssets.preloadBattle = async () => {};
      const setup = W.BattleSetup();
      const KILL = () => ({ name: "杀（普攻）", type: "slash", suit: "♠", scale: "attack", ignoreResponse: true });
      const mkExplore = () => ({ focusId: "run-476", missionId: "test-476", difficultyId: "normal",
        party: ["muzan"], activeParty: ["muzan"], earned: { gold: 0, essence: 0, relics: [], cards: [] },
        pending: null, lastReward: null, complete: false });
      const enemies = () => [0, 1, 2].map(i => ({ id: "e476_" + i, name: "敌" + i,
        type: "normal", ai: "succubus", hp: 300, attack: 10, magic: 10, speed: 10 }));
      const newBattle = async (defs) => {
        st.explore = mkExplore(); st.battleLog = [];
        await setup.create(st, "test-476", () => {}, { exploration: true, enemies: defs || enemies() });
        const b = st.battle;
        b.locked = false; b.animQueue = []; b._damageDepth = 0;
        b.pendingVictory = false; b.pendingDefeat = false; b.victoryScreen = false;
        b.defeat = false; b.failedTriggered = false;
        const mk = i => ({ uid: "ally476_" + i, ref: "ally476_" + i, name: "队友" + i,
          side: "ally", hp: 80, maxHp: 80, block: 0, hand: [], deck: [], discard: [],
          consumed: [], statuses: [], battleRelics: [], skills: [],
          stats: { attack: 4, magic: 4, speed: 4 } });
        if (!(defs && defs[0]?.id === "tenri_merged_ghouls")) b.allies.push(mk(1), mk(2));
        return b;
      };
      const muz = () => st.battle.allies.find(u => u.ref === "muzan");
      const snap = () => { const u = muz(), b = st.battle; return {
        a: u?.stats?.attack, magic: u?.stats?.magic, stacks: u?.muzanEvolutionStacks || 0,
        mHp: u?.hp, explore: st.explore?.muzanEvolutionStacks ?? null,
        allies: b.allies.map(x => ({ n: x.name, hp: x.hp, c: !!x._muzanDeathCounted })),
        enemies: b.enemies.map(x => ({ n: x.name, hp: x.hp, c: !!x._muzanDeathCounted })),
        logs: (st.battleLog || []).filter(t => /发动尸鬼进化：|一同倒下/.test(String(t))),
      }; };
      const dmg = (t, s) => W.BattleSystem.damage(st, t, 9999, "476实机", s || muz(), KILL());
      const run = async (key, fn, defs) => {
        await newBattle(defs); const before = snap();
        let err = ""; try { fn(); } catch (e) { err = e.message; }
        const after = snap();
        out.cases[key] = { before: { a: before.a, magic: before.magic, stacks: before.stacks },
          after: { a: after.a, magic: after.magic, stacks: after.stacks, mHp: after.mHp, explore: after.explore },
          allies: after.allies, enemies: after.enemies, logs: after.logs, err };
      };
      // 1~6 双方死亡矩阵（真实伤害链，不手动调 afterAnyDeath）
      await run("foe1", () => dmg(st.battle.enemies[0]));
      await run("ally1", () => dmg(st.battle.allies.find(u => u.name === "队友1"), st.battle.enemies[0]));
      await run("both", () => {
        dmg(st.battle.allies.find(u => u.name === "队友1"), st.battle.enemies[0]);
        dmg(st.battle.enemies[1]);
      });
      await run("foeAll", () => st.battle.enemies.forEach(e => dmg(e)));
      await run("muzanDead", () => dmg(muz(), st.battle.enemies[0]));
      await run("allyAll", () => st.battle.allies.forEach(a => dmg(a, st.battle.enemies[0])));
      // 7 待复活不计
      await newBattle();
      const rev = st.battle.enemies[0]; rev.hp = 0; rev.tenriRevivePending = true;
      W.MuzanSkills.afterAnyDeath(st);
      out.cases.pending = { stacks: snap().stacks, a: snap().a, counted: snap().enemies[0].c };
      // 8 时停期间阵亡不成长、解除后不补发
      await newBattle();
      const orig = W.MieryulaTimeStop?.isSkillDisabled;
      if (W.MieryulaTimeStop) W.MieryulaTimeStop.isSkillDisabled = u => u === muz();
      dmg(st.battle.enemies[0]);
      const stopped = snap();
      if (W.MieryulaTimeStop) W.MieryulaTimeStop.isSkillDisabled = orig || (() => false);
      W.MuzanSkills.afterAnyDeath(st);
      const resumed = snap();
      out.cases.timestop = { stopped: { stacks: stopped.stacks, a: stopped.a },
        resumed: { stacks: resumed.stacks, a: resumed.a } };
      // 9 476 核心：复活后二次阵亡（真实伤害链里由复活后的结算入口清标记）
      await newBattle();
      const e = st.battle.enemies[0];
      dmg(e); const first = snap();
      e.hp = e.maxHp; e.visualHp = e.hp;      // 模拟真实满血复活，不手删运行时标记
      W.BattleSystem.checkDefeat(st);          // 真实结算入口
      const revived = snap();
      dmg(e); const second = snap();
      W.MuzanSkills.afterAnyDeath(st); const idempotent = snap();
      out.cases.revive = { first: { stacks: first.stacks, a: first.a },
        revived: { hp: revived.enemies[0].hp, counted: revived.enemies[0].c },
        second: { stacks: second.stacks, a: second.a, magic: second.magic, explore: second.explore },
        idempotent: { stacks: idempotent.stacks }, logs: second.logs };
      // 10 470 领主真死连带小兵退场
      const boss = [{ id: "tenri_merged_ghouls", name: "被合体的食尸鬼少女们", type: "boss",
        ai: "tenri_merged_ghouls", hp: 300, attack: 10, magic: 10, speed: 10 },
      { id: "tenri_ghoul", name: "无垢食尸鬼A", type: "normal", ai: "tenri_ghoul",
        hp: 180, attack: 10, magic: 10, speed: 10 },
      { id: "tenri_ghoul", name: "无垢食尸鬼B", type: "normal", ai: "tenri_ghoul",
        hp: 180, attack: 10, magic: 10, speed: 10 }];
      await newBattle(boss);
      const leader = st.battle.enemies[0]; leader.ghoulBodies = 0;
      dmg(leader); W.BattleSystem.checkDefeat(st); W.BattleSystem.checkEnd(st);
      const bl = snap();
      out.cases.boss = { a: bl.a, magic: bl.magic, stacks: bl.stacks, explore: bl.explore,
        enemies: bl.enemies, logs: bl.logs };
      // 11 副本 run 重放
      await newBattle();
      st.explore.muzanEvolutionStacks = 3;
      W.MuzanSkills.battleStart(st);
      const rp = snap();
      out.cases.replay = { stacks: rp.stacks, a: rp.a, magic: rp.magic };
      return out;
    });
    const C = R.cases;
    check("A1 敌方死亡触发（20/30 → 22/33、stacks 1、explore 1）",
      C.foe1.err === "" && C.foe1.after.a === 22 && C.foe1.after.stacks === 1
      && C.foe1.after.explore === 1, C.foe1);
    check("A2 我方队友死亡同样触发（20/30 → 22/33、stacks 1）",
      C.ally1.err === "" && C.ally1.after.a === 22 && C.ally1.after.stacks === 1
      && C.ally1.after.explore === 1, C.ally1);
    check("A3 双方同时阵亡各计一次（20/30 → 24/36、stacks 2、explore 2）",
      C.both.err === "" && C.both.after.a === 24 && C.both.after.magic === 36
      && C.both.after.stacks === 2 && C.both.after.explore === 2, C.both);
    check("A4 敌方全灭按 3 次复利（27/40、stacks 3）",
      C.foeAll.after.a === 27 && C.foeAll.after.magic === 40
      && C.foeAll.after.stacks === 3 && C.foeAll.after.explore === 3, C.foeAll);
    check("A5 无零自身阵亡不成长（isMuzan 要求 hp>0）、我方全灭不成长",
      C.muzanDead.after.stacks === 0 && C.muzanDead.after.mHp === 0
      && C.allyAll.after.stacks === 0 && C.allyAll.after.explore === null,
      { muzanDead: C.muzanDead.after, allyAll: C.allyAll.after });
    check("A6 待复活单位不计、时停期间阵亡不成长且解除后不补发",
      C.pending.stacks === 0 && C.pending.a === 20 && !C.pending.counted
      && C.timestop.stopped.stacks === 0 && C.timestop.resumed.stacks === 0,
      { pending: C.pending, timestop: C.timestop });
    check("A7 476 核心：复活后二次阵亡重新计一次（20/30 → 24/36、stacks 2）且幂等",
      C.revive.first.stacks === 1 && C.revive.revived.counted === false
      && C.revive.second.stacks === 2 && C.revive.second.a === 24
      && C.revive.second.magic === 36 && C.revive.second.explore === 2
      && C.revive.idempotent.stacks === 2 && C.revive.logs.length === 2, C.revive);
    check("A8 470 领主真死连带两只小兵退场：3 次阵亡全部计入（27/40）",
      C.boss.stacks === 3 && C.boss.a === 27 && C.boss.magic === 40
      && C.boss.explore === 3 && C.boss.enemies.every(e => e.hp === 0 && e.c)
      && C.boss.logs.some(t => t.includes("一同倒下")), C.boss);
    check("A9 副本 run 重放 3 层：新单位 27/40、stacks 3",
      C.replay.stacks === 3 && C.replay.a === 27 && C.replay.magic === 40, C.replay);
    check("A10 全部场景零运行时异常、战报只由真实伤害链产生",
      Object.values(C).every(x => !x.err) && C.both.logs.length === 2,
      Object.entries(C).filter(([, x]) => x.err).map(([k, x]) => [k, x.err]));
    check("Z 全程零 JS 错误", errors.length === 0, errors.slice(0, 3));
  } finally { await browser.close(); }
  console.log(`\n476 尸鬼进化双方阵亡复查 · 实机  通过 ${pass} / ${pass + fail}`);
  if (fail) process.exit(1);
})().catch(e => { console.error("FATAL", e.stack); process.exit(1); });
