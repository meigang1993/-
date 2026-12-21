// 617 专项实机：冰哈酒效果复查（用户「检查冰哈酒效果有没有BUG」）。
// 真实 publish 浏览器 + BattleSystem.useCard / canPlay / BattleAutoEnemy 完整链，
// 不直调专用结算宣称实机通过；结论为「无真 BUG、无产品代码改动」时同样纳入常规门禁。
process.env.PLAYWRIGHT_BROWSERS_PATH = process.env.PLAYWRIGHT_BROWSERS_PATH || "/data/workspace/.pw-browsers";
const path = require("path");
const { chromium } = require(require.resolve("playwright", { paths: [__dirname] }));
const HELP = require(path.join(__dirname, "..", "tests", "helpers", "preview-game.js"));
const R = [];
const ck = (n, ok, d) => { R.push([n, !!ok]); console.log(`${ok ? "OK" : "FAIL"} ${n}${d !== undefined ? " — " + JSON.stringify(d).slice(0, 1100) : ""}`); };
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
      const setup = (hand, intent = 0, allyHand = null) => {
        b.phase = 4; b.activeUid = en.uid; b.locked = false; b.animQueue = [];
        b.reactionQueue = null; b.manualDodgeResume = null; b.demonInvasionResume = null;
        b.allies.forEach(u => { u.hp = 90000; u.maxHp = 90000; u.block = 0;
          u.hand = (allyHand || [K("杀（普攻）", "♠"), { name: "闪", type: "response", suit: "♥" }]).slice(); });
        en.hp = en.maxHp; en.intent = intent; en.hand = hand.slice();
        en.usedMotherMilk = false; en.iceHaNoIntent = false;
        W.DemonCastleBestaSkills.playPhaseStart(st, en);
        st.log = []; W.render?.();
      };
      const logs = () => (st.log || []).map(x => String(x.text || x));
      const ICE = () => W.CardUtils.cloneEntity("冰哈酒");
      const out = {};
      // A0 卡面与装配
      const def = W.GameDataCards.cardCodex.find(c => c.name === "冰哈酒");
      out.A0 = { has: !!def, type: def?.type, iceHaLiquor: !!def?.iceHaLiquor,
        targetless: !!def?.targetless, allyTarget: !!def?.allyTarget, price: def?.price,
        text: def?.text, art: W.CardArt.url("冰哈酒"),
        suits: W.GameDataCards.eliteCards.filter(c => c.name === "冰哈酒").map(c => c.suit) };
      // A1 发动链（淫气 0 也可打出）
      setup([ICE(), K("杀（普攻）", "♠")], 0);
      const ice = en.hand[0];
      out.A1 = { canIce: W.BattleSystem.canPlay(en, ice, b), type: ice.type,
        allyTarget: !!ice.allyTarget, targetless: !!ice.targetless,
        intentBefore: en.intent };
      W.BattleSystem.useCard(st, en, en, ice);
      out.A1.iceHa = !!en.iceHaNoIntent;
      out.A1.intent = en.intent;
      out.A1.inHand = en.hand.includes(ice);
      out.A1.logs = logs().filter(x => /冰哈酒|淫气/.test(x));
      const piles = en.pileStats || {};
      out.A1.consumed = (piles.consumed || []).some(c => c.name === "冰哈酒");
      // A2 全库实体杀牌矩阵：淫气 0 + 冰哈酒 → 可打出 / 恒不扣淫气
      const names = W.GameDataCards.cardCodex.filter(c => c.type === "slash").map(c => c.name);
      const rows = [];
      for (const n of names) {
        setup([ICE(), W.CardUtils.cloneEntity(n)], 0);
        W.BattleSystem.useCard(st, en, en, en.hand[0]);
        const slash = en.hand.find(c => c.name === n);
        const cp = W.BattleSystem.canPlay(en, slash, b);
        W.BattleSystem.useCard(st, en, b.allies[0], slash);
        rows.push({ n, cp, intent: en.intent,
          noCost: logs().some(x => /不消耗淫气/.test(x)),
          iceHa: !!en.iceHaNoIntent, locked: b.locked });
      }
      out.A2 = rows;
      // A3 三条扣费路径：大乱杀（专用）/ 粘液（非杀牌）/ 普通杀对照
      setup([ICE(), W.CardUtils.cloneEntity("大乱杀")], 0);
      W.BattleSystem.useCard(st, en, en, en.hand[0]);
      const rp = en.hand.find(c => c.name === "大乱杀");
      const c1 = { can: W.BattleSystem.canPlay(en, rp, b), intentBefore: en.intent };
      W.BattleSystem.useCard(st, en, b.allies[0], rp);
      c1.intent = en.intent;
      c1.logs = logs().filter(x => /不消耗淫气|大乱杀/.test(x)).slice(0, 4);
      out.A3 = { rampage: c1 };
      const slime = { name: "粘液", type: "consume", slime: true, suit: "♥" };
      setup([ICE(), slime], 1);
      W.BattleSystem.useCard(st, en, en, en.hand[0]);
      W.BattleSystem.useCard(st, en, en, en.hand.find(c => c.slime));
      out.A3.slime = { intent: en.intent,
        logs: logs().filter(x => /消耗1点淫气使用粘液/.test(x)) };
      setup([ICE(), K("杀（普攻）", "♠")], 1);
      W.BattleSystem.useCard(st, en, en, en.hand[0]);
      W.BattleSystem.useCard(st, en, b.allies[0], en.hand.find(c => c.name === "杀（普攻）"));
      out.A3.slash = { intent: en.intent,
        noCost: logs().some(x => /杀（普攻）不消耗淫气/.test(x)) };
      // A4 本回合边界 / 重复发动 / 时停守卫
      setup([ICE(), K("杀（普攻）", "♠")], 0);
      W.BattleSystem.useCard(st, en, en, en.hand[0]);
      const before = { iceHa: !!en.iceHaNoIntent,
        can: W.BattleSystem.canPlay(en, en.hand[0], b) };
      W.BattleTurnState.resetBeginTurn(en, b, 0);
      const after = { iceHa: !!en.iceHaNoIntent,
        can: W.BattleSystem.canPlay(en, en.hand[0], b) };
      setup([ICE(), ICE(), K("杀（普攻）", "♠")], 0);
      W.BattleSystem.useCard(st, en, en, en.hand[0]);
      W.BattleSystem.useCard(st, en, en, en.hand[0]);
      W.BattleSystem.useCard(st, en, b.allies[0], en.hand.find(c => c.name === "杀（普攻）"));
      const twice = { iceHa: !!en.iceHaNoIntent, intent: en.intent,
        noCost: logs().filter(x => /不消耗淫气/.test(x)) };
      setup([ICE()], 0);
      const realStop = W.MieryulaTimeStop;
      W.MieryulaTimeStop = { isSkillDisabled: () => true };
      const stopRet = W.DemonCastleBestaSkills.handleSkillCard(st, en, en, { iceHaLiquor: true });
      const stopped = { ret: stopRet, iceHa: !!en.iceHaNoIntent,
        canIce: W.BattleSystem.canPlay(en, en.hand[0], b) };
      W.MieryulaTimeStop = realStop;
      out.A4 = { before, after, twice, stopped };
      // A5 616 后真实 AI 链（干净场景：无奇袭次数、母乳已用）
      const runAuto = () => {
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
            steps++; plays.push({ card: e.card?.name, intent: en.intent });
            e.commit(); const i = this.indexOf(e); if (i >= 0) this.splice(i, 1);
          }
          return r;
        };
        return inst(st, en, null, null).then(() => {
          b.animQueue.push = origPush;
          return { plays, steps, iceHa: !!en.iceHaNoIntent, intent: en.intent,
            locked: b.locked };
        });
      };
      const clean = (hand, intent) => {
        setup(hand, intent);
        en.shadowRaidLimit = 0; en.usedMotherMilk = true;
      };
      clean([ICE(), K("杀（普攻）", "♠"), K("火杀", "♣")], 0);
      out.A5 = { zero: await runAuto(),
        isResource: W.DemonCastleBestaAI.isResource(ICE()) };
      clean([ICE(), K("杀（普攻）", "♠")], 1);
      out.A5.one = await runAuto();
      // A6 玩家侧：ally 单位淫气 0 可打冰哈酒、杀牌置灰随发动解除
      const ally = b.allies[0];
      b.phase = 4; b.activeUid = ally.uid; b.locked = false; b.animQueue = [];
      ally.intent = 0; ally.hand = [ICE(), K("杀（普攻）", "♠")];
      ally.iceHaNoIntent = false; st.log = [];
      const a6 = { canIce: W.BattleSystem.canPlay(ally, ally.hand[0], b),
        canSlashBefore: W.BattleSystem.canPlay(ally, ally.hand[1], b) };
      W.BattleSystem.useCard(st, ally, ally, ally.hand[0]);
      a6.iceHa = !!ally.iceHaNoIntent;
      a6.canSlashAfter = W.BattleSystem.canPlay(ally, ally.hand.find(c => c.name === "杀（普攻）"), b);
      W.BattleSystem.useCard(st, ally, b.enemies[0], ally.hand.find(c => c.name === "杀（普攻）"));
      a6.intent = ally.intent;
      a6.noCost = logs().some(x => /杀（普攻）不消耗淫气/.test(x));
      out.A6 = a6;
      return out;
    });
    ck("A0 卡面装配：冰哈酒 consume / iceHaLiquor / 无目标+友方目标 / 6000 / 四花色 / 专属卡图",
      O.A0.has && O.A0.type === "consume" && O.A0.iceHaLiquor
      && O.A0.targetless && O.A0.allyTarget && O.A0.price === 6000
      && /本回合.*使用【杀】牌不再消耗淫气/.test(O.A0.text || "")
      && O.A0.art.includes("card-art-ice-ha-liquor")
      && O.A0.suits.length === 4, O.A0);
    ck("A1 发动链：淫气 0 可打出、真实 useCard 置 iceHaNoIntent、intent 恒 0、进消耗堆、战报正确",
      O.A1.canIce && O.A1.type === "consume" && O.A1.allyTarget && O.A1.targetless
      && O.A1.intentBefore === 0 && O.A1.iceHa && O.A1.intent === 0
      && !O.A1.inHand && O.A1.consumed
      && O.A1.logs.some(x => /本回合使用【杀】牌不再消耗淫气/.test(x)), O.A1);
    const bad = O.A2.filter(r => !r.cp || r.intent !== 0 || !r.iceHa || r.locked);
    ck("A2 全库实体杀牌矩阵：淫气 0 + 冰哈酒逐张可打出且淫气恒 0（淫杀直伤例外只缺战报）",
      O.A2.length >= 23 && bad.length === 0
      && O.A2.filter(r => !r.noCost).map(r => r.n).join() === "淫杀"
      && O.A2.every(r => r.intent === 0), { count: O.A2.length, bad,
        noCostExceptions: O.A2.filter(r => !r.noCost).map(r => r.n) });
    ck("A3 三条扣费路径：大乱杀专用扣费透传免淫气、粘液非杀牌仍扣、普通杀写不消耗淫气",
      O.A3.rampage.can && O.A3.rampage.intent === 0
      && O.A3.rampage.logs.some(x => /大乱杀不消耗淫气/.test(x))
      && O.A3.slime.intent === 0 && O.A3.slime.logs.length === 1
      && O.A3.slash.intent === 1 && O.A3.slash.noCost, O.A3);
    ck("A4 本回合边界：回合开始清零后置灰恢复、重复发动无害、时停守卫覆盖直调入口",
      O.A4.before.iceHa && O.A4.before.can
      && !O.A4.after.iceHa && !O.A4.after.can
      && O.A4.twice.iceHa && O.A4.twice.intent === 0
      && O.A4.twice.noCost.length === 1
      && O.A4.stopped.ret === false && !O.A4.stopped.iceHa && !O.A4.stopped.canIce, O.A4);
    ck("A5 616 通用 AI 链：淫气 0 时冰哈酒 86 分先手、连出 2 杀零空转；不进资源铺垫",
      O.A5.zero.plays[0]?.card === "冰哈酒"
      && O.A5.zero.plays.filter(p => ["杀（普攻）", "火杀"].includes(p.card)).length === 2
      && O.A5.zero.intent === 0 && O.A5.zero.iceHa
      && O.A5.zero.steps === O.A5.zero.plays.length && O.A5.zero.steps < 48
      && !O.A5.zero.locked && O.A5.isResource === false
      && O.A5.one.plays[0]?.card === "杀（普攻）" && O.A5.one.intent === 0
      // 618：出杀后妈妈镰刀可能摸回 1 张黑杀，此时冰哈酒正当解锁，不再断言「绝不喝」。
      && (!O.A5.one.iceHa || O.A5.one.hand.length === 0),
      { zero: O.A5.zero, one: O.A5.one, isResource: O.A5.isResource });
    ck("A6 玩家侧：ally 淫气 0 可打冰哈酒，杀牌置灰随发动解除且不扣淫气",
      O.A6.canIce && !O.A6.canSlashBefore && O.A6.iceHa
      && O.A6.canSlashAfter && O.A6.intent === 0 && O.A6.noCost, O.A6);
    ck("E1 全程零相关 JS 错误",
      errors.filter(e => !/favicon|ERR_FILE_NOT_FOUND/.test(e)).length === 0, errors.slice(0, 3));
    console.log(`\n617 冰哈酒效果复查专项实机  ${R.filter(x => x[1]).length} / ${R.length}`);
  } finally { await browser.close(); }
  process.exit(R.every(x => x[1]) ? 0 : 1);
})().catch(e => { console.error("FATAL", e); process.exit(1); });
