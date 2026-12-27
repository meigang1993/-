// 683 三新角色技能再次复查实机：真实 publish 浏览器，组合/边界/盗贼灵巧全库触发面。
// 覆盖：虚龙连斩同名免淫气与跨回合清零、虚龙闪累计与全体结算、迅猛龙姬先手判据、
// 怪盗神影手少摸一半与 1~4 目标、四次元背包补牌与 +5 封顶、异次元搬运无限次数、
// 以及 683 真缺口修复——【盗贼灵巧】统一挂到 NoaCharmSkills.onHandGained 全库转交链。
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
        allyIds: ["dargalis", "virtual_dragon_sword", "chelsea", "lokar"], enemies });
      const b = st.battle;
      b.phase = 4; b.locked = false; b.activeUid = null;
      b.animQueue = []; b.reactionQueue = null; b.floats = []; b.played = [];
      const D = b.allies.find(u => u.ref === "dargalis"),
        S = b.allies.find(u => u.ref === "virtual_dragon_sword"),
        C = b.allies.find(u => u.ref === "chelsea"),
        L = b.allies.find(u => u.ref === "lokar"), E = b.enemies;
      const mk = (name, extra = {}) => ({ name, suit: "♠", type: "slash",
        uid: "k" + Math.random().toString(36).slice(2), ...extra });
      // intent=0 下 canPlay 为真即代表「免淫气」（canPlay 的真实判据）
      const free = (actor, card) => { const old = actor.intent; actor.intent = 0;
        const v = W.BattleSystem.canPlay(actor, card, b); actor.intent = old; return v; };
      const units = () => b.allies.concat(b.enemies);
      const reset = () => {
        b.animQueue = []; b.played = []; st.battleLog = [];
        units().forEach(u => { u.hp = u.maxHp = 5000; u.block = 0; u.statuses = [];
          u.hand = []; u.intent = 9; u.virtualDragonChainName = null;
          u.virtualDragonChainTurn = null; u.virtualDragonSlashDamage = 0;
          u.raptorPrincessActive = false; u.chelseaPhantomActive = false;
          delete u.usedDargalisCarry; u.dargalisBackpackBonus = 0; });
        delete b.chelseaPhantomHand;
      };
      const logs = re => (st.battleLog || []).map(String).filter(x => re.test(x));
      out.env = { skills: { D: W.UICommon.skillsOf(D).map(s => s.name),
        S: W.UICommon.skillsOf(S).map(s => s.name),
        C: W.UICommon.skillsOf(C).map(s => s.name) },
        handLimitC: W.BattleRuntimeHelpers().handLimit(C),
        drawC: W.BattleRuntimeHelpers().turnDrawCount(C),
        api: { onHandGained: typeof W.NoaCharmSkills?.onHandGained,
          chelseaOnHandGained: typeof W.ChelseaSkills?.onHandGained } };

      // ── V1 虚龙连斩：首张实体杀锁同名，同名后续免淫气、异名仍消耗、跨回合清 ──
      reset();
      S.hand = [mk("杀（普攻）"), mk("杀（普攻）"), mk("魔杀")];
      b.activeUid = S.uid;
      W.VirtualDragonSwordSkills.afterCardPlayed(st, S, S.hand[0]);
      out.v1 = { locked: S.virtualDragonChainName,
        sameFree: free(S, S.hand[1]), otherFree: free(S, S.hand[2]),
        hook: W.VirtualDragonSwordSkills.noIntentCost(S, S.hand[1]) };
      W.BattleTurnState.resetBeginTurn(S, b, 2);
      out.v1.afterReset = { locked: S.virtualDragonChainName || null,
        free: free(S, mk("杀（普攻）")) };
      W.VirtualDragonSwordSkills.afterCardPlayed(st, S, mk("杀（普攻）", { virtual: true }));
      out.v1.virtualNoLock = S.virtualDragonChainName || null;

      // ── V2 虚龙闪：累计 hpLoss、结束阶段全体敌方、真实扣血、不递归 ──
      reset(); b.activeUid = S.uid;
      const sl = mk("杀（普攻）");
      W.VirtualDragonSwordSkills.afterDamage(st, S, E[0], sl, 30);
      W.VirtualDragonSwordSkills.afterDamage(st, S, E[1], sl, 12);
      W.VirtualDragonSwordSkills.afterDamage(st, S, E[0], { type: "skill" }, 99);
      const before = E.map(u => u.hp);
      let calls = 0;
      W.VirtualDragonSwordSkills.endTurn(st, S,
        { damage: (...a) => { calls++; return W.BattleSystem.damage(...a); } });
      out.v2 = { total: 42, calls, before, after: E.map(u => u.hp),
        afterCounter: S.virtualDragonSlashDamage,
        flashLogs: logs(/虚龙闪/).length };

      // ── V3 迅猛龙姬：最先行动 / 同轮不翻转 / 次轮重判 ──
      reset(); b.roundNo = 3;
      b.roundOrder = [S.uid, L.uid, ...E.map(u => u.uid)];
      W.VirtualDragonSwordSkills.beginTurn(st, S);
      out.v3 = { first: S.raptorPrincessActive,
        slash: W.VirtualDragonSwordSkills.noResponse(S, mk("杀（普攻）")),
        tactic: W.VirtualDragonSwordSkills.noResponse(S, mk("整理箱", { type: "tactic" })) };
      b.roundOrder = [L.uid, S.uid, ...E.map(u => u.uid)];
      W.VirtualDragonSwordSkills.beginTurn(st, S);
      out.v3.sameRound = S.raptorPrincessActive;
      b.roundNo = 4;
      W.VirtualDragonSwordSkills.beginTurn(st, S);
      out.v3.nextRound = S.raptorPrincessActive;

      // ── C1 怪盗神影手：少摸一半 / 1~4 名 / 同一敌人重复 / 每次恰好一条灵巧 ──
      reset();
      C.chelseaPhantomActive = true;
      const drawActive = W.BattleRuntimeHelpers().turnDrawCount(C);
      C.chelseaPhantomActive = false;
      const drawNormal = W.BattleRuntimeHelpers().turnDrawCount(C);
      C.chelseaPhantomActive = true;
      E.forEach((u, i) => { u.hand = [mk("敌" + i + "A"), mk("敌" + i + "B")]; });
      b.chelseaPhantomHand = { unitUid: C.uid, picks: 0 };
      const takes = [E[0].uid, E[0].uid, E[1].uid, E[2].uid, E[0].uid]
        .map(uid => W.ChelseaSkills.takeFrom(st, uid, { quiet: true }));
      out.c1 = { drawActive, drawNormal, takes,
        picker: !!b.chelseaPhantomHand, handCount: C.hand.length,
        dexLogs: logs(/的盗贼灵巧发动/).length,
        lineLogs: logs(/发动技能【盗贼灵巧】/).length };

      // ── C2 683 真缺口：全库转交链统一挂点，切尔西获得他人牌即摸 1 张 ──
      reset();
      L.hand = [mk("米勒交牌A"), mk("米勒交牌B")]; C.hand = [];
      const given = L.hand.slice();
      L.hand.splice(0);
      given.forEach(c => { if (!c.stolenFromUid && !c.originSide) c.stolenFromUid = L.uid; });
      C.hand.push(...given);
      // 与 miller-skills / nonoka-new-moon / kaiichi-share 等 15 处真实链同款调用
      W.NoaCharmSkills.onHandGained(st, C, L, given);
      out.c2 = { hand: C.hand.map(c => c.name), dexLogs: logs(/的盗贼灵巧发动/).length,
        marked: given.filter(c => c._chelseaDexDone).length };
      // 无参旧调用行为不变（不误触发）
      W.NoaCharmSkills.onHandGained(st, C);
      out.c2.noArg = logs(/的盗贼灵巧发动/).length;
      // 自己来源不触发
      const selfCard = mk("自己牌"); C.hand.push(selfCard);
      W.ChelseaSkills.afterGainCard(st, C, C, selfCard);
      out.c2.self = logs(/的盗贼灵巧发动/).length;
      // 非切尔西接收者零副作用
      const lCard = mk("给队友"); L.hand.push(lCard);
      W.NoaCharmSkills.onHandGained(st, L, C, [lCard]);
      out.c2.otherUnit = logs(/的盗贼灵巧发动/).length;
      // 牌不在接收者手里不误触发（纵深防御）
      W.ChelseaSkills.onHandGained(st, C, L, [mk("不在手里")]);
      out.c2.notInHand = logs(/的盗贼灵巧发动/).length;

      // ── C3 去重标记入堆剥除、重洗后再交来仍能触发 ──
      reset();
      const reCard = mk("回流牌", { stolenFromUid: L.uid });
      C.hand = [reCard];
      W.ChelseaSkills.onHandGained(st, C, L, [reCard]);
      const markedBefore = !!reCard._chelseaDexDone;
      C.hand.splice(0, 1);
      W.BattleCards.put(b, C, reCard, "discard", { skipAnim: true });
      const markedAfter = !!reCard._chelseaDexDone;
      C.hand = [reCard];
      W.ChelseaSkills.onHandGained(st, C, L, [reCard]);
      out.c3 = { markedBefore, markedAfter,
        dexLogs: logs(/的盗贼灵巧发动/).length };

      // ── C4 真实三条显式链仍各恰好一次（679 重复台词不回潮）──
      reset();
      D.hand = [mk("搬运A"), mk("搬运B")]; C.hand = [];
      b.activeUid = D.uid; b.phase = 4;
      const idx = W.UICommon.skillsOf(D).findIndex(s => s.name === "异次元搬运");
      const sel = W.BattleSystem.selectSkill(st, idx);
      W.BattleSystem.selectCard(st, 0); W.BattleSystem.selectCard(st, 1);
      const chosen = W.BattleSystem.chooseTarget(st, C.uid);
      const played = W.BattleSystem.playSelectedCard(st);
      out.c4 = { sel, chosen, played, cHand: C.hand.map(c => c.name),
        dexLogs: logs(/的盗贼灵巧发动/).length,
        lineLogs: logs(/发动技能【盗贼灵巧】/).length,
        give: b.animQueue.filter(e => e.type === "giveCards").length };

      // ── D1 四次元背包：补至上限 + 每次 +1 最多 +5、满手不触发 ──
      reset();
      const steps = [];
      for (let i = 0; i < 7; i++) {
        D.hand = [];
        W.DargalisSkills.endTurn(st, D, { draw: () => {} });
        steps.push({ bonus: D.dargalisBackpackBonus,
          limit: W.BattleRuntimeHelpers().handLimit(D), hand: D.hand.length });
      }
      D.dargalisBackpackBonus = 2;
      D.hand = [mk("x"), mk("y"), mk("z"), mk("w"), mk("v"), mk("u")];
      const fullBefore = D.dargalisBackpackBonus;
      W.DargalisSkills.endTurn(st, D, { draw: () => {} });
      out.d1 = { steps, fullBefore, fullAfter: D.dargalisBackpackBonus };

      // ── D2 异次元搬运出牌阶段限一次（687 调整）──
      reset();
      D.hand = [mk("p1")]; L.hand = [];
      b.activeUid = D.uid; b.phase = 4;
      const idx2 = W.UICommon.skillsOf(D).findIndex(s => s.name === "异次元搬运");
      W.BattleSystem.selectSkill(st, idx2);
      W.BattleSystem.selectCard(st, 0); W.BattleSystem.chooseTarget(st, L.uid);
      const p1 = W.BattleSystem.playSelectedCard(st);
      D.hand = [mk("p2")];
      W.BattleSystem.selectSkill(st, idx2); W.BattleSystem.selectCard(st, 0);
      W.BattleSystem.chooseTarget(st, L.uid);
      const p2 = W.BattleSystem.playSelectedCard(st);
      D.hand = [mk("p3")];
      W.BattleSystem.selectSkill(st, idx2); W.BattleSystem.selectCard(st, 0);
      W.BattleSystem.chooseTarget(st, L.uid);
      const p3 = W.BattleSystem.playSelectedCard(st);
      const used = !!D.usedDargalisCarry;
      W.BattleTurnState.resetBeginTurn(D, b, 2);
      const afterReset = !D.usedDargalisCarry;
      const canPlay = W.BattleSystem.canPlay(D, { _skill: true, name: "异次元搬运",
        dargalisCarry: true, allyTarget: true, noIntentCost: true }, b);
      D.hand = [mk("p4")];
      const afterSel = W.BattleSystem.selectSkill(st, idx2);
      W.BattleSystem.selectCard(st, 0); W.BattleSystem.chooseTarget(st, L.uid);
      const p4 = W.BattleSystem.playSelectedCard(st);
      out.d2 = { p1, p2, p3, p4, afterSel, used, afterReset, canPlay };
      return out;
    });
    const { env, v1, v2, v3, c1, c2, c3, c4, d1, d2 } = O;
    ck("S1 三角色技能装配齐备、0 级手牌上限与摸牌数正确",
      env.skills.S.join() === "虚龙连斩,虚龙闪,迅猛龙姬"
      && env.skills.C.join() === "怪盗神影手,盗贼灵巧"
      && env.skills.D.join() === "异次元搬运,四次元背包"
      && env.handLimitC === 4 && env.drawC === 4 && env.api.onHandGained === "function", env);
    ck("S2 虚龙连斩：首张实体杀锁同名、同名免淫气 / 异名仍消耗 / 跨回合清 / 虚拟杀不锁",
      v1.locked === "杀（普攻）" && v1.sameFree === true && v1.otherFree === false
      && v1.hook === true && v1.afterReset.locked === null && v1.afterReset.free === false
      && v1.virtualNoLock === null, v1);
    ck("S3 虚龙闪：累计 42、结束阶段对 3 名敌方各真实扣 42、不递归、计数清零",
      v2.calls === 3 && v2.after.every(h => v2.before[0] - h === 42)
      && v2.afterCounter === 0 && v2.flashLogs === 4, v2);
    ck("S4 迅猛龙姬：最先行动时【杀】不可响应、战术牌不受影响、同轮不翻转、次轮重判",
      v3.first === true && v3.slash === true && v3.tactic === false
      && v3.sameRound === true && v3.nextRound === false, v3);
    ck("S5 怪盗神影手：少摸一半（4→2）、同一敌人可重复、最多 4 名、每次恰好一条灵巧",
      c1.drawActive === 2 && c1.drawNormal === 4
      && c1.takes.join() === "true,true,true,true,false" && !c1.picker
      && c1.handCount === 8 && c1.dexLogs === 4 && c1.lineLogs === 4, c1);
    ck("S6 683 真缺口修复：全库转交链统一挂点，2 张牌恰触发 2 次灵巧且牌级去重",
      c2.dexLogs === 2 && c2.marked === 2 && c2.noArg === 2
      && c2.self === 2 && c2.otherUnit === 2 && c2.notInHand === 2, c2);
    ck("S7 去重标记入堆剥除，重洗后再交给切尔西仍能触发",
      c3.markedBefore === true && c3.markedAfter === false && c3.dexLogs === 2, c3);
    ck("S8 真实异次元搬运链仍各恰好一次（679 重复台词不回潮）",
      c4.sel && c4.chosen && c4.played && c4.dexLogs === 2
      && c4.lineLogs <= 2 && c4.give === 1, c4);
    ck("S9 四次元背包：每次补至上限并 +1、最多 +5、满手不触发",
      d1.steps[0].bonus === 1 && d1.steps[4].bonus === 5
      && d1.steps[5].bonus === 5
      && d1.steps.slice(0, 5).every(x => x.hand === x.limit - 1)
      && d1.steps.slice(5).every(x => x.hand === x.limit)
      && d1.fullBefore === 2 && d1.fullAfter === 2, d1);
    ck("S10 异次元搬运限一次：首轮真实发动成功、同阶段后续两次被拦、回合清零后可再发动",
      d2.p1 === true && d2.p2 === false && d2.p3 === false
      && d2.used === true && d2.afterReset === true && d2.canPlay === true
      && d2.afterSel === true && d2.p4 === true, d2);
    const bad = HELP.relevantErrors(errors);
    ck("S11 真实链零 JS 错误", bad.length === 0, bad);
  } catch (e) { console.log("FATAL " + String(e.stack || e).slice(0, 2000)); fail++; }
  finally { await br.close(); }
  console.log("\n683 三新角色技能再次复查实机  " + pass + " 通过 / " + fail + " 失败");
  if (fail) process.exit(1);
})();
