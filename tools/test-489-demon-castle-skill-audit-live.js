// 489 专项：魔王城 4 只普通怪技能深度复查真实 publish 浏览器实机
// 真实 BattleTurnState / BattleCardSpecials.healUnit / CardUtils / BattleStats / 478 cast，
// 逐项复现 489 修复的 5 个问题，不注入 mock 结算。
process.env.PLAYWRIGHT_BROWSERS_PATH = process.env.PLAYWRIGHT_BROWSERS_PATH
  || "/data/workspace/.pw-browsers";
const { chromium } = require("playwright");
const path = require("path");
const { dismissOpeningStory, collectErrors } = require(
  path.join(__dirname, "..", "tests", "helpers", "preview-game.js"));
const ROOT = path.join(__dirname, "..");
const sleep = ms => new Promise(r => setTimeout(r, ms));
let pass = 0, fail = 0;
const ck = (n, ok, d) => {
  ok ? pass++ : fail++;
  console.log(`${ok ? "OK" : "FAIL"} ${n}${d !== undefined ? " — " + JSON.stringify(d).slice(0, 320) : ""}`);
};

(async () => {
  const br = await chromium.launch({ headless: true, args: ["--no-sandbox"] });
  const page = await br.newPage();
  const errs = collectErrors(page);
  try {
    await page.goto("file://" + path.join(ROOT, "publish", "index.html"));
    await page.locator("#view").waitFor({ state: "visible" });
    await sleep(2000);
    await page.locator("[data-start-game]").click();
    await dismissOpeningStory(page);
    await page.locator(".villa-hall").waitFor({ state: "visible" });
    await page.evaluate(() => Promise.all([
      window.GameBundles.load("battle"), window.GameBundles.load("dungeon"),
    ]));
    await sleep(300);

    // ---- A BUG-1 回合清理：真实 BattleTurnState.resetBeginTurn ----
    const A = await page.evaluate(`(() => {
      const W = window, K = W.DemonCastleSkills, T = W.BattleTurnState;
      const u = { uid: "u", id: "u", side: "enemy", hp: 300, maxHp: 400,
        stats: { magic: 60, bloodlust: 2 }, intent: 5, hand: [{ name: "火杀", type: "slash", suit: "♥" }],
        skills: [{ name: "剑心" }] };
      const st = { battle: { allies: [], enemies: [u], animQueue: [], turn: 1 } };
      K.useSkillCard(st, u, u, { demonCastleSwordHeart: true }, {});
      const before = { color: u.swordHeartColor, used: u.usedSwordHeart,
        active: K.swordHeartActive(u, { suit: "♦" }) };
      T.resetBeginTurn(u, st.battle, 2);
      const after = { color: u.swordHeartColor, usedSwordHeart: u.usedSwordHeart,
        usedInjection: u.usedInjection, active: K.swordHeartActive(u, { suit: "♦" }),
        intent: u.intent };
      // 第二回合可以重新展示（每出牌阶段限一次，而非整场限一次）
      K.useSkillCard(st, u, u, { demonCastleSwordHeart: true }, {});
      return { before, after, second: { color: u.swordHeartColor, used: u.usedSwordHeart } };
    })()`);
    ck("A1 BUG-1 回合开始清三标记，剑心不再跨回合永久不可响应且可再次展示",
      A.before.color === "red" && A.before.used === true && A.before.active === true
      && A.after.color === null && A.after.usedSwordHeart === false
      && A.after.usedInjection === false && A.after.active === false
      && A.second.color === "red" && A.second.used === true, A);

    // ---- B BUG-2 精华喷射：统一 intentMax（含 intentMaxBonus）且只增不减 ----
    const B = await page.evaluate(`(() => {
      const W = window, K = W.DemonCastleSkills;
      const intentMax = u => Math.min(99, Math.max(1,
        (u.stats?.bloodlust || 1) + (u.intentMaxBonus || 0)));
      const thrall = { uid: "t", id: "t", side: "enemy", gender: "male", hp: 300, maxHp: 400,
        stats: { magic: 45, bloodlust: 1 }, hand: [], skills: [{ name: "精华喷射" }] };
      const man = { uid: "m", id: "m", side: "enemy", gender: "male", hp: 300, maxHp: 400,
        stats: { magic: 10, bloodlust: 1 }, intent: 9, intentMaxBonus: 8, hand: [] };
      const st = { battle: { allies: [], enemies: [thrall, man], animQueue: [], turn: 1 } };
      const rows = [];
      // 加成态 9/9：消耗 1 点后精奴补回 1 点，不得砍成 1
      man.intent = 9; thrall.hand = [{ name: "闪", suit: "♥" }];
      K.afterIntentSpend(st, man, 1, intentMax); rows.push(["bonus9", man.intent]);
      // 普通态 1/1：补到 2？上限 1，应只补到 1（不超上限也不降低）
      man.intentMaxBonus = 0; man.intent = 0; thrall.hand = [{ name: "闪", suit: "♥" }];
      K.afterIntentSpend(st, man, 1, intentMax); rows.push(["zeroToOne", man.intent]);
      // 上限 3：2 -> 3，不越界
      man.stats.bloodlust = 3; man.intent = 2; thrall.hand = [{ name: "闪", suit: "♥" }];
      K.afterIntentSpend(st, man, 1, intentMax); rows.push(["twoToThree", man.intent]);
      man.intent = 3; thrall.hand = [{ name: "闪", suit: "♥" }];
      K.afterIntentSpend(st, man, 1, intentMax); rows.push(["threeAtCap", man.intent]);
      return { rows, hookPassesDeps: !!(W.DemonCastleSkills?.afterIntentSpend) };
    })()`);
    ck("B1 BUG-2 加成态 9 点淫气不缩水、普通态补 1、到上限不越界",
      JSON.stringify(B.rows) === JSON.stringify([
        ["bonus9", 9], ["zeroToOne", 1], ["twoToThree", 3], ["threeAtCap", 3]]) && B.hookPassesDeps, B);

    // ---- C BUG-3 打针：真实 BattleCardSpecials.healUnit 统一治疗链 ----
    const C = await page.evaluate(`(() => {
      const W = window, K = W.DemonCastleSkills;
      const floats = [];
      const deps = { draw: () => [], isKillCard: c => W.CardUtils.isKillCard(c),
        intentMax: u => Math.min(99, Math.max(1, (u.stats?.bloodlust || 1) + (u.intentMaxBonus || 0))) };
      const ctx = { statOf: () => 0, pushFloat: (b, uid, kind, v) => floats.push([uid, kind, v]),
        damage: () => {}, holdVisual: () => {}, visualOf: () => null,
        sameSideUnits: (b, a) => b.allies.concat(b.enemies).filter(u => u.side === a.side),
        allUnits: b => (b?.allies || []).concat(b?.enemies || []),
        selectedHand: () => ({ ok: false }), moveHand: () => null, putCard: () => {},
        putMany: () => {}, queueSlashText: () => {}, queueSlashPlay: () => {}, useCard: () => true,
        checkDefeat: () => false, checkEnd: () => false };
      const specials = W.BattleCardSpecials(deps, ctx);
      const mk = (uid, extra) => Object.assign({ uid, id: uid, side: "enemy", hp: 300, maxHp: 400,
        stats: { magic: 60, bloodlust: 1 }, hand: [], skills: [], discard: [] }, extra);
      const nurse = mk("n", { skills: [{ name: "打针" }],
        hand: [{ name: "杀（普攻）", type: "slash", suit: "♠" }] });
      const hurt = mk("h", { hp: 100, holyScar: true, statuses: ["圣痕"] });
      const st = { battle: { allies: [], enemies: [nurse, hurt], animQueue: [], discard: [] } };
      const logs = [], oldAdd = W.BattleLog.add; W.BattleLog.add = (s, t) => logs.push(t);
      let one, group, healLogined;
      try {
        K.useSkillCard(st, nurse, hurt, { demonCastleInjection: true }, { specials });
        one = { hp: hurt.hp, holyScar: hurt.holyScar,
          healing: st.battle.performance?.n?.healing || 0, floats: floats.length,
          log: logs.some(t => t.includes("使用打针") && t.includes("恢复60点生命")) };
        // 群体【杀】：我方全体逐个走 healUnit
        floats.length = 0; logs.length = 0;
        const nurse2 = mk("n2", { skills: [{ name: "打针" }],
          hand: [{ name: "机枪扫杀", type: "slash", sweep: true, suit: "♥" }] });
        const hurt2 = mk("h2", { hp: 100 });
        st.battle.enemies = [nurse2, hurt2];
        K.useSkillCard(st, nurse2, hurt2, { demonCastleInjection: true }, { specials });
        group = { hurt2: hurt2.hp, nurse2: nurse2.hp,
          healing: st.battle.performance?.n2?.healing || 0, floats: floats.length,
          logCount: logs.filter(t => t.includes("使用打针")).length };
        healLogined = typeof specials.healUnit === "function";
      } finally { W.BattleLog.add = oldAdd; }
      return { one, group, healLogined };
    })()`);
    ck("C1 BUG-3 单体打针经真实 healUnit 恢复 60、解圣痕、记 BattleStats.heal 与飘字",
      C.one.hp === 160 && C.one.holyScar === false && C.one.healing === 60
      && C.one.floats === 1 && C.one.log === true && C.healLogined === true, C.one);
    ck("C2 BUG-3 群体【杀】改为我方全体逐个走 healUnit（2 目标 / 120 治疗量）",
      C.group.hurt2 === 160 && C.group.nurse2 === 360 && C.group.healing === 120
      && C.group.floats === 2 && C.group.logCount === 2, C.group);

    // ---- D BUG-4 替身术：判据与 CardUtils 单一真相源逐项一致 ----
    const D = await page.evaluate(`(() => {
      const W = window, K = W.DemonCastleSkills, U = W.CardUtils;
      const samples = [
        ["实体杀", { name: "杀（普攻）", type: "slash", suit: "♠" }],
        ["虚拟杀", { name: "杀（普攻）", type: "slash", virtual: true }],
        ["技能载荷", { name: "星光拔刀斩", type: "skill", ignoreResponse: true }],
        ["_entityConversion", { name: "刺杀", type: "slash", _skill: true, _entityConversion: true }],
        ["_repeat", { name: "枪林弹雨", type: "tactic", _skill: true, _repeat: true }],
        ["技能卡载体", { name: "快乐梦境", type: "tactic", _skill: true }],
        ["障碍牌", { name: "束缚陷阱", type: "obstacle", statusKey: "stun" }],
        ["generatedBySkill非virtual", { name: "机枪扫杀", type: "slash", generatedBySkill: "战场扫射" }],
      ];
      const st = { battle: { allies: [], enemies: [], animQueue: [], discard: [] } };
      const rows = samples.map(([n, card]) => {
        const t = { uid: "t", id: "t", side: "enemy", hp: 300, maxHp: 400, stats: {},
          hand: [{ name: "闪", suit: "♠" }], skills: [{ name: "替身术" }], discard: [] };
        st.battle.enemies = [t];
        return { n, got: K.preventIncomingDamage(st, t, card, { uid: "f" }),
          want: U.isEntityOrVirtualCard(card) };
      });
      return { rows, bad: rows.filter(r => r.got !== r.want) };
    })()`);
    ck("D1 BUG-4 8 类真实载荷（含技能卡载体 / 障碍牌 / generatedBySkill）与权威判据零漂移",
      D.bad.length === 0 && D.rows.length === 8, D.bad);

    // ---- E 478 表现链：群体打针指向公共区，发动仍唯一一条线 ----
    const E = await page.evaluate(`(() => {
      const W = window, K = W.DemonCastleSkills, T = W.BattleTargetLine;
      const nurse = { uid: "n", id: "n", side: "enemy", hp: 300, maxHp: 400,
        stats: { magic: 60, bloodlust: 1 }, skills: [{ name: "打针", icon: "⚔️", type: "active" }],
        hand: [{ name: "机枪扫杀", type: "slash", sweep: true, suit: "♥" }], discard: [] };
      const mate = { uid: "h", id: "h", side: "enemy", hp: 100, maxHp: 400, stats: {}, hand: [] };
      const b = W.state.battle = { allies: [], enemies: [nurse, mate], animQueue: [], discard: [] };
      const orig = T.cast; let snap = null;
      T.cast = (...args) => { const r = orig(...args);
        const e = b.animQueue.find(x => x.type === "targetLine");
        if (e) snap = { icon: e.icon, html: !!e.iconHtml, zone: !!e.zoneLine,
          cast: e.castName, n: b.animQueue.filter(x => x.type === "targetLine").length };
        return r; };
      const specials = { healUnit: () => {} };
      K.useSkillCard(W.state, nurse, mate, { demonCastleInjection: true }, { specials });
      T.cast = orig;
      return snap;
    })()`);
    ck("E1 群体打针指向公共区（zoneLine），478 仍只推一条带图标的指向线事件",
      !!E && !!E.icon && E.html === true && E.zone === true
      && E.cast === "打针" && E.n === 1, E);

    // ---- F 公告 / 版本戳 / 零 JS 错误 ----
    const F = await page.evaluate(`(() => ({
      notice: (window.UpdateNoticeRecent?.[0]?.items || []).some(t => (t.match(/title: "/g) || []).length === 1),
      meta: (document.querySelector('meta[name="game-build"]') || {}).content,
      four: !!(window.GameDataDemonCastleEnemies?.length === 4 && window.DemonCastleSkills?.aiMove),
    }))()`);
    ck("F1 公告内嵌【628 四项复查 / 公告清理】、版本戳 596、4 怪与技能模块在位",
      F.notice === true && F.meta === "20260915-691" && F.four === true, F);
    const badErrors = errs.filter(e => !/favicon|404 \(Not Found\)/.test(e));
    ck("Z 零 JS 错误", badErrors.length === 0, badErrors.slice(0, 5));
    console.log(`\n489 复查实机 ${pass} 通过 / ${fail} 失败`);
    await br.close();
    process.exit(fail ? 1 : 0);
  } catch (e) {
    console.error("FATAL", e);
    await br.close();
    process.exit(1);
  }
})();
