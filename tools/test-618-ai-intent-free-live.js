// 618 专项实机：通用 AI 是否识别免淫气效果 / 免淫气卡牌（冰哈酒）。
// 真实 publish 浏览器 + BattleAI.choose / canPlay / BattleAutoEnemy / BattleSystem.useCard
// 完整链；覆盖 617 后修复的「冰哈酒评分与 canPlay 单一真相源对齐」。
process.env.PLAYWRIGHT_BROWSERS_PATH = process.env.PLAYWRIGHT_BROWSERS_PATH || "/data/workspace/.pw-browsers";
const path = require("path");
const { chromium } = require(require.resolve("playwright", { paths: [__dirname] }));
const HELP = require(path.join(__dirname, "..", "tests", "helpers", "preview-game.js"));
const R = [];
const ck = (n, ok, d) => { R.push([n, !!ok]); console.log(`${ok ? "OK" : "FAIL"} ${n}${d !== undefined ? " — " + JSON.stringify(d).slice(0, 1400) : ""}`); };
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
      // 固定「精灵忍者」作通用 AI 载体：无主动技能卡，不抢专属决策。
      const src = W.DungeonEnemyGroups.fromIds(
        { missionId: "demon_castle", difficultyId: "normal" }, "normal", ["elf_ninja"], st);
      await W.BattleSetup().create(st, "demon_castle", () => {}, { test: true,
        enemies: src, allyIds: ["preshi"] });
      const b = st.battle, en = b.enemies[0];
      const K = (n, s, x = {}) => Object.assign({ name: n, suit: s, type: "slash", virtual: false }, x);
      const setup = (hand, intent = 0, extra = {}) => {
        b.phase = 4; b.activeUid = en.uid; b.locked = false; b.animQueue = [];
        b.reactionQueue = null; b.manualDodgeResume = null; b.demonInvasionResume = null;
        b.allies.forEach(u => { u.hp = 90000; u.maxHp = 90000; u.block = 0;
          u.hand = [K("杀（普攻）", "♠"), { name: "闪", type: "response", suit: "♥" }]; });
        en.hp = en.maxHp; en.intent = intent; en.hand = hand.slice();
        en.iceHaNoIntent = false; en.frozenSlash = false; en.usedMotherMilk = false;
        en.shadowRaidLimit = 0; en.shadowRaidUses = 0;
        Object.assign(en, extra);
        st.log = []; W.render?.();
      };
      const ICE = () => W.CardUtils.cloneEntity("冰哈酒");
      const runAuto = (unit, battle) => {
        let nextAnim = 1, steps = 0;
        const inst = W.BattleAutoEnemy({ combat: W.BattleSystem,
          record: (s, t) => W.BattleLog.add(s, t), wait: async () => {},
          waitEffects: async () => {}, isCurrentState: () => true,
          reactionPending: () => !!(battle.locked || battle.reactionQueue?.length),
          visibleHand: u => u.hand.filter(c => !c._pendingDraw).length,
          isKillCard: W.CardUtils.isKillCard, nextAnim: () => nextAnim++ });
        const plays = [], origPush = battle.animQueue.push;
        battle.animQueue.push = function (...es) {
          const r = origPush.apply(this, es);
          for (const e of es) if (e.type === "enemyPlay" && e.commit) {
            steps++; plays.push({ card: e.card?.name, intent: unit.intent });
            e.commit(); const i = this.indexOf(e); if (i >= 0) this.splice(i, 1);
          }
          return r;
        };
        return inst(st, unit, null, null).then(() => {
          battle.animQueue.push = origPush;
          return { plays, steps, iceHa: !!unit.iceHaNoIntent, intent: unit.intent,
            hand: unit.hand.map(c => c.name), locked: battle.locked,
            logs: (st.log || []).map(x => String(x.text || x)).filter(x => /冰哈酒|淫气/.test(x)) };
        });
      };
      const out = { info: { ai: en.ai, name: en.name,
        choose: typeof W.BattleAI.choose, canPlay: typeof W.BattleSystem.canPlay } };
      // A 淫气 0 的五类免淫气形态：通用 AI 都能选出，普通实体杀正确置灰
      const cases = [
        ["noIntentCost", [K("杀（普攻）", "♠", { noIntentCost: true })]],
        ["virtual", [K("虚拟杀", "♠", { virtual: true, noIntentCost: true })]],
        ["skillGen", [K("机枪扫杀", "♠", { _skill: true, noIntentCost: true, sweep: true })]],
        ["rageKill", [K("怒杀", "♥", { rageKill: true })]],
        ["iceHaState", [K("杀（普攻）", "♠")]],
        ["normalSlash", [K("杀（普攻）", "♠")]],
      ];
      out.A = {};
      for (const [k, hand] of cases) {
        setup(hand, 0, k === "iceHaState" ? { iceHaNoIntent: true } : {});
        if (k === "rageKill") en.hp = Math.floor(en.maxHp * .5);
        const cp = en.hand.map(c => W.BattleSystem.canPlay(en, c, b));
        const mv = W.BattleAI.choose(b, en, W.BattleSystem.canPlay);
        out.A[k] = { cp, move: mv?.card?.name || null };
      }
      // B 通用 AI 淫气 0 + 冰哈酒 + 2 张需扣淫气杀
      setup([ICE(), K("杀（普攻）", "♠"), K("火杀", "♣")], 0);
      out.B = await runAuto(en, b);
      // C 冰哈酒决策矩阵（真实 choose 首手 + canPlay）
      const scenarios = [
        ["需扣淫气杀", [K("杀（普攻）", "♠")], {}],
        ["无杀牌", [], {}],
        ["只有免淫气杀", [K("杀（普攻）", "♠", { noIntentCost: true })], {}],
        ["frozenSlash", [K("杀（普攻）", "♠")], { frozenSlash: true }],
        ["待播杀牌", [{ ...K("杀（普攻）", "♠"), _pendingDraw: true }], {}],
        ["rageKill 残血免淫气", [K("怒杀", "♥", { rageKill: true })], { hp: 200 }],
        ["冰哈酒态已开", [K("杀（普攻）", "♠")], { iceHaNoIntent: true }],
        ["淫气 1", [K("杀（普攻）", "♠")], { intent: 1 }],
        ["只有冰哈酒", [], {}],
      ];
      out.C = [];
      for (const [k, slashHand, extra] of scenarios) {
        setup([ICE(), ...slashHand], extra.intent ?? 0, extra);
        const cpIce = W.BattleSystem.canPlay(en, en.hand[0], b);
        const cpSlash = en.hand.length > 1 ? W.BattleSystem.canPlay(en, en.hand[1], b) : null;
        const mv = W.BattleAI.choose(b, en, W.BattleSystem.canPlay);
        out.C.push({ k, cpIce, cpSlash, move: mv?.card?.name || null });
      }
      // 真时停：canPlay 全置灰、choose 不出冰哈酒
      setup([ICE(), K("杀（普攻）", "♠")], 0);
      const realStop = W.MieryulaTimeStop;
      W.MieryulaTimeStop = { isSkillDisabled: () => true };
      const stopMove = W.BattleAI.choose(b, en, W.BattleSystem.canPlay);
      out.C.push({ k: "真时停", cpIce: W.BattleSystem.canPlay(en, en.hand[0], b),
        cpSlash: W.BattleSystem.canPlay(en, en.hand[1], b),
        move: stopMove?.card?.name || null });
      W.MieryulaTimeStop = realStop;
      // D 无杀牌时真实链不白喝
      setup([ICE()], 0);
      out.D = await runAuto(en, b);
      // E 只有免淫气杀：直接出杀、冰哈酒留手里
      setup([ICE(), K("杀（普攻）", "♠", { noIntentCost: true })], 0);
      out.E = await runAuto(en, b);
      // F 淫气 1 → 出杀扣到 0 → 冰哈酒 → 连出 2 杀
      setup([ICE(), K("杀（普攻）", "♠"), K("火杀", "♣"), K("雷杀", "♥")], 1);
      out.F = await runAuto(en, b);
      // G 616 贝丝妲场景：奇袭×2 → 母乳，冰哈酒不白喝
      const bsrc = W.DungeonEnemyGroups.fromIds(
        { missionId: "demon_castle", difficultyId: "hell" }, "boss", ["breaker_besta"], st);
      await W.BattleSetup().create(st, "demon_castle", () => {}, { test: true,
        enemies: bsrc, allyIds: ["preshi"] });
      const bb = st.battle, ba = bb.enemies[0];
      bb.phase = 4; bb.activeUid = ba.uid; bb.locked = false; bb.animQueue = [];
      bb.allies.forEach(u => { u.hp = 90000; u.maxHp = 90000; u.block = 0;
        u.hand = [K("杀（普攻）", "♠"), { name: "闪", type: "response", suit: "♥" }]; });
      ba.hp = ba.maxHp; ba.intent = 0;
      ba.hand = [ICE(), K("火杀", "♣"), K("雷杀", "♠")];
      ba.usedMotherMilk = false; ba.iceHaNoIntent = false;
      W.DemonCastleBestaSkills.playPhaseStart(st, ba);
      st.log = [];
      out.G = await runAuto(ba, bb);
      out.G.limit = ba.shadowRaidLimit; out.G.uses = ba.shadowRaidUses;
      return out;
    });
    ck("A0 通用 AI 载体：精灵忍者 + choose/canPlay 真实链在位",
      O.info.ai === "elf_ninja" && O.info.choose === "function" && O.info.canPlay === "function", O.info);
    ck("A1 淫气 0 五类免淫气杀牌（noIntentCost/虚拟/技能生成/怒杀残血/冰哈酒态）通用 AI 全选出",
      ["noIntentCost", "virtual", "skillGen", "rageKill", "iceHaState"]
        .every(k => O.A[k].cp[0] === true && O.A[k].move !== null)
      && O.A.normalSlash.cp[0] === false && O.A.normalSlash.move === null, O.A);
    ck("B 通用 AI 知道免淫气卡牌：淫气 0 先出冰哈酒再连出 2 杀、intent 恒 0、零空转",
      O.B.plays[0]?.card === "冰哈酒"
      && O.B.plays.filter(p => ["杀（普攻）", "火杀"].includes(p.card)).length === 2
      && O.B.intent === 0 && O.B.iceHa && O.B.steps === O.B.plays.length
      && O.B.steps < 48 && !O.B.locked
      && O.B.logs.some(x => /本回合使用【杀】牌不再消耗淫气/.test(x)), O.B);
    const c = k => O.C.find(r => r.k === k);
    ck("C1 评分与 canPlay 同源：只有「现在打不出、给 1 点淫气就打得出」的杀牌才发动冰哈酒",
      c("需扣淫气杀").move === "冰哈酒" && c("需扣淫气杀").cpSlash === false
      && c("无杀牌").move === null && c("只有冰哈酒").move === null
      && c("frozenSlash").move === null && c("真时停").move === null,
      O.C);
    ck("C2 已经有免淫气效果时不再白喝：免淫气杀 / 怒杀残血 / 冰哈酒态已开 / 淫气 1",
      c("只有免淫气杀").move === "杀（普攻）"
      && c("rageKill 残血免淫气").move === "怒杀"
      && c("冰哈酒态已开").move === "杀（普攻）"
      && c("淫气 1").move === "杀（普攻）"
      && c("待播杀牌").move === "冰哈酒",
      O.C);
    ck("D 手里只有冰哈酒时真实链不白喝（fallback 0 分整步放弃），牌留手里",
      O.D.plays.length === 0 && !O.D.iceHa && O.D.hand.includes("冰哈酒")
      && !O.D.locked, O.D);
    ck("E 只有免淫气杀时直接出杀、冰哈酒不消耗、不写发动战报",
      O.E.plays.map(p => p.card).join() === "杀（普攻）" && !O.E.iceHa
      && O.E.hand.includes("冰哈酒")
      && !O.E.logs.some(x => /使用冰哈酒，本回合/.test(x)), O.E);
    ck("F 淫气 1 → 出杀扣到 0 → 冰哈酒 → 连出 2 杀：AI 按真实淫气决定发动时机",
      O.F.plays[0]?.card === "杀（普攻）" && O.F.plays[0].intent === 1
      && O.F.plays[1]?.card === "冰哈酒" && O.F.plays[1].intent === 0
      && O.F.plays.filter(p => ["火杀", "雷杀"].includes(p.card)).length === 2
      && O.F.intent === 0 && O.F.iceHa && O.F.steps === O.F.plays.length
      && !O.F.locked, O.F);
    ck("G 616 贝丝妲场景：奇袭×2 → 妈妈母乳，黑杀弃光后冰哈酒不白喝",
      O.G.plays.filter(p => p.card === "暗影奇袭").length === 2
      && O.G.plays.some(p => p.card === "妈妈母乳")
      && !O.G.plays.some(p => p.card === "冰哈酒")
      && !O.G.iceHa && O.G.uses === 2 && O.G.limit === undefined
      && O.G.steps < 48 && !O.G.locked, O.G);
    ck("E1 全程零相关 JS 错误",
      errors.filter(e => !/favicon|ERR_FILE_NOT_FOUND/.test(e)).length === 0, errors.slice(0, 3));
    console.log(`\n618 通用 AI 免淫气识别专项实机  ${R.filter(x => x[1]).length} / ${R.length}`);
  } finally { await browser.close(); }
  process.exit(R.every(x => x[1]) ? 0 : 1);
})().catch(e => { console.error("FATAL", e); process.exit(1); });
