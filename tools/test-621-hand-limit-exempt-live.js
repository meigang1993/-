// 621 手牌上限豁免牌识别 · 真实 publish 浏览器实机
// 复现用户反馈「破灭贝丝妲豁免牌不显示手牌数、通用 AI 以为没牌不出牌」，
// 并验证两口径分离后 UI 显示与通用 AI 判据/决策链真实接上真实手牌数。
process.env.PLAYWRIGHT_BROWSERS_PATH = process.env.PLAYWRIGHT_BROWSERS_PATH || "/data/workspace/.pw-browsers";
const path = require("path");
const { chromium } = require(require.resolve("playwright", { paths: [__dirname, "/data/workspace/repo"] }));
const HELP = require(path.join(__dirname, "..", "tests", "helpers", "preview-game.js"));
const R = [];
const ck = (n, ok, d) => { R.push([n, !!ok]); console.log(`${ok ? "OK" : "FAIL"} ${n}${d !== undefined ? " — " + JSON.stringify(d).slice(0, 900) : ""}`); };

(async () => {
  const br = await chromium.launch({ headless: true });
  const page = await br.newPage({ viewport: { width: 1600, height: 1000 } });
  const errors = HELP.collectErrors(page);
  try {
    await HELP.startRegressionBattle(page);

    // C1 两口径分离：真实模块下的计入上限数 / 真实数 / AI 判据 / UI 显示源
    const C1 = await page.evaluate(() => {
      const W = window, b = W.state.battle, u = b.enemies[0];
      const saved = { hand: u.hand.slice(), skills: u.skills, ref: u.ref, relics: u.battleRelics };
      u.hand = [1, 2, 3, 4, 5].map(() => ({ name: "杀（普攻）", type: "slash", suit: "♠" }));
      u.skills = [{ name: "混沌之力", type: "passive", icon: "⭐" }];
      u.ref = "besta"; u.battleRelics = [];
      const r = {
        upper: W.GuestCharacterSkills.visibleHandCount(u),
        real: W.GuestCharacterSkills.realHandCount(u),
        ai: W.BattleAIHelpers.visible(u),
        ui: W.UICommon.realHandCount(u),
        limit: W.UICommon.handLimit(u),
        withHand: !!W.BattleAIHelpers.withHand([u]),
      };
      u.hand = saved.hand; u.skills = saved.skills; u.ref = saved.ref;
      u.battleRelics = saved.relics;
      return r;
    });
    ck("C1 混沌之力豁免态：计入上限数 0 / 真实数 5 / AI 判据 5 / UI 显示源 5 / withHand 命中",
      C1.upper === 0 && C1.real === 5 && C1.ai === 5 && C1.ui === 5
      && C1.limit === 4 && C1.withHand, C1);

    // C2 头像手牌数徽章显示真实数（不显示 0/N）
    const C2 = await page.evaluate(() => {
      const W = window, b = W.state.battle, u = b.enemies[0];
      const saved = { hand: u.hand.slice(), skills: u.skills, ref: u.ref };
      u.hand = [1, 2, 3].map(() => ({ name: "杀（普攻）", type: "slash", suit: "♠" }));
      u.skills = [{ name: "混沌之力" }]; u.ref = "besta";
      const host = document.createElement("div");
      host.innerHTML = `<span class="hand-count unit-hand"><i></i>${W.UICommon.realHandCount(u)}/${W.UICommon.handLimit(u)}<i></i></span>`;
      document.body.appendChild(host);
      const txt = host.querySelector(".hand-count").textContent.trim();
      host.remove();
      u.hand = saved.hand; u.skills = saved.skills; u.ref = saved.ref;
      return { txt, upper: W.GuestCharacterSkills.visibleHandCount(u) };
    });
    ck("C2 头像徽章显示 3/4 而非 0/4（豁免牌计入真实显示数）",
      C2.txt === "3/4", C2);

    // C3 修复前口径内存复现：把 realHandCount 临时换成计入上限数，AI 立刻"以为没牌"
    const C3 = await page.evaluate(() => {
      const W = window, b = W.state.battle, u = b.enemies[0], G = W.GuestCharacterSkills;
      const saved = { hand: u.hand.slice(), skills: u.skills, ref: u.ref, real: G.realHandCount };
      u.hand = [1, 2, 3, 4, 5].map(() => ({ name: "杀（普攻）", type: "slash", suit: "♠" }));
      u.skills = [{ name: "混沌之力" }]; u.ref = "besta";
      const fixed = { visible: W.BattleAIHelpers.visible(u), withHand: !!W.BattleAIHelpers.withHand([u]) };
      G.realHandCount = G.visibleHandCount;
      const broken = { visible: W.BattleAIHelpers.visible(u), withHand: !!W.BattleAIHelpers.withHand([u]) };
      G.realHandCount = saved.real;
      u.hand = saved.hand; u.skills = saved.skills; u.ref = saved.ref;
      return { fixed, broken };
    });
    ck("C3 修复前口径复现：AI visible 0 / withHand 落空；修复后 5 / 命中",
      C3.broken.visible === 0 && !C3.broken.withHand
      && C3.fixed.visible === 5 && C3.fixed.withHand, C3);

    // C4 真实 BattleAITactics.tacticMove 主流程：豁免态 2 张整理箱，
    // 修复前 visible=0 给 24 分（<70 门槛，收口不出牌），修复后真实数 2 给 74 分正常出牌。
    const C4 = await page.evaluate(() => {
      const W = window, b = W.state.battle, u = b.enemies[0], G = W.GuestCharacterSkills;
      const box = (W.GameDataCards?.eliteCards || []).find(c => c.name === "整理箱")
        || { name: "整理箱", type: "consume", organizeBox: true, targetless: true, suit: "♠" };
      const saved = { hand: u.hand.slice(), skills: u.skills, ref: u.ref, ai: u.ai,
        relics: u.battleRelics, intent: u.intent, real: G.realHandCount };
      u.hand = [Object.assign({}, box), Object.assign({}, box)];
      u.skills = [{ name: "混沌之力", type: "passive", icon: "⭐" }];
      u.ref = "besta"; u.ai = "chaos_exempt_probe";
      u.battleRelics = []; u.intent = 0;
      const H = W.BattleAIHelpers, canPlay = () => true;
      const c = { alive: H.alive, hpPct: H.hpPct, visible: H.visible,
        handLimit: H.handLimit, healTarget: H.healTarget,
        lowHandAllies: H.lowHandAllies, withHand: H.withHand,
        hasDodge: H.hasDodge, keyCount: H.keyCount, keepValue: H.keepValue,
        stat: H.stat, canPlay, targetByPolicy: H.targetByPolicy,
        topBy: H.topBy };
      let fixed, broken, chooseCard;
      try {
        fixed = W.BattleAITactics.tacticMove(c, u, b.enemies, b.allies, u.hand, () => null, 70);
        const move = W.BattleAI.choose(b, u, canPlay);
        chooseCard = move?.card?.name || null;
        G.realHandCount = G.visibleHandCount;
        broken = W.BattleAITactics.tacticMove(c, u, b.enemies, b.allies, u.hand, () => null, 70);
      } catch (e) { return { err: String(e) }; }
      finally { G.realHandCount = saved.real; }
      u.hand = saved.hand; u.skills = saved.skills; u.ref = saved.ref;
      u.ai = saved.ai; u.battleRelics = saved.relics; u.intent = saved.intent;
      return { fixedScore: fixed?.score ?? null, fixedCard: fixed?.card?.name || null,
        broken, chooseCard };
    });
    ck("C4 通用 AI 主流程复现：整理箱 24→74 跨 70 门槛，修复前收口不出牌 / 修复后正常出牌",
      !C4.err && C4.fixedScore === 74 && C4.fixedCard === "整理箱"
      && C4.broken === null && C4.chooseCard === "整理箱", C4);

    // C5 上限口径与状态牌豁免一字未动
    const C5 = await page.evaluate(() => {
      const W = window, G = W.GuestCharacterSkills;
      const normal = { name: "杀（普攻）", type: "slash", suit: "♠" };
      const status = { name: "诅咒", type: "status", statusKey: "curse", suit: "♠" };
      const poop = { name: "大便", type: "status", statusKey: "poop", poop: true };
      const u = { stats: { handLimit: 4 }, hand: [normal, status, poop] };
      return { normal: G.countsForLimit(u, normal), status: G.countsForLimit(u, status),
        poop: G.countsForLimit(u, poop), upper: G.visibleHandCount(u),
        real: G.realHandCount(u), cards: typeof W.BattleCards?.visibleHandCount === "function",
        besta: typeof W.DemonCastleBestaSkills?.countsForLimit === "function",
        setup: !!W.DemonCastleBestaAI?.isResource };
    });
    ck("C5 计入上限口径不回归：普通牌计入 / 状态牌豁免 / 大便占用 / 616 铺垫真相源在位",
      C5.normal === true && C5.status === false && C5.poop === true
      && C5.upper === 2 && C5.real === 3 && C5.cards && C5.besta && C5.setup, C5);

    const bad = errors.filter(e => !/favicon|404 \(Not Found\)|net::ERR_FILE_NOT_FOUND/.test(e));
    ck("C6 零 JS 错误", bad.length === 0, bad.slice(0, 5));
    console.log(`\n621 手牌上限豁免牌实机 ${R.filter(x => x[1]).length} / ${R.length}`);
    await br.close();
    process.exit(R.every(x => x[1]) ? 0 : 1);
  } catch (e) {
    console.error("FATAL", e);
    await br.close();
    process.exit(1);
  }
})();
