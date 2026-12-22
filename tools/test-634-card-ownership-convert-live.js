// 634 卡牌归属 × 转换 · 真实 publish 浏览器实机
// 用户「检查卡牌归属，不是自己队伍的卡牌被转换后归属是否继承」。
// 真实 BattleSetup 三怪池 + 真实 CardOwnership / BattleCards.put /
// BattleSystem.useCard；覆盖两类转换：就地改写（_revertSnapshot）与
// convertAs 新建产物，逐项验入堆落点、入堆副本归属、战报/出牌区阵营同源。
process.env.PLAYWRIGHT_BROWSERS_PATH = process.env.PLAYWRIGHT_BROWSERS_PATH || "/data/workspace/.pw-browsers";
const path = require("path");
const { chromium } = require(require.resolve("playwright", { paths: [__dirname, "/data/workspace/repo"] }));
const HELP = require(path.join(__dirname, "..", "tests", "helpers", "preview-game.js"));
const R = [];
const ck = (n, ok, d) => { R.push([n, !!ok]); console.log(`${ok ? "OK" : "FAIL"} ${n}${d !== undefined ? " — " + JSON.stringify(d).slice(0, 1400) : ""}`); };

(async () => {
  const br = await chromium.launch({ headless: true });
  const page = await br.newPage({ viewport: { width: 1600, height: 1000 } });
  const errors = HELP.collectErrors(page);
  try {
    await HELP.startRegressionBattle(page);
    const O = await page.evaluate(async () => {
      const W = window, st = W.state, out = {};
      const elite = W.DungeonEnemyGroups.fromIds(
        { missionId: "demon_castle", difficultyId: "normal" }, "elite",
        ["dragon_swordsman", "four_general_kasim", "succubus_nurse"], st);
      await W.BattleSetup().create(st, "demon_castle", () => {},
        { test: true, enemies: elite, allyIds: ["preshi", "lokar"] });
      const b = st.battle, ally = b.allies[0], enemy = b.enemies[1];
      b.phase = 4; b.locked = false; b.activeUid = ally.uid;
      const deck = u => u.pileStats || u;
      const C = () => W.CardOwnership;
      const enemyCard = (name, suit, type) => ({ name, type: type || "slash",
        suit: suit || "♠", stolenFromUid: enemy.uid, originSide: "enemy" });
      const ownCard = (name, suit, type) => ({ name, type: type || "slash",
        suit: suit || "♠" });
      const clear = () => {
        [ally, enemy].forEach(u => { deck(u).discard.length = 0;
          deck(u).consumed.length = 0; deck(u).deck.length = 0; });
        b.played = []; b.animQueue = []; st.log = [];
        ally.hand = []; enemy.hand = [];
        b.reactionQueue = null; b.counterTrigger = null;
      };
      const brief = u => ({ ally: deck(ally).discard.map(c => ({ name: c.name,
          origin: c.originSide || null, stolen: c.stolenFromUid || null })),
        enemy: deck(enemy).discard.map(c => ({ name: c.name,
          origin: c.originSide || null, stolen: c.stolenFromUid || null })),
        played: (b.played || []).slice(0, 2).map(c => ({ name: c.name,
          side: c._destinationSide, origin: c.originSide || null })), u });
      const where = card => ({ side: C().sideOf(b, card),
        trail: C().trailSide(b, card, ally),
        dest: C().destination(b, ally, card)?.name,
        destSide: C().destination(b, ally, card)?.side });
      // 就地改写 + _revertSnapshot（冰心双刺剑同款）
      const rewrite = (card, name, extra) => {
        const snapshot = { ...card };
        const conv = W.CardUtils.convertAs(name, card,
          { noIntentCost: true, _revertSnapshot: snapshot, ...(extra || {}) });
        Object.keys(card).forEach(k => delete card[k]);
        Object.assign(card, conv);
        return card;
      };
      out.ENV = { ally: ally.uid, enemy: enemy.uid,
        landedIsSame: C().landed(ownCard("杀（普攻）")) !== null,
        cleanKeeps: !!W.CardUtils.clean(enemyCard("杀（普攻）")).originSide };

      // A1 landed 归一化：无快照返回原对象；有快照返回还原副本（带归属）
      {
        const plain = ownCard("杀（普攻）"), ec = enemyCard("杀（普攻）");
        const rw = rewrite(ec, "刺杀");
        const landed = C().landed(rw);
        out.A1 = { plainSame: C().landed(plain) === plain,
          rw: { name: rw.name, origin: rw.originSide || null },
          landed: { name: landed.name, origin: landed.originSide || null,
            stolen: landed.stolenFromUid || null },
          where: where(rw), landedWhere: where(landed) };
      }
      // A2 真实 put：敌方来源的就地改写牌归还敌方堆，出牌区阵营同源
      {
        clear();
        const ec = enemyCard("杀（普攻）", "♠");
        const rw = rewrite(ec, "刺杀");
        W.BattleCards.put(b, ally, rw, "discard",
          { skipAnim: true, showDiscard: true });
        out.A2 = { ...brief("A2"),
          fixOrigin: C().sideOf(b, rw), trail: C().trailSide(b, rw, ally),
          dest: C().destination(b, ally, rw)?.name };
      }
      // A3 真实 useCard 链：改写态牌打出，入堆副本归敌方、played 标 enemy
      {
        clear();
        const ec = enemyCard("杀（普攻）", "♠");
        const rw = rewrite(ec, "刺杀");
        ally.hand = [rw];
        let used = false;
        try { used = W.BattleSystem.useCard(st, ally, b.enemies[0], rw); } catch (e) { out.A3err = String(e); }
        out.A3 = { used, ...brief("A3"), logs: (st.log || []).map(x => String(x.text || x)).slice(0, 8) };
      }
      // A4 快乐玩具 / 狂化式就地改写：归属字段不被改写，落点仍敌方
      {
        clear();
        const ec = enemyCard("整理箱", "♥", "tactic");
        const orig = { name: ec.name, type: ec.type };
        ["name", "type"].forEach(k => delete ec[k]);
        ec._pakikiOriginal = orig;
        Object.assign(ec, { name: "淫杀", type: "slash", convertedFrom: "整理箱",
          _pakikiHappyToy: true });
        W.BattleCards.put(b, ally, ec, "discard",
          { skipAnim: true, showDiscard: true });
        out.A4 = { ...brief("A4"), where: where(ec),
          origin: ec.originSide, stolen: ec.stolenFromUid };
      }
      // A5 我方自己的牌就地改写：落点仍我方，不误漂敌方
      {
        clear();
        const oc = ownCard("杀（普攻）", "♠");
        const rw = rewrite(oc, "刺杀");
        W.BattleCards.put(b, ally, rw, "discard",
          { skipAnim: true, showDiscard: true });
        out.A5 = { ...brief("A5"), where: where(rw) };
      }
      // A6 读档口径：只有 originSide、stolenFromUid 已丢，改写牌仍归还敌方堆
      {
        clear();
        const ec = enemyCard("杀（普攻）", "♠");
        delete ec.stolenFromUid;
        const rw = rewrite(ec, "刺杀");
        W.BattleCards.put(b, ally, rw, "discard",
          { skipAnim: true, showDiscard: true });
        out.A6 = { ...brief("A6"), where: where(rw) };
      }
      // A7 fix 固化到 landed：快照只有 stolenFromUid、无 originSide；
      // 走真实 put（产品路径只生成一次 landed，fix 写的就是入堆那份）
      {
        clear();
        const ec = enemyCard("杀（普攻）", "♠");
        delete ec.originSide;
        const rw = rewrite(ec, "刺杀");
        W.BattleCards.put(b, ally, rw, "discard", { skipAnim: true });
        const landed = deck(enemy).discard.slice(-1)[0];
        out.A7 = { landedOrigin: landed?.originSide || null,
          landedStolen: landed?.stolenFromUid || null,
          where: where(rw), ...brief("A7") };
      }
      // A8 convertAs 新建产物：635 续轮起继承代价牌归属，代价原牌与产物同归敌方堆
      {
        clear();
        const cost = enemyCard("杀（普攻）", "♥");
        const conv = W.CardUtils.convertAs("魅杀", cost,
          { type: "slash", _entitySourceCard: cost, _entityConversion: true });
        W.BattleCards.put(b, ally, cost, "discard", { skipAnim: true });
        W.BattleCards.put(b, ally, conv, "discard", { skipAnim: true });
        out.A8 = { ...brief("A8"), conv: where(conv), cost: where(cost),
          convName: conv.name, convertedFrom: conv.convertedFrom,
          hasSource: !!conv._entitySourceCard };
      }
      // A9 战报快照 trailSide 与入堆同源（真实 BattleCombatTrail.snapshot）
      {
        clear();
        const ec = enemyCard("杀（普攻）", "♠");
        const rw = rewrite(ec, "刺杀");
        const snap = W.BattleCombatTrail?.snapshot?.(rw, ally, b)
          || (W.BattleCombatTrail({ allUnits: () => b.allies.concat(b.enemies) })).snapshot(rw, ally, b);
        out.A9 = { name: snap?.name, destSide: snap?._destinationSide,
          origin: snap?.originSide || null,
          putDest: C().destination(b, ally, rw)?.side,
          trail: C().trailSide(b, rw, ally) };
      }
      // A10 重洗再打出不漂移：从敌方堆摸回这张牌，再打出应仍归敌方堆
      {
        clear();
        const ec = enemyCard("杀（普攻）", "♠");
        const rw = rewrite(ec, "刺杀");
        W.BattleCards.put(b, ally, rw, "discard", { skipAnim: true });
        const landed = deck(enemy).discard.slice(-1)[0];
        deck(enemy).discard.pop();
        ally.hand = [landed];
        let used = false;
        try { used = W.BattleSystem.useCard(st, ally, b.enemies[0], landed); } catch (e) { out.A10err = String(e); }
        out.A10 = { used, ...brief("A10"), landedOrigin: landed?.originSide || null,
          logs: (st.log || []).map(x => String(x.text || x)).slice(0, 6) };
      }
      return out;
    });

    ck("A1 landed 归一化：无快照返回原对象；就地改写牌与还原副本都带归属",
      O.A1.plainSame === true && O.A1.rw.name === "刺杀"
      && O.A1.rw.origin === "enemy" && O.A1.landed.name === "杀（普攻）"
      && O.A1.landed.origin === "enemy" && O.A1.landed.stolen === O.ENV.enemy
      && O.A1.where.side === "enemy" && O.A1.where.trail === "enemy"
      && O.A1.where.destSide === "enemy", O.A1);
    ck("A2 敌方来源改写牌真实 put：归还敌方堆、入堆副本带 originSide、出牌区标 enemy",
      O.A2.ally.length === 0 && O.A2.enemy.length === 1
      && O.A2.enemy[0].name === "杀（普攻）" && O.A2.enemy[0].origin === "enemy"
      && O.A2.enemy[0].stolen === O.ENV.enemy
      && O.A2.played[0]?.name === "刺杀" && O.A2.played[0]?.side === "enemy"
      && O.A2.fixOrigin === "enemy" && O.A2.trail === "enemy"
      && O.A2.dest === "四大将凯西姆", O.A2);
    ck("A3 真实 useCard 链：改写态牌打出后入堆副本仍归敌方、零报错",
      O.A3.used !== false && !O.A3err
      && O.A3.enemy.some(c => c.name === "杀（普攻）" && c.origin === "enemy")
      && O.A3.played[0]?.side === "enemy"
      && O.A3.logs.some(x => x.includes("使用刺杀")), O.A3);
    ck("A4 快乐玩具式就地改写：归属字段不被改写，落点与战报仍 enemy",
      O.A4.ally.length === 0 && O.A4.enemy.length === 1
      && O.A4.enemy[0].origin === "enemy"
      && O.A4.origin === "enemy" && O.A4.stolen === O.ENV.enemy
      && O.A4.where.side === "enemy" && O.A4.played[0]?.side === "enemy", O.A4);
    ck("A5 我方自己的牌就地改写：落点仍我方，不误漂敌方",
      O.A5.ally.length === 1 && O.A5.enemy.length === 0
      && O.A5.where.destSide === "ally" && O.A5.played[0]?.side === "ally", O.A5);
    ck("A6 读档口径：只有 originSide、无 stolenFromUid 的改写牌仍归还敌方堆",
      O.A6.ally.length === 0 && O.A6.enemy.length === 1
      && O.A6.enemy[0].origin === "enemy"
      && O.A6.where.destSide === "enemy", O.A6);
    ck("A7 fix 固化写到 landed：快照仅 stolenFromUid 时真实入堆副本补上 originSide",
      O.A7.landedOrigin === "enemy" && O.A7.landedStolen === O.ENV.enemy
      && O.A7.where.side === "enemy" && O.A7.enemy.length === 1
      && O.A7.ally.length === 0, O.A7);
    ck("A8 convertAs 新建产物 635 起继承归属：代价原牌与产物同归敌方堆",
      O.A8.convName === "魅杀" && O.A8.convertedFrom === "杀（普攻）"
      && O.A8.hasSource === true && O.A8.conv.side === "enemy"
      && O.A8.conv.destSide === "enemy" && O.A8.cost.destSide === "enemy"
      && O.A8.enemy.some(c => c.name === "杀（普攻）" && c.origin === "enemy")
      && O.A8.enemy.some(c => c.name === "魅杀" && c.origin === "enemy")
      && O.A8.ally.length === 0, O.A8);
    ck("A9 战报快照 _destinationSide 与 put 落点、trailSide 三者同源",
      O.A9.name === "刺杀" && O.A9.destSide === "enemy"
      && O.A9.putDest === "enemy" && O.A9.trail === "enemy", O.A9);
    ck("A10 重洗再打出不漂移：从敌方堆摸回的牌打出后仍归敌方堆",
      O.A10.used !== false && !O.A10err && O.A10.landedOrigin === "enemy"
      && O.A10.enemy.some(c => c.origin === "enemy")
      && O.A10.ally.length === 0, O.A10);

    const bad = errors.filter(e => !/favicon|404 \(Not Found\)|net::ERR_FILE_NOT_FOUND/.test(e));
    ck("E1 真实链零 JS 错误 / 版本戳为当前 build",
      bad.length === 0 && /^20260915-\d+$/.test(await page.evaluate(
        () => document.querySelector('meta[name="game-build"]')?.content || "")),
      { errors: bad.slice(0, 4) });

    const fails = R.filter(x => !x[1]);
    console.log(`\n634 卡牌归属 × 转换真实浏览器实机 ${R.length - fails.length} / ${R.length}`);
    if (fails.length) { console.log("RED=" + fails.map(x => x[0].slice(0, 3)).join()); process.exitCode = 1; }
    await br.close();
  } catch (e) {
    console.error("FATAL", e);
    await br.close();
    process.exit(1);
  }
})();
