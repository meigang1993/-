// 611 第五轮「再次检查破灭者贝丝妲实际效果」专项实机（真实 publish 浏览器）
// 用户「再次检查破灭者贝丝妲，技能，卡牌，饰品等实际效果有没有其他BUG」。
// 真实 fromIds(hell) 英雄级装配 + BattleSystem.useCard / BattleCards / 真实 DOM 渲染。
// 本轮又查出并修掉 2 处真 BUG（前三轮 20/20、11/11、6/6 与 610 英雄级 10/10 均未覆盖）：
//   ①【暗杀】诅咒只有 _curseDebuff 运行时字段、不进 statuses，头像旁无任何徽章
//     （574【调教】同族）；现补独立「诅」胶囊 + 完整悬停说明 + 专属暗紫蚀光 CSS。
//   ② 【612 撤销】原判「目标仅有 1 张闪抵消 → 深渊之手误追伤」为误判：
//     用户口径「打出手中只有一张闪，也算是失去最后手牌」，触发合理；
//     611 的 skipAfterHandLost 修复已撤销，响应打出牌照常走 afterHandLost。
// 612 用户口径校正：打出手中仅有的一张【闪】也算失去最后手牌，深渊之手
// 触发是设计内效果；611 同轮的 skipAfterHandLost「修复」已撤销，C1 反转留证。
// 并回归：暗影奇袭弃光目标 → 深渊之手联动、逐条幂等、暗属性飘字、时停守卫、
// 混沌之力归属守卫与落位反噬、妈妈镰刀/妈妈母乳/冰哈酒、诅咒差值恢复。
process.env.PLAYWRIGHT_BROWSERS_PATH = process.env.PLAYWRIGHT_BROWSERS_PATH || "/data/workspace/.pw-browsers";
const path = require("path");
const { chromium } = require(require.resolve("playwright", { paths: [__dirname, "/data/workspace/repo"] }));
const HELP = require(path.join(__dirname, "..", "tests", "helpers", "preview-game.js"));
const R = [];
const ck = (n, ok, d) => { R.push([n, !!ok]); console.log(`${ok ? "OK" : "FAIL"} ${n}${d !== undefined ? " — " + JSON.stringify(d).slice(0, 1100) : ""}`); };

(async () => {
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage({ viewport: { width: 1600, height: 1000 } });
  const errors = HELP.collectErrors(page);
  try {
    await HELP.startRegressionBattle(page);
    const A = await page.evaluate(async () => {
      const W = window, st = W.state;
      (st.testEquipment ||= {}).preshi = [];
      const boss = W.DungeonEnemyGroups.fromIds(
        { missionId: "demon_castle", difficultyId: "hell" }, "boss", ["breaker_besta"], st);
      await W.BattleSetup().create(st, "demon_castle", () => {},
        { test: true, enemies: boss, allyIds: ["preshi", "lokar", "manny"] });
      const b = st.battle, en = b.enemies[0], S = W.DemonCastleBestaSkills;
      const K = (n, s, x = {}) => Object.assign({ name: n, suit: s, type: "slash",
        virtual: false, ignoreResponse: true, noIntentCost: true }, x);
      const T = (n, s = "♥") => ({ name: n, suit: s, type: "tactic" });
      const DODGE = () => ({ name: "闪", suit: "♥", type: "response" });
      const logs = () => (st.log || []).map(x => String(x.text || x));
      const hand = n => Array.from({ length: n }, (_, i) =>
        T("手牌" + (i + 1), ["♥", "♦", "♣", "♠", "♥"][i % 5]));
      const reset = (h, intent, allyHand, opts = {}) => {
        b.phase = 4; b.activeUid = en.uid; b.locked = false; b.animQueue = [];
        b.reactionQueue = null; b.counterTrigger = null; b.counterTriggerQueue = [];
        b.played = []; delete b.bestaAbyssDone; b.roundNo = 1;
        b.allies.forEach((u, i) => { u.hp = 90000; u.maxHp = 90000; u.block = 0;
          u.hand = (i === 0 ? allyHand : []).slice(); u.ref = undefined; u.skills = [];
          u.noResponse = false; delete u._curseDebuff; delete u.curseUntilRound;
          u.stats.attack = 40; u.stats.magic = 20; });
        en.hp = 3900; en.intent = intent; en.hand = h.slice();
        en.pileStats = { deck: (opts.deck || []).slice(), discard: [], consumed: [] };
        en.deck = en.pileStats.deck; en.discard = en.pileStats.discard;
        en.usedMotherMilk = false; en.iceHaNoIntent = false;
        delete en.shadowRaidUses; delete en.shadowRaidLimit;
        en.statuses = [];
        st.log = []; W.render?.();
        S.playPhaseStart(st, en);
      };
      const raidCard = () => {
        const s = (en.skills || []).find(x => x.name === "暗影奇袭");
        return { ...s.card, _skill: true, skillName: "暗影奇袭" };
      };
      const canPlay = c => !!W.BattleSystem.canPlay(en, c, b);
      const abyss = () => logs().filter(x => /深渊之手触发/.test(x)).length;
      const o = {};

      // ── C1 612 口径：目标仅 1 张【闪】抵消即失去最后手牌 → 深渊之手触发 ──
      reset([K("黑杀A", "♠")], 1, [DODGE()]);
      W.BattleSystem.useCard(st, en, b.allies[0], raidCard());
      o.C1_singleDodge = { allyHand: b.allies[0].hand.length,
        hp: 90000 - b.allies[0].hp, abyss: abyss(),
        dodge: logs().filter(x => /抵消.*暗影奇袭/.test(x)),
        discard: logs().filter(x => /弃置.*张牌/.test(x)),
        abyssKey: b.bestaAbyssDone || null, uses: en.shadowRaidUses,
        floats: b.animQueue.filter(e => e.type === "float" && e.damageTypes)
          .flatMap(e => e.damageTypes) };
      // 有闪 + 2 张普通牌：抵消后仍有手牌，不触发深渊之手
      reset([K("黑杀A", "♠")], 1, [DODGE(), T("牌1"), T("牌2")]);
      W.BattleSystem.useCard(st, en, b.allies[0], raidCard());
      o.C1_mixed = { allyHand: b.allies[0].hand.length,
        hp: 90000 - b.allies[0].hp, abyss: abyss(),
        dodge: logs().filter(x => /抵消.*暗影奇袭/.test(x)) };

      // ── C2 暗影奇袭弃光 → 深渊之手联动不回归（含暗属性飘字）──
      reset([K("黑杀A", "♠")], 1, [T("牌1"), T("牌2")]);
      b.allies[0].noResponse = true;
      W.BattleSystem.useCard(st, en, b.allies[0], raidCard());
      o.C2_chain = { allyHand: b.allies[0].hand.length,
        hp: 90000 - b.allies[0].hp, abyss: abyss(),
        discard: logs().filter(x => /弃置.*张牌/.test(x)),
        floats: b.animQueue.filter(e => e.type === "float" && e.damageTypes)
          .flatMap(e => e.damageTypes),
        key: b.bestaAbyssDone };

      // ── C3 诅咒徽章：真实 DOM 渲染 + CSS + 与其它状态共存 + 到期消失 ──
      reset([], 1, []);
      S.applyCurse(st, en, b.allies[0], { curseMark: true });
      b.allies[0].statuses.push("感电");
      W.render?.();
      const el = document.querySelector('[data-target="a0"] .status-icons');
      const badge = el?.querySelector?.(".curse-mark");
      let bg = "";
      if (badge) bg = getComputedStyle(badge).backgroundImage
        || getComputedStyle(badge).backgroundColor;
      const withShock = { icon: badge?.textContent || "",
        title: badge?.getAttribute("title") || "",
        shock: !!el.querySelector(".shock"),
        badgeCount: el.querySelectorAll(".curse-mark").length,
        bg, css: /gradient|rgb\(/.test(bg),
        stats: { attack: b.allies[0].stats.attack, magic: b.allies[0].stats.magic } };
      // 差值恢复后徽章消失（真实 resetBeginTurn）
      b.roundNo = 2; W.BattleTurnState.resetBeginTurn(b.allies[0], b, 1);
      W.render?.();
      const after = { badge: !!document.querySelector('[data-target="a0"] .curse-mark'),
        attack: b.allies[0].stats.attack, magic: b.allies[0].stats.magic,
        debuff: !!b.allies[0]._curseDebuff };
      o.C3 = { withShock, after };

      // ── C4 逐条幂等 / 归属守卫 / 时停守卫回归 ──
      reset([], 1, []);
      b.allies.forEach(u => { u.hand = []; });
      ["a0", "a1", "a0", "a1", "a2"].forEach(uid => {
        const u = b.allies.find(x => x.uid === uid);
        W.BattleCards.afterHandLost(b, u);
      });
      const multi = { abyss: abyss(), hps: b.allies.map(u => 90000 - u.hp),
        uids: Object.keys(b.bestaAbyssDone?.uids || {}) };
      reset([], 1, []);
      b.allies[0].hand = Array.from({ length: 14 }, (_, i) => T("友牌" + i));
      W.BattleCards.afterHandLost(b, b.allies[0]);
      const owner = { allyHand: b.allies[0].hand.length,
        log: logs().filter(x => /反噬|混沌之力/.test(x)) };
      reset([], 1, hand(2), { });
      en.statuses = ["时停"];
      const milkCard = () => {
        const s = W.RelicSystem.skillsForNames(en.battleRelics || [])
          .find(x => x.name === "妈妈母乳");
        return { ...(s?.card || {}), _skill: true, _relicSkill: true, skillName: "妈妈母乳" };
      };
      const stopped = { milk: S.handleSkillCard(st, en, en, { motherMilk: true }),
        ice: S.handleSkillCard(st, en, en, { iceHaLiquor: true }),
        canPlayMilk: canPlay(milkCard()), raidReady: S.raidReady(en) };
      o.C4 = { multi, owner, stopped };

      // ── C5 饰品 / 卡牌回归：妈妈镰刀、妈妈母乳、冰哈酒、暗杀 ──
      reset([K("实体杀", "♠", { noIntentCost: false })], 1, hand(2),
        { deck: [T("黑1", "♠"), T("红", "♥")] });
      S.onSlashResolve(st, en, b.allies[0], en.hand[0]);
      const scythe = { hand: en.hand.map(c => c.name),
        deck: en.pileStats.deck.map(c => c.name) };
      reset([], 1, hand(2));
      const milk1 = S.handleSkillCard(st, en, en, { motherMilk: true });
      const milk2 = S.handleSkillCard(st, en, en, { motherMilk: true });
      const milkCards = en.hand.filter(c => c.name === "暗杀");
      const milk = { milk1, milk2, count: milkCards.length,
        voids: milkCards.filter(c => c.void).length,
        free: milkCards.filter(c => c.noIntentCost).length };
      reset([W.CardUtils.cloneEntity("冰哈酒"), K("实体杀", "♠", { noIntentCost: false })],
        1, hand(2));
      W.BattleSystem.useCard(st, en, en, en.hand[0]);
      en.intent = 0;
      const iceFree = W.BattleSystem.canPlay(en, en.hand.find(c => c.name === "实体杀"), b);
      W.BattleSystem.useCard(st, en, b.allies[0], en.hand.find(c => c.name === "实体杀"));
      const ice = { iceHa: !!en.iceHaNoIntent, iceFree,
        intent: en.intent, hp: 90000 - b.allies[0].hp };
      reset([W.CardUtils.cloneEntity("暗杀", { noIntentCost: true })], 1, hand(2));
      W.BattleSystem.useCard(st, en, b.allies[0], en.hand[0]);
      const assassin = { hp: 90000 - b.allies[0].hp,
        curse: !!b.allies[0]._curseDebuff,
        attack: b.allies[0].stats.attack, magic: b.allies[0].stats.magic,
        floats: b.animQueue.filter(e => e.type === "float" && e.damageTypes)
          .flatMap(e => e.damageTypes) };
      b.roundNo = 2; W.BattleTurnState.resetBeginTurn(b.allies[0], b, 1);
      const expired = { attack: b.allies[0].stats.attack,
        magic: b.allies[0].stats.magic, debuff: !!b.allies[0]._curseDebuff };
      o.C5 = { scythe, milk, ice, assassin, expired };

      // ── C6 装配 / 版本戳 ──
      o.C6 = { heroic: W.BattleAIHelpers.heroic(en), hp: en.maxHp,
        attack: en.stats.attack, magic: en.stats.magic,
        relics: (en.battleRelics || []).slice(),
        meta: document.querySelector('meta[name="game-build"]')?.content || "" };
      return o;
    });

    const C = A;
    ck("C1 612 口径：目标仅 1 张【闪】抵消即失去最后手牌，深渊之手 231 暗伤；有闪+2牌不触发",
      C.C1_singleDodge.allyHand === 0 && C.C1_singleDodge.hp === 231
      && C.C1_singleDodge.abyss === 1 && C.C1_singleDodge.dodge.length === 1
      && C.C1_singleDodge.discard.length === 0
      && C.C1_singleDodge.floats.includes("dark")
      && C.C1_singleDodge.abyssKey?.turn === 0
      && Object.keys(C.C1_singleDodge.abyssKey?.uids || {}).join() === "0:a0"
      && C.C1_singleDodge.uses === 1
      && C.C1_mixed.allyHand === 2 && C.C1_mixed.hp === 0
      && C.C1_mixed.abyss === 0 && C.C1_mixed.dodge.length === 1,
      { single: C.C1_singleDodge, mixed: C.C1_mixed });
    ck("C2 暗影奇袭弃光目标 → 深渊之手 231 暗属性联动不回归（暗飘字 / 逐条幂等键）",
      C.C2_chain.allyHand === 0 && C.C2_chain.hp === 231
      && C.C2_chain.abyss === 1 && C.C2_chain.discard.length === 1
      && C.C2_chain.floats.includes("dark")
      && C.C2_chain.key?.turn === 0
      && Object.keys(C.C2_chain.key?.uids || {}).join() === "0:a0", C.C2_chain);
    ck("C3 诅咒徽章：真实 DOM 独立「诅」胶囊 + 完整悬停说明 + 专属 CSS、与感电共存、到期消失",
      C.C3.withShock.icon === "诅"
      && /攻击力和魔力减少50%/.test(C.C3.withShock.title)
      && /持续一轮回合/.test(C.C3.withShock.title)
      && C.C3.withShock.shock === true
      && C.C3.withShock.badgeCount === 1 && C.C3.withShock.css === true
      && C.C3.withShock.stats.attack === 20 && C.C3.withShock.stats.magic === 10
      && C.C3.after.badge === false && C.C3.after.attack === 40
      && C.C3.after.magic === 20 && C.C3.after.debuff === false, C.C3);
    ck("C4 回归：深渊之手交替仅 3 次 / 非贝丝妲 14 张零误弃 / 时停全链禁用",
      C.C4.multi.abyss === 3 && C.C4.multi.hps.join() === "231,231,231"
      && C.C4.multi.uids.length === 3
      && C.C4.owner.allyHand === 14 && C.C4.owner.log.length === 0
      && C.C4.stopped.milk === false && C.C4.stopped.ice === false
      && C.C4.stopped.canPlayMilk === false && C.C4.stopped.raidReady === false, C.C4);
    ck("C5 回归：妈妈镰刀摸黑牌 / 妈妈母乳 2 张虚无免淫气暗杀限一次 / 冰哈酒免淫气出杀 / 暗杀 231 暗伤与差值恢复",
      C.C5.scythe.hand.includes("黑1") && C.C5.scythe.deck.join() === "红"
      && C.C5.milk.milk1 === true && C.C5.milk.milk2 === false
      && C.C5.milk.count === 2 && C.C5.milk.voids === 2 && C.C5.milk.free === 2
      && C.C5.ice.iceHa === true && C.C5.ice.iceFree === true
      && C.C5.ice.intent === 0 && C.C5.ice.hp === 180
      && C.C5.assassin.hp === 231 && C.C5.assassin.curse === true
      && C.C5.assassin.attack === 20 && C.C5.assassin.magic === 10
      && C.C5.assassin.floats.includes("dark")
      && C.C5.expired.attack === 40 && C.C5.expired.magic === 20
      && C.C5.expired.debuff === false, C.C5);
    ck("C6 英雄级装配与版本戳 20260915-684",
      C.C6.heroic === true && C.C6.hp === 3900
      && C.C6.attack === 180 && C.C6.magic === 231
      && C.C6.relics.join() === "妈妈镰刀,妈妈母乳"
      && C.C6.meta === "20260915-684", C.C6);
    ck("E1 全程零相关 JS 错误",
      errors.filter(e => !/favicon|404 \(Not Found\)|net::ERR_FILE_NOT_FOUND/.test(e)).length === 0,
      errors.slice(0, 5));
    console.log(`\n611 第五轮破灭者贝丝妲复查实机  ${R.filter(x => x[1]).length} / ${R.length}`);
    await browser.close();
    process.exit(R.every(x => x[1]) ? 0 : 1);
  } catch (e) {
    console.error("FATAL", e);
    await browser.close();
    process.exit(1);
  }
})();
