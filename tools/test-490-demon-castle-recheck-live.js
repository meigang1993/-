// 490 专项：魔王城 4 只普通怪技能第三轮复查真实 publish 浏览器实机
// 真实 DemonCastleSkills / TenriEvaCards / BattleAI / BattleTurnState / 478 cast，
// 逐项复现 490 的 4 处修复，不注入 mock 结算。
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

    // ---- A 修复 1：大乱杀专用扣费真实触发精奴【精华喷射】 ----
    const A = await page.evaluate(`(() => {
      const W = window, K = W.DemonCastleSkills, EVA = W.TenriEvaCards;
      const mk = (id, extra) => Object.assign({ id, name: id, uid: id, side: "enemy", hp: 300,
        maxHp: 400, stats: { magic: 20, bloodlust: 3 }, intent: 0, hand: [],
        skills: [], discard: [] }, extra);
      const thrall = mk("thrall", { gender: "male", skills: [{ name: "精华喷射" }],
        hand: [{ name: "闪", suit: "♥" }, { name: "闪2", suit: "♠" }] });
      const eva = mk("eva", { intent: 2 });
      const man = mk("man", { side: "ally", gender: "male" });
      const b = W.state.battle = { allies: [man], enemies: [thrall, eva],
        animQueue: [], discard: [], played: [] };
      const log = []; const oldAdd = W.BattleLog.add;
      W.BattleLog.add = (s, t) => log.push(t);
      let ok = false;
      try {
        ok = EVA.handleSkillCard(W.state, eva, man,
          { name: "大乱杀", type: "slash", rampageKill: true, sweep: true },
          { hasNoIntentCost: () => false,
            intentMax: u => (u?.stats?.bloodlust || 1) + (u?.intentMaxBonus || 0),
            damage: () => ({ dodged: false, hpLoss: 0 }) });
      } finally { W.BattleLog.add = oldAdd; }
      return { ok, intent: eva.intent, hand: thrall.hand.length,
        log: log.filter(t => /精华喷射|淫气消耗/.test(t)),
        rampage: !!(W.TenriEvaSkills?.handleSkillCard) };
    })()`);
    ck("A1 大乱杀真实扣 1 淫气后精奴补回 1 点（弃 1 牌、战报双条、上限不缩水）",
      A.ok === true && A.intent === 2 && A.hand === 1
      && A.log.some(t => t.includes("精华喷射")) && A.log.some(t => t.includes("淫气消耗")), A);

    // ---- B 修复 2：剑心 AI 无可展示牌不空转 ----
    const B = await page.evaluate(`(() => {
      const W = window, K = W.DemonCastleSkills;
      const mk = (id, extra) => Object.assign({ id, name: id, uid: id, side: "enemy", hp: 300,
        maxHp: 400, stats: { magic: 60, bloodlust: 3 }, intent: 0, hand: [], skills: [] }, extra);
      const man = { id: "man", uid: "man", side: "ally", hp: 300, maxHp: 400, hand: [] };
      W.state.battle = { allies: [man], enemies: [], animQueue: [], discard: [], played: [] };
      const ctx = { slashTarget: () => man, slashScore: () => 1 };
      const sword = mk("sword", { ai: "dragon_swordsman", skills: [{ name: "剑心" }] });
      const empty = K.aiMove(W.state, sword, [], [man], [], () => true, ctx);
      sword.hand = [{ name: "无花色生成牌", type: "skill" }];
      const noColor = K.aiMove(W.state, sword, [], [man], [], () => true, ctx);
      sword.hand = [{ name: "火杀", type: "slash", suit: "♥" },
        { name: "雷杀", type: "slash", suit: "♠" }];
      const show = K.aiMove(W.state, sword, [], [man], sword.hand, () => true, ctx);
      K.useSkillCard(W.state, sword, sword, { demonCastleSwordHeart: true });
      const same = K.aiMove(W.state, sword, [], [man], sword.hand, () => true, ctx);
      const active = K.swordHeartActive(sword, { suit: "♦" });
      return { empty, noColor, show: show?.card?.demonCastleSwordHeart,
        color: sword.swordHeartColor, same: same?.card?.name,
        active, reveal: W.state.battle.animQueue.some(e => e.type === "revealCards") };
    })()`);
    ck("B1 手牌空 / 全无颜色时 AI 不返回剑心卡（避免 autoEnemy 48 次空转）",
      B.empty === null && B.noColor === null, B);
    ck("B2 有颜色牌正常展示、同色杀牌才出牌、同色不可响应生效",
      B.show === true && B.color === "red" && B.same === "火杀"
      && B.active === true && B.reveal === true, B);

    // ---- C 修复 3：时停守卫 4 处 ----
    const C = await page.evaluate(`(() => {
      const W = window, K = W.DemonCastleSkills, TS = W.MieryulaTimeStop;
      const mk = (id, extra) => Object.assign({ id, name: id, uid: id, side: "enemy", hp: 300,
        maxHp: 400, stats: { magic: 60, bloodlust: 3 }, intent: 0, hand: [], skills: [] }, extra);
      const man = { id: "man", uid: "man", side: "ally", hp: 300, maxHp: 400, hand: [] };
      W.state.battle = { allies: [man], enemies: [], animQueue: [], discard: [], played: [] };
      const ctx = { slashTarget: () => man, slashScore: () => 1 };
      // 真实时停标记：MieryulaTimeStop.KEY 挂在 statuses（与技能栏 / 回合跳过同载体）
      const sword = mk("ss", { statuses: ["时停"], ai: "dragon_swordsman",
        swordHeartColor: "red", skills: [{ name: "剑心" }],
        hand: [{ name: "火杀", type: "slash", suit: "♥" }] });
      const disabled = TS?.isSkillDisabled?.(sword);
      const active = K.swordHeartActive(sword, { suit: "♦" });
      const ai = K.aiMove(W.state, sword, [], [man], sword.hand, () => true, ctx);
      const shownBefore = sword.swordHeartColor;
      K.useSkillCard(W.state, sword, sword, { demonCastleSwordHeart: true });
      const nurse = mk("sn", { statuses: ["时停"], skills: [{ name: "打针" }],
        hand: [{ name: "杀（普攻）", type: "slash", suit: "♠" }] });
      const hurt = mk("hurt", { hp: 100 });
      W.state.battle.enemies = [nurse, hurt];
      let healed = 0;
      K.useSkillCard(W.state, nurse, hurt, { demonCastleInjection: true },
        { specials: { healUnit: () => { healed += 1; } } });
      return { disabled, active, ai, shownBefore, after: sword.swordHeartColor,
        healed, nurseHand: nurse.hand.length, used: !!nurse.usedInjection };
    })()`);
    ck("C1 时停单位：剑心效果 / 展示 / AI 决策 / 打针发动全部被守卫，不弃牌不治疗",
      C.disabled === true && C.active === false && C.ai === null
      && C.after === "red" && C.shownBefore === "red"
      && C.healed === 0 && C.nurseHand === 1 && C.used === false, C);

    // ---- D 修复 4：同色可打牌（非杀牌）也被 AI 选中 ----
    const D = await page.evaluate(`(() => {
      const W = window, K = W.DemonCastleSkills;
      const man = { id: "man", uid: "man", side: "ally", hp: 300 };
      const hand = [{ name: "蓄力牌", type: "tactic", targetless: true, suit: "♦" },
        { name: "黑杀", type: "slash", suit: "♠" }];
      const u = { id: "s2", uid: "s2", side: "enemy", ai: "dragon_swordsman",
        swordHeartColor: "red", hp: 300, maxHp: 400, hand, skills: [{ name: "剑心" }],
        stats: { magic: 60, bloodlust: 3 } };
      W.state.battle = { allies: [man], enemies: [u], animQueue: [], discard: [], played: [] };
      const move = K.aiMove(W.state, u, [], [man], hand, () => true,
        { slashTarget: () => man, slashScore: () => 1 });
      return { name: move?.card?.name, self: move?.target === u };
    })()`);
    ck("D1 「使用展示后同颜色手牌」：同色战术牌优先于异色杀牌被选中",
      D.name === "蓄力牌" && D.self === true, D);

    // ---- E 489/488 回归：回合清理 / 统一治疗链 / 478 cast ----
    const E = await page.evaluate(`(() => {
      const W = window, K = W.DemonCastleSkills, TS = W.BattleTurnState;
      const u = { id: "sw", uid: "sw", side: "enemy", hp: 300, maxHp: 400,
        stats: { magic: 60, bloodlust: 3 }, intent: 1, hand: [], skills: [{ name: "剑心" }],
        usedSwordHeart: true, usedInjection: true, swordHeartColor: "red" };
      W.state.battle = { allies: [], enemies: [u], animQueue: [], discard: [], played: [], turn: 1 };
      TS?.resetBeginTurn?.(u, W.state.battle, () => 1);
      const reset = { used: !!u.usedSwordHeart, inj: !!u.usedInjection, color: u.swordHeartColor };
      // 真实统一治疗链：打针弃实体杀 → healUnit
      const nurse = { id: "n", uid: "n", side: "enemy", hp: 300, maxHp: 400,
        stats: { magic: 60, bloodlust: 3 }, skills: [{ name: "打针" }],
        hand: [{ name: "杀（普攻）", type: "slash", suit: "♠" }] };
      const hurt = { id: "h", uid: "h", side: "enemy", hp: 100, maxHp: 400, hand: [] };
      W.state.battle.enemies = [nurse, hurt];
      let healCalls = 0;
      K.useSkillCard(W.state, nurse, hurt, { demonCastleInjection: true },
        { specials: { healUnit: () => { healCalls += 1; } } });
      // 478 cast：替身术发动推唯一 targetLine 事件且带图标
      W.state.battle.animQueue = []; W.state.battle.played = [];
      const ninja = { id: "nj", uid: "nj", side: "enemy", hp: 300, maxHp: 400,
        skills: [{ name: "替身术", icon: "🔵", type: "trigger",
          text: "非锁定技，当你即将受到实体牌或虚拟牌伤害时，你可以弃置一张牌防止此伤害。" }],
        hand: [{ name: "闪", suit: "♠" }] };
      const foe = { id: "f", uid: "f", side: "ally", hp: 300, maxHp: 400, hand: [] };
      W.state.battle.allies = [foe]; W.state.battle.enemies = [ninja];
      const prevented = K.preventIncomingDamage(W.state, ninja,
        { name: "火杀", type: "slash" }, foe);
      const e = W.state.battle.animQueue.find(x => x.type === "targetLine");
      return { reset, healCalls, nurseHand: nurse.hand.length, prevented,
        icon: e?.icon, cast: e?.castName,
        n: W.state.battle.animQueue.filter(x => x.type === "targetLine").length };
    })()`);
    ck("E1 489 回合清理 / 统一治疗链入口 / 478 唯一指向线零回归",
      E.reset.used === false && E.reset.inj === false && E.reset.color === null
      && E.healCalls === 1 && E.nurseHand === 0 && E.prevented === true
      && !!E.icon && E.cast === "替身术" && E.n === 1, E);

    const badErrors = errs.filter(e => !/favicon|404 \(Not Found\)/.test(e));
    ck("Z 零 JS 错误", badErrors.length === 0, badErrors.slice(0, 5));
    console.log(`\n490 实机 ${pass} 通过 / ${fail} 失败`);
    await br.close();
    process.exit(fail ? 1 : 0);
  } catch (e) {
    console.error("FATAL", e);
    await br.close();
    process.exit(1);
  }
})();
