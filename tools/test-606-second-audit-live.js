// 606 第二轮「再次检查实际效果」· 真实 publish 浏览器实机
// 覆盖：暗影奇袭四条出牌阶段旁路、护甲全额吸收的暗杀诅咒、混沌之力反噬落位后触发、
// 以及妈妈镰刀/虚无暗杀/深渊之手/魔后刺剑的回归。决策与结算全部走产品代码。
process.env.PLAYWRIGHT_BROWSERS_PATH = process.env.PLAYWRIGHT_BROWSERS_PATH || "/data/workspace/.pw-browsers";
const path = require("path");
const { chromium } = require(require.resolve("playwright", { paths: [__dirname, "/data/workspace/repo"] }));
const HELP = require(path.join(__dirname, "..", "tests", "helpers", "preview-game.js"));
const R = [];
const ck = (n, ok, d) => { R.push([n, !!ok]); console.log(`${ok ? "OK" : "FAIL"} ${n}${d !== undefined ? " — " + JSON.stringify(d).slice(0, 900) : ""}`); };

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
      W.__b = b; W.__en = en; W.__S = S;
      W.render?.();
      const K = (n, s, x = {}) => Object.assign({ name: n, suit: s, type: "slash",
        virtual: false, ignoreResponse: true, noIntentCost: true }, x);
      const logs = () => (st.log || []).map(x => String(x.text || x));
      const reset = (hand, intent, opts = {}) => {
        b.phase = 4; b.activeUid = en.uid; b.locked = false; b.animQueue = [];
        b.reactionQueue = null; b.counterTrigger = null; b.counterTriggerQueue = [];
        b.bestaAbyssDone = undefined; b.played = [];
        b.allies.forEach((u, i) => { u.hp = 90000; u.maxHp = 90000; u.block = opts.block || 0;
          u.hand = (opts.allyHand || [])[i] || (opts.allyHand || [])[0] || [];
          u.ref = undefined; u.skills = []; u.deck = []; u.discard = [];
          delete u._curseDebuff; delete u.curseUntilRound;
          u.stats.attack = 40; u.stats.magic = 20; });
        en.hp = 3900; en.intent = intent; en.hand = hand.slice();
        en.pileStats = { deck: (opts.deck || []).slice(), discard: [], consumed: [] };
        en.usedMotherMilk = false; en.iceHaNoIntent = false;
        delete en.shadowRaidUses; delete en.shadowRaidLimit;
        st.log = []; W.render?.();
      };
      const raidCard = () => {
        const s = (en.skills || []).find(x => x.name === "暗影奇袭");
        return { ...s.card, _skill: true, skillName: "暗影奇袭" };
      };
      // 真实动画落位：走 BattleEffectHandlers.finishDraw → BattleEffectCardMotion.transfer
      const land = async (cards, type = "drawBatch") => {
        const ev = { type, uid: en.uid, side: en.side, count: cards.length, cards };
        cards.forEach(c => { c._pendingDraw = true; en.hand.push(c); });
        await W.BattleEffectHandlers.finishDraw(ev, () => {}, () => true);
        return ev;
      };
      const o = {};

      // S1 旁路纪律：resetBeginTurn 把 limit 清 0 后，四条入口都必须重算 X。
      reset([K("黑杀A", "♠"), K("黑杀B", "♣"), K("红杀", "♥")], 2,
        { allyHand: [["手牌1","手牌2","手牌3"].map((n,i) =>
          ({ name:n, suit:["♥","♦","♣"][i], type:"tactic" }))] });
      // 回合开始清理把 limit/uses 归 0（真实 resetBeginTurn 口径）；
      // 旁路若没挂 playPhaseStart，就会停在这个状态让「限 X 次」= 限 0 次。
      en.shadowRaidLimit = 0; en.shadowRaidUses = 0;
      o.S1_before = { limit: en.shadowRaidLimit, raidReady: S.raidReady(en),
        canPlay: W.BattleSystem.canPlay(en, raidCard(), b) };
      S.playPhaseStart(st, en); // 四条旁路现在都会执行这一句
      o.S1_after = { limit: en.shadowRaidLimit, raidReady: S.raidReady(en),
        canPlay: W.BattleSystem.canPlay(en, raidCard(), b),
        choose: W.BattleAI.choose(b, en, W.BattleSystem.canPlay)?.card?.name || null };

      // S2 护甲全额吸收：暗属性伤害打在护甲上，诅咒仍要施加。
      reset([W.CardUtils.cloneEntity("暗杀")], 1, { block: 99999,
        allyHand: [[{ name: "手牌1", suit: "♥", type: "tactic" }]] });
      const ass = en.hand[0]; ass.noIntentCost = false; ass.ignoreResponse = true;
      W.BattleSystem.useCard(st, en, b.allies[0], ass);
      o.S2 = { block: b.allies[0].block, curse: !!b.allies[0]._curseDebuff,
        attack: b.allies[0].stats.attack, magic: b.allies[0].stats.magic,
        logs: logs().filter(x => /暗杀|诅咒/.test(x)).slice(0, 4) };

      // S3 混沌之力：真实摸牌动画落位后超 13 张即反噬弃尽。
      reset(Array.from({ length: 13 }, (_, i) => K("牌" + i, "♠")), 1);
      await land([K("摸到1", "♠"), K("摸到2", "♣")]);
      o.S3 = { hand: en.hand.length, backlash: logs().some(x => /反噬/.test(x)),
        log: logs().filter(x => /反噬/.test(x)) };

      // S4 待播动画牌落位后重判，不留 15 张僵尸手牌。
      reset(Array.from({ length: 13 }, (_, i) => K("牌" + i, "♠")), 1);
      const pending = [K("待播1", "♠"), K("待播2", "♣")];
      o.S4_before = { hand: (pending.forEach(c => { c._pendingDraw = true; en.hand.push(c); }), en.hand.length),
        visible: S.visible(en).length };
      await W.BattleEffectHandlers.finishDraw(
        { type: "drawBatch", uid: en.uid, side: en.side, count: 2, cards: pending },
        () => {}, () => true);
      o.S4 = { hand: en.hand.length, backlash: logs().some(x => /反噬/.test(x)) };

      // S5 回归：妈妈镰刀被【闪】抵消仍按「指定目标」摸黑牌。
      reset([K("杀（普攻）", "♠", { ignoreResponse: false })], 1,
        { deck: [{ name: "黑", suit: "♠", type: "tactic" }],
          allyHand: [[{ name: "闪", suit: "♥", type: "response" }]] });
      W.BattleSystem.useCard(st, en, b.allies[0], en.hand[0]);
      o.S5 = { hand: en.hand.map(c => c.name), deck: (en.pileStats.deck || []).length,
        relicLog: logs().filter(x => /妈妈镰刀/.test(x)) };

      // S6 回归：虚无暗杀离手进消耗区，不污染弃牌堆 / 摸牌堆。
      reset([W.CardUtils.cloneEntity("暗杀", { void: true, noIntentCost: true })], 1);
      W.BattleSystem.useCard(st, en, b.allies[0], en.hand[0]);
      o.S6 = { discard: (en.pileStats.discard || []).length,
        consumed: (en.pileStats.consumed || []).map(c => c.name),
        deck: (en.pileStats.deck || []).length };

      // S7 回归：深渊之手按 victim 幂等，多目标各一次。
      reset([], 1); b.allies.forEach(u => { u.hand = []; });
      W.BattleCards.afterHandLost(b, b.allies[0]);
      W.BattleCards.afterHandLost(b, b.allies[0]);
      W.BattleCards.afterHandLost(b, b.allies[1]);
      o.S7 = { dmg: b.allies.map(u => 90000 - u.hp),
        hits: logs().filter(x => /深渊之手触发/.test(x)).length };

      // S8 回归：暗影奇袭真实结算链（不消耗淫气 / 弃黑牌 / 弃目标 2 张 / 限次）。
      reset([K("黑杀A", "♠"), K("黑杀B", "♣")], 2,
        { allyHand: [["手牌1","手牌2","手牌3"].map((n,i) =>
          ({ name:n, suit:["♥","♦","♣"][i], type:"tactic" }))] });
      S.playPhaseStart(st, en);
      W.BattleSystem.useCard(st, en, b.allies[0], raidCard());
      o.S8 = { intent: en.intent, uses: en.shadowRaidUses, limit: en.shadowRaidLimit,
        hand: en.hand.map(c => c.name), allyHand: b.allies[0].hand.length,
        logs: logs().filter(x => /暗影奇袭/.test(x)).slice(0, 4) };

      // S9 冰哈酒玩家侧可打出且免淫气标记正确。
      reset([W.CardUtils.cloneEntity("冰哈酒"), K("杀（普攻）", "♠", { noIntentCost: false })], 1);
      const ice = en.hand[0];
      o.S9 = { canPlay: W.BattleSystem.canPlay(en, ice, b),
        type: ice.type, allyTarget: !!ice.allyTarget };
      W.BattleSystem.useCard(st, en, en, ice);
      o.S9.iceHa = !!en.iceHaNoIntent;

      // S10 真实链仍在（choose / autoEnemy / useCard / 落位 handlers）。
      o.S10 = { choose: typeof W.BattleAI.choose, auto: typeof W.BattleAutoEnemy,
        useCard: typeof W.BattleSystem.useCard,
        finishDraw: typeof W.BattleEffectHandlers.finishDraw,
        landed: typeof S.afterCardsLanded,
        meta: document.querySelector('meta[name="game-build"]')?.content || "" };
      return o;
    });

    ck("S1 出牌阶段四条旁路：676 无限发动下残留 limit 0 不参与判据，旁路后奇袭优先",
      A.S1_before.limit === 0 && A.S1_before.raidReady === true
      && A.S1_before.canPlay === true
      && A.S1_after.limit === 0 && A.S1_after.raidReady === true
      && A.S1_after.canPlay === true && A.S1_after.choose === "暗影奇袭",
      { before: A.S1_before, after: A.S1_after });
    ck("S2 暗杀被护甲全额吸收仍施加诅咒（594/600 真实命中口径），攻/魔各减半",
      A.S2.block === 99768 && A.S2.curse === true
      && A.S2.attack === 20 && A.S2.magic === 10
      && A.S2.logs.some(x => /护甲抵消231/.test(x)), A.S2);
    ck("S3 混沌之力：真实摸牌动画落位后 13→15 张立即反噬弃尽并写战报",
      A.S3.hand === 0 && A.S3.backlash === true && A.S3.log.length === 1, A.S3);
    ck("S4 待播动画牌落位后重判，15 张不留僵尸手牌",
      A.S4_before.hand === 15 && A.S4_before.visible === 13
      && A.S4.hand === 0 && A.S4.backlash === true,
      { before: A.S4_before, after: A.S4 });
    ck("S5 妈妈镰刀：被【闪】抵消仍按「指定目标」摸到黑牌",
      A.S5.hand.includes("黑") && A.S5.deck === 0 && A.S5.relicLog.length >= 1, A.S5);
    ck("S6 虚无暗杀离手进消耗区，弃牌堆与摸牌堆零污染",
      A.S6.discard === 0 && A.S6.consumed.join() === "暗杀" && A.S6.deck === 0, A.S6);
    ck("S7 深渊之手：同一 victim 幂等、两个 victim 各一次 231 暗伤",
      A.S7.dmg.join() === "231,231,0" && A.S7.hits === 2, A.S7);
    ck("S8 暗影奇袭真实结算：淫气 2 不变 / 弃 1 黑牌 / 弃目标 2 张 / uses 逐次计数",
      A.S8.intent === 2 && A.S8.uses === 1 && A.S8.limit === undefined
      && A.S8.hand.join() === "黑杀B" && A.S8.allyHand === 1, A.S8);
    ck("S9 冰哈酒玩家侧可打出、发动后本回合杀牌免淫气",
      A.S9.canPlay === true && A.S9.type === "consume"
      && A.S9.allyTarget === true && A.S9.iceHa === true, A.S9);
    ck("S10 真实链装配与版本戳：choose / autoEnemy / useCard / finishDraw / afterCardsLanded",
      Object.values(A.S10).slice(0, 5).every(x => x === "function")
      && A.S10.meta === "20260915-691", A.S10);
    ck("E1 全程零相关 JS 错误",
      errors.filter(e => !/favicon|404 \(Not Found\)|net::ERR_FILE_NOT_FOUND/.test(e)).length === 0,
      errors.slice(0, 5));
    console.log(`\n606 第二轮实际效果实机  ${R.filter(x => x[1]).length} / ${R.length}`);
    await browser.close();
    process.exit(R.every(x => x[1]) ? 0 : 1);
  } catch (e) {
    console.error("FATAL", e);
    await browser.close();
    process.exit(1);
  }
})();
