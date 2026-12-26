// 682 敌方转换玩家牌复查实机：真实 publish 浏览器，覆盖 convertAs 新建产物 /
// 就地改写（_revertSnapshot）/ 真实 useCard / 681 压缩链，验证归属继承与归还方向。
process.env.PLAYWRIGHT_BROWSERS_PATH = process.env.PLAYWRIGHT_BROWSERS_PATH || "/data/workspace/.pw-browsers";
const path = require("path");
const { chromium } = require(require.resolve("playwright", { paths: [__dirname, "/data/workspace/repo"] }));
const HELP = require(path.join(__dirname, "..", "tests", "helpers", "preview-game.js"));
let pass = 0, fail = 0;
const ck = (n, ok, d) => { if (ok) { pass++; console.log("OK " + n); } else { fail++; console.log("FAIL " + n + (d !== undefined ? " <- " + JSON.stringify(d).slice(0, 1400) : "")); } };
(async () => {
  const br = await chromium.launch({ headless: true, args: ["--no-sandbox"] });
  const p = await br.newPage({ viewport: { width: 1600, height: 1000 } });
  const errors = HELP.collectErrors(p);
  try {
    await HELP.startRegressionBattle(p);
    const O = await p.evaluate(async () => {
      const W = window, st = W.state, out = {};
      const elite = W.DungeonEnemyGroups.fromIds(
        { missionId: "demon_castle", difficultyId: "normal" }, "elite",
        ["dragon_swordsman", "four_general_kasim", "succubus_nurse"], st);
      await W.BattleSetup().create(st, "demon_castle", () => {},
        { test: true, enemies: elite, allyIds: ["preshi", "lokar"] });
      const b = st.battle, ally = b.allies[0], enemy = b.enemies[1], C = () => W.CardOwnership;
      b.phase = 4; b.locked = false; b.activeUid = enemy.uid;
      const deck = u => u.pileStats || u;
      const allyPile = deck(ally), enemyPile = deck(enemy);
      const clear = () => {
        [allyPile, enemyPile].forEach(x => { x.discard.length = 0;
          x.consumed.length = 0; x.deck.length = 0; });
        b.played = []; b.animQueue = []; b.reactionQueue = null;
        b.allies.concat(b.enemies).forEach(u => { u.hand = []; });
      };
      // 敌方手上的「玩家来源牌」：已固化 / 未固化两种形态
      const playerCard = (fixed = true) => ({ name: "杀（普攻）", suit: "♥", type: "slash",
        uid: "pc" + Math.random().toString(36).slice(2), stolenFromUid: ally.uid,
        ...(fixed ? { originSide: "ally" } : {}) });
      const brief = () => ({ ally: allyPile.discard.map(c => ({ name: c.name,
          origin: c.originSide || null, stolen: c.stolenFromUid || null })),
        enemy: enemyPile.discard.map(c => ({ name: c.name,
          origin: c.originSide || null, stolen: c.stolenFromUid || null })) });
      const where = card => ({ side: C().sideOf(b, card),
        trail: C().trailSide(b, card, enemy),
        destSide: C().destination(b, enemy, card)?.side || null,
        destName: C().destination(b, enemy, card)?.name || null });
      const rewrite = (card, name) => {
        const snapshot = { ...card };
        const conv = W.CardUtils.convertAs(name, card,
          { noIntentCost: true, _revertSnapshot: snapshot });
        Object.keys(card).forEach(k => delete card[k]);
        Object.assign(card, conv);
        return card;
      };
      out.ENV = { ally: ally.uid, enemy: enemy.uid,
        canonical: !!W.CardUtils.cloneEntity("魅杀").name };

      // ── H1 convertAs 新建产物（已固化 ally）：代价原牌 + 产物都归我方堆 ──
      {
        clear();
        const cost = playerCard(true);
        enemy.hand = [cost];
        const conv = W.CardUtils.convertAs("魅杀", cost,
          { type: "slash", _entitySourceCard: cost, _entityConversion: true });
        enemy.hand.splice(enemy.hand.indexOf(cost), 1);
        W.BattleCards.put(b, enemy, cost, "discard", { skipAnim: true });
        W.BattleCards.put(b, enemy, conv, "discard", { skipAnim: true });
        out.H1 = { conv: { name: conv.name, from: conv.convertedFrom,
            origin: conv.originSide || null, stolen: conv.stolenFromUid || null,
            where: where(conv) },
          cost: { origin: cost.originSide || null, where: where(cost) }, ...brief() };
      }
      // ── H2 未固化（仅 stolenFromUid）：产物继承 uid，put 时 fix 固化 ally ──
      {
        clear();
        const cost = playerCard(false);
        enemy.hand = [cost];
        const conv = W.CardUtils.convertAs("魅杀", cost, { type: "slash" });
        const convOriginBefore = conv.originSide || null;
        enemy.hand.splice(enemy.hand.indexOf(cost), 1);
        W.BattleCards.put(b, enemy, cost, "discard", { skipAnim: true });
        W.BattleCards.put(b, enemy, conv, "discard", { skipAnim: true });
        out.H2 = { convOriginBefore,
          convStolen: conv.stolenFromUid || null,
          convOriginAfter: conv.originSide || null,
          inAlly: allyPile.discard.filter(c => c.name === "魅杀").map(c => c.originSide || null),
          ...brief() };
      }
      // ── H3 就地改写（_revertSnapshot）：landed 还原副本带 ally，入堆归我方 ──
      {
        clear();
        const cost = playerCard(true);
        enemy.hand = [cost];
        const rw = rewrite(cost, "刺杀");
        const landed = C().landed(rw);
        W.BattleCards.put(b, enemy, rw, "discard", { skipAnim: true });
        const snap = W.BattleCombatTrail?.snapshot?.(rw, enemy, b)
          || (W.BattleCombatTrail({ allUnits: () => b.allies.concat(b.enemies) })).snapshot(rw, enemy, b);
        out.H3 = { rw: { name: rw.name, origin: rw.originSide || null },
          landed: { name: landed.name, origin: landed.originSide || null,
            stolen: landed.stolenFromUid || null },
          trail: snap?._destinationSide || null, where: where(rw), ...brief() };
      }
      // ── H4 敌方真实 useCard 打出转换产物：仍归我方堆 ──
      {
        clear();
        const cost = playerCard(true);
        const conv = W.CardUtils.convertAs("魅杀", cost, { type: "slash" });
        enemy.hand = [conv];
        let used = false, err = "";
        try { used = W.BattleSystem.useCard(st, enemy, ally, conv); }
        catch (e) { err = String(e); }
        out.H4 = { used, err, ...brief(),
          played: (b.played || []).slice(0, 2).map(c => ({ name: c.name,
            side: c._destinationSide || null })) };
      }
      // ── H5 681 压缩链：敌方手中未固化玩家牌固化 ally；转换产物落盘仍 ally ──
      {
        clear();
        const cost = playerCard(false);
        const conv = W.CardUtils.convertAs("魅杀", cost, { type: "slash" });
        enemy.hand = [cost, conv];
        const snap = W.GameStoreCompact.compactSaveData(JSON.parse(JSON.stringify(st)));
        const saved = snap.battle.enemies.find(u => u.uid === enemy.uid)?.hand || [];
        const rebuilt = saved.map(c => W.GameStoreSaveSchema.rebuildCard?.(c)).filter(Boolean);
        out.H5 = { saved, rebuilt: rebuilt.map(c => ({ name: c.name,
            origin: c.originSide || null, side: C().sideOf(b, c) })),
          costOriginAfterFix: cost.originSide || null,
          convOriginAfterFix: conv.originSide || null };
      }
      // ── H6 反向风险对照：产物若不继承归属，会落敌方堆（证明继承不是装饰）──
      {
        clear();
        const cost = playerCard(true);
        const rogue = W.CardUtils.cloneEntity("魅杀", { suit: cost.suit });
        W.BattleCards.put(b, enemy, rogue, "discard", { skipAnim: true });
        out.H6 = { rogueSide: C().sideOf(b, rogue), ...brief() };
      }
      // ── H7 边界：原主 uid 不在场且未固化，敌方转换后落盘（既有口径不臆测阵营）──
      {
        clear();
        const orphan = { name: "杀（普攻）", suit: "♥", type: "slash",
          stolenFromUid: "gone-unit" };
        const conv = W.CardUtils.convertAs("魅杀", orphan, { type: "slash" });
        enemy.hand = [orphan, conv];
        const snap = W.GameStoreCompact.compactSaveData(JSON.parse(JSON.stringify(st)));
        const saved = snap.battle.enemies.find(u => u.uid === enemy.uid)?.hand || [];
        const rebuilt = saved.map(c => W.GameStoreSaveSchema.rebuildCard?.(c)).filter(Boolean);
        out.H7 = { saved, rebuilt: rebuilt.map(c => ({ name: c.name,
          origin: c.originSide || null, side: C().sideOf(b, c) })),
          convStolen: conv.stolenFromUid || null };
      }
      return out;
    });
    const e = O.ENV;
    ck("S1 敌方持已固化玩家牌做 convertAs：产物继承 originSide=ally/stolenFromUid，代价牌与产物同归我方堆",
      O.H1.conv.name === "魅杀" && O.H1.conv.origin === "ally"
      && O.H1.conv.stolen === e.ally && O.H1.conv.where.side === "ally"
      && O.H1.conv.where.destSide === "ally" && O.H1.conv.where.trail === "ally"
      && O.H1.cost.where.destSide === "ally"
      && O.H1.ally.length === 2 && O.H1.enemy.length === 0, O.H1);
    ck("S2 未固化玩家牌做 convertAs：产物继承 uid，真实 put 时 fix 补 originSide=ally，仍归我方堆",
      O.H2.convOriginBefore === null && O.H2.convStolen === e.ally
      && O.H2.convOriginAfter === "ally"
      && O.H2.inAlly.join() === "ally" && O.H2.enemy.length === 0, O.H2);
    ck("S3 就地改写：landed 还原副本保留 ally 归属，入堆副本归我方、战报阵营同源",
      O.H3.rw.name === "刺杀" && O.H3.landed.name === "杀（普攻）"
      && O.H3.landed.origin === "ally" && O.H3.where.side === "ally"
      && O.H3.trail === "ally" && O.H3.ally.length === 1 && O.H3.enemy.length === 0, O.H3);
    ck("S4 敌方真实 useCard 打出转换产物：入堆仍归我方共享堆、出牌区标 ally",
      O.H4.used !== false && !O.H4.err
      && O.H4.ally.some(c => c.name === "魅杀" && c.origin === "ally")
      && O.H4.enemy.length === 0 && O.H4.played.some(x => x.side === "ally"), O.H4);
    ck("S5 681 压缩链：敌方手中未固化玩家牌与转换产物落盘后 originSide=ally 全保留",
      O.H5.costOriginAfterFix === null && O.H5.convOriginAfterFix === null
      && O.H5.saved.length === 2 && O.H5.saved.every(c => c.originSide === "ally")
      && O.H5.rebuilt.length === 2
      && O.H5.rebuilt.every(c => c.origin === "ally" && c.side === "ally"), O.H5);
    ck("S6 反向风险对照：不继承归属的产物才会落敌方堆（继承挂点确有必要）",
      O.H6.rogueSide === null && O.H6.enemy.length === 1 && O.H6.ally.length === 0, O.H6);
    ck("S7 既有边界如实留档：原主 uid 不在场且不固化时不臆测阵营（游戏内阵亡单位仍留 uid）",
      O.H7.convStolen === "gone-unit"
      && O.H7.saved.every(c => c.originSide == null)
      && O.H7.rebuilt.every(c => c.origin === null && c.side === null), O.H7);
    const bad = HELP.relevantErrors(errors);
    ck("S8 真实链零 JS 错误", bad.length === 0, bad);
  } catch (e) { console.log("FATAL " + String(e.stack || e).slice(0, 1800)); fail++; }
  finally { await br.close(); }
  console.log("\n682 敌方转换玩家牌复查实机  " + pass + " 通过 / " + fail + " 失败");
  if (fail) process.exit(1);
})();
