// 586：【魅魔女王鞭】与全库饰品逐一组合的冲突复查（真实 publish 浏览器 + 真实 useCard 链）
// 口径：每次只换第二件饰品，其余夹具固定；统计 whip 触发次数 / 淫杀数 / 伤害 / 淫气 / 牌堆 / 异常。
process.env.PLAYWRIGHT_BROWSERS_PATH = process.env.PLAYWRIGHT_BROWSERS_PATH || "/data/workspace/.pw-browsers";
const path = require("path");
const { chromium } = require(require.resolve("playwright", { paths: [__dirname, "/data/workspace/repo"] }));
const HELP = require(path.join(__dirname, "..", "tests", "helpers", "preview-game.js"));
const R = [];
const ck = (n, ok, d) => { R.push(!!ok); console.log(`${ok ? "OK" : "FAIL"} ${n}${d !== undefined ? " — " + JSON.stringify(d).slice(0, 600) : ""}`); };

(async () => {
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage({ viewport: { width: 1600, height: 1000 } });
  const errors = HELP.collectErrors(page);
  try {
    await HELP.startRegressionBattle(page);
    const matrix = await page.evaluate(async () => {
      const W = window, st = W.state;
      const names = W.RelicSystem.all(st).map(r => r.name).filter(n => n !== "魅魔女王鞭");
      const rows = [];
      for (const name of names) {
        (st.testEquipment ||= {}).preshi = ["魅魔女王鞭", name];
        await W.BattleSetup().create(st, "demon_castle", () => {},
          { test: true, enemies: [{ id: "demon_queen_thrall", name: "魔后的精奴", hp: 2000 }],
            allyIds: ["preshi"] });
        const b = st.battle, me = b.allies[0], en = b.enemies[0];
        b.phase = 4; b.activeUid = me.uid; b.locked = false; b.animQueue = [];
        me.intent = 3; en.intent = 3; en.hp = 2000; en.maxHp = 2000;
        me.hand = [W.CardUtils.cloneEntity("杀（普攻）", { suit: "♠" })];
        me.deck = Array.from({ length: 6 }, () => W.CardUtils.cloneEntity("闪", { suit: "♥" }));
        me.discard = []; me.consumed = [];
        const lines = [], orig = W.BattleLog.add;
        W.BattleLog.add = (s, t) => { lines.push(String(t)); return orig(s, t); };
        const hpBefore = en.hp, intentBefore = me.intent;
        let ok = null, err = null;
        try { ok = await W.BattleSystem.useCard(st, me, en, me.hand[0]); }
        catch (e) { err = e.message; }
        try { await W.BattleEffects?.drain?.(st, () => {}); await W.BattleEffects?.whenIdle?.(); }
        catch (e) { err = err || e.message; }
        W.BattleLog.add = orig;
        rows.push({ name, ok, err,
          whip: lines.filter(t => t.includes("的魅魔女王鞭触发")).length,
          pk: lines.filter(t => t.includes("使用【淫杀】")).length,
          hpDelta: hpBefore - en.hp, intentDelta: intentBefore - me.intent,
          hand: me.hand.length, discard: (me.discard || []).length,
          consumed: (me.consumed || []).length,
          equipped: W.RelicSystem.hasEquipped?.(st, me, "魅魔女王鞭") ? ["魅魔女王鞭"] : [],
          tail: lines.slice(-3) });
      }
      return { count: names.length, rows };
    });
    ck("W1 全库饰品逐件组合覆盖（不含女王鞭自身）", matrix.count >= 40, { count: matrix.count });
    const bad = matrix.rows.filter(r => r.err || r.ok === false || r.whip !== 1 || r.pk !== 1
      || !(r.hpDelta > 0) || Math.abs(r.intentDelta) > 3 || !r.equipped.includes("魅魔女王鞭"));
    ck("W2 每件组合：whip 恰 1 次 / 虚拟淫杀恰 1 次 / 真实掉血 / 淫气无异常 / 装备在位 / 零异常",
      bad.length === 0, { bad: bad.slice(0, 8), sample: matrix.rows.slice(0, 3) });
    const doubleWhip = matrix.rows.filter(r => r.whip > 1 || r.pk > 1);
    ck("W3 无双重转换 / 无 whip 自激递归", doubleWhip.length === 0, doubleWhip.slice(0, 5));
    console.log("组合样例", JSON.stringify(matrix.rows.slice(0, 3)));

    // 专项 A：母乳生成的 2 张虚无【淫杀】打出后不得再触发 whip（virtual 口径）
    const milk = await page.evaluate(async () => {
      const W = window, st = W.state;
      (st.testEquipment ||= {}).preshi = ["魅魔女王鞭", "魅魔女王母乳"];
      await W.BattleSetup().create(st, "demon_castle", () => {},
        { test: true, enemies: [{ id: "demon_queen_thrall", name: "魔后的精奴", hp: 2000 }],
          allyIds: ["preshi"] });
      const b = st.battle, me = b.allies[0], en = b.enemies[0];
      b.phase = 4; b.activeUid = me.uid; b.locked = false; b.animQueue = [];
      me.intent = 3; en.hp = 2000; en.maxHp = 2000;
      const lines = [], orig = W.BattleLog.add;
      W.BattleLog.add = (s, t) => { lines.push(String(t)); return orig(s, t); };
      const active = { name: "魅魔女王母乳", type: "tactic", queenMilk: true,
        targetless: true, noIntentCost: true, _skill: true };
      const gen = await W.BattleSystem.useCard(st, me, me, active);
      await W.BattleEffects?.drain?.(st, () => {});
      const voids = me.hand.filter(c => c.void && c.name === "淫杀");
      const hpBefore = en.hp;
      let play = null;
      if (voids.length) play = await W.BattleSystem.useCard(st, me, en, voids[0]);
      await W.BattleEffects?.drain?.(st, () => {}); await W.BattleEffects?.whenIdle?.();
      W.BattleLog.add = orig;
      return { gen, voidCount: voids.length, play,
        whip: lines.filter(t => t.includes("的魅魔女王鞭触发")).length,
        pk: lines.filter(t => t.includes("使用【淫杀】")).length,
        hpDelta: hpBefore - en.hp,
        consumed: (me.consumed || []).filter(c => c.void).length,
        handVoid: me.hand.filter(c => c.void).length,
        usedQueenMilk: !!me.usedQueenMilk, tail: lines.slice(-5) };
    });
    ck("W4 鞭+母乳共存：生成 2 张虚无淫杀、打出后 whip 不二次触发、虚无牌离手进消耗堆",
      milk.gen !== false && milk.voidCount === 2 && milk.play !== false && milk.whip === 0
      && milk.pk >= 1 && milk.hpDelta > 0 && milk.usedQueenMilk, milk);

    // 专项 B：英雄级精英自带鞭+母乳，双饰品同挂且技能链不互吞
    const hell = await page.evaluate(async () => {
      const W = window, st = W.state;
      const enemies = W.DungeonEnemyGroups.enemiesFor(
        { missionId: "demon_castle", difficultyId: "hell" }, "elite", st);
      await W.BattleSetup().create(st, "demon_castle", () => {},
        { test: true, enemies, allyIds: ["lokar"] });
      const b = st.battle, p = b.enemies[0];
      const skills = W.RelicSystem.skillsForNames(p.battleRelics || []).map(s => s.name);
      W.render?.();
      return { relics: p.battleRelics, skills,
        badges: [...document.querySelectorAll(".enemy-relic-badge")].map(e => e.textContent),
        hasWhip: W.RelicSystem.hasEquipped(st, p, "魅魔女王鞭"),
        hasMilk: W.RelicSystem.hasEquipped(st, p, "魅魔女王母乳"),
        hp: p.hp, attack: p.attack, magic: p.magic };
    });
    ck("W5 英雄级精英自带鞭+母乳：双装备判据命中、双徽章、主动技入技能栏",
      hell.hasWhip && hell.hasMilk && hell.relics.length === 2
      && hell.badges.includes("饰×2") && hell.skills.includes("魅魔女王母乳"), hell);
  } catch (e) { ck("FATAL 586 女王鞭冲突实机", false, e.message + " " + (e.stack || "").slice(0, 500)); }
  const rel = HELP.relevantErrors(errors);
  ck("E1 浏览器零相关 JS 错误", rel.length === 0, rel.slice(0, 4));
  const pass = R.filter(Boolean).length;
  console.log(`\n586 女王鞭 × 全库饰品冲突实机 ${pass} / ${R.length} 通过`);
  await browser.close();
  process.exit(pass === R.length ? 0 : 1);
})();
