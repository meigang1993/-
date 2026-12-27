// 691 四名新角色（达尔格力斯 / 虚龙剑 / 切尔西 / 埃米尔）10 个技能全面复查。
// 真实 publish 浏览器，非静态断言；重点覆盖 687 口径更正与 690 改动后的其余链路。
process.env.PLAYWRIGHT_BROWSERS_PATH = process.env.PLAYWRIGHT_BROWSERS_PATH || "/data/workspace/.pw-browsers";
const path = require("path");
const { chromium } = require(require.resolve("playwright", { paths: [__dirname, "/data/workspace/repo"] }));
const HELP = require(path.join(__dirname, "..", "tests", "helpers", "preview-game.js"));
let pass = 0, fail = 0;
const ck = (n, ok, d) => { if (ok) { pass++; console.log("OK " + n); } else { fail++; console.log("FAIL " + n + (d !== undefined ? " <- " + JSON.stringify(d).slice(0, 1800) : "")); } };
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
        allyIds: ["dargalis", "virtual_dragon_sword", "chelsea", "emil"], enemies });
      const b = st.battle;
      b.phase = 4; b.locked = false; b.animQueue = []; b.reactionQueue = null; b.played = [];
      const D = b.allies.find(u => u.ref === "dargalis"),
        S = b.allies.find(u => u.ref === "virtual_dragon_sword"),
        C = b.allies.find(u => u.ref === "chelsea"),
        M = b.allies.find(u => u.ref === "emil"), E = b.enemies;
      const mk = (n, x = {}) => ({ name: n, suit: "♠", type: "slash",
        uid: "u" + Math.random().toString(36).slice(2), ...x });
      const all = () => b.allies.concat(b.enemies);
      const reset = () => {
        b.animQueue = []; b.played = []; st.battleLog = []; b.locked = false;
        b.chelseaPhantomSlashUids = []; b.selectedBagIndexes = null;
        b.fateEyePrompt = null; b.chelseaPhantomHand = null; b.chelseaPhantomChoice = null;
        all().forEach(u => { u.hp = u.maxHp = 5000; u.block = 0; u.statuses = [];
          u.hand = []; u.intent = 9; u.usedDargalisCarry = false;
          u.dargalisBackpackBonus = 0; u.usedEmilTentacleTrap = false;
          u.chelseaPhantomActive = false; u.virtualDragonChainName = null;
          u.virtualDragonSlashDamage = 0; u.raptorPrincessActive = false;
          u.skipPlayPhase = false; u.noResponse = false;
          // 同阵营共享 pileStats：必须清共享堆并恢复 deck/discard 引用，
          // 否则 BattleCards.put / BattleSystem.draw 仍读写旧的共享数组。
          if (u.pileStats) { u.pileStats.deck = []; u.pileStats.discard = [];
            u.pileStats.consumed = []; u.deck = u.pileStats.deck;
            u.discard = u.pileStats.discard; u.consumed = u.pileStats.consumed; } });
      };
      const dex = () => (st.battleLog || []).map(String).filter(x => /的盗贼灵巧发动/.test(x)).length;
      const free = () => (st.battleLog || []).map(String).filter(x => /不消耗淫气/.test(x)).length;

      // ── A 装配 / 技能文本 ──
      out.assembly = [D, S, C, M].map(u => ({ ref: u.ref,
        skills: (W.UICommon.skillsOf(u) || []).map(s => s.name) }));
      out.judgeAgree = ["stun", "seal", "paralysis", "confusion", "freeze"].map(k => {
        const a = W.EmilFateEye.judgeOf, z = W.BattleStatusCardTriggers.judgeOfKey;
        return { k, same: ["♠", "♥", "♣", "♦"].every(s => a(k)({ suit: s }) === z(k)({ suit: s })) };
      });

      // ── B 达尔格力斯：异次元搬运限一次 / 任意张 / 不给待摸牌 ──
      reset(); b.activeUid = D.uid;
      D.hand = [mk("搬运A"), mk("搬运B"), mk("待摸牌", { _pendingDraw: true })];
      b.selectedBagIndexes = [0, 1, 2];
      const carryCard = { name: "异次元搬运", type: "skill", dargalisCarry: true };
      const carry1 = W.DargalisSkills.handleSkillCard(st, D, C, carryCard, {});
      out.carry = { ret: carry1, used: D.usedDargalisCarry,
        cHand: C.hand.map(c => c.name), dex: dex(),
        gives: b.animQueue.filter(e => e.type === "giveCards").length,
        count: b.animQueue.filter(e => e.type === "giveCards")[0]?.count };
      b.selectedBagIndexes = [0];
      const carry2 = W.DargalisSkills.handleSkillCard(st, D, C, carryCard, {});
      out.carry.second = carry2;
      W.BattleTurnState.resetBeginTurn(D, b, 2);
      D.hand = [mk("搬运C")]; b.selectedBagIndexes = [0];
      out.carry.afterReset = W.DargalisSkills.handleSkillCard(st, D, C, carryCard, {});
      // 未选牌 / 只选待摸牌 → 空转拒绝
      reset(); D.hand = [mk("待摸牌", { _pendingDraw: true })]; b.selectedBagIndexes = [0];
      out.carry.pendingOnly = W.DargalisSkills.handleSkillCard(st, D, C, carryCard, {});
      reset(); b.selectedBagIndexes = null;
      out.carry.noPick = W.DargalisSkills.handleSkillCard(st, D, C, carryCard, {});
      // ── 四次元背包：补至上限 +1 封顶 +5 / 满手不触发 ──
      const setDeck = (u, cards) => { u.pileStats.deck = cards; u.deck = cards; };
      reset(); D.hand = [];
      const pack = [];
      for (let i = 0; i < 7; i++) {
        D.hand = [];
        setDeck(D, Array.from({ length: 12 }, (_, j) => mk("补" + i + "_" + j)));
        W.DargalisSkills.endTurn(st, D, { draw: W.BattleSystem.draw });
        pack.push({ bonus: D.dargalisBackpackBonus, limit: W.BattleRuntimeHelpers().handLimit(D),
          hand: D.hand.length });
      }
      out.pack = pack;
      reset(); D.hand = [mk("满1"), mk("满2"), mk("满3"), mk("满4")];
      W.DargalisSkills.endTurn(st, D, { draw: W.BattleSystem.draw });
      out.packFull = { bonus: D.dargalisBackpackBonus, hand: D.hand.length };

      // ── C 虚龙剑三技能（抽样，689 全套另有实机） ──
      reset(); b.roundNo = 8; b.roundOrder = [S.uid, ...all().filter(u => u !== S).map(u => u.uid)];
      W.VirtualDragonSwordSkills.beginTurn(st, S);
      W.VirtualDragonSwordSkills.afterCardPlayed(st, S, mk("杀（普攻）"));
      W.VirtualDragonSwordSkills.afterDamage(st, S, E[0], mk("杀（普攻）"), 20, 10);
      out.sword = { chain: S.virtualDragonChainName,
        freeSame: W.VirtualDragonSwordSkills.noIntentCost(S, mk("杀（普攻）")),
        freeOther: W.VirtualDragonSwordSkills.noIntentCost(S, mk("魔杀")),
        raptor: S.raptorPrincessActive,
        noResp: W.VirtualDragonSwordSkills.noResponse(S, { type: "slash" }),
        acc: S.virtualDragonSlashDamage };
      W.VirtualDragonSwordSkills.endTurn(st, S, { damage: W.BattleSystem.damage });
      out.sword.hpAfter = E.map(u => u.hp);

      // ── D 切尔西：神影手发动 / 跳过 / 最多4 / 状态牌即消耗 ──
      reset(); b.activeUid = C.uid; C.chelseaPhantomActive = true;
      out.phantomDraw = { half: W.BattleSystem.turnDrawCount(C),
        normal: (() => { C.chelseaPhantomActive = false;
          const n = W.BattleSystem.turnDrawCount(C); C.chelseaPhantomActive = true; return n; })() };
      // 玩家侧询问链：queue → decide(false) → settle 正常摸牌不挂起
      reset(); b.turn = 1; b.activeUid = C.uid;
      E[0].hand = [mk("敌牌")];
      out.choice = { queued: W.ChelseaDrawPhase.queue(st, C),
        locked: b.locked, hasPrompt: !!b.chelseaPhantomChoice };
      W.ChelseaDrawPhase.decide(st, false);
      C.deck = [mk("跳过摸1"), mk("跳过摸2"), mk("跳过摸3"), mk("跳过摸4")];
      const settleSkip = W.ChelseaDrawPhase.settle(st, C);
      out.choice.skip = { ret: settleSkip, locked: b.locked,
        pendant: !!b.chelseaPhantomHand, hand: C.hand.length };
      // 发动路径：settle 挂起 → 取满 4 张自动 finish
      reset(); b.turn = 2; b.activeUid = C.uid;
      E.forEach((u, i) => { u.hand = [mk("敌牌" + i), mk("敌牌" + i + "b")]; });
      W.ChelseaDrawPhase.queue(st, C); W.ChelseaDrawPhase.decide(st, true);
      const settleGo = W.ChelseaDrawPhase.settle(st, C);
      out.phantom = { settle: settleGo, locked: b.locked,
        picks0: b.chelseaPhantomHand?.picks, dex: dex() };
      for (let i = 0; i < 4; i++) W.ChelseaSkills.takeFrom(st, E[i % 3].uid, { quiet: true });
      out.phantom.picks = b.chelseaPhantomHand?.picks ?? "finished";
      out.phantom.promptAfter = b.chelseaPhantomHand ? "pending" : "finished";
      out.phantom.dexAfter = dex();
      // 状态牌偷走即消耗、不进手牌、不触发灵巧
      reset(); b.activeUid = C.uid;
      const status = mk("束缚陷阱", { type: "status" });
      Object.assign(status, W.BattleStatusCardRegistry?.keyOf ? {} : {});
      E[0].hand = [status];
      b.chelseaPhantomHand = { unitUid: C.uid, picks: 0, victims: [], targetUid: null };
      W.ChelseaSkills.takeFrom(st, E[0].uid, { quiet: true });
      out.statusPhantom = { inChelsea: C.hand.includes(status), dex: dex(),
        picks: b.chelseaPhantomHand?.picks };
      // 免淫气追加效果（690 已全套验，此处抽样）
      reset(); b.activeUid = C.uid; C.intent = 2;
      const phSlash = mk("杀（普攻）"); E[0].hand = [phSlash];
      b.chelseaPhantomHand = { unitUid: C.uid, picks: 0, victims: [], targetUid: null };
      W.ChelseaSkills.takeFrom(st, E[0].uid, { quiet: true });
      W.BattleSystem.useCard(st, C, E[0], phSlash);
      out.phantomSlash = { intent: C.intent, free: free(),
        uids: (b.chelseaPhantomSlashUids || []).length };

      // ── E 埃米尔：命运邪眼 / 触手陷阱 / 触手爱抚 ──
      // 判定判据与真实判定链同源、改判成功/失败
      reset();
      setDeck(M, Array.from({ length: 8 }, (_, i) => mk("我方牌库" + i)));
      const stun = mk("束缚陷阱", { type: "status" });
      E[0].hand = [stun]; E[0].deck = [mk("原判定", { suit: "♥" })];
      M.hand = [mk("改判红", { suit: "♥" }), mk("改判黑", { suit: "♠" })];
      const offered = W.EmilFateEye.offer(st, E[0], stun, "stun");
      out.eye = { offered, locked: b.locked, prompt: !!b.fateEyePrompt };
      const pickBlack = W.EmilFateEye.pick(st, 1);
      out.eye.black = { ret: pickBlack, locked: b.locked,
        success: !!(st.battleLog || []).map(String).find(x => /判定：♠改判黑/.test(x)),
        eyeHand: M.hand.map(c => c.name) };
      // cancel 不改判
      reset(); const stun2 = mk("束缚陷阱", { type: "status" });
      E[0].hand = [stun2]; M.hand = [mk("改判牌", { suit: "♠" })];
      W.EmilFateEye.offer(st, E[0], stun2, "stun");
      out.eye.cancel = { ret: W.EmilFateEye.cancel(st),
        locked: b.locked, handLeft: M.hand.length };
      // 触手陷阱：限一次 / 红牌代价 / 敌方来源归属
      reset(); b.activeUid = M.uid;
      const redCost = mk("红代价", { suit: "♥", stolenFromUid: E[0].uid, originSide: "enemy" });
      M.hand = [redCost]; b.selectedCardIndex = 0;
      const trapCard = { name: "触手陷阱", type: "skill", emilTentacleTrap: true };
      const trap1 = W.EmilTrap.handleSkillCard(st, M, E[0], trapCard, {});
      out.trap = { ret: trap1, used: M.usedEmilTentacleTrap,
        costInHand: M.hand.includes(redCost),
        enemyDiscard: E[0].pileStats?.discard?.length || 0,
        myDiscard: M.pileStats?.discard?.length || 0 };
      M.hand = [mk("红代价2", { suit: "♦" })]; b.selectedCardIndex = 0;
      out.trap.second = W.EmilTrap.handleSkillCard(st, M, E[0], trapCard, {});
      W.BattleTurnState.resetBeginTurn(M, b, 3);
      M.hand = [mk("红代价3", { suit: "♦" })]; b.selectedCardIndex = 0;
      // 换新目标：旧目标已带【束缚陷阱】状态牌，重复施加本就应拒绝。
      out.trap.afterReset = W.EmilTrap.handleSkillCard(st, M, E[1], trapCard, {});
      // 触手爱抚：成功才触发、失败不触发、伤害+摸2张
      reset();
      M.deck = [mk("爱抚摸1"), mk("爱抚摸2")];
      const caressSuccess = W.EmilCaress.onStatusEffect(st, E[0], { name: "束缚陷阱" }, true);
      out.caress = { success: caressSuccess, hp: E[0].hp,
        hand: M.hand.length,
        log: (st.battleLog || []).map(String).filter(x => /触手爱抚发作/.test(x)).length };
      reset(); st.battleLog = [];
      M.deck = [mk("爱抚摸1"), mk("爱抚摸2")];
      const caressFail = W.EmilCaress.onStatusEffect(st, E[0], { name: "束缚陷阱" }, false);
      out.caress.fail = { ret: caressFail, hp: E[0].hp, hand: M.hand.length };
      return out;
    });
    const { assembly, judgeAgree, carry, pack, packFull, sword, phantomDraw,
      choice, phantom, statusPhantom, phantomSlash, eye, trap, caress } = O;
    ck("S1 四角色装配齐全且技能名与数据表一致（2/3/2/3）",
      assembly.length === 4 && assembly[0].skills.join() === "异次元搬运,四次元背包"
      && assembly[1].skills.join() === "虚龙连斩,虚龙闪,迅猛龙姬"
      && assembly[2].skills.join() === "怪盗神影手,盗贼灵巧"
      && assembly[3].skills.join() === "命运邪眼,触手陷阱,触手爱抚", assembly);
    ck("S2 命运邪眼判据与判定链 judgeOfKey 五类 key 全花色一致",
      judgeAgree.every(x => x.same), judgeAgree);
    ck("S3 异次元搬运：限一次 / 任意张 / 待摸牌不交 / 灵巧按张 / 回合清零可再发动",
      carry.ret && carry.used && carry.count === 2
      && carry.cHand.includes("搬运A") && carry.cHand.includes("搬运B")
      && !carry.cHand.includes("待摸牌") && carry.dex === 2
      && carry.gives === 1 && carry.second === false
      && carry.afterReset === true && carry.pendingOnly === false
      && carry.noPick === false, carry);
    ck("S4 四次元背包：每次补至上限并 +1、封顶 +5、满手不触发",
      // 前 5 次：补牌用「+1 前」的上限，等于结算后上限 - 1；
      // 封顶 +5 后上限不再涨，补牌数等于上限本身。
      pack.length === 7 && pack.slice(0, 5).every(x => x.hand === x.limit - 1)
      && pack.slice(5).every(x => x.hand === x.limit)
      && pack.map(x => x.bonus).join() === "1,2,3,4,5,5,5"
      && packFull.bonus === 0 && packFull.hand === 4, { pack, packFull });
    ck("S5 虚龙剑：连斩锁同名 / 虚龙闪含护甲伤害 / 迅猛龙姬先手不可响应 / 结束阶段全体结算",
      sword.chain === "杀（普攻）" && sword.freeSame && !sword.freeOther
      && sword.raptor && sword.noResp && sword.acc === 30
      && sword.hpAfter.every(h => h === 4970), sword);
    ck("S6 神影手少摸一半：发动 4→2、跳过 4→4 且决策后不挂起不锁界面",
      phantomDraw.half === 2 && phantomDraw.normal === 4
      && choice.queued && choice.locked && choice.hasPrompt
      && choice.skip.ret && !choice.skip.locked && !choice.skip.pendant,
      { phantomDraw, choice });
    ck("S7 神影手发动链：settle 挂起选敌、取满 4 张自动收口、灵巧按张触发",
      phantom.settle && phantom.locked && phantom.picks0 === 0
      && (phantom.picks === 4 || phantom.promptAfter === "finished")
      && phantom.dexAfter >= 4, phantom);
    ck("S8 状态牌被神影手偷走即消耗、不进手牌、不触发灵巧",
      !statusPhantom.inChelsea && statusPhantom.dex === 0, statusPhantom);
    ck("S9 神影手获得的杀牌不消耗淫气且打出后名单清空",
      phantomSlash.intent === 2 && phantomSlash.free >= 1
      && phantomSlash.uids === 0, phantomSlash);
    ck("S10 命运邪眼：改判挂起→打出黑牌判成功→解锁；cancel 不改判",
      eye.offered && eye.locked && eye.prompt
      && eye.black.ret && !eye.black.locked && eye.black.success
      && eye.black.eyeHand.includes("改判红")
      && !eye.black.eyeHand.includes("改判黑")
      && eye.black.eyeHand.length === 3
      && eye.black.eyeHand.filter(c => /我方牌库/.test(c)).length === 2
      && eye.cancel.ret && !eye.cancel.locked && eye.cancel.handLeft === 1, eye);
    ck("S11 触手陷阱：限一次 / 红色代价 / 敌方来源牌不进我方堆 / 回合清零可再发动",
      trap.ret && trap.used && !trap.costInHand && trap.enemyDiscard >= 1
      && trap.myDiscard === 0 && trap.second === false
      && trap.afterReset === true, trap);
    ck("S12 触手爱抚：判定成功才造成快乐复合伤害并摸 2 张，失败零产出",
      caress.success && caress.hp < 5000 && caress.hand === 2
      && caress.log === 1 && caress.fail.ret === false
      && caress.fail.hp === 5000 && caress.fail.hand === 0, caress);
    const bad = HELP.relevantErrors(errors).filter(e => !/favicon|404|ERR_FILE_NOT_FOUND/.test(e));
    ck("S13 真实链零 JS 错误", bad.length === 0, bad);
  } catch (e) { console.log("FATAL " + String(e.stack || e).slice(0, 2500)); fail++; }
  finally { await br.close(); }
  console.log("\n691 四新角色十技能复查实机  " + pass + " 通过 / " + fail + " 失败");
  if (fail) process.exit(1);
})();
