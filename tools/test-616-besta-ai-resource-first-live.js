// 616 专项实机：破灭者贝丝妲 AI 资源优先 / 次数用尽后通用 AI 接管。
// 真实 publish 浏览器 + BattleAI.choose + BattleAutoEnemy + BattleSystem.useCard
// 完整出牌链（598 同款 hook-commit），不直调 aiMove 宣称实机通过。
process.env.PLAYWRIGHT_BROWSERS_PATH = process.env.PLAYWRIGHT_BROWSERS_PATH || "/data/workspace/.pw-browsers";
const path = require("path");
const { chromium } = require(require.resolve("playwright", { paths: [__dirname] }));
const HELP = require(path.join(__dirname, "..", "tests", "helpers", "preview-game.js"));
const R = [];
const ck = (n, ok, d) => { R.push([n, !!ok]); console.log(`${ok ? "OK" : "FAIL"} ${n}${d !== undefined ? " — " + JSON.stringify(d).slice(0, 900) : ""}`); };
(async () => {
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage({ viewport: { width: 1600, height: 1000 } });
  const errors = HELP.collectErrors(page);
  try {
    await page.goto(`file://${path.join(__dirname, "..", "publish", "index.html")}`);
    await page.locator("#view").waitFor({ state: "visible" });
    await page.locator("[data-start-game]").click();
    await HELP.dismissOpeningStory(page);
    await page.locator(".villa-hall").waitFor({ state: "visible" });
    const O = await page.evaluate(async () => {
      const W = window, st = W.state;
      await Promise.all([W.GameBundles.load("hall"), W.GameBundles.load("battle"),
        W.GameBundles.load("dungeon")]);
      const src = W.DungeonEnemyGroups.fromIds(
        { missionId: "demon_castle", difficultyId: "hell" }, "boss", ["breaker_besta"], st);
      await W.BattleSetup().create(st, "demon_castle", () => {}, { test: true,
        enemies: src, allyIds: ["preshi"] });
      const b = st.battle, en = b.enemies[0];
      const K = (n, s, x = {}) => Object.assign({ name: n, suit: s, type: "slash", virtual: false }, x);
      const setup = (hand, allyHand, uses, intent = 1) => {
        b.phase = 4; b.activeUid = en.uid; b.locked = false; b.animQueue = [];
        b.reactionQueue = null; b.manualDodgeResume = null; b.demonInvasionResume = null;
        b.allies.forEach(u => { u.hp = 90000; u.maxHp = 90000; u.block = 0; u.hand = allyHand.slice(); });
        en.hp = en.maxHp; en.intent = intent; en.hand = hand.slice();
        en.usedMotherMilk = false; en.iceHaNoIntent = false;
        W.DemonCastleBestaSkills.playPhaseStart(st, en);
        en.shadowRaidUses = uses;
        st.log = []; W.render?.();
      };
      const run = () => {
        let nextAnim = 1, steps = 0;
        const inst = W.BattleAutoEnemy({ combat: W.BattleSystem,
          record: (s, t) => W.BattleLog.add(s, t), wait: async () => {},
          waitEffects: async () => {}, isCurrentState: () => true,
          reactionPending: () => !!(b.locked || b.reactionQueue?.length),
          visibleHand: u => u.hand.filter(c => !c._pendingDraw).length,
          isKillCard: W.CardUtils.isKillCard, nextAnim: () => nextAnim++ });
        const plays = [], origPush = b.animQueue.push;
        b.animQueue.push = function (...es) {
          const r = origPush.apply(this, es);
          for (const e of es) if (e.type === "enemyPlay" && e.commit) {
            steps++; plays.push({ card: e.card?.name, target: e.targetUid,
              uses: en.shadowRaidUses, intent: en.intent });
            e.commit();
            const i = this.indexOf(e); if (i >= 0) this.splice(i, 1);
          }
          return r;
        };
        return inst(st, en, null, null).then(() => {
          b.animQueue.push = origPush;
          return { plays, steps, limit: en.shadowRaidLimit, uses: en.shadowRaidUses,
            intent: en.intent, hand: en.hand.map(c => c.name),
            setup: { ...b.bestaRaidSetup }, locked: b.locked,
            logs: (st.log || []).map(x => String(x.text || x)) };
        });
      };
      const out = { info: { ai: en.ai, isBesta: W.DemonCastleBestaSkills.isBesta(en),
        choose: typeof W.BattleAI.choose, auto: typeof W.BattleAutoEnemy,
        useCard: typeof W.BattleSystem.useCard,
        aiMove: typeof W.DemonCastleBestaAI.aiMove } };
      // A 摸牌/整理箱 + 黑牌：先摸牌类铺垫，再奇袭×2，次数用尽后仍出其它牌
      setup([{ name: "摸牌", suit: "♥", type: "tactic", drawCards: 2 },
        { name: "整理箱", suit: "♥", type: "consume", organizeBox: true, targetless: true },
        K("火杀", "♣"), K("雷杀", "♠")],
        [K("杀（普攻）", "♠"), { name: "闪", type: "response", suit: "♥" }], 0);
      out.a = await run();
      // B 次数用尽：手里只有魔王城 4 张主动牌，通用 AI 必须继续出牌
      setup([{ name: "淫肉派对", suit: "♥", type: "tactic", pleasureParty: true, targetless: true },
        { name: "淫斗", suit: "♥", type: "tactic", pleasureDuel: true },
        { name: "整理箱", suit: "♥", type: "consume", organizeBox: true, targetless: true },
        { name: "冰哈酒", suit: "♥", type: "consume", iceHaLiquor: true, targetless: true }],
        [K("杀（普攻）", "♠"), { name: "闪", type: "response", suit: "♥" }], 2);
      out.b = await run();
      // C 整理箱单独存在时不进铺垫：首手直接奇袭
      setup([{ name: "整理箱", suit: "♥", type: "consume", organizeBox: true, targetless: true },
        K("火杀", "♣"), K("雷杀", "♠"), K("红杀", "♥")],
        [K("杀（普攻）", "♠"), { name: "闪", type: "response", suit: "♥" }], 0);
      out.c = await run();
      // D 偷牌类优先 + 598 契约：直调专属 AI 验返回 target 与铺垫计数
      setup([{ name: "窃取", suit: "♥", type: "tactic", stealCard: true },
        K("火杀", "♣"), K("雷杀", "♠")],
        [K("杀（普攻）", "♠"), { name: "闪", type: "response", suit: "♥" }], 0);
      const ctx = { alive: W.BattleAIHelpers.alive, hpPct: W.BattleAIHelpers.hpPct,
        visible: W.BattleAIHelpers.visible, handLimit: W.BattleAIHelpers.handLimit,
        healTarget: W.BattleAIHelpers.healTarget, lowHandAllies: W.BattleAIHelpers.lowHandAllies,
        withHand: W.BattleAIHelpers.withHand, hasDodge: W.BattleAIHelpers.hasDodge,
        keyCount: W.BattleAIHelpers.keyCount, keepValue: W.BattleAIHelpers.keepValue,
        stat: W.BattleAIHelpers.stat, slashScore: W.BattleAIHelpers.slashScore || (() => 0),
        slashTarget: () => null, magicBulletTarget: () => null, borrowPartner: () => null,
        comboPartner: () => null, costCard: () => null, targetByPolicy: W.BattleAIHelpers.targetByPolicy,
        topBy: W.BattleAIHelpers.topBy, hasBasicKill: W.BattleAIHelpers.hasBasicKill,
        hasMagicKill: W.BattleAIHelpers.hasMagicKill, singleKill: W.BattleAIHelpers.singleKill,
        otherAlly: (a, team) => team.find(u => u.uid !== a.uid && u.hp > 0) || null };
      const mv = W.DemonCastleBestaAI.aiMove(st, en, b.enemies, b.allies,
        en.hand, (u, c) => W.BattleSystem.canPlay(u, c, b), ctx);
      out.d = { card: mv?.card?.name, target: mv?.target?.uid, setup: { ...b.bestaRaidSetup } };
      out.e = await run();
      // F 封顶：3 张摸牌类，最多铺垫 2 张后转奇袭
      setup([{ name: "摸牌", suit: "♥", type: "tactic", drawCards: 2 },
        { name: "摸牌2", suit: "♦", type: "tactic", drawCards: 1 },
        { name: "零头小利", suit: "♣", type: "tactic", smallProfit: true },
        K("火杀", "♣"), K("雷杀", "♠")],
        [K("杀（普攻）", "♠"), { name: "闪", type: "response", suit: "♥" }], 0);
      out.f = await run();
      return out;
    });
    const raidCount = r => r.plays.filter(p => p.card === "暗影奇袭").length;
    const afterRaid = r => { const i = r.plays.map(p => p.card).lastIndexOf("暗影奇袭"); return r.plays.slice(i + 1).map(p => p.card); };
    ck("A0 真实领主装配：贝丝妲 + choose/autoEnemy/useCard 完整链在位（通用 AI 本就接入）",
      O.info.ai === "breaker_besta" && O.info.isBesta
      && ["choose", "auto", "useCard", "aiMove"].every(k => O.info[k] === "function"), O.info);
    ck("A1 616 资源优先：首手为摸牌类铺垫，奇袭恰 2 次且都在资源牌之后",
      O.a.plays[0]?.card === "摸牌" && raidCount(O.a) === 2 && O.a.limit === 2
      && O.a.uses === 2 && O.a.plays.findIndex(p => p.card === "暗影奇袭") > 0,
      { plays: O.a.plays.map(p => p.card), limit: O.a.limit, uses: O.a.uses });
    ck("A2 奇袭次数用尽后继续出其它牌（妈妈母乳 / 整理箱等），零 48 次上限零锁定",
      afterRaid(O.a).length >= 1 && O.a.steps < 48 && !O.a.locked
      && O.a.steps === O.a.plays.length,
      { afterRaid: afterRaid(O.a), steps: O.a.steps, locked: O.a.locked });
    ck("A3 次数用尽场景：仅 4 张魔王城主动牌时通用 AI 仍逐张出牌（614 评分链接入）",
      O.b.uses >= 2 && O.b.plays.length >= 3 && O.b.steps < 48
      && O.b.plays.some(p => ["淫肉派对", "淫斗", "整理箱", "冰哈酒"].includes(p.card)),
      { plays: O.b.plays.map(p => p.card), steps: O.b.steps });
    ck("A4 整理箱（弃尽手牌）不进铺垫：有黑牌时首手直接奇袭",
      O.c.plays[0]?.card === "暗影奇袭" && raidCount(O.c) === 2,
      O.c.plays.map(p => p.card));
    ck("A5 偷牌类优先且返回合法 target（598 契约），铺垫计数随真实出牌递增",
      O.d.card === "窃取" && !!O.d.target && O.d.setup.count === 1
      && O.e.plays[0]?.card === "窃取" && raidCount(O.e) >= 1,
      { d: O.d, ePlays: O.e.plays.map(p => p.card) });
    ck("A6 每回合铺垫封顶 2 张：3 张摸牌类不把奇袭拖到上限，setup.count<=2",
      O.f.setup.count <= 2 && raidCount(O.f) >= 1 && O.f.steps < 48,
      { plays: O.f.plays.map(p => p.card), setup: O.f.setup, steps: O.f.steps });
    ck("E1 全程零相关 JS 错误、出牌链所有 move 均带合法 target",
      errors.filter(e => !/favicon|ERR_FILE_NOT_FOUND/.test(e)).length === 0
      && [O.a, O.b, O.c, O.e, O.f].every(r => r.plays.every(p => !!p.target)),
      errors.slice(0, 3));
    console.log(`\n616 贝丝妲 AI 资源优先专项实机  ${R.filter(x => x[1]).length} / ${R.length}`);
  } finally { await browser.close(); }
  process.exit(R.every(x => x[1]) ? 0 : 1);
})().catch(e => { console.error("FATAL", e); process.exit(1); });
