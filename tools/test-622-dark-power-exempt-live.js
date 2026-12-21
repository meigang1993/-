// 622 黑暗之力同类复查 / 英雄级破灭者贝丝妲 · 真实 publish 浏览器实机
// 用户「黑暗之力也有同类检查一下，测试英雄级破灭贝丝妲，看他出不出牌」。
// 修复前留证（648 包）：英雄级贝丝妲全豁免手牌，BattleAI.choose 选出「黑杀1」，
// 但 BattleAutoEnemy 守卫读计入上限数（0）直接 break，plays 为空 —— 真实不出牌。
process.env.PLAYWRIGHT_BROWSERS_PATH = process.env.PLAYWRIGHT_BROWSERS_PATH || "/data/workspace/.pw-browsers";
const path = require("path");
const { chromium } = require(require.resolve("playwright", { paths: [__dirname, "/data/workspace/repo"] }));
const HELP = require(path.join(__dirname, "..", "tests", "helpers", "preview-game.js"));
const R = [];
const ck = (n, ok, d) => { R.push([n, !!ok]); console.log(`${ok ? "OK" : "FAIL"} ${n}${d !== undefined ? " — " + JSON.stringify(d).slice(0, 1000) : ""}`); };

(async () => {
  const br = await chromium.launch({ headless: true });
  const page = await br.newPage({ viewport: { width: 1600, height: 1000 } });
  const errors = HELP.collectErrors(page);
  try {
    await HELP.startRegressionBattle(page);

    // C1 英雄级装配 + 混沌之力豁免态：两口径、真实挂点 deps、UI 与 AI 判据
    const C1 = await page.evaluate(async () => {
      const W = window, st = W.state;
      const boss = W.DungeonEnemyGroups.fromIds(
        { missionId: "demon_castle", difficultyId: "hell" }, "boss", ["breaker_besta"], st);
      await W.BattleSetup().create(st, "demon_castle", () => {},
        { test: true, enemies: boss, allyIds: ["preshi", "lokar", "manny"] });
      const b = st.battle, en = b.enemies[0], Rt = W.BattleRuntimeHelpers();
      W.__b = b; W.__en = en; W.__Rt = Rt;
      const K = n => ({ name: n, suit: "♠", type: "slash", noIntentCost: true });
      b.phase = 4; b.activeUid = en.uid; b.locked = false; b.animQueue = [];
      b.reactionQueue = null; b.counterTrigger = null; b.counterTriggerQueue = [];
      en.hand = [K("黑杀1"), K("黑杀2")];
      en.intent = 3; en.usedMotherMilk = true; en.shadowRaidUses = 99;
      en.shadowRaidLimit = 0; b.bestaRaidSetup = { turn: b.turn, count: 99 };
      b.allies.forEach(u => { u.hp = 90000; u.maxHp = 90000; u.hand = []; });
      return { heroic: W.BattleAIHelpers.heroic(en), hp: en.maxHp,
        id: en.id, skills: (en.skills || []).map(s => s.name),
        relics: (en.battleRelics || []).slice(),
        upper: W.GuestCharacterSkills.visibleHandCount(en),
        real: W.GuestCharacterSkills.realHandCount(en),
        rtUpper: Rt.visibleHand(en), rtReal: Rt.realHand(en),
        ui: W.UICommon.realHandCount(en), uiLimit: W.UICommon.handLimit(en),
        ai: W.BattleAIHelpers.visible(en),
        bgm: b.battleBgm, meta: document.querySelector('meta[name="game-build"]')?.content || "" };
    });
    ck("C1 英雄级破灭者贝丝妲真实装配：混沌之力豁免态计入上限数 0 / 真实数 2 / UI 2/4 / AI 判据 2",
      C1.heroic && C1.id === "breaker_besta" && C1.hp > 3000
      && C1.skills.includes("混沌之力") && C1.relics.length === 2
      && C1.upper === 0 && C1.real === 2 && C1.rtUpper === 0 && C1.rtReal === 2
      && C1.ui === 2 && C1.uiLimit === 4 && C1.ai === 2, C1);

    // C2 真实挂点同源 autoEnemy：修复后出牌；模拟修复前口径（守卫读计入上限数）不出牌
    const C2 = await page.evaluate(async () => {
      const W = window, st = W.state, b = W.__b, en = W.__en, Rt = W.__Rt;
      const mk = realHand => W.BattleAutoEnemy({ combat: W.BattleSystem,
        record: () => {}, wait: async () => {}, waitEffects: async () => {},
        isCurrentState: () => true, reactionPending: () => false,
        visibleHand: Rt.visibleHand, realHand,
        isKillCard: W.CardUtils.isKillCard,
        nextAnim: (() => { let i = 1; return () => "p" + i++; })() });
      const plays = [];
      const orig = b.animQueue.push;
      b.animQueue.push = function (...es) {
        const out = orig.apply(this, es);
        for (const e of es) if (e.type === "enemyPlay") {
          plays.push(e.card?.name);
          const i = this.indexOf(e); if (i >= 0) this.splice(i, 1);
        }
        return out;
      };
      const choose = W.BattleAI.choose(b, en, W.BattleSystem.canPlay);
      await mk(Rt.realHand)(st, en, null, null);
      const after = plays.slice(0, 3);
      plays.length = 0;
      await mk(Rt.visibleHand)(st, en, null, null);
      const before = plays.slice();
      b.animQueue.push = orig;
      return { chooseCard: choose?.card?.name || null,
        chooseTarget: !!choose?.target, after, before,
        guardFn: typeof W.BattleAutoEnemy === "function" };
    });
    ck("C2 英雄级贝丝妲出牌：通用 AI 选出普通杀，真实挂点 deps 下 autoEnemy 出牌；修复前口径不出牌",
      C2.chooseCard === "黑杀1" && C2.chooseTarget && C2.guardFn
      && C2.after.length > 0 && C2.after[0] === "黑杀1" && C2.before.length === 0, C2);

    // C3 黑暗之力同类：可玩角色贝丝妲全黑牌豁免，UI/AI/真实挂点 deps 全链不误判
    const C3 = await page.evaluate(async () => {
      const W = window, st = W.state, b = W.__b, en = W.__en, Rt = W.__Rt;
      const saved = { hand: en.hand.slice(), ref: en.ref, skills: en.skills,
        ai: en.ai, id: en.id, relics: en.battleRelics,
        mother: en.usedMotherMilk, uses: en.shadowRaidUses,
        limit: en.shadowRaidLimit, setup: b.bestaRaidSetup };
      const K = n => ({ name: n, suit: "♠", type: "slash", noIntentCost: true });
      en.hand = [K("黑暗杀1"), K("黑暗杀2"), K("黑暗杀3")];
      en.ref = "besta"; en.id = "besta"; en.ai = "chaos_exempt_probe";
      en.skills = [{ name: "黑暗之力", type: "passive", icon: "⭐" }];
      en.battleRelics = []; en.usedMotherMilk = true;
      en.shadowRaidUses = 99; en.shadowRaidLimit = 0;
      b.bestaRaidSetup = { turn: b.turn, count: 99 };
      const G = W.GuestCharacterSkills;
      const base = { per: en.hand.map(c => G.countsForLimit(en, c)),
        upper: G.visibleHandCount(en), real: G.realHandCount(en),
        rtUpper: Rt.visibleHand(en), rtReal: Rt.realHand(en),
        ui: W.UICommon.realHandCount(en), uiLimit: W.UICommon.handLimit(en),
        ai: W.BattleAIHelpers.visible(en),
        discardNeed: Rt.discardNeed(en),
        withHand: !!W.BattleAIHelpers.withHand([en]) };
      const host = document.createElement("div");
      host.innerHTML = `<span class="hand-count unit-hand"><i></i>${W.UICommon.realHandCount(en)}/${W.UICommon.handLimit(en)}<i></i></span>`;
      document.body.appendChild(host);
      base.badge = host.querySelector(".hand-count").textContent.trim();
      host.remove();
      const auto = W.BattleAutoEnemy({ combat: W.BattleSystem,
        record: () => {}, wait: async () => {}, waitEffects: async () => {},
        isCurrentState: () => true, reactionPending: () => false,
        visibleHand: Rt.visibleHand, realHand: Rt.realHand,
        isKillCard: W.CardUtils.isKillCard,
        nextAnim: (() => { let i = 1; return () => "q" + i++; })() });
      const plays = [];
      const orig = b.animQueue.push;
      b.animQueue.push = function (...es) {
        const out = orig.apply(this, es);
        for (const e of es) if (e.type === "enemyPlay") {
          plays.push(e.card?.name);
          const i = this.indexOf(e); if (i >= 0) this.splice(i, 1);
        }
        return out;
      };
      base.choose = W.BattleAI.choose(b, en, W.BattleSystem.canPlay)?.card?.name || null;
      await auto(st, en, null, null);
      base.plays = plays.slice(0, 3);
      b.animQueue.push = orig;
      en.hand = saved.hand; en.ref = saved.ref; en.skills = saved.skills;
      en.ai = saved.ai; en.id = saved.id; en.battleRelics = saved.relics;
      en.usedMotherMilk = saved.mother; en.shadowRaidUses = saved.uses;
      en.shadowRaidLimit = saved.limit; b.bestaRaidSetup = saved.setup;
      return base;
    });
    ck("C3 黑暗之力同类：全黑牌豁免 3 张，upper=0/real=3/UI 3/4/AI 3/discardNeed=0，autoEnemy 仍出牌",
      C3.per.every(x => x === false) && C3.upper === 0 && C3.real === 3
      && C3.rtUpper === 0 && C3.rtReal === 3 && C3.ui === 3 && C3.uiLimit === 4
      && C3.ai === 3 && C3.discardNeed === 0 && C3.withHand
      && C3.badge === "3/4" && !!C3.choose && C3.plays.length > 0, C3);

    // C4 修复链静态 + 计入上限口径不回归
    const C4 = await page.evaluate(() => {
      const W = window, G = W.GuestCharacterSkills, Rt = W.BattleRuntimeHelpers();
      const normal = { name: "杀（普攻）", type: "slash", suit: "♥" };
      const status = { name: "诅咒", type: "status", statusKey: "curse", suit: "♠" };
      const poop = { name: "大便", type: "status", statusKey: "poop", poop: true };
      const u = { stats: { handLimit: 4 }, hand: [normal, status, poop] };
      return { normal: G.countsForLimit(u, normal), status: G.countsForLimit(u, status),
        poop: G.countsForLimit(u, poop), upper: G.visibleHandCount(u),
        real: G.realHandCount(u), rtUpper: Rt.visibleHand(u),
        rtReal: Rt.realHand(u), need: Rt.discardNeed(u),
        cards: typeof W.BattleCards?.visibleHandCount === "function",
        besta: typeof W.DemonCastleBestaSkills?.countsForLimit === "function",
        isBesta: typeof W.DemonCastleBestaSkills?.isBesta === "function",
        resource: !!W.DemonCastleBestaAI?.isResource,
        realHandFn: typeof Rt.realHand === "function" };
    });
    ck("C4 计入上限口径零回归：普通牌计入/状态牌豁免/大便占用/弃牌需求 0，616 铺垫与守卫真相源在位",
      C4.normal === true && C4.status === false && C4.poop === true
      && C4.upper === 2 && C4.real === 3 && C4.rtUpper === 2 && C4.rtReal === 3
      && C4.need === 0 && C4.cards && C4.besta && C4.isBesta && C4.resource
      && C4.realHandFn, C4);

    const bad = errors.filter(e => !/favicon|404 \(Not Found\)|net::ERR_FILE_NOT_FOUND/.test(e));
    ck("C5 零 JS 错误", bad.length === 0, bad.slice(0, 5));
    console.log(`\n622 黑暗之力同类 / 英雄级贝丝妲出牌实机 ${R.filter(x => x[1]).length} / ${R.length}`);
    await br.close();
    process.exit(R.every(x => x[1]) ? 0 : 1);
  } catch (e) {
    console.error("FATAL", e);
    await br.close();
    process.exit(1);
  }
})();
