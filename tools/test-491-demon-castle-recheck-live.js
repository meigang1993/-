// 491 专项：魔王城 4 只普通怪技能第四轮复查真实 publish 浏览器实机
// 真实 DemonCastleSkills / BattleAI.choose / BattleCardCleanup / 478 cast，
// 逐项复现 491 的 2 处修复与 489/490 回归，不注入 mock 结算。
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

    // ---- A 修复 1：群体打针 target 为敌方也全体走 healUnit ----
    const A = await page.evaluate(`(() => {
      const W = window, K = W.DemonCastleSkills;
      const mk = (id, extra) => Object.assign({ id, name: id, uid: id, side: "enemy",
        hp: 300, maxHp: 400, stats: { magic: 60, bloodlust: 1 }, intent: 1,
        hand: [], skills: [] }, extra);
      const nurse = mk("n", { skills: [{ name: "打针" }], hand: [
        { name: "机枪扫杀", type: "slash", sweep: true, targetless: true, suit: "♠" }] });
      const mate = mk("m", { hp: 100 });
      const foe = { id: "f", name: "f", uid: "f", side: "ally", hp: 300, maxHp: 400, hand: [] };
      W.state.battle = { allies: [foe], enemies: [nurse, mate], animQueue: [], discard: [], played: [] };
      const log = []; const old = W.BattleLog.add; W.BattleLog.add = (s, t) => log.push(t);
      const calls = [];
      let ok; try {
        ok = K.useSkillCard(W.state, nurse, foe, { demonCastleInjection: true },
          { specials: { healUnit: (s, a, u) => calls.push(u.id) } });
      } finally { W.BattleLog.add = old; }
      const zone = W.state.battle.animQueue.filter(e => e.type === "targetLine" && e.zoneLine);
      return { ok, calls, hand: nurse.hand.length, used: !!nurse.usedInjection,
        zone: zone.length, cast: zone[0]?.castName,
        log: log.filter(t => /打针|恢复/.test(t)) };
    })()`);
    ck("A1 群杀打针 target=敌方仍全体恢复（2 个 healUnit / 弃牌 / 消耗限一次 / 478 公共区）",
      A.ok === true && A.calls.join() === "n,m" && A.hand === 0 && A.used === true
      && A.zone === 1 && A.cast === "打针"
      && A.log.some(t => t.includes("群体【杀】")) && !A.log.some(t => t.includes("失败")), A);

    // ---- A2 单体打针无合法目标仍按既有口径失败（不误放宽） ----
    const A2 = await page.evaluate(`(() => {
      const W = window, K = W.DemonCastleSkills;
      const mk = (id, extra) => Object.assign({ id, name: id, uid: id, side: "enemy",
        hp: 300, maxHp: 400, stats: { magic: 60, bloodlust: 1 }, hand: [], skills: [] }, extra);
      const nurse = mk("n2", { skills: [{ name: "打针" }], hand: [
        { name: "杀（普攻）", type: "slash", suit: "♠" }] });
      const foe = { id: "f", name: "f", uid: "f", side: "ally", hp: 300, maxHp: 400, hand: [] };
      W.state.battle = { allies: [foe], enemies: [nurse], animQueue: [], discard: [], played: [] };
      const log = []; const old = W.BattleLog.add; W.BattleLog.add = (s, t) => log.push(t);
      let calls = 0;
      K.useSkillCard(W.state, nurse, foe, { demonCastleInjection: true },
        { specials: { healUnit: () => { calls += 1; } } });
      W.BattleLog.add = old;
      return { calls, hand: nurse.hand.length, used: !!nurse.usedInjection,
        fail: log.some(t => t.includes("没有合法的我方目标")) };
    })()`);
    ck("A2 单体打针无合法我方目标仍失败、不弃牌不治疗不消耗限一次",
      A2.calls === 0 && A2.hand === 1 && A2.used === false && A2.fail === true, A2);

    // ---- B 修复 2：真实 BattleAI.choose 链不再回落异色牌 ----
    const B = await page.evaluate(`(() => {
      const W = window, K = W.DemonCastleSkills;
      const mk = (id, extra) => Object.assign({ id, name: id, uid: id, side: "enemy",
        hp: 300, maxHp: 400, stats: { magic: 60, bloodlust: 1 }, intent: 1,
        hand: [], skills: [] }, extra);
      const foe = { id: "f", name: "f", uid: "f", side: "ally", hp: 300, maxHp: 400, hand: [] };
      const hand = [{ name: "黑杀", type: "slash", suit: "♠" }];
      const sword = mk("sw", { ai: "dragon_swordsman", swordHeartColor: "red",
        usedSwordHeart: true, hand, skills: [{ name: "剑心" }] });
      const b = W.state.battle = { allies: [foe], enemies: [sword], animQueue: [],
        discard: [], played: [], roundNo: 1, phase: 4 };
      const move = W.BattleAI?.choose?.(b, sword, () => true);
      // autoEnemy 的收口判据（真实源码同款）：无 card/target 直接 break 结束出牌阶段
      const stops = !move?.target || !move.card;
      const direct = K.aiMove(W.state, sword, [sword], [foe], hand, () => true,
        { slashTarget: () => foe, slashScore: () => 1 });
      return { card: move?.card?.name ?? null, target: move?.target?.uid ?? null,
        stops, direct, directShape: direct && Object.keys(direct).join() };
    })()`);
    ck("B1 展示后无同色牌：choose 返回停止信号、autoEnemy 收口判据成立，不再打【黑杀】",
      B.card === null && B.target === null && B.stops === true
      && B.direct?.card === null && B.directShape === "card,target", B);

    // ---- B2 有同色牌仍正常出牌（490 修复 4 回归） ----
    const B2 = await page.evaluate(`(() => {
      const W = window, K = W.DemonCastleSkills;
      const foe = { id: "f", name: "f", uid: "f", side: "ally", hp: 300 };
      const hand = [{ name: "火杀", type: "slash", suit: "♥" },
        { name: "黑杀", type: "slash", suit: "♠" }];
      const sword = { id: "s2", name: "s2", uid: "s2", side: "enemy", hp: 300, maxHp: 400,
        ai: "dragon_swordsman", swordHeartColor: "red", usedSwordHeart: true,
        hand, skills: [{ name: "剑心" }], stats: { magic: 60, bloodlust: 1 } };
      const b = W.state.battle = { allies: [foe], enemies: [sword], animQueue: [],
        discard: [], played: [], roundNo: 1, phase: 4 };
      const move = W.BattleAI?.choose?.(b, sword, () => true);
      // 同色战术牌优先于异色杀牌（490 修复 4）
      const hand2 = [{ name: "蓄力牌", type: "tactic", targetless: true, suit: "♦" },
        { name: "黑杀", type: "slash", suit: "♠" }];
      const s3 = Object.assign({}, sword, { id: "s3", uid: "s3", hand: hand2 });
      W.state.battle.enemies = [s3];
      const move2 = W.BattleAI?.choose?.(W.state.battle, s3, () => true);
      return { kill: move?.card?.name, tactic: move2?.card?.name };
    })()`);
    ck("B2 同色杀牌 / 同色战术牌仍被真实 choose 选中，490 修复 4 零回归",
      B2.kill === "火杀" && B2.tactic === "蓄力牌", B2);

    // ---- C 489/490 回归：大乱杀触发精华喷射、时停、回合清理、478 ----
    const C = await page.evaluate(`(() => {
      const W = window, K = W.DemonCastleSkills, EVA = W.TenriEvaCards;
      const mk = (id, extra) => Object.assign({ id, name: id, uid: id, side: "enemy",
        hp: 300, maxHp: 400, stats: { magic: 20, bloodlust: 3 }, intent: 0,
        hand: [], skills: [] }, extra);
      const thrall = mk("t", { gender: "male", skills: [{ name: "精华喷射" }],
        hand: [{ name: "闪", suit: "♥" }, { name: "闪2", suit: "♠" }] });
      const eva = mk("eva", { intent: 2 });
      const man = mk("man", { side: "ally", gender: "male" });
      W.state.battle = { allies: [man], enemies: [thrall, eva], animQueue: [],
        discard: [], played: [] };
      EVA.handleSkillCard(W.state, eva, man,
        { name: "大乱杀", type: "slash", rampageKill: true, sweep: true },
        { hasNoIntentCost: () => false,
          intentMax: u => (u?.stats?.bloodlust || 1) + (u?.intentMaxBonus || 0),
          damage: () => ({ dodged: false, hpLoss: 0 }) });
      const rampage = { intent: eva.intent, hand: thrall.hand.length };
      // 时停守卫
      const stopped = mk("ss", { statuses: ["时停"], ai: "dragon_swordsman",
        swordHeartColor: "red", skills: [{ name: "剑心" }],
        hand: [{ name: "火杀", type: "slash", suit: "♥" }] });
      const guard = K.swordHeartActive(stopped, { suit: "♦" });
      // 回合清理
      W.BattleTurnState?.resetBeginTurn?.(stopped, W.state.battle, () => 1);
      const reset = stopped.swordHeartColor;
      // 478 唯一指向线
      W.state.battle.animQueue = []; W.state.battle.played = []; W.state.battle.allies = [man];
      W.state.battle.enemies = [stopped];
      const ninja = mk("nj", { skills: [{ name: "替身术", icon: "🔵", type: "trigger",
        text: "非锁定技，当你即将受到实体牌或虚拟牌伤害时，你可以弃置一张牌防止此伤害。" }],
        hand: [{ name: "闪", suit: "♠" }] });
      W.state.battle.enemies = [ninja];
      const prevented = K.preventIncomingDamage(W.state, ninja,
        { name: "火杀", type: "slash" }, man);
      const lineEvents = W.state.battle.animQueue.filter(x => x.type === "targetLine");
      return { rampage, guard, reset, prevented, n: lineEvents.length,
        icon: lineEvents[0]?.icon, cast: lineEvents[0]?.castName };
    })()`);
    ck("C1 490 大乱杀 / 时停守卫、489 回合清理、478 唯一指向线全部回归",
      C.rampage.intent === 2 && C.rampage.hand === 1
      && C.guard === false && C.reset === null && C.prevented === true
      && C.n === 1 && !!C.icon && C.cast === "替身术", C);

    const badErrors = errs.filter(e => !/favicon|404 \(Not Found\)/.test(e));
    ck("Z 零 JS 错误", badErrors.length === 0, badErrors.slice(0, 5));
    console.log(`\n491 实机 ${pass} 通过 / ${fail} 失败`);
    await br.close();
    process.exit(fail ? 1 : 0);
  } catch (e) {
    console.error("FATAL", e);
    await br.close();
    process.exit(1);
  }
})();
