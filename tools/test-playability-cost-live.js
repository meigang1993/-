// 378 专项：battle-card-playability.js 拆出「费用卡选牌条件」整组后的浏览器实机验证。
// 与 check-safe-split.js J7 的 vm 等价对照互补：这里跑真实 publish bundle，
// 所有依赖（SkillOncePerTurn / CardUtils / RelicSystem / MieryulaSkills …）真实装配，
// 专查装配顺序、显式抛错、严格转发、下游消费者、工厂多次调用、签名漏传。
const path = require("path");
const { chromium } = require("playwright");
const ROOT = path.resolve(__dirname, "..");
(async () => {
  const browser = await chromium.launch({ headless: true, args: ["--no-sandbox"] });
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  const errors = [];
  page.on("pageerror", e => errors.push(String(e)));
  await page.context().setOffline(true);
  await page.goto("file://" + path.join(ROOT, "publish/index.html"), { waitUntil: "domcontentloaded" });
  await page.waitForFunction(() => !!window.GameBundles && !!window.GameData, null, { timeout: 30000 });
  await page.evaluate(() => Promise.all([
    window.GameBundles.load("battle"), window.GameBundles.load("hall"),
    window.GameBundles.load("dungeon"),
  ]));
  await page.waitForFunction(() => !!window.BattleCardPlayabilityCost
    && !!window.BattleCardPlayabilityHand && !!window.BattleCardPlayability
    && !!window.BattleCombatTargeting && !!window.SkillOncePerTurn
    && !!window.RelicSystem, null, { timeout: 30000 });
  const r = await page.evaluate(() => {
    const W = window, out = {};
    const deps = { isKillCard: c => c?.type === "slash" || /杀$/.test(c?.name || "") };
    const mkActor = (hand, relics = []) => ({ uid: "u", side: "ally", ref: "u",
      name: "测试角色", hp: 100, maxHp: 100, intent: 2, gender: "female",
      hand: hand.map(c => ({ ...c })), battleRelics: relics,
      stats: { handLimit: 5, attack: 40, magic: 52 }, statuses: [] });
    const mkBattle = (actor, picks = []) => ({ allies: [actor],
      enemies: [{ uid: "f", side: "enemy", ref: "f", name: "敌方", hp: 100,
        hand: [{ name: "敌牌", suit: "♠", type: "slash" }], gender: "male" }],
      turn: 1, phase: 4, locked: false, selectedCardIndex: 0,
      selectedBagIndexes: picks.slice(), test: true });
    const setState = (battle) => {
      const state = { battle, testEquipment: {}, resources: { relics: [] },
        equipment: {}, settings: {}, log: [] };
      try {
        Object.defineProperty(W, "state", { configurable: true,
          get: () => state, set: () => {} });
      } catch (_) { W.state = state; }
      return state;
    };

    // 01 真实 bundle 里 cost 子模块是单例，且只导出这一组三个符号
    out.assembly = {
      cost: typeof W.BattleCardPlayabilityCost,
      costKeys: Object.keys(W.BattleCardPlayabilityCost || {}).sort(),
      hand: typeof W.BattleCardPlayabilityHand,
      handKeys: Object.keys(W.BattleCardPlayabilityHand || {}).sort(),
      main: typeof W.BattleCardPlayability,
      once: typeof W.SkillOncePerTurn?.blocked,
    };
    // 02 工厂导出面完整 + 多次调用行为一致
    const A = W.BattleCardPlayability(deps), A2 = W.BattleCardPlayability(deps);
    const C = W.BattleCardPlayabilityCost;
    const probe = mkActor([{ name: "红杀", suit: "♥", type: "slash" }],
      ["淫技技师手套"]);
    const pb = mkBattle(probe); setState(pb);
    const probeCard = { name: "淫技技师手套", type: "tactic",
      pakikiGlove: true, _skill: true };
    const snap = api => JSON.stringify([
      api.needsSingleHand(probeCard), api.needsHandChoice(probeCard),
      api.canSelectHandCost(probe, probeCard, probe.hand[0], pb, 0),
      api.canPlay(probe, probeCard, pb),
    ]);
    out.factory = {
      keys: Object.keys(A).sort(), keyCount: Object.keys(A).length,
      behaviorSame: snap(A) === snap(A2)
        && snap(A) === snap(W.BattleCardPlayability(deps)),
    };
    // 03 严格转发：IIFE 单例，工厂导出面必须引用同一函数对象
    out.forward = {
      single: A.needsSingleHand === C.needsSingleHand
        && A.needsHandChoice === C.needsHandChoice
        && A.canSelectHandCost === C.canSelectHandCost
        && A2.canSelectHandCost === A.canSelectHandCost,
      dup: A2.needsSingleHand === C.needsSingleHand,
    };
    // 04 显式抛错：临时摘掉全局，新工厂必须抛错；恢复后必须正常
    const saved = W.BattleCardPlayabilityCost;
    let threw, restored = false;
    try {
      delete W.BattleCardPlayabilityCost;
      W.BattleCardPlayability(deps);
      threw = false;
    } catch (e) {
      threw = /battle-card-playability-cost/.test(String(e)) || /未装配/.test(String(e));
    }
    W.BattleCardPlayabilityCost = saved;
    try { restored = typeof W.BattleCardPlayability(deps).canPlay === "function"; }
    catch (_) {}
    out.guard = { threw, restored };
    // 05 下游消费者仍能创建并转发 canSelectHandCost
    let targeting = null, tErr = null;
    try {
      targeting = W.BattleCombatTargeting(deps,
        { useCard: () => true, checkEnd: () => {} });
    } catch (e) { tErr = String(e); }
    out.targeting = { tErr,
      keys: targeting ? Object.keys(targeting).sort() : [],
      canSelectHandCost: typeof targeting?.canSelectHandCost,
      sameRef: !!targeting
        && targeting.canSelectHandCost === W.BattleCardPlayabilityCost.canSelectHandCost,
      selectCard: typeof targeting?.selectCard,
      playSelectedCard: typeof targeting?.playSelectedCard };

    // 06 等价对照：子模块独立调用 vs 工厂导出面，覆盖全部判据分支
    const SKILL_CARDS = [
      {}, { idolKiss: true }, { crazyShooting: true }, { succubusFork: true },
      { assassinLatex: true }, { demonPoker: true }, { pakikiGlove: true },
      { mariaHonorBlessing: true }, { armyOrder: true }, { bloodPact: true },
      { elranaHeal: true }, { elranaBag: true }, { ailengBet: true },
      { supportChoice: true }, { mariaHonorBlessing: true, armyOrder: true },
    ];
    const CANDIDATES = [
      null,
      { suit: "♥", type: "slash", _pendingDraw: true },
      { suit: "♥", type: "slash" }, { suit: "♦", type: "tactic" },
      { suit: "♠", type: "slash" }, { suit: "♣", type: "consume" },
      { suit: "★", type: "tactic" }, { suit: "♥", type: "tactic" },
    ];
    const HANDS = [
      [],
      [{ suit: "♥", type: "slash" }],
      [{ suit: "♠", type: "tactic" }, { suit: "♥", type: "slash" }],
      ["♥", "♦", "♠", "♣"].map((suit, i) => ({ suit, type: i % 2 ? "tactic" : "slash" })),
    ];
    const PICKS = [[], [0], [0, 1], [0, 1, 2, 3], [1], [2]];
    let compared = 0, mismatches = [], callErr = null;
    try {
      for (const skill of SKILL_CARDS) for (const cand of CANDIDATES)
        for (const hand of HANDS) for (const picks of PICKS) {
          const actor = mkActor(hand);
          const battle = mkBattle(actor, picks); setState(battle);
          const direct = JSON.stringify([
            C.needsSingleHand(skill), C.needsHandChoice(skill),
            C.canSelectHandCost(actor, skill, cand, battle, 1),
          ]);
          const viaFactory = JSON.stringify([
            A.needsSingleHand(skill), A.needsHandChoice(skill),
            A.canSelectHandCost(actor, skill, cand, battle, 1),
          ]);
          const viaFactory2 = JSON.stringify([
            A2.needsSingleHand(skill), A2.needsHandChoice(skill),
            A2.canSelectHandCost(actor, skill, cand, battle, 1),
          ]);
          compared += 1;
          if (direct !== viaFactory || direct !== viaFactory2)
            mismatches.push({ skill: Object.keys(skill).join(","), direct,
              viaFactory, viaFactory2 });
        }
    } catch (e) { callErr = String(e); }
    out.matrix = { compared,
      total: SKILL_CARDS.length * CANDIDATES.length * HANDS.length * PICKS.length,
      mismatches: mismatches.slice(0, 4), callErr };

    // 07 关键业务场景：手套 / 军令状 / 玛丽亚祝福 / 扑克 / 待摸牌 / needsHandChoice
    const red = { name: "红战术", suit: "♥", type: "tactic" };
    const black = { name: "黑杀", suit: "♠", type: "slash" };
    const u = mkActor([red, black, { name: "方片", suit: "♦", type: "slash" }],
      ["淫技技师手套"]);
    const b = mkBattle(u); setState(b);
    const glove = { name: "淫技技师手套", type: "tactic", pakikiGlove: true, _skill: true };
    const order = { name: "军令状", type: "tactic", armyOrder: true };
    const maria = { name: "荣誉祝福", type: "tactic", mariaHonorBlessing: true };
    const poker = { name: "鬼王扑克", type: "tactic", demonPoker: true };
    out.scenes = {
      gloveNeedsHand: A.needsSingleHand(glove),
      gloveRedOk: A.canSelectHandCost(u, glove, u.hand[0], b, 0),
      gloveBlackRejected: !A.canSelectHandCost(u, glove, u.hand[1], b, 1),
      glovePendingRejected: !A.canSelectHandCost(u, glove,
        { ...red, _pendingDraw: true }, b, 0),
      orderSelectedOk: A.canSelectHandCost(u, order, u.hand[0],
        mkBattle(u, [0]), 0),
      orderDifferentSuitRejected: !A.canSelectHandCost(u, order, u.hand[1],
        mkBattle(u, [0]), 1),
      mariaSelectedOk: A.canSelectHandCost(u, maria, u.hand[0],
        mkBattle(u, [0]), 0),
      mariaFourCapRejected: !A.canSelectHandCost(u, maria, u.hand[0],
        mkBattle(u, [0, 1, 2, 3]), 5),
      pokerTacticRejected: !A.canSelectHandCost(u, poker, u.hand[0], b, 0),
      pokerSlashOk: A.canSelectHandCost(u, poker, u.hand[1], b, 1),
      bagNeedsChoice: A.needsHandChoice({ elranaBag: true }),
      betNeedsChoice: A.needsHandChoice({ ailengBet: true }),
      supportExcludedFromChoice: !A.needsHandChoice({ supportChoice: true }),
      supportNotSingle: !A.needsSingleHand({ supportChoice: true }),
      plainNotNeeds: !A.needsHandChoice({}),
    };
    // 08 真实 bundle 同源：查 DOM 里实际注入的 script 标签
    out.resources = [...document.querySelectorAll("script[src]")]
      .map(el => el.getAttribute("src") || "")
      .filter(src => /bundles\//.test(src))
      .map(src => src.split("/").pop());
    try { delete W.state; } catch (_) {}
    return out;
  });
  await browser.close();
  const T = [], ck = (name, ok, detail) => T.push({ name, ok: !!ok, detail });
  ck("01 真实 bundle 里 cost 子模块是单例且只导出三个符号，hand 子模块未受影响",
    r.assembly?.cost === "object"
    && JSON.stringify(r.assembly?.costKeys)
      === JSON.stringify(["canSelectHandCost", "needsHandChoice", "needsSingleHand"])
    && JSON.stringify(r.assembly?.handKeys) === JSON.stringify(["blockedByHand"])
    && r.assembly?.main === "function" && r.assembly?.once === "function",
    r.assembly);
  ck("02 工厂导出面完整（11 项）且多次调用行为一致",
    r.factory?.keyCount === 11 && r.factory?.behaviorSame === true
    && r.factory?.keys?.includes("canPlay")
    && r.factory?.keys?.includes("canSelectHandCost"), r.factory);
  ck("03 聚合层严格转发：三个符号与子模块引用同一函数对象，二次调用不漂移",
    r.forward?.single === true && r.forward?.dup === true, r.forward);
  ck("04 摘掉全局后新工厂显式抛错、恢复后正常（不是静默兜底）",
    r.guard?.threw === true && r.guard?.restored === true, r.guard);
  ck("05 下游 BattleCombatTargeting 仍能创建，且转发同一 canSelectHandCost",
    !r.targeting?.tErr && r.targeting?.keys?.length >= 10
    && r.targeting?.canSelectHandCost === "function"
    && r.targeting?.sameRef === true
    && r.targeting?.selectCard === "function"
    && r.targeting?.playSelectedCard === "function", r.targeting);
  ck(`06 ${r.matrix?.total} 组输入：子模块 / 工厂 / 二次调用逐条一致、零异常`,
    r.matrix?.compared === r.matrix?.total && !r.matrix?.callErr
    && r.matrix?.mismatches?.length === 0, r.matrix);
  ck("07 关键业务场景全绿（手套 / 军令状 / 玛丽亚祝福 / 扑克 / 待摸牌 / 支援不进选手牌口径）",
    Object.values(r.scenes || {}).every(v => v === true), r.scenes);
  ck("08 battle-rules 产物已注入（子模块与消费者同源装配）",
    r.resources?.some(n => /battle-rules/.test(n)) === true, r.resources);
  ck("09 全程零 JS 错误", errors.length === 0, errors.slice(0, 2).join(" | "));
  const failed = T.filter(x => !x.ok);
  console.log(`费用卡选牌条件安全拆分 · 378 浏览器实机  通过 ${T.length - failed.length} / ${T.length}`);
  failed.forEach(x => console.log(`  ❌ ${x.name}${x.detail !== undefined ? " — " + JSON.stringify(x.detail) : ""}`));
  process.exit(failed.length ? 1 : 0);
})().catch(e => { console.error("LIVE_FAIL", e); process.exit(1); });
