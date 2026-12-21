// 610 英雄级破灭者贝丝妲 · 技能与饰品专项实机（真实 publish 浏览器）
// 用户「再次检查…实际效果有没有其他BUG，然后实机测试英雄级破灭者贝丝妲，技能和饰品」。
// 口径：真实 fromIds(hell) 英雄级装配 + BattleAI.choose + BattleAutoEnemy 自动出牌循环
// + BattleSystem.useCard / BattleCards / BattleEffectHandlers 真实结算与动画落位链。
// 覆盖三技能（混沌之力 / 暗影奇袭 / 深渊之手）、两饰品（妈妈镰刀 / 妈妈母乳）、
// 两张掉落牌（暗杀 / 冰哈酒），以及本轮查出的三处真 BUG 的修复回归：
//   ① 反噬按归属方守卫，非贝丝妲单位 14/15 张不得被误弃；
//   ② 深渊之手按「回合 + victim」逐条幂等，多 victim 交替不得重复追伤；
//   ③ 妈妈母乳 / 冰哈酒时停守卫覆盖专用结算直调入口（400 复查五）。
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
      W.__b = b; W.__en = en; W.__S = S; W.render?.();
      const K = (n, s, x = {}) => Object.assign({ name: n, suit: s, type: "slash",
        virtual: false, ignoreResponse: true, noIntentCost: true }, x);
      const T = (n, s = "♥") => ({ name: n, suit: s, type: "tactic" });
      const logs = () => (st.log || []).map(x => String(x.text || x));
      const hand = n => Array.from({ length: n }, (_, i) =>
        T("手牌" + (i + 1), ["♥", "♦", "♣", "♠", "♥"][i % 5]));
      const reset = (h, intent, allyHand, opts = {}) => {
        b.phase = 4; b.activeUid = en.uid; b.locked = false; b.animQueue = [];
        b.reactionQueue = null; b.counterTrigger = null; b.counterTriggerQueue = [];
        b.played = []; delete b.bestaAbyssDone; b.roundNo = 1;
        b.allies.forEach((u, i) => { u.hp = 90000; u.maxHp = 90000; u.block = 0;
          u.hand = (i === 0 ? allyHand : []).slice(); u.ref = undefined; u.skills = [];
          delete u._curseDebuff; delete u.curseUntilRound;
          u.stats.attack = 40; u.stats.magic = 20; });
        en.hp = 3900; en.intent = intent; en.hand = h.slice();
        en.pileStats = { deck: (opts.deck || []).slice(), discard: [], consumed: [] };
        en.deck = en.pileStats.deck; en.discard = en.pileStats.discard;
        en.usedMotherMilk = false; en.iceHaNoIntent = false;
        delete en.shadowRaidUses; delete en.shadowRaidLimit;
        en.statuses = opts.stopped ? ["时停"] : [];
        st.log = []; W.render?.();
        if (!opts.skipPhaseStart) S.playPhaseStart(st, en);
      };
      const raidCard = () => {
        const s = (en.skills || []).find(x => x.name === "暗影奇袭");
        return { ...s.card, _skill: true, skillName: "暗影奇袭" };
      };
      const milkCard = () => {
        const s = W.RelicSystem.skillsForNames(en.battleRelics || [])
          .find(x => x.name === "妈妈母乳");
        return { ...(s?.card || {}), _skill: true, _relicSkill: true, skillName: "妈妈母乳" };
      };
      const canPlay = c => !!W.BattleSystem.canPlay(en, c, b);
      // 真实自动出牌循环（不直调 aiMove）
      const runAuto = async () => {
        let nextAnim = 1, steps = 0;
        const inst = W.BattleAutoEnemy({ combat: W.BattleSystem,
          record: (s, t) => W.BattleLog.add(s, t), wait: async () => {},
          waitEffects: async () => {}, isCurrentState: () => true,
          reactionPending: () => !!(b.locked || b.reactionQueue?.length || b.counterTrigger),
          visibleHand: u => u.hand.filter(c => !c._pendingDraw).length,
          isKillCard: W.CardUtils.isKillCard, nextAnim: () => nextAnim++ });
        const plays = [], floats = [], origPush = b.animQueue.push;
        b.animQueue.push = function (...es) {
          const r = origPush.apply(this, es);
          for (const e of es) if (e.type === "float" && e.damageTypes) floats.push(e.damageTypes);
          for (const e of es) if (e.type === "enemyPlay" && e.commit) {
            steps++; plays.push({ card: e.card?.name, intentBefore: en.intent });
            e.commit(); plays[plays.length - 1].intentAfter = en.intent;
            const i = this.indexOf(e); if (i >= 0) this.splice(i, 1);
          }
          for (const e of es) if (e.type === "gainCards") {
            (e.cards || []).forEach(c => { delete c._pendingDraw; });
            const i = this.indexOf(e); if (i >= 0) this.splice(i, 1);
          }
          return r;
        };
        await inst(st, en, null, null);
        b.animQueue.push = origPush;
        return { plays, steps, finalIntent: en.intent, hand: en.hand.map(c => c.name),
          uses: en.shadowRaidUses || 0, limit: en.shadowRaidLimit ?? null,
          milk: !!en.usedMotherMilk, iceHa: !!en.iceHaNoIntent,
          allyHand: b.allies.map(u => u.hand.length), hps: b.allies.map(u => u.hp),
          curses: b.allies.map(u => !!u._curseDebuff),
          attackStats: b.allies.map(u => u.stats.attack),
          deck: (en.pileStats.deck || []).map(c => c.name),
          logs: logs().slice(0, 90), floats, locked: b.locked };
      };
      const o = {};

      // ── H1 英雄级装配 ──
      o.H1 = { heroic: W.BattleAIHelpers.heroic(en), hp: en.maxHp,
        stats: { attack: en.stats.attack, magic: en.stats.magic, speed: en.stats.speed },
        relics: (en.battleRelics || []).slice(), skills: (en.skills || []).map(s => s.name),
        relicSkills: W.RelicSystem.skillsForNames(en.battleRelics || []).map(s => s.name),
        bgm: b.battleBgm, art: en.art,
        chain: { choose: typeof W.BattleAI.choose, auto: typeof W.BattleAutoEnemy,
          useCard: typeof W.BattleSystem.useCard, raidReady: typeof S.raidReady,
          landed: typeof S.afterCardsLanded, ai: typeof W.DemonCastleBestaAI.aiMove },
        meta: document.querySelector('meta[name="game-build"]')?.content || "" };

      // ── H2 英雄级真实自动出牌：暗影奇袭×2 → 妈妈母乳 → 虚无暗杀×2 → 实体杀 ──
      reset([K("黑杀A", "♠"), K("黑杀B", "♣"), K("实体杀", "♥", { noIntentCost: false })],
        1, hand(5), { deck: [T("黑", "♠"), T("红", "♥")] });
      o.H2 = await runAuto();

      // ── H3 混沌之力：豁免 + 归属守卫 + 反噬落位链 ──
      reset(Array.from({ length: 6 }, (_, i) => K("牌" + i, "♠")), 1, hand(1));
      o.H3_exempt = { count: W.GuestCharacterSkills.visibleHandCount(en),
        per: en.hand.map(c => W.GuestCharacterSkills.countsForLimit(en, c)),
        allyCount: W.GuestCharacterSkills.visibleHandCount(b.allies[0]) };
      // 非贝丝妲单位 14 张（离手 / 落位两条路径）不得误弃
      reset([], 1, []);
      b.allies[0].hand = Array.from({ length: 14 }, (_, i) => T("友牌" + i));
      W.BattleCards.afterHandLost(b, b.allies[0]);
      const allyLost = { hand: b.allies[0].hand.length,
        log: logs().filter(x => /反噬|混沌之力/.test(x)) };
      reset([], 1, []);
      b.allies[0].hand = Array.from({ length: 13 }, (_, i) => T("友牌" + i));
      const ev = { type: "drawBatch", uid: b.allies[0].uid, side: "ally", count: 2,
        cards: [T("摸1"), T("摸2")] };
      ev.cards.forEach(c => { c._pendingDraw = true; b.allies[0].hand.push(c); });
      await W.BattleEffectHandlers.finishDraw(ev, () => {}, () => true);
      const allyLanded = { hand: b.allies[0].hand.length,
        log: logs().filter(x => /反噬|混沌之力/.test(x)) };
      // 贝丝妲自己：真实落位 13→15 反噬弃尽；时停时 14 张不反噬
      reset(Array.from({ length: 13 }, (_, i) => K("牌" + i, "♠")), 1, hand(1));
      const ev2 = { type: "drawBatch", uid: en.uid, side: "enemy", count: 2,
        cards: [K("摸1", "♠"), K("摸2", "♣")] };
      ev2.cards.forEach(c => { c._pendingDraw = true; en.hand.push(c); });
      await W.BattleEffectHandlers.finishDraw(ev2, () => {}, () => true);
      const bestaLanded = { hand: en.hand.length,
        log: logs().filter(x => /反噬/.test(x)) };
      reset(Array.from({ length: 14 }, (_, i) => K("牌" + i, "♠")), 1, hand(1), { stopped: true });
      W.BattleCards.afterHandLost(b, en);
      const bestaStopped = { hand: en.hand.length,
        log: logs().filter(x => /反噬/.test(x)) };
      o.H3 = { exempt: o.H3_exempt, allyLost, allyLanded, bestaLanded, bestaStopped };

      // ── H4 深渊之手：多 victim 交替逐条幂等 + 暗属性飘字 ──
      reset([], 1, []);
      b.allies.forEach(u => { u.hand = []; });
      const seq = [];
      ["a0", "a1", "a0", "a1", "a2"].forEach(uid => {
        const u = b.allies.find(x => x.uid === uid);
        W.BattleCards.afterHandLost(b, u);
        seq.push({ uid, hp: 90000 - u.hp });
      });
      o.H4 = { seq, hits: logs().filter(x => /深渊之手触发/.test(x)).length,
        hps: b.allies.map(u => 90000 - u.hp), key: b.bestaAbyssDone };

      // ── H5 妈妈镰刀：摸黑牌 + 三种边界 ──
      reset([K("杀", "♠")], 1, hand(2), { deck: [T("黑", "♠"), T("红", "♥")] });
      S.onSlashResolve(st, en, b.allies[0], en.hand[0]);
      const draw = { hand: en.hand.map(c => c.name), deck: en.pileStats.deck.map(c => c.name),
        log: logs().filter(x => /妈妈镰刀/.test(x)).length };
      reset([K("杀", "♠")], 1, hand(2), { deck: [] });
      S.onSlashResolve(st, en, b.allies[0], en.hand[0]);
      const empty = en.hand.length;
      reset([K("杀", "♠")], 1, hand(2), { deck: [T("红", "♥")] });
      S.onSlashResolve(st, en, b.allies[0], en.hand[0]);
      const noBlack = { hand: en.hand.length, deck: en.pileStats.deck.length };
      reset([K("杀", "♠")], 1, hand(2), { deck: [T("黑", "♠")] });
      S.onSlashResolve(st, en, en, en.hand[0]); // 友方目标
      const friendly = { hand: en.hand.length, deck: en.pileStats.deck.length };
      o.H5 = { draw, empty, noBlack, friendly };

      // ── H6 妈妈母乳：2 张虚无暗杀 / 限一次 / 时停守卫 ──
      reset([], 1, hand(2));
      const milk1 = S.handleSkillCard(st, en, en, { motherMilk: true });
      const milk2 = S.handleSkillCard(st, en, en, { motherMilk: true });
      const cards = en.hand.filter(c => c.name === "暗杀");
      o.H6_milk = { milk1, milk2, count: cards.length,
        voids: cards.filter(c => c.void).length,
        free: cards.filter(c => c.noIntentCost).length,
        gains: b.animQueue.filter(e => e.type === "gainCards").length };
      reset([], 1, hand(2), { stopped: true });
      o.H6_stopped = { milk: S.handleSkillCard(st, en, en, { motherMilk: true }),
        ice: S.handleSkillCard(st, en, en, { iceHaLiquor: true }),
        assassins: en.hand.filter(c => c.name === "暗杀").length,
        iceHa: !!en.iceHaNoIntent, milkUsed: !!en.usedMotherMilk,
        canPlayMilk: canPlay(milkCard()),
        choose: W.BattleAI.choose(b, en, W.BattleSystem.canPlay)?.card?.name || null,
        raidReady: S.raidReady(en) };

      // ── H7 暗杀：魔力值暗伤 + 诅咒减半 + 一轮后差值恢复 + 护甲吸收仍施加 ──
      reset([W.CardUtils.cloneEntity("暗杀", { noIntentCost: true })], 1, hand(2));
      W.BattleSystem.useCard(st, en, b.allies[0], en.hand[0]);
      const hit = { hp: 90000 - b.allies[0].hp, curse: !!b.allies[0]._curseDebuff,
        attack: b.allies[0].stats.attack, magic: b.allies[0].stats.magic,
        floats: b.animQueue.filter(e => e.type === "float" && e.damageTypes)
          .flatMap(e => e.damageTypes) };
      b.roundNo = 2; W.BattleTurnState.resetBeginTurn(b.allies[0], b, 1);
      const expired = { attack: b.allies[0].stats.attack, magic: b.allies[0].stats.magic,
        debuff: !!b.allies[0]._curseDebuff };
      reset([W.CardUtils.cloneEntity("暗杀", { noIntentCost: true })], 1, hand(2));
      b.allies[0].block = 99999;
      W.BattleSystem.useCard(st, en, b.allies[0], en.hand[0]);
      const absorbed = { hp: 90000 - b.allies[0].hp, curse: !!b.allies[0]._curseDebuff,
        block: b.allies[0].block };
      o.H7 = { hit, expired, absorbed };

      // ── H8 冰哈酒：本回合杀牌免淫气 + 真实扣费对照 ──
      reset([W.CardUtils.cloneEntity("冰哈酒"), K("实体杀", "♠", { noIntentCost: false })],
        1, hand(2));
      const iceCard = en.hand[0], slash = en.hand.find(c => c.name === "实体杀");
      const iceCan = canPlay(iceCard);
      // 真实 useCard 发动冰哈酒（不是直调专用结算）。
      W.BattleSystem.useCard(st, en, en, iceCard);
      // 淫气清零后实体杀仍可打出，才是 hasNoIntentCost 同源判据真实生效。
      en.intent = 0;
      const afterIce = { iceHa: !!en.iceHaNoIntent,
        canPlayFree: canPlay(slash),
        canPlayFreeWithZeroIntent: canPlay(slash) };
      W.BattleSystem.useCard(st, en, b.allies[0], slash);
      o.H8 = { iceCan, type: iceCard.type, allyTarget: !!iceCard.allyTarget,
        afterIce, intentAfterFreeSlash: en.intent, hp: 90000 - b.allies[0].hp,
        log: logs().filter(x => /冰哈酒/.test(x)) };

      // ── H9 暗影奇袭：不消耗淫气 / X 次 / 闪抵消 / 边界置灰 ──
      reset([K("黑杀A", "♠"), K("黑杀B", "♣")], 0, hand(5));
      const zero = { intent: en.intent, limit: en.shadowRaidLimit,
        ready: S.raidReady(en), canPlay: canPlay(raidCard()),
        choose: W.BattleAI.choose(b, en, W.BattleSystem.canPlay)?.card?.name || null };
      W.BattleSystem.useCard(st, en, b.allies[0], raidCard());
      const zeroAfter = { intent: en.intent, uses: en.shadowRaidUses,
        hand: en.hand.map(c => c.name), allyHand: b.allies[0].hand.length };
      reset([K("黑杀A", "♠")], 1,
        [T("手牌1", "♥"), T("手牌2", "♦"), { name: "闪", suit: "♥", type: "response" }]);
      W.BattleSystem.useCard(st, en, b.allies[0], raidCard());
      const dodged = { allyHand: b.allies[0].hand.length, intent: en.intent,
        uses: en.shadowRaidUses,
        log: logs().filter(x => /抵消/.test(x)) };
      reset([T("红牌", "♥")], 1, hand(3));
      const grey = { limit: en.shadowRaidLimit, ready: S.raidReady(en),
        canPlay: canPlay(raidCard()), choose: W.BattleAI.choose(b, en, W.BattleSystem.canPlay)?.card?.name || null };
      o.H9 = { zero, zeroAfter, dodged, grey };
      return o;
    });

    const H = A;
    ck("H1 英雄级装配：3900/180/231/210、双饰品、专属 BGM/立绘、真实链与版本戳 20260915-645",
      H.H1.heroic === true && H.H1.hp === 3900
      && H.H1.stats.attack === 180 && H.H1.stats.magic === 231 && H.H1.stats.speed === 210
      && H.H1.relics.join() === "妈妈镰刀,妈妈母乳"
      && H.H1.relicSkills.includes("妈妈母乳")
      && H.H1.skills.slice(0, 3).join() === "混沌之力,暗影奇袭,深渊之手"
      && H.H1.bgm === "./assets/new-bgm/breaker-besta.b79ed5e5.ogg"
      && H.H1.art === "./assets/demon-castle-enemies/breaker-besta.52e6f816.webp"
      && Object.values(H.H1.chain).every(x => x === "function")
      && H.H1.meta === "20260915-645", H.H1);
    ck("H2 英雄级真实自动出牌：X=2 暗影奇袭连发不扣淫气 → 妈妈母乳 → 2 张虚无暗杀 → 实体杀，零空转",
      H.H2.plays.filter(p => p.card === "暗影奇袭").length === 2
      && H.H2.plays.some(p => p.card === "妈妈母乳")
      && H.H2.plays.filter(p => p.card === "暗杀").length === 2
      && H.H2.plays.some(p => p.card === "实体杀")
      && H.H2.plays.slice(0, 2).every(p => p.intentBefore === 1 && p.intentAfter === 1)
      && H.H2.finalIntent === 0 && H.H2.uses === 2 && H.H2.limit === 2
      && H.H2.milk === true && H.H2.curses.some(Boolean)
      && H.H2.hps.some(h => h < 90000) && H.H2.deck.join() === "红"
      && H.H2.steps < 48 && !H.H2.locked
      && H.H2.floats.some(f => f.includes("dark")),
      { plays: H.H2.plays, intent: H.H2.finalIntent, uses: H.H2.uses,
        limit: H.H2.limit, milk: H.H2.milk, curses: H.H2.curses, hps: H.H2.hps,
        allyHand: H.H2.allyHand, locked: H.H2.locked,
        deck: H.H2.deck, steps: H.H2.steps, floats: H.H2.floats.slice(0, 6) });
    ck("H3 混沌之力：6 张全豁免；非贝丝妲单位 14/15 张零误弃零错战报；本人落位反噬、时停不反噬",
      H.H3.exempt.count === 0 && H.H3.exempt.per.every(x => x === false)
      && H.H3.allyLost.hand === 14 && H.H3.allyLost.log.length === 0
      && H.H3.allyLanded.hand === 15 && H.H3.allyLanded.log.length === 0
      && H.H3.bestaLanded.hand === 0 && H.H3.bestaLanded.log.length === 1
      && H.H3.bestaStopped.hand === 14 && H.H3.bestaStopped.log.length === 0, H.H3);
    ck("H4 深渊之手：a0→a1→a0→a1→a2 交替仅 3 次追伤、每 victim 各 231 暗伤（逐条幂等）",
      H.H4.hits === 3 && H.H4.hps.join() === "231,231,231"
      && H.H4.seq.every(x => x.hp === 231)
      && H.H4.key && H.H4.key.turn === 0
      && Object.keys(H.H4.key.uids).length === 3, H.H4);
    ck("H5 妈妈镰刀：从摸牌堆摸 1 张黑牌；空堆 / 无黑牌 / 友方目标三种边界均不摸牌",
      H.H5.draw.hand.includes("黑") && H.H5.draw.deck.join() === "红"
      && H.H5.draw.log >= 1 && H.H5.empty === 1
      && H.H5.noBlack.hand === 1 && H.H5.noBlack.deck === 1
      && H.H5.friendly.hand === 1 && H.H5.friendly.deck === 1, H.H5);
    ck("H6 妈妈母乳：2 张虚无免淫气暗杀 / 限一次 / 一条整批 gainCards；时停时专用结算与 AI 全禁用",
      H.H6_milk.milk1 === true && H.H6_milk.milk2 === false
      && H.H6_milk.count === 2 && H.H6_milk.voids === 2
      && H.H6_milk.free === 2 && H.H6_milk.gains >= 1
      && H.H6_stopped.milk === false && H.H6_stopped.ice === false
      && H.H6_stopped.assassins === 0 && H.H6_stopped.iceHa === false
      && H.H6_stopped.milkUsed === false && H.H6_stopped.canPlayMilk === false
      && H.H6_stopped.choose === null && H.H6_stopped.raidReady === false,
      { milk: H.H6_milk, stopped: H.H6_stopped });
    ck("H7 暗杀：231 魔力值暗伤 + 诅咒攻魔减半、下轮差值恢复；护甲全额吸收仍施加诅咒",
      H.H7.hit.hp === 231 && H.H7.hit.curse === true
      && H.H7.hit.attack === 20 && H.H7.hit.magic === 10
      && H.H7.hit.floats.includes("dark")
      && H.H7.expired.attack === 40 && H.H7.expired.magic === 20
      && H.H7.expired.debuff === false
      && H.H7.absorbed.hp === 0 && H.H7.absorbed.curse === true
      && H.H7.absorbed.block < 99999, H.H7);
    ck("H8 冰哈酒：玩家侧可打出，发动后本回合杀牌免淫气且真实造成伤害、intent 不扣",
      H.H8.iceCan === true && H.H8.type === "consume" && H.H8.allyTarget === true
      && H.H8.afterIce.iceHa === true
      && H.H8.afterIce.canPlayFree === true
      && H.H8.afterIce.canPlayFreeWithZeroIntent === true
      && H.H8.intentAfterFreeSlash === 0 && H.H8.hp > 0
      && H.H8.log.some(x => /本回合使用【杀】牌不再消耗淫气/.test(x)), H.H8);
    ck("H9 暗影奇袭：淫气 0 仍可发动且恒 0；闪抵消不弃目标其它牌；无黑牌时全链置灰",
      H.H9.zero.intent === 0 && H.H9.zero.limit === 2
      && H.H9.zero.ready === true && H.H9.zero.canPlay === true
      && H.H9.zero.choose === "暗影奇袭"
      && H.H9.zeroAfter.intent === 0 && H.H9.zeroAfter.uses === 1
      && H.H9.zeroAfter.hand.join() === "黑杀B" && H.H9.zeroAfter.allyHand === 3
      && H.H9.dodged.allyHand === 2 && H.H9.dodged.intent === 1
      && H.H9.dodged.uses === 1 && H.H9.dodged.log.length >= 1
      && H.H9.grey.limit === 0 && H.H9.grey.ready === false
      && H.H9.grey.canPlay === false && H.H9.grey.choose !== "暗影奇袭", H.H9);
    ck("E1 全程零相关 JS 错误",
      errors.filter(e => !/favicon|404 \(Not Found\)|net::ERR_FILE_NOT_FOUND/.test(e)).length === 0,
      errors.slice(0, 5));
    console.log(`\n610 英雄级破灭者贝丝妲技能与饰品实机  ${R.filter(x => x[1]).length} / ${R.length}`);
    await browser.close();
    process.exit(R.every(x => x[1]) ? 0 : 1);
  } catch (e) {
    console.error("FATAL", e);
    await browser.close();
    process.exit(1);
  }
})();
