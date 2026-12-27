// 689 专项复查：虚龙三技能残留 / 神影手残留 / 盗贼灵巧 × 凯瑟琳【窃取】与神影手联动。
// 真实 publish 浏览器，非静态断言；覆盖 688 追加效果「获得的杀牌不消耗淫气」的真实扣费链。
process.env.PLAYWRIGHT_BROWSERS_PATH = process.env.PLAYWRIGHT_BROWSERS_PATH || "/data/workspace/.pw-browsers";
const path = require("path");
const { chromium } = require(require.resolve("playwright", { paths: [__dirname, "/data/workspace/repo"] }));
const HELP = require(path.join(__dirname, "..", "tests", "helpers", "preview-game.js"));
let pass = 0, fail = 0;
const ck = (n, ok, d) => { if (ok) { pass++; console.log("OK " + n); } else { fail++; console.log("FAIL " + n + (d !== undefined ? " <- " + JSON.stringify(d).slice(0, 1600) : "")); } };
(async () => {
  const br = await chromium.launch({ headless: true, args: ["--no-sandbox"] });
  const p = await br.newPage({ viewport: { width: 1600, height: 1000 } });
  const errors = HELP.collectErrors(p);
  try {
    await HELP.startRegressionBattle(p);
    const O = await p.evaluate(async () => {
      const W = window, st = W.state, out = {};
      const enemies = (W.GameData.enemies.machine_factory || []).filter(e => e.type === "normal").slice(0, 3);
      await W.BattleSetup().create(st, "machine_factory", () => {}, { test: true,
        allyIds: ["chelsea", "virtual_dragon_sword", "catherine", "lokar"], enemies });
      const b = st.battle;
      b.phase = 4; b.locked = false; b.animQueue = []; b.reactionQueue = null; b.played = [];
      const C = b.allies.find(u => u.ref === "chelsea"),
        S = b.allies.find(u => u.ref === "virtual_dragon_sword"),
        K = b.allies.find(u => u.ref === "catherine"),
        L = b.allies.find(u => u.ref === "lokar"), E = b.enemies;
      const mk = (n, x = {}) => ({ name: n, suit: "♠", type: "slash",
        uid: "w" + Math.random().toString(36).slice(2), ...x });
      const all = () => b.allies.concat(b.enemies);
      const reset = () => {
        b.animQueue = []; b.played = []; st.battleLog = []; b.locked = false;
        b.handReveal = null; b.roundOrder = null;
        all().forEach(u => { u.hp = u.maxHp = 5000; u.block = 0; u.statuses = [];
          u.hand = []; u.intent = 9; u.usedCatherineSteal = false;
          u.chelseaPhantomActive = false; u.virtualDragonChainName = null;
          u.virtualDragonChainTurn = null; u.virtualDragonSlashDamage = 0;
          u.raptorPrincessActive = false; });
        delete b.chelseaPhantomHand; delete b.catherineStealPicker;
      };
      const dex = () => (st.battleLog || []).map(String).filter(x => /的盗贼灵巧发动/.test(x)).length;
      const freeLog = () => (st.battleLog || []).map(String).filter(x => /不消耗淫气/.test(x)).length;
      const spentLog = () => (st.battleLog || []).map(String).filter(x => /淫气消耗1点/.test(x)).length;

      // ── A 神影手追加效果：偷来的【杀】牌真实出牌不消耗淫气 ──
      reset(); b.activeUid = C.uid; C.intent = 2;
      const slash = mk("杀（普攻）"); E[0].hand = [slash];
      b.chelseaPhantomHand = { unitUid: C.uid, picks: 0, victims: [], targetUid: null };
      const took = W.ChelseaSkills.takeFrom(st, E[0].uid, { quiet: true });
      out.phantomFree = { took, inUids: (b.chelseaPhantomSlashUids || []).includes(slash.uid),
        isSlash: W.ChelseaSkills.isSlashCard(slash),
        phantomSlash: W.ChelseaSkills.isPhantomSlash(b, slash),
        hook: W.ChelseaSkills.noIntentCost(C, slash),
        inHand: C.hand.includes(slash), dex: dex() };
      // 真实 useCard 链（spendIntent 在 BattleCombatAttackFlow 内）
      const before = C.intent;
      const used = W.BattleSystem.useCard(st, C, E[0], slash);
      out.phantomFree.used = used;
      out.phantomFree.intentBefore = before;
      out.phantomFree.intentAfter = C.intent;
      out.phantomFree.freeLogs = freeLog();
      out.phantomFree.spentLogs = spentLog();
      out.phantomFree.uidsAfter = (b.chelseaPhantomSlashUids || []).length;
      // 对照：无标记的普通实体杀仍扣 1 点淫气
      reset(); C.intent = 2; st.battleLog = [];
      const plain = mk("杀（普攻）"); C.hand = [plain];
      W.BattleSystem.useCard(st, C, E[0], plain);
      out.plain = { intentAfter: C.intent, spentLogs: spentLog(), freeLogs: freeLog() };
      // 非杀牌：神影手拿到战术牌不打免淫气标记
      reset(); b.activeUid = C.uid;
      const tactic = mk("整理箱", { type: "tactic" }); E[0].hand = [tactic];
      b.chelseaPhantomHand = { unitUid: C.uid, picks: 0, victims: [], targetUid: null };
      W.ChelseaSkills.takeFrom(st, E[0].uid, { quiet: true });
      out.nonSlash = { inUids: (b.chelseaPhantomSlashUids || []).includes(tactic.uid),
        hook: W.ChelseaSkills.noIntentCost(C, tactic), inHand: C.hand.includes(tactic) };
      // 名单随回合开始清零：跨回合重洗不白嫖
      reset(); const recycled = mk("杀（普攻）");
      C.hand.push(recycled);  // 690 判据双保险：资格只认「尚在切尔西手牌 / 结算链」
      b.chelseaPhantomSlashUids = [recycled.uid];
      const beforeClear = W.ChelseaSkills.noIntentCost(C, recycled);
      C.hand.splice(C.hand.indexOf(recycled), 1);
      W.BattleCards?.put?.(b, C, recycled, "discard", { skipAnim: true });
      const afterPile = W.ChelseaSkills.noIntentCost(C, recycled);
      W.BattleTurnState.resetBeginTurn(C, b, 2);
      out.pile = { beforeClear, afterPile,
        hook: W.ChelseaSkills.noIntentCost(C, recycled),
        uids: (b.chelseaPhantomSlashUids || []).length };

      // ── B 虚龙闪：护甲全额吸收也计入「造成的伤害总量」（594 口径） ──
      reset();
      const sCard = mk("杀（普攻）");
      W.VirtualDragonSwordSkills.afterDamage(st, S, E[0], sCard, 0, 40);
      out.flashArmor = { acc: S.virtualDragonSlashDamage };
      W.VirtualDragonSwordSkills.endTurn(st, S, { damage: W.BattleSystem.damage });
      out.flashArmor.hpAfter = E.map(u => u.hp);
      out.flashArmor.accAfter = S.virtualDragonSlashDamage;
      // 技能载荷 / 虚拟杀不累计
      reset();
      W.VirtualDragonSwordSkills.afterDamage(st, S, E[0], { name: "虚龙闪", type: "skill" }, 99, 99);
      W.VirtualDragonSwordSkills.afterDamage(st, S, E[0], mk("杀（普攻）", { virtual: true }), 99, 99);
      out.flashGuard = { acc: S.virtualDragonSlashDamage };
      // 虚龙连斩：锁同名 / 异名 / 虚拟 / 跨回合清零
      reset(); b.roundNo = 3;
      W.VirtualDragonSwordSkills.afterCardPlayed(st, S, mk("杀（普攻）"));
      out.chain = { name: S.virtualDragonChainName,
        same: W.VirtualDragonSwordSkills.noIntentCost(S, mk("杀（普攻）")),
        other: W.VirtualDragonSwordSkills.noIntentCost(S, mk("魔杀")),
        virtual: W.VirtualDragonSwordSkills.noIntentCost(S, mk("杀（普攻）", { virtual: true })) };
      W.BattleTurnState.resetBeginTurn(S, b, 4);
      out.chain.afterReset = S.virtualDragonChainName;
      // 迅猛龙姬：非先手 / 先手 / 战术牌
      reset(); b.roundNo = 5;
      b.roundOrder = [C.uid, S.uid, ...E.map(u => u.uid)];
      W.VirtualDragonSwordSkills.beginTurn(st, S);
      out.raptor = { nonFirst: S.raptorPrincessActive,
        slash: W.VirtualDragonSwordSkills.noResponse(S, { type: "slash" }) };
      b.roundOrder = [S.uid, C.uid, ...E.map(u => u.uid)];
      W.BattleTurnState.resetBeginTurn(S, b, 6); b.roundNo = 6;
      W.VirtualDragonSwordSkills.beginTurn(st, S);
      out.raptor.first = S.raptorPrincessActive;
      out.raptor.slashFirst = W.VirtualDragonSwordSkills.noResponse(S, { type: "slash" });
      out.raptor.tactic = W.VirtualDragonSwordSkills.noResponse(S, { type: "tactic" });

      // ── C 盗贼灵巧 × 凯瑟琳【窃取】：接收者是切尔西才触发 ──
      reset();
      const stealCard = mk("敌方窃取牌"); E[0].hand = [stealCard];
      C.deck = [mk("灵巧补牌1"), mk("灵巧补牌2")];
      const stealToChelsea = W.CatherineSkills.resolveSteal(st, K, E[0],
        { receiverUid: C.uid }, stealCard);
      out.stealChelsea = { ret: stealToChelsea, dex: dex(),
        inChelsea: C.hand.includes(stealCard), dexDone: !!stealCard._chelseaDexDone,
        hand: C.hand.map(c => c.name),
        events: b.animQueue.filter(e => e.type === "stealCard").length };
      // 接收者不是切尔西：不触发
      reset();
      const stealOther = mk("敌方窃取牌2"); E[0].hand = [stealOther];
      const stealToLokar = W.CatherineSkills.resolveSteal(st, K, E[0],
        { receiverUid: L.uid }, stealOther);
      out.stealOther = { ret: stealToLokar, dex: dex(),
        inLokar: L.hand.includes(stealOther), dexDone: !!stealOther._chelseaDexDone };
      // ── D 神影手 × 灵巧联动：单张恰好 1 次，不与 onHandGained 双触发 ──
      reset(); b.activeUid = C.uid;
      const phantomCard = mk("神影手目标牌"); E[0].hand = [phantomCard];
      b.chelseaPhantomHand = { unitUid: C.uid, picks: 0, victims: [], targetUid: null };
      W.ChelseaSkills.takeFrom(st, E[0].uid, { quiet: true });
      out.linkage = { dex: dex(), dexDone: !!phantomCard._chelseaDexDone,
        inChelsea: C.hand.includes(phantomCard),
        hand: C.hand.map(c => c.name) };
      // 同一张牌：神影手 → 入堆剥去重标记 → 窃取交给切尔西，灵巧应再次触发
      reset();
      st.battleLog = [];
      const same = mk("复用牌"); E[0].hand = [same];
      b.chelseaPhantomHand = { unitUid: C.uid, picks: 0, victims: [], targetUid: null };
      W.ChelseaSkills.takeFrom(st, E[0].uid, { quiet: true });
      const firstDex = dex(); const markedBefore = !!same._chelseaDexDone;
      C.hand = C.hand.filter(c => c !== same);
      W.BattleCards?.put?.(b, C, same, "discard", { skipAnim: true });
      const markedAfter = !!same._chelseaDexDone;
      E[0].hand = [same]; st.battleLog = [];
      W.CatherineSkills.resolveSteal(st, K, E[0], { receiverUid: C.uid }, same);
      out.reuse = { firstDex, markedBefore, markedAfter, secondDex: dex(),
        inChelsea: C.hand.includes(same) };
      return out;
    });
    const { phantomFree, plain, nonSlash, pile, flashArmor, flashGuard,
      chain, raptor, stealChelsea, stealOther, linkage, reuse } = O;
    ck("S1 神影手偷到的【杀】进入回合级名单、聚合判据认免费、真实 useCard 淫气 2→2 且写不消耗战报",
      phantomFree.took && phantomFree.inUids && phantomFree.isSlash
      && phantomFree.phantomSlash && phantomFree.hook && phantomFree.inHand
      && phantomFree.intentBefore === 2 && phantomFree.intentAfter === 2
      && phantomFree.freeLogs >= 1 && phantomFree.spentLogs === 0
      && phantomFree.uidsAfter === 0, phantomFree);
    ck("S2 对照组：无标记普通实体杀仍扣 1 点淫气",
      plain.intentAfter === 1 && plain.spentLogs === 1, plain);
    ck("S3 神影手偷到的战术牌不进免淫气名单；离手入堆即清名单、回合开始也清零",
      !nonSlash.inUids && !nonSlash.hook && nonSlash.inHand
      && pile.beforeClear && !pile.afterPile && !pile.hook && pile.uids === 0,
      { nonSlash, pile });
    ck("S4 虚龙闪：护甲全额吸收 40 计入伤害总量、结束阶段对全体各造成 40、结算后清零",
      flashArmor.acc === 40 && flashArmor.hpAfter.every(h => h === 4960)
      && flashArmor.accAfter === 0, flashArmor);
    ck("S5 虚龙闪守卫：技能载荷与虚拟杀不累计；虚龙连斩锁同名、异名/虚拟不免、跨回合清零",
      flashGuard.acc === 0 && chain.name === "杀（普攻）" && chain.same
      && !chain.other && !chain.virtual && chain.afterReset === null,
      { flashGuard, chain });
    ck("S6 迅猛龙姬：非先手不触发、先手【杀】不可响应、战术牌不受影响",
      raptor.nonFirst === false && raptor.slash === false
      && raptor.first === true && raptor.slashFirst === true
      && raptor.tactic === false, raptor);
    ck("S7 凯瑟琳【窃取】把敌方牌交给切尔西：盗贼灵巧恰好触发 1 次并摸 1 张",
      stealChelsea.ret === true && stealChelsea.dex === 1
      && stealChelsea.inChelsea && stealChelsea.dexDone
      && stealChelsea.events === 1, stealChelsea);
    ck("S8 窃取交给非切尔西：灵巧不触发",
      stealOther.ret === true && stealOther.dex === 0
      && stealOther.inLokar && !stealOther.dexDone, stealOther);
    ck("S9 神影手与灵巧联动：单张恰好 1 次，不与 onHandGained 双触发",
      linkage.dex === 1 && linkage.dexDone && linkage.inChelsea, linkage);
    ck("S10 同一张牌神影手→入堆剥去重→窃取再交给切尔西：灵巧可再次触发",
      reuse.firstDex === 1 && reuse.markedBefore && !reuse.markedAfter
      && reuse.secondDex === 1 && reuse.inChelsea, reuse);
    const bad = HELP.relevantErrors(errors);
    ck("S11 真实链零 JS 错误", bad.length === 0, bad);
  } catch (e) { console.log("FATAL " + String(e.stack || e).slice(0, 2500)); fail++; }
  finally { await br.close(); }
  console.log("\n689 虚龙 / 神影手 / 灵巧×窃取联动专项实机  " + pass + " 通过 / " + fail + " 失败");
  if (fail) process.exit(1);
})();
