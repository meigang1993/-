// 724 专项实机：搜索「所有消耗类技能与饰品」，严格检查有没有 723【梦穴突袭】同类 BUG——
// 把不是自己阵营的卡牌消耗时绕过 BattleCards.put → CardOwnership.destination 阵营守卫，
// 放错消耗牌堆（敌方来源牌永久扣在持有者阵营消耗堆）。
// 做法：包装 BattleCards.put 记录每次入堆调用（holder / pile / 牌归属 / 实际落点），
// 逐条驱动全库可驱动的消耗入堆入口，每条用「敌方归属牌 / 我方原生牌」双路径验证：
//   ① 每次 consumed 落堆都经过 put（无直接写堆绕过）；
//   ② 敌方归属牌进敌方消耗堆、我方原生牌进我方消耗堆，牌堆不串；
//   ③ 覆盖技能文本/饰品 effect/type:"consume" 卡牌三类消耗类资产。
// 真实 publish 浏览器。
process.env.PLAYWRIGHT_BROWSERS_PATH = process.env.PLAYWRIGHT_BROWSERS_PATH || "/data/workspace/.pw-browsers";
const path = require("path");
const { chromium } = require(require.resolve("playwright", { paths: [__dirname, "/data/workspace/repo"] }));
const HELP = require(path.join(__dirname, "..", "tests", "helpers", "preview-game.js"));
let pass = 0, fail = 0;
const ck = (n, ok, d) => { if (ok) { pass++; console.log("OK " + n); } else { fail++; console.log("FAIL " + n + (d !== undefined ? " ← " + JSON.stringify(d).slice(0, 3200) : "")); } };
(async () => {
  const br = await chromium.launch({ headless: true, args: ["--no-sandbox"] });
  const p = await br.newPage({ viewport: { width: 1600, height: 1000 } });
  const errors = HELP.collectErrors(p);
  try {
    await HELP.startRegressionBattle(p);
    const O = await p.evaluate(async () => {
      const W = window, st = W.state, out = { cases: [], census: {} };
      const pool = (W.GameData.enemies.machine_factory || []).filter(e => e.type === "normal");
      await W.BattleSetup().create(st, "machine_factory", () => {}, { test: true,
        allyIds: ["emil", "lokar", "dargalis"], enemies: pool.slice(0, 3) });
      const b = st.battle, M = b.allies.find(u => u.ref === "emil"),
        L = b.allies.find(u => u.ref === "lokar"), D = b.allies.find(u => u.ref === "dargalis"),
        E = b.enemies[0];
      const AP = M.pileStats, EP = E.pileStats;
      let n = 0;
      const mk = (name, x = {}) => ({ name, suit: "♠", type: "tactic", uid: "t724_" + (n++), ...x });
      const foreign = (name, x = {}) => mk(name, { originSide: "enemy", stolenFromUid: E.uid, ...x });
      const native = (name, x = {}) => mk(name, x);
      const status = (name, key, x = {}) => mk(name,
        { type: "status", statusKey: key, [key]: true, void: true, ...x });
      const consume = (name, x = {}) => mk(name, { type: "consume", ...x });
      const burnable = c => c?.type === "consume" || !!c?.copiedByEdis || !!c?.void;
      const where = c => ({ ally: AP.consumed.includes(c), enemy: EP.consumed.includes(c),
        allyDiscard: AP.discard.includes(c), enemyDiscard: EP.discard.includes(c),
        inHands: b.allies.concat(b.enemies).some(u => (u.hand || []).includes(c)) });
      const origPut = W.BattleCards.put;
      let putCalls = [];
      const watch = () => {
        putCalls = [];
        W.BattleCards.put = function (bb, holder, card, pile, opts) {
          const dest = W.CardOwnership?.destination?.(bb, holder, card);
          putCalls.push({ holder: holder?.uid, pile, side: W.CardOwnership?.sideOf?.(bb, card),
            dest: dest?.uid, name: card?.name });
          return origPut.call(this, bb, holder, card, pile, opts);
        };
      };
      const unwatch = () => { W.BattleCards.put = origPut; };
      const reset = () => {
        b.animQueue = []; b.played = []; st.battleLog = []; b.locked = false;
        b.fateEyePrompt = null; b.phase = 4; b.activeUid = M.uid;
        b.reactionQueue = null; b.handReveal = null; b.chelseaPhantomChoice = null;
        b.chelseaPhantomHand = null; b.karunaBubble = null; b.karunaBubblePending = null;
        AP.deck = []; AP.discard = []; AP.consumed = [];
        EP.deck = []; EP.discard = []; EP.consumed = [];
        b.allies.concat(b.enemies).forEach(u => {
          u.hp = u.maxHp = 5000; u.hand = []; u.statuses = []; u.intent = 9;
          u.skills = []; u.ai = "machine_grunt"; u.ref = "";
          u.usedBloodPact = false; u.usedQueenRapier = false; u.noResponse = false;
          u.skipDrawPhase = false; u.noaCharmDiscard = null;
          delete u.bubbleCards; delete u._bubbleFree; delete u._bubbleCast;
          u.deck = u.pileStats.deck; u.discard = u.pileStats.discard;
          u.consumed = u.pileStats.consumed; });
        M.ref = "emil"; L.ref = "lokar"; D.ref = "dargalis";
        AP.deck.push(mk("我方牌库"), mk("我方牌库2")); EP.deck.push(mk("敌方牌库"));
        b.allies.concat(b.enemies).forEach(u => { u.deck = u.pileStats.deck; });
        W.RelicSystem.hasEquipped = () => false;
        watch();
      };
      // ── 全库可驱动的「把牌移入消耗牌堆」入口（每条注入一张待消耗牌）──
      const PATHS = {
        "01 put基准": card => W.BattleCards.put(b, M, card, "consumed", { skipAnim: true }),
        "02 虚无牌回合结束": card => { M.hand = [card]; W.BattleVoidCards.consumeAtTurnEnd(st, M); },
        "03 判定后状态牌": card => { M.hand = [card];
          W.BattleStatusCardStorage.consumeRemoved(st, M, card, false); },
        "04 盖亚妮丝护符": card => { W.RelicSystem.hasEquipped = (s, u, nm) => u === M;
          W.GaianisAmuletSkills.nullifyStatus(st, M, card, "测试"); },
        "05 梦穴突袭(723修复点)": card => { M.hand = [card]; E.ref = "tenri_pakiki";
          E.skills = [{ name: "梦穴突袭" }];
          W.TenriPakikiCombat.interceptConsume(st, M, E, card,
            { useVirtualKill: () => { M.hp -= 10; } }); },
        "06 热血契约": card => { L.hand = [card]; L.usedBloodPact = false;
          const ctx = { selectedHand: () => ({ i: 0, ok: true }),
            moveHand: (state, actor, i, pile) => {
              const [c] = actor.hand.splice(i, 1);
              W.BattleCards.put(state.battle, actor, c, pile, { skipAnim: true });
              return c; } };
          W.BattleCardSpecials({ draw: () => 0 }, ctx).bloodPact(st, L); },
        "07 拆解状态牌": card => { M.hand = [card]; E.side = "enemy";
          const ctx = { putCard: (state, u, c, pile, opts) =>
            W.BattleCards.put(state.battle, u, c, pile, opts) };
          W.BattleCardHandInteractions(ctx, { log: () => {}, reveal: () => {},
            visible: u => (u?.hand || []).filter(c => !c._pendingDraw) })
            .discardTarget(st, E, M, { name: "拆解", discardTarget: true, assassinate: true }); },
        "08 剪切邪斩": card => { M.hand = [card];
          const ctx = { hasSkill: (u, nm) => nm === "剪切邪斩" && u === E };
          W.BattleDodgeCards({ deps: { nextAnim: () => 1 }, ctx,
            canDodge: (threat, c) => c.name === "闪" }).play(st, M, E, [card]); },
        "09 地雷触发": card => { M.hand = [card];
          W.BattleStatusCardTriggers.triggerLandmine(st, M); },
        "10 状态牌去重": card => { const dup = W.BattleStatusCardRegistry.create("stun");
          M.hand = [dup, card]; W.BattleStatusCardRegistry.sync(M, b); },
        "11 勾爪陷阱": card => { E.hand = [card]; E.side = "enemy";
          const ace = W.AceSkills({ alive: u => u && u.hp > 0, visible: u => u.hand || [],
            takeVisible: (u, k) => { const cs = (u.hand || []).slice(0, k || 1);
              cs.forEach(c => u.hand.splice(u.hand.indexOf(c), 1)); return cs; },
            singleKill: () => false, line: () => {} });
          M.ref = "ace"; ace.afterResponse(st, M, E); },
        "12 激光射线": card => { M.hand = [card];
          const hooks = W.EnemyDamageHooks({ hasSkill: () => false,
            machine: { afterDamage: () => {} }, status: { addShock: () => {},
              addHolyScar: () => {}, addPoison: () => {} },
            discardOne: u => (u.hand || []).splice(0, 1)[0] });
          E.ai = "goblin";
          hooks.afterDamage(st, E, M, { name: "杀", type: "slash" }, 10, () => {}); },
        "13 神影手偷状态牌": card => { E.hand = [card];
          b.chelseaPhantomHand = { unitUid: L.uid, victims: [E.uid], stage: "pick",
            picks: 0 }; L.skills = [{ name: "怪盗神影手" }];
          W.ChelseaSkills.takeFrom(st, E.uid, { quiet: true, direct: true }); },
        "14 凯瑟琳窃取状态牌": card => { E.hand = [card];
          W.CatherineSkills.resolveSteal(st, M, E,
            { cardName: "窃取", receiverUid: L.uid }, card); },
        "15 虚无牌溢出弃牌": card => { M.hand = [card];
          W.BattleDiscardOverflow({ visibleHand: u => (u.hand || []).filter(c => !c._pendingDraw).length,
            handLimit: () => 0 }).discardOverflow(st, M); },
        "16 淫气改造溢出弃牌": card => { M.hand = [card];
          W.NoaCharmDiscard({ limitOf: () => 0 }).autoDiscard(st, b, M, 1); },
        "17 记忆泡泡清空": card => { M.ref = "abe_karuna"; M.bubbleCards = [card];
          W.AbeKarunaBubbleZone.endTurn(st, M); },
        "18 魔后刺剑弃消耗牌": card => { M.hand = [card]; M.usedQueenRapier = false;
          W.RelicSystem.hasEquipped = (s, u, nm) => nm === "魔后刺剑" && u === M;
          W.DemonCastleBossCardEffects.queenRapier(st, M,
            { name: "魔后刺剑", queenRapier: true, type: "tactic" }, {}); },
        "19 花妖王座改判落堆": card => {
          M.ai = "four_general_mavica";
          W.RelicSystem.hasEquipped = (s, u, nm) => nm === "花妖王座" && u === M;
          const pile = W.DemonCastleMavicaSkills.redirectUsedConsumable(b, M, card, "consumed");
          W.BattleCards.put(b, M, card, pile, { skipAnim: true }); },
        "20 大便牌put包装器": card => {
          W.TenriGhoulCards?.install?.();
          W.BattleCards.put(b, M, card, "discard", { skipAnim: true }); },
        "21 梦无效化消耗牌": card => { M.hand = [card];
          E.ref = "tenri_pakiki"; E.skills = [{ name: "快乐梦境" }];
          M.pakikiDream = { sourceUid: E.uid, sourceSide: "enemy" };
          W.BattleCombatPakikiHooks.intercept(st, M, E, card,
            { putCard: (state, actor, c, pile, opts) =>
              W.BattleCards.put(state.battle, actor, c, pile, opts),
              useVirtualKill: () => {} }); },
        "22 弃牌阶段虚无牌": card => { M.hand = [card]; M.hand.splice(0, 1);
          W.BattleCards.putMany(b, M, [], "discard", { showDiscard: true });
          W.BattleCards.put(b, M, card, "consumed"); },
      };
      for (const [name, run] of Object.entries(PATHS)) for (const kind of ["敌方归属", "我方原生"]) {
        reset();
        const make = kind === "敌方归属" ? foreign : native;
        // 每条入口按自身判据需要不同的牌型，统一用「可消耗 + 满足入口判据」的构造。
        let card;
        if (name.includes("状态牌") || name.includes("护符") || name.includes("去重")
          || name.includes("勾爪") || name.includes("窃取") || name.includes("神影手"))
          card = make("状态牌", { type: "status", statusKey: "stun", stun: true, void: true });
        else if (name.includes("剪切邪斩")) card = make("闪", { type: "response" });
        else if (name.includes("地雷")) card = make("地雷", { type: "status",
          statusKey: "landmine", landmine: true, landmineAttack: 5 });
        else if (name.includes("大便牌")) card = make("大便", { type: "status",
          statusKey: "poop", poop: true, void: true });
        else if (name.includes("虚无") || name.includes("溢出") || name.includes("弃牌阶段")
          || name.includes("记忆泡泡")) card = make("虚无消耗", { void: true, type: "consume" });
        else if (name.includes("花妖王座")) card = make("花妖秘药", { type: "consume" });
        else card = make("消耗代价", { type: "consume" });
        if (name.includes("剪切邪斩")) card.name = "闪";
        let err = "";
        try { run(card); } catch (e) { err = String(e); }
        const calls = putCalls.slice();
        unwatch();
        out.cases.push({ name, kind, err, ...where(card),
          calls: calls.filter(c => c.name === card.name),
          consumedCalls: calls.filter(c => c.pile === "consumed").length,
          dest: W.CardOwnership.destination(b, M, card)?.uid });
      }
      unwatch();
      // ── 全库消耗类资产清点（技能文本 / 饰品 effect / type:"consume" 卡牌）──
      const units = [].concat(...Object.values(W.GameData.enemies || {}).map(a => a || []),
        W.GameData.characters || [], W.GameData.testEnemies || []);
      const skillTexts = units.flatMap(c => (c.skills || []).map(s => s.text || ""));
      const relicTexts = Object.values(W.GameDataRelics || {}).map(r => r.effect || "");
      const cards = (W.GameData.marketCards || []).concat(W.GameData.eliteCards || [],
        W.GameData.baseDeck || []);
      const CONSUME_SKILLS = ["热血契约", "解答迷惑", "剪切邪斩", "梦穴突袭", "拷贝魔眼",
        "拆解", "偷窃", "虚无"];
      out.census = {
        skillConsumeTexts: skillTexts.filter(t => /消耗牌堆|进入消耗|置入消耗|移入消耗/.test(t)).length,
        relicConsumeTexts: relicTexts.filter(t => /消耗牌|消耗区|进消耗|弃置所有消耗牌/.test(t)).length,
        consumeCards: cards.filter(c => c.type === "consume").length,
        relicCount: Object.keys(W.GameDataRelics || {}).length,
        skillTotal: units.flatMap(c => c.skills || []).length,
        consumeSkillNames: CONSUME_SKILLS.filter(nm =>
          units.flatMap(c => (c.skills || []).map(s => s.name || "")).includes(nm)
          || skillTexts.some(t => t.includes(nm))),
        putGuarded: typeof W.BattleCards.put === "function"
          && typeof W.CardOwnership?.destination === "function",
        pathCount: Object.keys(PATHS).length,
      };
      return out;
    });
    const { cases, census } = O;
    require("fs").writeFileSync("/tmp/724-cases.json", JSON.stringify(cases, null, 1));
    // 落堆判据：被消耗牌必须落在正确阵营的消耗堆，且不进任何弃牌堆、不在手牌里残留。
    // 唯一真相源：CardOwnership.destination 按「牌归属优先、否则 holder 阵营」判落点；
    // 夹具只用入口 holder（勾爪陷阱的 holder 是敌方）与牌 kind 还原该判据。
    const sideOfCase = c => {
      if (c.kind === "敌方归属") return "enemy";
      // 无归属牌按 holder 阵营落堆：直接用 put 调用记录的 holder（唯一真相源同口径）。
      const holder = c.calls[0]?.holder || "a0";
      return holder.startsWith("e") ? "enemy" : "ally";
    };
    const judged = c => {
      const toEnemy = sideOfCase(c) === "enemy";
      const noLeak = !c.inHands;
      if (c.name.includes("魔后刺剑") || c.name.includes("花妖王座"))
        return noLeak && (toEnemy
          ? c.enemyDiscard && !c.allyDiscard && !c.ally && !c.enemy
          : c.allyDiscard && !c.enemyDiscard && !c.ally && !c.enemy);
      return noLeak && (toEnemy
        ? c.enemy && !c.ally && !c.allyDiscard && !c.enemyDiscard
        : c.ally && !c.enemy && !c.allyDiscard && !c.enemyDiscard);
    };
    ck("S1 全库消耗入堆入口矩阵：22 条入口 × 敌方归属牌/我方原生牌 = 44 例全部执行、无异常",
      cases.length === 44 && cases.every(c => !c.err), cases.filter(c => c.err));
    ck("S2 严格无 723 同类 BUG：44 例全部按阵营归堆（花妖王座按改判落堆口径），不串弃牌堆、无手牌残留",
      cases.every(judged), cases.filter(c => !judged(c)).slice(0, 8));
    // putMany 内部调模块局部 put（18）、tenri-ghoul 安装的是 put 包装器（20），
    // 外层 watch 捕获不到这两类调用；它们的落堆正确性由 S2 覆盖，静态「无直接写堆」
    // 由 724 护栏全库断言。其余入口必须捕获到 consumed 调用且带归属判据。
    const watchable = c => !c.name.includes("魔后刺剑") && !c.name.includes("大便牌");
    ck("S3 无绕过守卫：可捕获入口每张被消耗牌都经过 BattleCards.put(consumed)，且调用记录带归属判据",
      cases.filter(watchable).every(c => c.calls.length >= 1)
      && cases.filter(c => watchable(c) && !c.name.includes("花妖王座"))
        .every(c => c.calls.some(x => x.pile === "consumed")),
      cases.filter(c => watchable(c) && (!c.calls.length
        || (!c.name.includes("花妖王座") && !c.calls.some(x => x.pile === "consumed")))).slice(0, 8));
    ck("S4 归属守卫同源：敌方归属牌 destination 指向敌方单位、捕获到的 put 调用 side=enemy",
      cases.filter(c => c.kind === "敌方归属").every(c => (c.dest || "").startsWith("e")
        && c.calls.every(x => x.side === "enemy")),
      cases.filter(c => c.kind === "敌方归属" && !((c.dest || "").startsWith("e")
        && c.calls.every(x => x.side === "enemy"))).slice(0, 8));
    ck("S5 723 修复点（梦穴突袭）与其余 21 条入口双路径全绿，无遗漏的同类 BUG",
      cases.filter(c => c.name.includes("梦穴突袭")).length === 2
      && cases.filter(c => c.name.includes("梦穴突袭")).every(judged)
      && cases.filter(c => !c.name.includes("梦穴突袭")).every(judged),
      cases.filter(c => !judged(c)).map(c => c.name + "/" + c.kind));
    ck("S6 全库清点：技能文本 / 饰品 effect / type:consume 卡牌三类消耗类资产均有覆盖、守卫在位",
      census.skillConsumeTexts > 0 && census.relicConsumeTexts > 0
      && census.consumeCards > 0 && census.relicCount > 20 && census.skillTotal > 200
      && census.consumeSkillNames.length >= 5 && census.putGuarded
      && census.pathCount === 22, census);
    const bad = errors.filter(e => !/favicon|net::ERR_FILE_NOT_FOUND/.test(e));
    ck("S7 全程零 JS 错误", bad.length === 0, bad.slice(0, 5));
  } catch (e) {
    fail++; console.log("FATAL " + (e && e.stack || e));
  } finally {
    await br.close();
  }
  console.log(`\n724 全库消耗类技能与饰品归属复查实机  ${pass} 通过 / ${fail} 失败`);
  process.exit(fail ? 1 : 0);
})();
