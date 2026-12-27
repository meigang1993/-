// 606 第三轮「暗影奇袭不消耗淫气」专项实机 · 真实 publish 浏览器
// 用户稿校正：⚔️【暗影奇袭】不消耗淫气（旧称按 312/568 统一），此前描述与结算
// 都错误地写了「需要消耗1点淫气」并实际扣 intent + 触发消耗淫气钩子。
// 验收：文本 / 卡面 / 公告同源；淫气 0 仍可发动；连发 X 次淫气不变且零扣费钩子；
// 省下的淫气仍能正常用于实体杀；限次置灰、四条旁路、零空转、零 JS 错误。
process.env.PLAYWRIGHT_BROWSERS_PATH = process.env.PLAYWRIGHT_BROWSERS_PATH || "/data/workspace/.pw-browsers";
const path = require("path");
const { chromium } = require(require.resolve("playwright", { paths: [__dirname, "/data/workspace/repo"] }));
const HELP = require(path.join(__dirname, "..", "tests", "helpers", "preview-game.js"));
const R = [];
const ck = (n, ok, d) => { R.push([n, !!ok]); console.log(`${ok ? "OK" : "FAIL"} ${n}${d !== undefined ? " — " + JSON.stringify(d).slice(0, 1000) : ""}`); };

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
      W.__b = b; W.__en = en;
      W.render?.();
      const K = (n, s, x = {}) => Object.assign({ name: n, suit: s, type: "slash",
        virtual: false, ignoreResponse: true, noIntentCost: true }, x);
      const logs = () => (st.log || []).map(x => String(x.text || x));
      const reset = (hand, intent, allyHand, opts = {}) => {
        b.phase = 4; b.activeUid = en.uid; b.locked = false; b.animQueue = [];
        b.reactionQueue = null; b.counterTrigger = null; b.counterTriggerQueue = [];
        delete b.bestaAbyssDone;
        b.allies.forEach((u, i) => { u.hp = 90000; u.maxHp = 90000; u.block = 0;
          u.hand = (i === 0 ? allyHand : []).slice(); u.ref = undefined; u.skills = [];
          delete u._curseDebuff; delete u.curseUntilRound; });
        en.hp = 3900; en.intent = intent; en.hand = hand.slice();
        en.pileStats = { deck: [], discard: [], consumed: [] };
        en.usedMotherMilk = false; en.iceHaNoIntent = false;
        delete en.shadowRaidUses; delete en.shadowRaidLimit;
        st.log = []; W.render?.();
        if (!opts.skipPhaseStart) S.playPhaseStart(st, en);
      };
      const raidCard = () => {
        const s = (en.skills || []).find(x => x.name === "暗影奇袭");
        return { ...s.card, _skill: true, skillName: "暗影奇袭" };
      };
      const hand = n => Array.from({ length: n }, (_, i) =>
        ({ name: "手牌" + (i + 1), suit: ["♥", "♦", "♣", "♠", "♥"][i % 5], type: "tactic" }));
      // 打点：真实消耗淫气钩子（结算内部本不该调用）
      const spends = [];
      const origSpend = W.DemonCastleSkills?.afterIntentSpend;
      if (W.DemonCastleSkills) W.DemonCastleSkills.afterIntentSpend = (s, u, n) => spends.push(n);
      const o = {};

      // T1 文本 / 卡面 / 公告同源
      const skillText = (en.skills || []).find(x => x.name === "暗影奇袭")?.text || "";
      const notices = (W.UpdateNoticeRecent || []).flatMap(g => g.items || []);
      const notice = notices.find(t => (t.match(/title: "/g) || []).length === 1) || "";
      const noticeAll = notices.join("\n");
      // 614 描述瘦身：玩家可见文案不写「不消耗淫气」，实现口径由 614 公告条目记录。
      o.T1 = { text: skillText, noIntentCost: raidCard().noIntentCost,
        noticeNoCost: !notice.includes("并消耗1点淫气后弃置"),
        // 691：旧 614 公告条目已删，改为轮次无关地校验当期公告仍记「不消耗淫气」口径。
        noticeFree: /不消耗淫气/.test(noticeAll),
        bundleFree: typeof S.raidReady === "function" };

      // T2 淫气 0：仍可发动，且 intent 不变 / 零扣费钩子
      reset([K("黑杀A", "♠"), K("黑杀B", "♣")], 0, hand(5));
      o.T2_before = { intent: en.intent, limit: en.shadowRaidLimit,
        raidReady: S.raidReady(en), canShadowRaid: S.canShadowRaid(st, en, b.allies[0]),
        canPlay: W.BattleSystem.canPlay(en, raidCard(), b),
        choose: W.BattleAI.choose(b, en, W.BattleSystem.canPlay)?.card?.name || null };
      W.BattleSystem.useCard(st, en, b.allies[0], raidCard());
      o.T2_after = { intent: en.intent, uses: en.shadowRaidUses,
        hand: en.hand.map(c => c.name), allyHand: b.allies[0].hand.length,
        spends: spends.slice(),
        log: logs().filter(x => /暗影奇袭|消耗1点淫气/.test(x)).slice(0, 5) };

      // T3 淫气 2：X=2 连发两次，全程不扣淫气；用尽后置灰、不再抢回、零空转
      reset([K("黑杀A", "♠"), K("黑杀B", "♣"), K("红杀", "♥")], 2, hand(5));
      const intents = [];
      for (let i = 0; i < 2; i++) {
        intents.push(en.intent);
        W.BattleSystem.useCard(st, en, b.allies[0], raidCard());
      }
      intents.push(en.intent);
      o.T3 = { intents, finalIntent: en.intent, uses: en.shadowRaidUses,
        limit: en.shadowRaidLimit, hand: en.hand.map(c => c.name),
        allyHand: b.allies[0].hand.length, spends: spends.slice(),
        canPlayAfter: W.BattleSystem.canPlay(en, raidCard(), b),
        chooseAfter: W.BattleAI.choose(b, en, W.BattleSystem.canPlay)?.card?.name || null,
        costLog: logs().filter(x => /消耗1点淫气/.test(x)),
        essenceLog: logs().filter(x => /精华喷射|恢复1点淫气/.test(x)) };

      // T4 省下的淫气正常用于实体杀（真实 useCard 扣费链）
      reset([K("黑杀A", "♠"), K("实体杀", "♥", { noIntentCost: false, ignoreResponse: false })],
        1, hand(3));
      W.BattleSystem.useCard(st, en, b.allies[0], raidCard());
      const afterRaid = en.intent;
      W.BattleSystem.useCard(st, en, b.allies[0], en.hand.find(c => c.name === "实体杀"));
      o.T4 = { intentAfterRaid: afterRaid, intentAfterSlash: en.intent,
        slashDamage: b.allies[0].hp < 90000,
        spends: spends.slice() };

      // T5 四条旁路挂点 + 版本戳 + 真实链装配
      o.T5 = { meta: document.querySelector('meta[name="game-build"]')?.content || "",
        chain: { choose: typeof W.BattleAI.choose, auto: typeof W.BattleAutoEnemy,
          useCard: typeof W.BattleSystem.useCard, raidReady: typeof S.raidReady,
          playPhaseStart: typeof S.playPhaseStart } };
      if (W.DemonCastleSkills && origSpend) W.DemonCastleSkills.afterIntentSpend = origSpend;
      return o;
    });

    ck("T1 614 口径：描述不写「不消耗淫气 / 可以使用闪抵消」，机制仍 noIntentCost、公告记实现口径",
      !A.T1.text.includes("不消耗淫气") && !A.T1.text.includes("可以使用闪抵消")
      && !A.T1.text.includes("需要消耗1点淫气")
      && A.T1.noIntentCost === true && A.T1.noticeNoCost === true
      && A.T1.noticeFree === true && A.T1.bundleFree === true, A.T1);
    ck("T2 淫气 0 仍可发动：raidReady / canShadowRaid / canPlay / choose 全绿，发动后 intent 仍 0",
      A.T2_before.intent === 0 && A.T2_before.limit === undefined
      && A.T2_before.raidReady === true && A.T2_before.canShadowRaid === true
      && A.T2_before.canPlay === true && A.T2_before.choose === "暗影奇袭"
      && A.T2_after.intent === 0 && A.T2_after.uses === 1
      && A.T2_after.hand.join() === "黑杀B" && A.T2_after.allyHand === 3
      && A.T2_after.spends.length === 0
      && A.T2_after.log.some(x => /不消耗淫气/.test(x)),
      { before: A.T2_before, after: A.T2_after });
    ck("T3 676 口径：黑牌连发两次后耗尽、淫气恒为 2、零 afterIntentSpend / 零消耗战报",
      A.T3.intents.join() === "2,2,2" && A.T3.finalIntent === 2
      && A.T3.uses === 2 && A.T3.limit === undefined
      && A.T3.hand.join() === "红杀" && A.T3.allyHand === 1
      && A.T3.spends.length === 0 && A.T3.costLog.length === 0
      && A.T3.essenceLog.length === 0
      && A.T3.canPlayAfter === false && A.T3.chooseAfter === "妈妈母乳", A.T3);
    ck("T4 省下的淫气正常用于实体杀：技能后仍 1、出杀后扣到 0 且真实造成伤害",
      A.T4.intentAfterRaid === 1 && A.T4.intentAfterSlash === 0
      && A.T4.slashDamage === true && A.T4.spends.length === 1, A.T4);
    ck("T5 真实链装配与版本戳格式有效",
      Object.values(A.T5.chain).every(x => x === "function")
      && /^20260915-\d+$/.test(A.T5.meta), A.T5);
    ck("E1 全程零相关 JS 错误",
      errors.filter(e => !/favicon|404 \(Not Found\)|net::ERR_FILE_NOT_FOUND/.test(e)).length === 0,
      errors.slice(0, 5));
    console.log(`\n606 第三轮不消耗淫气专项实机  ${R.filter(x => x[1]).length} / ${R.length}`);
    await browser.close();
    process.exit(R.every(x => x[1]) ? 0 : 1);
  } catch (e) {
    console.error("FATAL", e);
    await browser.close();
    process.exit(1);
  }
})();
