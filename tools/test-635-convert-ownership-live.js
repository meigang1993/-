// 635 convertAs 转换产物归属继承 · 真实 publish 浏览器实机
// 用户「convertAs 新建产物类补上，可能偷到的不是自己队伍的卡牌被转换，
// 牌库可能永久失去或增加」。真实 BattleSetup + CardUtils.convertAs +
// 各技能真实模块入口 + BattleCards.put / BattleSystem.useCard 结算链；
// 覆盖 7 类转换技能，逐项验产物归属继承、入堆落点、战报同源与牌库守恒。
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
      b.phase = 4; b.locked = false; b.activeUid = ally.uid; b.intent = 3;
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
        delete ally.usedCrazyShooting; delete ally.usedPakikiGloveTurn;
        ["usedDemonPoker", "usedSuccubusFork", "usedAssassinLatex"]
          .forEach(k => delete ally[k]);
      };
      const count = u => deck(u).discard.length + deck(u).consumed.length
        + deck(u).deck.length + (u.hand || []).length;
      const brief = () => ({ allyN: count(ally), enemyN: count(enemy),
        allyCards: deck(ally).discard.map(c => ({ name: c.name, origin: c.originSide || null })),
        enemyCards: deck(enemy).discard.map(c => ({ name: c.name, origin: c.originSide || null })),
        played: (b.played || []).slice(0, 2).map(c => ({ name: c.name,
          side: c._destinationSide, origin: c.originSide || null })) });
      const useCard = (state, actor, target, card) => W.BattleSystem.useCard(state, actor, target, card);
      const moveHand = (state, actor, i, pile, opts) => {
        const [c] = actor.hand.splice(i, 1);
        W.BattleCards.put(state.battle, actor, c, pile, opts);
        return c;
      };
      const where = card => ({ side: C().sideOf(b, card),
        dest: C().destination(b, ally, card)?.side,
        trail: C().trailSide(b, card, ally) });

      // A. 单一真相源：inheritOwnership / convertAs 对三类代价牌
      {
        const ec = enemyCard("杀（普攻）", "♥"), oc = ownCard("杀（普攻）", "♥");
        const rw = enemyCard("杀（普攻）", "♠"), snap = { ...rw };
        const conv = W.CardUtils.convertAs("刺杀", rw, { _revertSnapshot: snap });
        Object.keys(rw).forEach(k => delete rw[k]); Object.assign(rw, conv);
        out.A = {
          enemy: C().inheritOwnership(ec), own: C().inheritOwnership(oc),
          rewritten: C().inheritOwnership(rw),
          convEnemy: (() => { const c = W.CardUtils.convertAs("淫杀", ec,
            { _entityConversion: true }); return { name: c.name,
            origin: c.originSide || null, stolen: c.stolenFromUid || null, ...where(c) }; })(),
          convOwn: (() => { const c = W.CardUtils.convertAs("淫杀", oc,
            { _entityConversion: true }); return { name: c.name,
            origin: c.originSide || null, ...where(c) }; })(),
          extraOverride: W.CardUtils.convertAs("淫杀", ec,
            { originSide: "ally" }).originSide,
        };
      }

      // B1 淫技技师手套（真实 TenriPakikiCards.useGlove）
      {
        clear();
        const cost = enemyCard("杀（普攻）", "♥");
        ally.hand = [cost];
        const before = { ally: count(ally), enemy: count(enemy) };
        W.TenriPakikiCards.useGlove(st, ally, b.enemies[0],
          { name: "淫技技师手套", type: "skill" }, { useCard });
        out.B1 = { before, ...brief(),
          logs: (st.log || []).map(x => String(x.text || x)).slice(0, 6) };
      }
      // B2 疯狂射击（真实 CarlosSkills.crazyShooting）
      {
        clear();
        const cost = enemyCard("杀（普攻）", "♥");
        ally.hand = [cost]; b.selectedCardIndex = 0;
        const before = { ally: count(ally), enemy: count(enemy) };
        W.CarlosSkills.crazyShooting(st, ally, {},
          { selectedCostCard: () => 0, useCard });
        out.B2 = { before, ...brief(),
          logs: (st.log || []).map(x => String(x.text || x)).slice(0, 6) };
      }
      // 工厂装配：真实 BattleCardActiveRelics（鬼王扑克 / 魅魔钢叉 / 刺客胶衣）
      const relics = W.BattleCardActiveRelics({}, {
        selectedHand: (state, actor) => ({ i: 0, card: actor.hand[0], ok: !!actor.hand[0] }),
        moveHand,
        putMany: (state, actor, cards, pile, opts) =>
          W.BattleCards.putMany(state.battle, actor, cards, pile, opts),
        useCard,
      });
      const relicCard = name => ({ name, type: "skill", _skill: true });
      // B3 鬼王扑克
      {
        clear();
        ally.hand = [enemyCard("杀（普攻）", "♥")];
        (st.testEquipment ||= {}).preshi = ["鬼王扑克"];
        const before = { ally: count(ally), enemy: count(enemy) };
        const done = relics.demonPoker(st, ally, b.enemies[0], relicCard("鬼王扑克"));
        out.B3 = { done, before, ...brief() };
      }
      // B4 魅魔钢叉
      {
        clear();
        ally.hand = [enemyCard("杀（普攻）", "♥")];
        (st.testEquipment ||= {}).preshi = ["魅魔钢叉"];
        const before = { ally: count(ally), enemy: count(enemy) };
        const done = relics.succubusFork(st, ally, b.enemies[0], relicCard("魅魔钢叉"));
        out.B4 = { done, before, ...brief() };
      }
      // B5 刺客胶衣
      {
        clear();
        ally.hand = [enemyCard("杀（普攻）", "♠")];
        (st.testEquipment ||= {}).preshi = ["刺客胶衣"];
        const before = { ally: count(ally), enemy: count(enemy) };
        const done = relics.assassinLatex(st, ally, b.enemies[0], relicCard("刺客胶衣"));
        out.B5 = { done, before, ...brief() };
      }
      // B6 无脑冲撞（真实 carrierRamMove → 真实 useCard，产物真正入堆）
      {
        clear();
        ally.hand = [enemyCard("杀（普攻）", "♠")];
        const savedAi = ally.ai; ally.ai = "ruins_carrier";
        const before = { ally: count(ally), enemy: count(enemy) };
        const mv = W.RuinsCarrierRam.carrierRamMove(st, ally);
        const convInfo = mv && { name: mv.card.name,
          origin: mv.card.originSide || null, stolen: mv.card.stolenFromUid || null,
          dest: C().destination(b, ally, mv.card)?.side };
        let used = false;
        if (mv) try { used = W.BattleSystem.useCard(st, ally, mv.target, mv.card); }
          catch (e) { out.B6err = String(e); }
        ally.ai = savedAi;
        out.B6 = { before, convInfo, used, ...brief() };
      }
      // B7 终焉鬼影斩（产物走 virtualPlay 动画，不入堆）：真实 extra + 真实 put 代价牌
      {
        clear();
        const cost = enemyCard("杀（普攻）", "♠");
        ally.hand = [cost];
        const before = { ally: count(ally), enemy: count(enemy) };
        const slash = W.CardUtils.convertAs("魔杀", cost,
          { dark: true, _entitySourceCard: cost });
        ally.hand.splice(0, 1);
        W.BattleCards.put(b, ally, cost, "discard",
          { showDiscard: true, skipAnim: true });
        out.B7 = { before, slash: { name: slash.name,
          origin: slash.originSide || null, stolen: slash.stolenFromUid || null,
          ...where(slash) }, ...brief() };
      }
      // C 守恒总账：敌方来源牌转换并打出入堆（撞杀产物真正入堆）
      {
        clear();
        ally.hand = [enemyCard("杀（普攻）", "♠")];
        const savedAi = ally.ai; ally.ai = "ruins_carrier";
        const before = { ally: count(ally), enemy: count(enemy),
          allyDiscard: deck(ally).discard.length, enemyDiscard: deck(enemy).discard.length };
        const mv = W.RuinsCarrierRam.carrierRamMove(st, ally);
        if (mv) W.BattleSystem.useCard(st, ally, mv.target, mv.card);
        ally.ai = savedAi;
        const after = { ally: count(ally), enemy: count(enemy),
          allyDiscard: deck(ally).discard.length, enemyDiscard: deck(enemy).discard.length };
        out.C = { before, after,
          allyDiscardNames: deck(ally).discard.map(c => c.name),
          enemyDiscardNames: deck(enemy).discard.map(c => c.name),
          enemyOrigins: deck(enemy).discard.map(c => c.originSide || null),
          played: (b.played || []).slice(0, 3).map(c => ({ name: c.name, side: c._destinationSide })) };
      }
      // D 我方原生牌被转换：行为不变（产物不带归属、落我方堆）
      {
        clear();
        ally.hand = [ownCard("杀（普攻）", "♠")];
        const savedAi = ally.ai; ally.ai = "ruins_carrier";
        const before = { ally: count(ally), enemy: count(enemy) };
        const mv = W.RuinsCarrierRam.carrierRamMove(st, ally);
        const convInfo = mv && { name: mv.card.name,
          origin: mv.card.originSide || null,
          dest: C().destination(b, ally, mv.card)?.side };
        if (mv) W.BattleSystem.useCard(st, ally, mv.target, mv.card);
        ally.ai = savedAi;
        out.D = { before, convInfo, ...brief() };
      }
      return out;
    });

    ck("A1 inheritOwnership 单一真相源：敌方牌带两字段 / 我方牌空 / 改写态从快照带出",
      O.A.enemy.stolenFromUid === O.A.convEnemy.stolen
      && O.A.enemy.originSide === "enemy"
      && Object.keys(O.A.own).length === 0
      && O.A.rewritten.originSide === "enemy"
      && O.A.rewritten.stolenFromUid === O.A.enemy.stolenFromUid, O.A);
    ck("A2 convertAs 敌方来源产物继承归属：落点与战报同为 enemy；extra 仍可显式覆盖",
      O.A.convEnemy.name === "淫杀" && O.A.convEnemy.origin === "enemy"
      && O.A.convEnemy.stolen === O.A.enemy.stolenFromUid
      && O.A.convEnemy.side === "enemy" && O.A.convEnemy.dest === "enemy"
      && O.A.convEnemy.trail === "enemy" && O.A.extraOverride === "ally", O.A);
    ck("A3 convertAs 我方原生牌产物不继承：无归属字段、落点与战报仍 ally",
      O.A.convOwn.name === "淫杀" && O.A.convOwn.origin === null
      && O.A.convOwn.dest === "ally" && O.A.convOwn.trail === "ally", O.A);
    const skills = [
      ["B1", "淫技技师手套", "淫杀"], ["B2", "疯狂射击", "机枪扫杀"],
      ["B3", "鬼王扑克", null], ["B4", "魅魔钢叉", "魅杀"],
      ["B5", "刺客胶衣", "刺杀"], ["B6", "无脑冲撞", "撞杀"],
    ];
    for (const [id, label, product] of skills) {
      const x = O[id];
      const playedName = product || (x.played[0]?.name || "");
      ck(`${id} ${label}：敌方来源代价牌归还敌方堆 / 产物带敌方归属 / 战报标 enemy / 我方堆零增加`,
        x.before.ally === 1 && x.allyN === 0 && x.enemyN >= 1
        && x.enemyCards.every(c => c.origin === "enemy")
        && x.played[0]?.side === "enemy"
        && x.played[0]?.origin === "enemy"
        && (!product || x.played[0]?.name === playedName
          || x.enemyCards.some(c => c.name === product)), x);
    }
    ck("B6 无脑冲撞产物真正入堆：撞杀带 originSide:enemy 归还敌方堆，不落我方",
      O.B6.convInfo?.name === "撞杀" && O.B6.convInfo?.origin === "enemy"
      && O.B6.convInfo?.dest === "enemy" && O.B6.used !== false && !O.B6err
      && O.B6.enemyCards.some(c => c.name === "撞杀" && c.origin === "enemy")
      && O.B6.allyCards.length === 0, O.B6);
    ck("B7 终焉鬼影斩产物继承：魔杀带敌方归属、落点与战报同源，代价牌归还敌方堆",
      O.B7.slash.name === "魔杀" && O.B7.slash.origin === "enemy"
      && O.B7.slash.dest === "enemy" && O.B7.slash.trail === "enemy"
      && O.B7.before.ally === 1 && O.B7.allyN === 0 && O.B7.enemyN === 1
      && O.B7.enemyCards.length === 1 && O.B7.allyCards.length === 0
      && O.B7.played[0]?.side === "enemy", O.B7);
    ck("C 牌库守恒总账：偷来的敌方牌转换 + 打出入堆后，我方零增加、两张都归敌方且同标 enemy",
      O.C.before.ally === 1 && O.C.after.ally === 0
      && O.C.after.enemy === O.C.before.enemy + 2
      && O.C.after.allyDiscard === 0 && O.C.after.enemyDiscard === 2
      && O.C.enemyDiscardNames.join() === "杀（普攻）,撞杀"
      && O.C.enemyOrigins.join() === "enemy,enemy"
      && O.C.played.every(p => p.side === "enemy"), O.C);
    ck("D 我方原生牌转换行为不变：产物不带归属、落我方堆（原牌 + 产物），敌方零变化",
      O.D.convInfo?.name === "撞杀" && O.D.convInfo?.origin === null
      && O.D.convInfo?.dest === "ally"
      && O.D.allyCards.length === 2 && O.D.enemyCards.length === 0
      && O.D.played[0]?.side === "ally", O.D);

    const bad = errors.filter(e => !/favicon|404 \(Not Found\)|net::ERR_FILE_NOT_FOUND/.test(e));
    ck("E1 真实链零 JS 错误 / 版本戳为当前 build",
      bad.length === 0 && /^20260915-\d+$/.test(await page.evaluate(
        () => document.querySelector('meta[name="game-build"]')?.content || "")),
      { errors: bad.slice(0, 4) });

    const fails = R.filter(x => !x[1]);
    console.log(`\n635 convertAs 产物归属继承真实浏览器实机 ${R.length - fails.length} / ${R.length}`);
    if (fails.length) { console.log("RED=" + fails.map(x => x[0].slice(0, 3)).join()); process.exitCode = 1; }
    await br.close();
  } catch (e) {
    console.error("FATAL", e);
    await br.close();
    process.exit(1);
  }
})();
