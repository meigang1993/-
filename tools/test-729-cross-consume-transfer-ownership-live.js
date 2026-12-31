// 729 专项实机：① 全库消耗类技能/饰品，敌我双方互相消耗对方卡牌的归属复查；
// ② 非本阵营牌「交给友方角色」后再消耗 / 转换的链式归属复查。
// A：724 的 22 个全库消耗入口镜像到敌方侧持有者 × 3 种牌 = 66 例
//    （我方归属-原主在场 / 我方归属-原主离场 / 敌方原生），724 原 44 例我方侧由回归覆盖。
// B：5 条交牌链（3 通用 × 2 方向 + 2 条产品专项链）× 4 种后续 = 32 例。
process.env.PLAYWRIGHT_BROWSERS_PATH = process.env.PLAYWRIGHT_BROWSERS_PATH || "/data/workspace/.pw-browsers";
const path = require("path");
const { chromium } = require(require.resolve("playwright", { paths: [__dirname, "/data/workspace/repo"] }));
const HELP = require(path.join(__dirname, "..", "tests", "helpers", "preview-game.js"));
let pass = 0, fail = 0;
const ck = (n, ok, d) => { if (ok) { pass++; console.log("OK " + n); } else { fail++; console.log("FAIL " + n + (d !== undefined ? " ← " + JSON.stringify(d).slice(0, 4000) : "")); } };
(async () => {
  const br = await chromium.launch({ headless: true, args: ["--no-sandbox"] });
  const p = await br.newPage({ viewport: { width: 1600, height: 1000 } });
  const errors = HELP.collectErrors(p);
  try {
    await HELP.startRegressionBattle(p);
    const O = await p.evaluate(async () => {
      const W = window, st = W.state, out = { consume: [], transfer: [], census: {} };
      const pool = (W.GameData.enemies.machine_factory || []).filter(e => e.type === "normal");
      await W.BattleSetup().create(st, "machine_factory", () => {}, { test: true,
        allyIds: ["emil", "lokar", "chelsea", "dargalis"], enemies: pool.slice(0, 3) });
      const b = st.battle, M = b.allies[0], L = b.allies[1], E = b.enemies[0], E2 = b.enemies[1];
      const AP = M.pileStats, EP = E.pileStats;
      let n = 0;
      const mk = (name, x = {}) => ({ name, suit: "♠", type: "tactic", power: 0,
        uid: "t729_" + (n++), ...x });
      const native = (name, x = {}) => mk(name, x);
      const allyForeign = (name, x = {}) => mk(name,
        { originSide: "ally", stolenFromUid: M.uid, ...x });
      const allyOrphan = (name, x = {}) => mk(name,
        { originSide: "ally", stolenFromUid: "t729_ghost_uid", ...x });
      const where = c => ({ ally: AP.consumed.includes(c), enemy: EP.consumed.includes(c),
        allyDiscard: AP.discard.includes(c), enemyDiscard: EP.discard.includes(c),
        inHands: b.allies.concat(b.enemies).some(u => (u.hand || []).includes(c)) });
      const locOf = c => c ? ({ allyC: AP.consumed.some(x => x && x.name === c.name
          && x.uid === c.uid && x.originSide === c.originSide),
        enemyC: EP.consumed.some(x => x && x.name === c.name
          && x.uid === c.uid && x.originSide === c.originSide),
        allyD: AP.discard.some(x => x && x.name === c.name
          && x.uid === c.uid && x.originSide === c.originSide),
        enemyD: EP.discard.some(x => x && x.name === c.name
          && x.uid === c.uid && x.originSide === c.originSide) }) : null;
      const ownInfo = c => ({ originSide: c?.originSide, stolenFromUid: c?.stolenFromUid,
        snapOwn: c?._revertSnapshot?.originSide, snapUid: c?._revertSnapshot?.stolenFromUid,
        side: W.CardOwnership.sideOf(b, c),
        landedSide: W.CardOwnership.sideOf(b, W.CardOwnership.landed(c)) });
      const origPut = W.BattleCards.put;
      let putCalls = [];
      const watch = () => {
        putCalls = [];
        W.BattleCards.put = function (bb, holder, card, pile, opts) {
          const landed = W.CardOwnership?.landed?.(card);
          putCalls.push({ holder: holder?.uid, holderSide: holder?.side, pile,
            side: W.CardOwnership?.sideOf?.(bb, card),
            landedSide: W.CardOwnership?.sideOf?.(bb, landed),
            dest: W.CardOwnership?.destination?.(bb, holder, card)?.uid,
            name: card?.name, uid: card?.uid });
          return origPut.call(this, bb, holder, card, pile, opts);
        };
      };
      const unwatch = () => { W.BattleCards.put = origPut; };
      const reset = () => {
        b.animQueue = []; b.played = []; st.battleLog = []; b.locked = false;
        b.fateEyePrompt = null; b.phase = 4; b.activeUid = E.uid;
        b.reactionQueue = null; b.handReveal = null; b.chelseaPhantomHand = null;
        b.catherineStealPicker = null; b.selectedCardIndex = null;
        AP.deck = []; AP.discard = []; AP.consumed = [];
        EP.deck = []; EP.discard = []; EP.consumed = [];
        b.allies.concat(b.enemies).forEach(u => {
          u.hp = u.maxHp = 5000; u.hand = []; u.statuses = []; u.intent = 9;
          u.skills = []; u.ai = "machine_grunt"; u.ref = "";
          u.usedBloodPact = false; u.usedQueenRapier = false; u.noResponse = false;
          u.usedCatherineSteal = false; u.bubbleCards = []; u.pakikiDream = null;
          u.withererMode = null;
          u.deck = u.pileStats.deck; u.discard = u.pileStats.discard;
          u.consumed = u.pileStats.consumed;
          delete u._withererOriginal; delete u._pakikiOriginal; });
        M.ref = "emil"; L.ref = "lokar";
        AP.deck.push(mk("我方牌库"), mk("我方牌库2")); EP.deck.push(mk("敌方牌库"));
        b.allies.concat(b.enemies).forEach(u => { u.deck = u.pileStats.deck; });
        W.RelicSystem.hasEquipped = () => false;
        watch();
      };
      const MIRROR = {
        "01 put基准": card => W.BattleCards.put(b, E, card, "consumed", { skipAnim: true }),
        "02 虚无牌回合结束": card => { E.hand = [card]; W.BattleVoidCards.consumeAtTurnEnd(st, E); },
        "03 判定后状态牌": card => { E.hand = [card];
          W.BattleStatusCardStorage.consumeRemoved(st, E, card, false); },
        "04 盖亚妮丝护符": card => { W.RelicSystem.hasEquipped = (s, u, nm) => u === E;
          W.GaianisAmuletSkills.nullifyStatus(st, E, card, "测试"); },
        "05 梦穴突袭(723修复点)": card => { E.hand = [card]; M.ref = "tenri_pakiki";
          M.skills = [{ name: "梦穴突袭" }];
          W.TenriPakikiCombat.interceptConsume(st, E, M, card,
            { useVirtualKill: () => { E.hp -= 10; } }); },
        "06 热血契约": card => { E2.hand = [card]; E2.usedBloodPact = false;
          const ctx = { selectedHand: () => ({ i: 0, ok: true }),
            moveHand: (state, actor, i, pile) => {
              const [c] = actor.hand.splice(i, 1);
              W.BattleCards.put(state.battle, actor, c, pile, { skipAnim: true });
              return c; } };
          W.BattleCardSpecials({ draw: () => 0 }, ctx).bloodPact(st, E2); },
        "07 拆解状态牌": card => { E.hand = [card]; M.side = "ally";
          const ctx = { putCard: (state, u, c, pile, opts) =>
            W.BattleCards.put(state.battle, u, c, pile, opts) };
          W.BattleCardHandInteractions(ctx, { log: () => {}, reveal: () => {},
            visible: u => (u?.hand || []).filter(c => !c._pendingDraw) })
            .discardTarget(st, M, E, { name: "拆解", discardTarget: true, assassinate: true }); },
        "08 剪切邪斩": card => { E.hand = [card];
          const ctx = { hasSkill: (u, nm) => nm === "剪切邪斩" && u === M };
          W.BattleDodgeCards({ deps: { nextAnim: () => 1 }, ctx,
            canDodge: (threat, c) => c.name === "闪" }).play(st, E, M, [card]); },
        "09 地雷触发": card => { E.hand = [card];
          W.BattleStatusCardTriggers.triggerLandmine(st, E); },
        "10 状态牌去重": card => { const dup = W.BattleStatusCardRegistry.create("stun");
          E.hand = [dup, card]; W.BattleStatusCardRegistry.sync(E, b); },
        "11 勾爪陷阱": card => { E.hand = [card]; E.side = "enemy";
          const ace = W.AceSkills({ alive: u => u && u.hp > 0, visible: u => u.hand || [],
            takeVisible: (u, k) => { const cs = (u.hand || []).slice(0, k || 1);
              cs.forEach(c => u.hand.splice(u.hand.indexOf(c), 1)); return cs; },
            singleKill: () => false, line: () => {} });
          M.ref = "ace"; ace.afterResponse(st, M, E); },
        "12 激光射线": card => { E.hand = [card];
          const hooks = W.EnemyDamageHooks({ hasSkill: () => false,
            machine: { afterDamage: () => {} }, status: { addShock: () => {},
              addHolyScar: () => {}, addPoison: () => {} },
            discardOne: u => (u.hand || []).splice(0, 1)[0] });
          M.ai = "goblin";
          hooks.afterDamage(st, M, E, { name: "杀", type: "slash" }, 10, () => {}); },
        "13 神影手偷状态牌": card => { M.hand = [card];
          b.chelseaPhantomHand = { unitUid: E2.uid, victims: [M.uid], stage: "pick",
            picks: 0 }; E2.skills = [{ name: "怪盗神影手" }];
          W.ChelseaSkills.takeFrom(st, M.uid, { quiet: true, direct: true }); },
        "14 凯瑟琳窃取状态牌": card => { M.hand = [card];
          W.CatherineSkills.resolveSteal(st, E, M,
            { cardName: "窃取", receiverUid: E2.uid }, card); },
        "15 虚无牌溢出弃牌": card => { E.hand = [card];
          W.BattleDiscardOverflow({ visibleHand: u => (u.hand || []).filter(c => !c._pendingDraw).length,
            handLimit: () => 0 }).discardOverflow(st, E); },
        "16 淫气改造溢出弃牌": card => { E.hand = [card];
          W.NoaCharmDiscard({ limitOf: () => 0 }).autoDiscard(st, b, E, 1); },
        "17 记忆泡泡清空": card => { E.ref = "abe_karuna"; E.bubbleCards = [card];
          W.AbeKarunaBubbleZone.endTurn(st, E); },
        "18 魔后刺剑弃消耗牌": card => { E.hand = [card]; E.usedQueenRapier = false;
          W.RelicSystem.hasEquipped = (s, u, nm) => nm === "魔后刺剑" && u === E;
          W.DemonCastleBossCardEffects.queenRapier(st, E,
            { name: "魔后刺剑", queenRapier: true, type: "tactic" }, {}); },
        "19 花妖王座改判落堆": card => {
          E.ai = "four_general_mavica";
          W.RelicSystem.hasEquipped = (s, u, nm) => nm === "花妖王座" && u === E;
          const pile = W.DemonCastleMavicaSkills.redirectUsedConsumable(b, E, card, "consumed");
          W.BattleCards.put(b, E, card, pile, { skipAnim: true }); },
        "20 大便牌put包装器": card => {
          W.TenriGhoulCards?.install?.();
          W.BattleCards.put(b, E, card, "discard", { skipAnim: true }); },
        "21 梦无效化消耗牌": card => { E.hand = [card];
          M.ref = "tenri_pakiki"; M.skills = [{ name: "快乐梦境" }];
          E.pakikiDream = { sourceUid: M.uid, sourceSide: "ally" };
          W.BattleCombatPakikiHooks.intercept(st, E, M, card,
            { putCard: (state, actor, c, pile, opts) =>
              W.BattleCards.put(state.battle, actor, c, pile, opts),
              useVirtualKill: () => {} }); },
        "22 弃牌阶段虚无牌": card => { E.hand = [card]; E.hand.splice(0, 1);
          W.BattleCards.putMany(b, E, [], "discard", { showDiscard: true });
          W.BattleCards.put(b, E, card, "consumed"); },
      };
      // A：22 个敌方侧消耗入口 × 3 种牌（我方归属-原主在场 / 我方归属-原主离场 / 敌方原生）
      for (const [name, run] of Object.entries(MIRROR)) for (const kind of ["我方归属", "我方归属离场", "敌方原生"]) {
        reset();
        const make = kind === "敌方原生" ? native : (kind === "我方归属" ? allyForeign : allyOrphan);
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
        out.consume.push({ name, kind, err, ...where(card),
          calls: calls.filter(c => c.name === card.name),
          dest: W.CardOwnership.destination(b, E, card)?.uid,
          sideOf: W.CardOwnership.sideOf(b, card) });
      }
      unwatch();
      // B：非本阵营牌「交给友方角色」后再消耗 / 转换
      // 交牌链 4 条 × 2 方向（敌方牌→我方友方 / 我方牌→敌方友方）× 4 后续 = 32 例
      const TRANSFERS = {
        "凯瑟琳resolveSteal": (card, victim, receiver, actor) => {
          victim.hand = [card];
          return !!W.CatherineSkills.resolveSteal(st, actor, victim,
            { cardName: "窃取", receiverUid: receiver.uid }, card)
            && receiver.hand.includes(card) ? receiver : null; },
        "神影手takeFrom": (card, victim, receiver) => {
          victim.hand = [card];
          b.chelseaPhantomHand = { unitUid: receiver.uid, victims: [victim.uid],
            stage: "pick", picks: 0 };
          receiver.skills = [{ name: "怪盗神影手" }];
          return !!W.ChelseaSkills.takeFrom(st, victim.uid, { quiet: true, direct: true })
            && receiver.hand.includes(card) ? receiver : null; },
        "米勒giveCards": (card, victim, receiver, actor) => {
          victim.hand = [card]; victim.hand.splice(0, 1);
          card._pendingDraw = true;
          if (!card.stolenFromUid && !card.originSide) card.stolenFromUid = victim.uid;
          receiver.hand.push(card);
          W.BattleCards.syncStatusCards?.(receiver);
          b.animQueue?.push({ type: "giveCards", fromUid: actor.uid, fromSide: actor.side,
            toUid: receiver.uid, toSide: receiver.side, count: 1, cards: [card] });
          W.BattleCards.afterHandLost?.(b, victim);
          return receiver; },
      };
      const AFTER = {
        "put消耗": (holder, card) => {
          holder.hand.splice(holder.hand.indexOf(card), 1);
          W.BattleCards.put(b, holder, card, "consumed", { skipAnim: true });
          return card; },
        "虚无重定向": (holder, card) => {
          holder.hand.splice(holder.hand.indexOf(card), 1);
          card.void = true;
          W.BattleCards.put(b, holder, card, "discard", { skipAnim: true });
          return card; },
        "convertAs后消耗": (holder, card) => {
          holder.hand.splice(holder.hand.indexOf(card), 1);
          const conv = W.CardUtils.convertAs("刺杀", card, { void: true });
          W.BattleCards.put(b, holder, conv, "consumed", { skipAnim: true });
          return conv; },
        "就地改写后消耗": (holder, card) => {
          holder.hand.splice(holder.hand.indexOf(card), 1);
          const snap = { ...card };
          const c = { name: "刺杀", suit: snap.suit, type: "slash", power: 0,
            uid: snap.uid, _revertSnapshot: snap };
          W.BattleCards.put(b, holder, c, "consumed", { skipAnim: true });
          return c; },
      };
      const SPECIAL = {
        "凯瑟琳handleSpecialCard敌方AI": (card, victim, receiver, actor) => {
          victim.hand = [card]; actor.ref = "catherine"; actor.usedCatherineSteal = false;
          const orig = W.GameRandom.sample;
          W.GameRandom.sample = arr => arr[0];
          try { return !!W.CatherineSkills.handleSpecialCard(st, actor, victim,
            { name: "窃取", catherineSteal: true, type: "tactic" })
            && receiver.hand.includes(card) ? receiver : null; }
          finally { W.GameRandom.sample = orig; } },
        "米勒resolveShare": (card, victim, receiver, actor) => {
          victim.hand = [card];
          b.millerShare = { unitUid: victim.uid, cards: [card], indexes: [0] };
          const r = W.MillerSkills.resolveShare(st, receiver.uid,
            { canDiscardCard: () => true, maxCount: 1 });
          return r.ok && r.shared && receiver.hand.includes(card) ? receiver : null; },
      };
      const scenes = [];
      // 通用 3 条（resolveSteal / takeFrom / giveCards 形态）× 2 方向 × 4 后续 = 24 例
      for (const [tn, transfer] of Object.entries(TRANSFERS))
        for (const dir of ["敌方牌→我方友方", "我方牌→敌方友方"])
          for (const [an, after] of Object.entries(AFTER))
            scenes.push({ tn, dir, an, transfer, after });
      // 真实产品专项链：敌方 AI 窃取只交敌方友方（4 例）、米勒收获分享只交我方队友（4 例）
      for (const [an, after] of Object.entries(AFTER)) {
        scenes.push({ tn: "凯瑟琳handleSpecialCard敌方AI", dir: "我方牌→敌方友方",
          an, transfer: SPECIAL["凯瑟琳handleSpecialCard敌方AI"], after });
        // 米勒「收获分享」只在我方队友间交牌：手里已有敌方来源牌的 M 交给 L。
        scenes.push({ tn: "米勒resolveShare", dir: "敌方牌→我方友方",
          an, transfer: SPECIAL["米勒resolveShare"], after, victimOverride: M });
      }
      for (const { tn, dir, an, transfer, after, victimOverride } of scenes) {
            reset();
            const toAlly = dir === "敌方牌→我方友方";
            const victim = victimOverride || (toAlly ? E : M), receiver = toAlly ? L : E2,
              actor = toAlly ? M : E, orig = toAlly ? E : M;
            const card = mk("交牌代价", { originSide: orig.side,
              stolenFromUid: orig.uid, type: "tactic", void: false });
            const srcOwn = ownInfo(card);
            let holder = null, err = "";
            try { holder = transfer(card, victim, receiver, actor); } catch (e) { err = String(e); }
            const handOk = !!holder && holder.hand.includes(card);
            const ownAfter = handOk ? ownInfo(card) : null;
            const destAfter = handOk ? W.CardOwnership.destination(b, holder, card)?.uid : "";
            let finalCard = null;
            if (handOk) { try { finalCard = after(holder, card); } catch (e) { err += "|" + String(e); } }
            const calls = putCalls.slice(); unwatch();
            const landed = finalCard ? W.CardOwnership.landed(finalCard) : null;
            out.transfer.push({ tn, dir, an, err, handOk,
              receiverSide: holder?.side, holderUid: holder?.uid,
              srcOwn, ownAfter, destAfter,
              finalOwn: finalCard ? ownInfo(finalCard) : null,
              landedOwn: landed ? ownInfo(landed) : null,
              calls, ...where(finalCard || card),
              finalUid: finalCard?.uid, srcUid: card.uid,
              inPiles: { allyC: AP.consumed.length, enemyC: EP.consumed.length,
                allyD: AP.discard.length, enemyD: EP.discard.length },
              finalLoc: finalCard ? locOf(W.CardOwnership.landed(finalCard)) : null });
          }
      unwatch();
      out.census = {
        putGuarded: typeof W.BattleCards.put === "function"
          && typeof W.CardOwnership?.destination === "function",
        mirrorPaths: Object.keys(MIRROR).length,
        transferPaths: Object.keys(TRANSFERS).length + Object.keys(SPECIAL).length,
        afterPaths: Object.keys(AFTER).length,
      };
      return out;
    });
    require("fs").writeFileSync("/tmp/729-cases.json", JSON.stringify(O, null, 1));
    const { consume, transfer, census } = O;
    // ── A 组判据 ──
    // 敌方侧消耗者：我方归属牌（含原主离场）→ 我方共享消耗堆 AP；敌方原生无归属 → holder=E → EP。
    const holderSide = c => (c.calls[0]?.holder || "e0").startsWith("a") ? "ally" : "enemy";
    const aDest = c => c.kind === "敌方原生"
      ? (c.calls[0]?.dest || c.dest || "").startsWith(holderSide(c) === "ally" ? "a" : "e")
      : ((c.dest || "").startsWith("a") && c.sideOf === "ally");
    const aJudge = c => {
      const toAlly = c.kind !== "敌方原生" ? true : holderSide(c) === "ally";
      if (c.name.includes("魔后刺剑") || c.name.includes("花妖王座"))
        return !c.inHands && (toAlly
          ? c.allyDiscard && !c.enemyDiscard && !c.ally && !c.enemy
          : c.enemyDiscard && !c.allyDiscard && !c.ally && !c.enemy);
      return !c.inHands && (toAlly
        ? c.ally && !c.enemy && !c.allyDiscard && !c.enemyDiscard
        : c.enemy && !c.ally && !c.allyDiscard && !c.enemyDiscard);
    };
    ck("S1 敌方侧全库消耗入口矩阵：22 入口 × 我方归属(原主在场/离场)/敌方原生 = 66 例全部执行、无异常",
      consume.length === 66 && consume.every(c => !c.err), consume.filter(c => c.err));
    ck("S2 敌我互相消耗无归属 BUG：66 例全部按牌归属归堆（花妖王座按改判落堆口径），不串弃牌堆、无手牌残留",
      consume.every(aJudge), consume.filter(c => !aJudge(c)).slice(0, 8));
    ck("S3 归属守卫同源：我方归属牌 destination 指向我方单位（原主离场仍按固化阵营），敌方原生按 holder 阵营",
      consume.every(aDest), consume.filter(c => !aDest(c)).slice(0, 8));
    const watchable = c => !c.name.includes("魔后刺剑") && !c.name.includes("大便牌");
    ck("S4 无绕过守卫：可捕获入口每张被消耗牌都经过 BattleCards.put(consumed)，调用记录 dest 与 side 同源",
      consume.filter(watchable).every(c => c.calls.length >= 1
        && c.calls.every(x => x.dest && x.landedSide === x.side
          && (x.side === "ally" ? x.dest.startsWith("a") : x.dest.startsWith("e")
            || x.side === null))),
      consume.filter(watchable).filter(c => !c.calls.length
        || !c.calls.every(x => x.dest && x.landedSide === x.side)).slice(0, 6));
    ck("S5 723 修复点（梦穴突袭）在敌方持有我方牌方向也全绿，22 入口无遗漏同类 BUG",
      consume.filter(c => c.name.includes("梦穴突袭")).length === 3
      && consume.filter(c => c.name.includes("梦穴突袭")).every(c => aJudge(c) && aDest(c)),
      consume.filter(c => c.name.includes("梦穴突袭")));
    // ── B 组判据 ──
    const bSide = c => c.dir === "敌方牌→我方友方" ? "enemy" : "ally";
    const bDestSide = c => c.dir === "敌方牌→我方友方" ? "e" : "a";
    const bJudge = c => {
      const L = c.finalLoc;
      const toEnemy = bSide(c) === "enemy";
      return !!L && !c.inHands && (toEnemy
        ? L.enemyC && !L.allyC && !L.allyD && !L.enemyD
        : L.allyC && !L.enemyC && !L.allyD && !L.enemyD);
    };
    ck("S6 交牌链矩阵：3 通用链 × 2 方向 × 4 后续 + 敌方 AI 窃取/米勒收获分享各 4 例 = 32 例全部真实交到友方手里、无异常",
      transfer.length === 32 && transfer.every(c => !c.err && c.handOk),
      transfer.filter(c => c.err || !c.handOk).slice(0, 8));
    ck("S7 交到友方手里后归属不丢：originSide/stolenFromUid 保留、sideOf 仍为原阵营、destination 不回落接收者",
      transfer.every(c => c.srcOwn.side === bSide(c) && c.ownAfter
        && c.ownAfter.side === bSide(c)
        && c.ownAfter.originSide === bSide(c)
        && c.srcOwn.stolenFromUid === c.ownAfter.stolenFromUid
        && c.destAfter.startsWith(bDestSide(c))),
      transfer.filter(c => !(c.srcOwn.side === bSide(c) && c.ownAfter && c.ownAfter.side === bSide(c)
        && c.ownAfter.originSide === bSide(c)
        && c.srcOwn.stolenFromUid === c.ownAfter.stolenFromUid
        && c.destAfter.startsWith(bDestSide(c)))).slice(0, 8));
    ck("S8 32 例「交牌后再消耗/转换」最终入堆副本归原阵营消耗堆，不回落 holder、不串弃牌堆、无手牌残留",
      transfer.every(bJudge), transfer.filter(c => !bJudge(c)).slice(0, 8)
        .map(c => ({ tn: c.tn, dir: c.dir, an: c.an, finalLoc: c.finalLoc,
          where: { ally: c.ally, enemy: c.enemy, inHands: c.inHands } })));
    ck("S9 convertAs / 就地改写 landed 副本保留归属，每次 put 的 dest 与 side 同源、无绕过守卫直接写堆",
      transfer.every(c => c.finalOwn && c.landedOwn
        && c.finalOwn.side === bSide(c)
        && c.landedOwn.side === bSide(c)
        && c.calls.length >= 1
        && c.calls.every(x => x.dest && x.dest.startsWith(bDestSide(c))
          && x.landedSide === x.side && x.side === bSide(c))),
      transfer.filter(c => !(c.finalOwn && c.landedOwn && c.finalOwn.side === bSide(c) && c.landedOwn.side === bSide(c)
        && c.calls.length >= 1 && c.calls.every(x => x.dest
          && x.dest.startsWith(bDestSide(c)) && x.landedSide === x.side
          && x.side === bSide(c)))).slice(0, 6));
    ck("S10 全库清点：22 敌方侧消耗入口 / 5 交牌链 / 4 后续动作齐备，归属守卫在位",
      census.putGuarded && census.mirrorPaths === 22 && census.transferPaths === 5
      && census.afterPaths === 4, census);
    const bad = errors.filter(e => !/favicon|net::ERR_FILE_NOT_FOUND/.test(e));
    ck("S11 全程零 JS 错误", bad.length === 0, bad.slice(0, 5));
  } catch (e) { fail++; console.log("FATAL " + (e && e.stack || e)); }
  finally { await br.close(); }
  console.log(`\n729 敌我互相消耗 / 交牌后消耗转换归属复查  ${pass} 通过 / ${fail} 失败`);
  process.exit(fail ? 1 : 0);
})();
