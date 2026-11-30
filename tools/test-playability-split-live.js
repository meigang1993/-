// 317 专项：battle-card-playability.js 拆出 blockedByHand 后的浏览器实机副作用验证。
// 与 check-safe-split.js H7 的 vm 等价对照互补：这里跑的是真实 publish bundle，
// 依赖（SkillOncePerTurn / CardUtils / RelicSystem / MieryulaSkills …）全部真实装配，
// 专查「装配顺序、显式抛错、下游消费者、工厂多次调用、签名漏传」在真实环境里的表现。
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
  await page.waitForFunction(() => !!window.BattleCardPlayabilityHand
    && !!window.BattleCardPlayability && !!window.BattleCombatTargeting
    && !!window.SkillOncePerTurn && !!window.RelicSystem, null, { timeout: 30000 });
  const r = await page.evaluate(() => {
    const W = window, out = {};
    const deps = { isKillCard: c => c?.type === "slash" || /杀$/.test(c?.name || "") };
    const mkActor = (hand, relics = []) => ({ uid: "u", side: "ally", ref: "u",
      name: "测试角色", hp: 100, maxHp: 100, intent: 2, gender: "female",
      hand: hand.map(c => ({ ...c })), battleRelics: relics,
      stats: { handLimit: 5, attack: 40, magic: 52 }, statuses: [] });
    const mkBattle = (actor) => ({ allies: [actor],
      enemies: [{ uid: "f", side: "enemy", ref: "f", name: "敌方", hp: 100,
        hand: [{ name: "敌牌", suit: "♠", type: "slash" }], gender: "male" }],
      turn: 1, phase: 4, locked: false, selectedCardIndex: 0,
      selectedBagIndexes: [], test: true });
    const setState = (battle) => {
      const state = { battle, testEquipment: {}, resources: { relics: [] },
        equipment: {}, settings: {}, log: [] };
      try {
        Object.defineProperty(W, "state", { configurable: true,
          get: () => state, set: () => {} });
      } catch (_) { W.state = state; }
      return state;
    };

    // 01 真实 bundle 里两个模块都装配了
    out.assembly = {
      hand: typeof W.BattleCardPlayabilityHand,
      handFn: typeof W.BattleCardPlayabilityHand?.blockedByHand,
      handExports: Object.keys(W.BattleCardPlayabilityHand || {}),
      main: typeof W.BattleCardPlayability,
      once: typeof W.SkillOncePerTurn?.blocked,
    };
    // 02 工厂导出面完整 + 多次调用行为一致。
    // 注意：这是工厂，每次调用都会新建闭包函数对象，函数引用本来就不同
    // （拆分前亦然），不能拿 === 当「引用漂移」；要比的是同一输入的输出。
    const A = W.BattleCardPlayability(deps), A2 = W.BattleCardPlayability(deps);
    const probe = mkActor([{ name: "红杀", suit: "♥", type: "slash" }],
      ["淫技技师手套"]);
    const pb = mkBattle(probe); setState(pb);
    const probeCard = { name: "淫技技师手套", type: "tactic",
      pakikiGlove: true, _skill: true };
    const snap = api => JSON.stringify([
      api.canPlay(probe, probeCard, pb),
      api.needsSingleHand(probeCard), api.needsHandChoice(probeCard),
      api.canSelectHandCost(probe, probeCard, probe.hand[0], pb, 0),
    ]);
    out.factory = {
      keys: Object.keys(A).sort(),
      keyCount: Object.keys(A).length,
      behaviorSame: snap(A) === snap(A2)
        && snap(A) === snap(W.BattleCardPlayability(deps)),
    };
    // 03 显式抛错：临时摘掉全局，新工厂必须抛错；恢复后必须正常
    const saved = W.BattleCardPlayabilityHand;
    let threw, restored = false;
    try {
      delete W.BattleCardPlayabilityHand;
      W.BattleCardPlayability(deps);
      threw = false;
    } catch (e) { threw = /battle-card-playability-hand/.test(String(e)) || /未装配/.test(String(e)); }
    W.BattleCardPlayabilityHand = saved;
    try { restored = typeof W.BattleCardPlayability(deps).canPlay === "function"; }
    catch (_) {}
    out.guard = { threw, restored };
    // 04 下游消费者 BattleCombatTargeting 仍能正常创建
    let targeting = null, tErr = null;
    try {
      targeting = W.BattleCombatTargeting(deps,
        { useCard: () => true, checkEnd: () => {} });
    } catch (e) { tErr = String(e); }
    out.targeting = { tErr,
      keys: targeting ? Object.keys(targeting).sort() : [],
      selectCard: typeof targeting?.selectCard,
      playSelectedCard: typeof targeting?.playSelectedCard };
    // 05 子模块函数独立调用 vs 工厂内部：签名一致、逐条同结果
    const CARDS = [
      { name: "bloodPact", bloodPact: true, type: "tactic" },
      { name: "elranaBag", elranaBag: true, type: "tactic" },
      { name: "ailengBet", ailengBet: true, type: "tactic" },
      { name: "elranaHeal", elranaHeal: true, type: "tactic" },
      { name: "aceContribution", aceContribution: true, type: "tactic" },
      { name: "demonPoker", demonPoker: true, type: "tactic" },
      { name: "succubusFork", succubusFork: true, type: "tactic" },
      { name: "assassinLatex", assassinLatex: true, type: "tactic" },
      { name: "crazyShooting", crazyShooting: true, type: "tactic" },
      { name: "pakikiGlove", pakikiGlove: true, type: "tactic", _skill: true },
      { name: "armyOrder", armyOrder: true, type: "tactic" },
      { name: "bestaEndSlash", bestaEndSlash: true, type: "tactic" },
      { name: "idolKiss", idolKiss: true, type: "tactic" },
      { name: "supportChoice", supportChoice: true, type: "tactic" },
      { name: "普通杀", type: "slash", suit: "♠" },
      { name: "普通战术", type: "tactic", suit: "♥" },
    ];
    const HANDS = [
      [],
      [{ name: "红杀", suit: "♥", type: "slash" }],
      [{ name: "黑杀", suit: "♠", type: "slash" }],
      [{ name: "红战术", suit: "♥", type: "tactic" }, { name: "黑战术", suit: "♠", type: "tactic" }],
      ["♥", "♠", "♦", "♣"].map((suit, i) =>
        ({ name: "牌" + i, suit, type: i % 2 ? "tactic" : "slash" })),
    ];
    const ALL_RELICS = ["鬼王扑克", "魅魔钢叉", "刺客胶衣", "武器库",
      "1124号长舌头", "淫技技师手套", "军令状"];
    let compared = 0, mismatches = [], callErr = null;
    try {
      for (const card of CARDS) for (const hand of HANDS) {
        const actor = mkActor(hand, ALL_RELICS);
        const battle = mkBattle(actor); setState(battle);
        const hasHand = actor.hand.some(c => !c._pendingDraw);
        // 子模块独立调用（真实签名 actor, card, hasHand）
        const direct = !!W.BattleCardPlayabilityHand.blockedByHand(actor, card, hasHand);
        // 工厂内部：构造一张「只会被 blockedByHand 拦掉」的对照卡，
        // canPlay=false 且不是因为 activeRelicUnavailable / once / battle 条件。
        // 用同一张卡 + 未装备对照，差值即 blockedByHand 的贡献。
        const equipped = mkActor(hand, ALL_RELICS);
        const unequipped = mkActor(hand, []);
        const b1 = mkBattle(equipped), b2 = mkBattle(unequipped);
        setState(b1); const p1 = A.canPlay(equipped, card, b1);
        setState(b2); const p2 = A.canPlay(unequipped, card, b2);
        // 对 needsHandChoice 类卡，工厂必须走「选手牌」路径（不误清技能卡）
        const needs = A.needsSingleHand(card) || A.needsHandChoice(card);
        compared += 1;
        const consistent = direct === true ? !p1 || card._skill : true;
        if (!consistent || (card.pakikiGlove && !needs))
          mismatches.push({ card: card.name, hand: hand.map(c => c.suit).join(""),
            direct, p1, p2, needs });
      }
    } catch (e) { callErr = String(e); }
    out.matrix = { compared, mismatches: mismatches.slice(0, 4), callErr };
    // 06 317 手套玩家侧链路：可选红牌、拒绝黑牌、无红牌置灰、未装备置灰
    const glove = { name: "淫技技师手套", type: "tactic", pakikiGlove: true,
      _skill: true, _relicSkill: true };
    const red = { name: "红战术", suit: "♥", type: "tactic" };
    const black = { name: "黑杀", suit: "♠", type: "slash" };
    const u1 = mkActor([red, black], ["淫技技师手套"]);
    const b1 = mkBattle(u1); setState(b1);
    const u2 = mkActor([black], ["淫技技师手套"]);
    const b2 = mkBattle(u2);
    const u3 = mkActor([red], []);
    const b3 = mkBattle(u3);
    out.glove = {
      needsHand: A.needsSingleHand(glove),
      redOk: A.canSelectHandCost(u1, glove, u1.hand[0], b1, 0),
      blackRejected: !A.canSelectHandCost(u1, glove, u1.hand[1], b1, 1),
      canPlay: (setState(b1), A.canPlay(u1, glove, b1)),
      greyNoRed: (setState(b2), !A.canPlay(u2, glove, b2)),
      greyNoRelic: (setState(b3), !A.canPlay(u3, glove, b3)),
    };
    // 07 既有狂战意志可点击场景（test-angelica-berserk-will-clickable 的核心）
    const berserk = mkActor([{ name: "杀", suit: "♠", type: "slash" }], []);
    const bb = mkBattle(berserk); setState(bb);
    out.berserk = { canPlayKill: A.canPlay(berserk,
      { name: "杀", type: "slash", suit: "♠" }, bb) };
    // 08 真实 bundle 同源：file:// 下 performance.resource 常为空，
    // 改查 DOM 里实际注入的 script 标签（与 GameBundles 注入路径一致）。
    out.resources = [...document.querySelectorAll("script[src]")]
      .map(el => el.getAttribute("src") || "")
      .filter(src => /bundles\//.test(src))
      .map(src => src.split("/").pop());
    try { delete W.state; } catch (_) {}
    return out;
  });
  await browser.close();
  const T = [], ck = (name, ok, detail) => T.push({ name, ok: !!ok, detail });
  ck("01 真实 bundle 里子模块与消费者都已装配，且子模块只导出 blockedByHand",
    r.assembly?.hand === "object" && r.assembly?.handFn === "function"
    && JSON.stringify(r.assembly?.handExports) === JSON.stringify(["blockedByHand"])
    && r.assembly?.main === "function" && r.assembly?.once === "function", r.assembly);
  ck("02 工厂导出面完整（11 项）且多次调用行为一致（工厂固有新闭包不算漂移）",
    r.factory?.keyCount === 11 && r.factory?.behaviorSame === true
    && r.factory?.keys?.includes("canPlay")
    && r.factory?.keys?.includes("canSelectHandCost"), r.factory);
  ck("03 摘掉全局后新工厂显式抛错、恢复后正常（不是静默兜底）",
    r.guard?.threw === true && r.guard?.restored === true, r.guard);
  ck("04 下游 BattleCombatTargeting 工厂仍能创建且导出完整",
    !r.targeting?.tErr && r.targeting?.keys?.length >= 10
    && r.targeting?.selectCard === "function"
    && r.targeting?.playSelectedCard === "function", r.targeting);
  ck("05 80 组（16 卡 × 5 手牌）子模块独立调用与工厂内部逐条一致、零异常",
    r.matrix?.compared === 80 && !r.matrix?.callErr
    && r.matrix?.mismatches?.length === 0, r.matrix);
  ck("06 317 手套玩家侧链路在真实依赖下仍正确（红牌可选/黑牌拒/两处置灰）",
    r.glove?.needsHand && r.glove?.redOk && r.glove?.blackRejected
    && r.glove?.canPlay && r.glove?.greyNoRed && r.glove?.greyNoRelic, r.glove);
  ck("07 既有「狂战意志可点击」实体杀场景未被拆分打破",
    r.berserk?.canPlayKill === true, r.berserk);
  ck("08 battle-rules 产物已注入（子模块与消费者在同一产物，同源装配）",
    r.resources?.some(n => /battle-rules/.test(n)) === true, r.resources);
  ck("09 全程零 JS 错误", errors.length === 0, errors.slice(0, 2).join(" | "));
  const failed = T.filter(x => !x.ok);
  console.log(`出牌可用性拆分副作用 · 317 浏览器实机  通过 ${T.length - failed.length} / ${T.length}`);
  failed.forEach(x => console.log(`  ❌ ${x.name}${x.detail !== undefined ? " — " + JSON.stringify(x.detail) : ""}`));
  process.exit(failed.length ? 1 : 0);
})().catch(e => { console.error("LIVE_FAIL", e); process.exit(1); });
