// 679 三位新角色（677 落地）技能「实际效果」真实 publish 实机：
// 真实 BattleSetup → 真实引擎挂点 / 点击链，零产品 mock。
process.env.PLAYWRIGHT_BROWSERS_PATH = process.env.PLAYWRIGHT_BROWSERS_PATH || "/data/workspace/.pw-browsers";
const path = require("path");
const { chromium } = require(require.resolve("playwright", { paths: [__dirname, "/data/workspace/repo"] }));
const HELP = require(path.join(__dirname, "..", "tests", "helpers", "preview-game.js"));
const sleep = ms => new Promise(r => setTimeout(r, ms));
let pass = 0, fail = 0;
const ck = (n, ok, d) => { if (ok) { pass += 1; console.log("OK " + n); } else { fail += 1; console.log("FAIL " + n + (d !== undefined ? " <- " + JSON.stringify(d).slice(0, 900) : "")); } };
(async () => {
  const br = await chromium.launch({ headless: true, args: ["--no-sandbox"] });
  const p = await br.newPage({ viewport: { width: 1600, height: 1000 } });
  const errors = HELP.collectErrors(p);
  try {
    await HELP.startRegressionBattle(p);
    const A = await p.evaluate(async () => {
      const W = window, st = W.state;
      const enemies = (W.GameData.enemies.machine_factory || []).filter(e => e.type === "normal").slice(0, 2);
      await W.BattleSetup().create(st, "machine_factory", () => {}, { test: true,
        allyIds: ["dargalis", "virtual_dragon_sword", "chelsea", "lokar"], enemies });
      const b = st.battle;
      b.phase = 4; b.locked = false; b.animQueue = []; b.reactionQueue = null; b.floats = [];
      const byRef = r => b.allies.find(u => u.ref === r || u.id === r);
      const D = byRef("dargalis"), S = byRef("virtual_dragon_sword"), C = byRef("chelsea"), L = byRef("lokar");
      const E = b.enemies;
      const mk = (name, extra = {}) => ({ name, suit: "♠", type: "slash", uid: "x" + Math.random().toString(36).slice(2), ...extra });
      const logs = () => (st.battleLog || []).map(String);
      const RT = () => W.BattleRuntimeHelpers();
      const out = { units: [D, S, C, L].map(u => u && ({ ref: u.ref, name: u.name, skills: (u.skills || []).map(s => s.name) })), enemies: E.length };
      [D, S, C, L, ...E].forEach(u => { if (u) { u.hp = u.maxHp = 5000; u.block = 0; u.statuses = []; } });
      const reset = () => { [D, S, C, L, ...E].forEach(u => { u.hand = []; }); };
      // ---- 1 异次元搬运 ----
      const carry = { name: "异次元搬运", type: "skill", dargalisCarry: true, allyTarget: true, noIntentCost: true };
      reset(); const c1 = mk("牌A"), c2 = mk("牌B"), c3 = mk("牌C"), pd = mk("待摸", { _pendingDraw: true });
      D.hand = [c1, c2, c3, pd]; b.selectedBagIndexes = [0, 2]; b.selectedCardIndex = null; b.selectedSkillCard = null;
      st.battleLog = [];
      out.carry1 = { ok: W.BattleCombatSkillHooks.handleSkillCard(st, D, C.uid, carry, {}),
        dHand: D.hand.map(c => c.name), cHand: C.hand.map(c => c.name), idx: b.selectedBagIndexes,
        give: b.animQueue.filter(e => e.type === "giveCards")
          .map(e => ({ count: e.count, stagger: e.stagger, cards: e.cards.length })),
        logs: logs().filter(x => /异次元搬运/.test(x)).length };
      reset(); delete D.usedDargalisCarry;  // 687：出牌阶段限一次，先清零再验首轮结算
      D.hand = [mk("牌D"), mk("牌E"), mk("待摸2", { _pendingDraw: true })]; b.selectedBagIndexes = null;
      // 687：没选手牌不能点队友空发动
      out.carry2 = { ok: W.BattleCombatSkillHooks.handleSkillCard(st, D, L.uid, carry, {}),
        dHand: D.hand.map(c => c.name), lHand: L.hand.map(c => c.name) };
      b.selectedBagIndexes = [0];
      out.carry2.selected = W.BattleCombatSkillHooks.handleSkillCard(st, D, L.uid, carry, {});
      // 687：同回合第二次被限次守卫拦下，回合开始清零后可再发动
      D.hand.push(mk("牌G")); b.selectedBagIndexes = [0];
      const secondInTurn = W.BattleCombatSkillHooks.handleSkillCard(st, D, L.uid, carry, {});
      const blockedByUsage = W.SkillOncePerTurn.blocked(D, { ...carry, _skill: true }, b);
      W.BattleTurnState.resetBeginTurn(D, b, 1);
      b.selectedBagIndexes = [0];
      const afterReset = W.BattleCombatSkillHooks.handleSkillCard(st, D, L.uid, carry, {});
      out.carry4 = { second: secondInTurn, afterReset,
        lHand: L.hand.map(c => c.name), blockedByUsage };
      reset(); D.hand = [mk("牌F")];
      const rE = W.BattleCombatSkillHooks.handleSkillCard(st, D, E[0].uid, carry, {});
      const rSelf = W.BattleCombatSkillHooks.handleSkillCard(st, D, D.uid, carry, {});
      L.hp = 0; const rDead = W.BattleCombatSkillHooks.handleSkillCard(st, D, L.uid, carry, {}); L.hp = L.maxHp;
      out.carry3 = { enemy: rE, self: rSelf, dead: rDead, dHand: D.hand.length };
      // ---- 2 四次元背包 ----
      D.dargalisBackpackBonus = 0; D.stats.handLimit = 4; D.hand = []; st.battleLog = [];
      const lim0 = RT().handLimit(D);
      W.DargalisSkills.endTurn(st, D, { draw: W.BattleSystem.draw });
      out.bag1 = { bonus: D.dargalisBackpackBonus, hand: D.hand.length, lim0, lim1: RT().handLimit(D),
        logs: logs().filter(x => /四次元背包/.test(x)).length };
      for (let i = 0; i < 7; i += 1) { D.hand = []; W.DargalisSkills.endTurn(st, D, { draw: W.BattleSystem.draw }); }
      out.bag2 = { bonus: D.dargalisBackpackBonus, limit: RT().handLimit(D) };
      D.hand = Array.from({ length: 10 }, (_, i) => mk("满" + i));
      const bonusBefore = D.dargalisBackpackBonus; st.battleLog = [];
      W.DargalisSkills.endTurn(st, D, { draw: W.BattleSystem.draw });
      out.bag3 = { bonus: D.dargalisBackpackBonus, same: bonusBefore === D.dargalisBackpackBonus,
        hand: D.hand.length, logs: logs().filter(x => /四次元背包/.test(x)).length };
      // ---- 3 虚龙连斩 ----
      const slash = (name, extra = {}) => mk(name, { type: "slash", ...extra });
      W.BattleTurnState.resetBeginTurn(S, b, 1); S.intent = 0;
      W.VirtualDragonSwordSkills.afterCardPlayed(st, S, slash("杀（普攻）"));
      out.chain1 = { name: S.virtualDragonChainName, turn: S.virtualDragonChainTurn,
        freeSame: W.VirtualDragonSwordSkills.noIntentCost(S, slash("杀（普攻）")),
        freeOther: W.VirtualDragonSwordSkills.noIntentCost(S, slash("魔杀")),
        freeVirtual: W.VirtualDragonSwordSkills.noIntentCost(S, slash("杀（普攻）", { virtual: true })),
        freeTemp: W.VirtualDragonSwordSkills.noIntentCost(S, slash("杀（普攻）", { temporary: true })),
        canSame: W.BattleSystem.canPlay(S, slash("杀（普攻）"), b),
        canOther: W.BattleSystem.canPlay(S, slash("魔杀"), b) };
      b.roundNo = 2; W.BattleTurnState.resetBeginTurn(S, b, 1);
      out.chain2 = { name: S.virtualDragonChainName, free: W.VirtualDragonSwordSkills.noIntentCost(S, slash("杀（普攻）")) };
      W.VirtualDragonSwordSkills.afterCardPlayed(st, S, slash("魔杀"));
      out.chain3 = { name: S.virtualDragonChainName, turn: S.virtualDragonChainTurn };
      // ---- 4 虚龙闪 ----
      W.BattleTurnState.resetBeginTurn(S, b, 1); E.forEach(u => { u.hp = u.maxHp = 5000; });
      S.virtualDragonSlashDamage = 0; st.battleLog = [];
      W.VirtualDragonSwordSkills.afterDamage(st, S, E[0], slash("杀（普攻）"), 30);
      W.VirtualDragonSwordSkills.afterDamage(st, S, E[1], slash("杀（普攻）"), 20);
      W.VirtualDragonSwordSkills.afterDamage(st, S, E[0], { name: "虚龙闪", type: "skill" }, 999);
      out.flash1 = { acc: S.virtualDragonSlashDamage };
      W.VirtualDragonSwordSkills.endTurn(st, S, { damage: W.BattleSystem.damage, draw: W.BattleSystem.draw });
      out.flash2 = { hp: E.map(u => u.hp), acc: S.virtualDragonSlashDamage,
        logs: logs().filter(x => /虚龙闪/.test(x)).length };
      // ---- 5 迅猛龙姬 ----
      b.roundNo = 3; b.roundOrder = [S.uid, D.uid, C.uid, L.uid, ...E.map(u => u.uid)];
      W.BattleTurnState.resetBeginTurn(S, b, 1); W.NewCharacter677Core.beginTurn(st, S, false);
      out.raptor1 = { active: S.raptorPrincessActive, round: S.raptorPrincessRound,
        slash: W.VirtualDragonSwordSkills.noResponse(S, { type: "slash" }),
        tactic: W.VirtualDragonSwordSkills.noResponse(S, { type: "tactic" }) };
      b.roundNo = 4; b.roundOrder = [D.uid, S.uid, C.uid, L.uid, ...E.map(u => u.uid)];
      W.BattleTurnState.resetBeginTurn(S, b, 1); W.NewCharacter677Core.beginTurn(st, S, false);
      out.raptor2 = { active: S.raptorPrincessActive, slash: W.VirtualDragonSwordSkills.noResponse(S, { type: "slash" }) };
      // ---- 6/7 怪盗神影手 / 盗贼灵巧 准备 ----
      reset(); E.forEach(u => { u.hand = Array.from({ length: 5 }, (_, i) => mk("敌牌" + i)); u.hp = u.maxHp = 5000; });
      W.BattleTurnState.resetBeginTurn(C, b, 1); C.hand = []; st.battleLog = [];
      const drawBase = RT().turnDrawCount(C);
      b.activeUid = C.uid; b.phase = 3; b.locked = false;
      delete b._chelseaDrawPhaseToken;
      // 687 张辽突袭口径：摸牌阶段先询问「发动 / 跳过」，决策由 settle 落地。
      const queued = W.ChelseaDrawPhase.queue(st, C);
      const choice = { queued, prompt: !!b.chelseaPhantomChoice, locked: b.locked,
        beforeDraw: RT().turnDrawCount(C) };
      W.ChelseaDrawPhase.decide(st, false);
      W.ChelseaDrawPhase.settle(st, C);
      const skipped = { active: !!C.chelseaPhantomActive, picker: !!b.chelseaPhantomHand,
        locked: b.locked, draw: RT().turnDrawCount(C) };
      delete b._chelseaDrawPhaseToken; b.locked = false;
      W.ChelseaDrawPhase.queue(st, C); W.ChelseaDrawPhase.decide(st, true);
      W.ChelseaDrawPhase.settle(st, C);
      out.phantom1 = { active: C.chelseaPhantomActive, picker: !!b.chelseaPhantomHand,
        drawBase, drawActive: RT().turnDrawCount(C), choice, skipped,
        locked: b.locked, hand: C.hand.length };
      W.render?.();
      return out;
    });
    // ---- 怪盗神影手：708 先选 1~4 名不同敌人 → 统一发动 → 各选一张 ----
    const uids = await p.evaluate(() => window.state.battle.enemies.map(u => u.uid));
    const domBefore = await p.evaluate(uid => ({
      has: !!document.querySelector('[data-target="' + uid + '"]'),
      cls: document.querySelector('[data-target="' + uid + '"]')?.className || "",
    }), uids[0]);
    const selections = [];
    for (const uid of uids) {
      await p.evaluate(uid => window.selectBattleTarget(uid), uid);
      await p.evaluate(() => window.render?.());
      await sleep(200);
      selections.push(await p.evaluate(() => {
        const p = window.state.battle.chelseaPhantomHand;
        return { stage: p?.stage, victims: (p?.victims || []).slice(), reveal: !!window.state.battle.handReveal };
      }));
    }
    await p.locator("[data-chelsea-phantom-confirm]").click();
    await sleep(400);
    const clicks = [], panels = [];
    for (let i = 0; i < uids.length; i += 1) {
      const panel = await p.evaluate(() => ({
        mode: window.state.battle.handReveal?.mode || null,
        target: window.state.battle.handReveal?.targetUid || null,
        cards: (window.state.battle.handReveal?.targetUid
          ? window.state.battle.enemies.find(u => u.uid === window.state.battle.handReveal.targetUid)?.hand.length : 0),
        buttons: document.querySelectorAll("[data-hand-reveal-pick]").length,
        hidden: !!document.querySelector(".hand-reveal-card img[src*='back']"),
        locked: window.state.battle.locked, sel: window.state.battle.selectedCardIndex,
        skill: !!window.state.battle.selectedSkillCard,
      }));
      panels.push(panel);
      if (panel.buttons) {
        await p.locator("[data-hand-reveal-pick]").nth(Math.min(2, panel.buttons - 1)).click();
        await p.evaluate(() => window.BattleEffects?.whenIdle?.() || Promise.resolve());
        await sleep(220);
      }
      clicks.push(await p.evaluate(() => ({
        picks: window.state.battle.chelseaPhantomHand?.picks ?? null,
        picker: !!window.state.battle.chelseaPhantomHand,
        hand: window.state.battle.allies.find(u => u.ref === "chelsea")?.hand.length,
        enemyHand: window.state.battle.enemies[0].hand.length,
        active: !!window.state.battle.allies.find(u => u.ref === "chelsea")?.chelseaPhantomActive,
        stolenFromUid: window.state.battle.allies.find(u => u.ref === "chelsea")?.hand.filter(c => c.stolenFromUid).length,
      })));
    }
    const P = await p.evaluate(() => ({
      logs: (window.state.battleLog || []).map(String),
      picker: !!window.state.battle.chelseaPhantomHand,
      hand: window.state.battle.allies.find(u => u.ref === "chelsea")?.hand.length,
    }));
    // ---- 盗贼灵巧：gainCard 统一转发 ----
    const T = await p.evaluate(() => {
      const W = window, st = W.state, b = st.battle;
      const C = b.allies.find(u => u.ref === "chelsea"), D = b.allies.find(u => u.ref === "dargalis");
      const mk = n => ({ name: n, suit: "♠", type: "tactic", uid: "g" + Math.random().toString(36).slice(2) });
      delete b.chelseaPhantomHand; C.chelseaPhantomActive = false;
      C.hand = []; C.deck = [mk("补充牌")]; C.drawLockedThisTurn = false;
      D.hand = [mk("源牌")]; st.battleLog = [];
      const deckBefore = C.deck.length;
      const directDraw = W.BattleSystem.draw(C, 1, b);
      const deckAfterDirect = C.deck.length;
      const handAfterDirect = C.hand.length;
      C.hand = []; C.deck = [mk("补充牌2")];
      const ok = W.NewCharacter677Core.gainCard(st, D, C, D.hand[0]);
      const handAfterGain = C.hand.length;
      const logs = (st.battleLog || []).map(String);
      st.battleLog = []; C.hand = [mk("自牌")];
      const ok2 = W.NewCharacter677Core.gainCard(st, C, C, C.hand[0]);
      return { ok, handAfterGain, hand: C.hand.length, logs, ok2, selfLogs: (st.battleLog || []).map(String),
        diag: { deckBefore, deckAfterDirect, handAfterDirect, directDraw: (directDraw || []).length,
          deckAfter: C.deck.length, handNames: C.hand.map(c => c.name), locked: C.drawLockedThisTurn } };
    });
    // ---- 断言 ----
    ck("S1 三角色与技能模板真实装配", A.units.length === 4 && A.units.every(u => u && u.skills.length >= 2) && A.enemies === 2, A.units);
    ck("S2 异次元搬运：多选任意张交队友、未选牌不能空发动、出牌阶段限一次且回合清零可再发动",
      A.carry1.ok && A.carry1.dHand.includes("牌B")
      && A.carry1.dHand.includes("待摸") && A.carry1.idx === null && A.carry1.logs >= 1
      && A.carry1.cHand.includes("牌A") && A.carry1.cHand.includes("牌C")
      && A.carry2.ok === false && A.carry2.selected === true
      && A.carry2.lHand.length === 0 && A.carry2.dHand.includes("待摸2")
      && A.carry4.second === false && A.carry4.blockedByUsage === true
      && A.carry4.afterReset === true && A.carry4.lHand.includes("牌D")
      && A.carry1.give.length === 1 && A.carry1.give[0].count === 2
      && A.carry1.give[0].stagger === 0 && A.carry1.give[0].cards === 2,
      { c1: A.carry1, c2: A.carry2, c4: A.carry4 });
    ck("S3 异次元搬运边界：敌方 / 自己 / 阵亡队友均拒绝且不丢牌",
      !A.carry3.enemy && !A.carry3.self && !A.carry3.dead && A.carry3.dHand === 1, A.carry3);
    ck("S4 四次元背包：补至上限、上限+1（封顶+5）、handLimit 同源、满手牌不触发",
      A.bag1.bonus === 1 && A.bag1.hand === 4 && A.bag1.lim0 === 4 && A.bag1.lim1 === 5 && A.bag1.logs >= 1
      && A.bag2.bonus === 5 && A.bag2.limit === 9 && A.bag3.same && A.bag3.logs === 0,
      { b1: A.bag1, b2: A.bag2, b3: A.bag3 });
    ck("S5 虚龙连斩：第一张实体杀锁同名、同名免淫气、异名/虚拟/临时不免、跨回合重置",
      A.chain1.name === "杀（普攻）" && A.chain1.freeSame && !A.chain1.freeOther
      && !A.chain1.freeVirtual && !A.chain1.freeTemp && A.chain1.canSame && !A.chain1.canOther
      && A.chain2.name === null && !A.chain2.free && A.chain3.name === "魔杀",
      { c1: A.chain1, c2: A.chain2, c3: A.chain3 });
    ck("S6 虚龙闪：累计实体杀伤害、结束阶段对所有敌方各造成、技能载荷不误累计、结算后清零",
      A.flash1.acc === 50 && A.flash2.acc === 0 && A.flash2.hp.every(h => h === 4950) && A.flash2.logs >= 1,
      { f1: A.flash1, f2: A.flash2 });
    ck("S7 迅猛龙姬：本轮我方最先行动时【杀】不可响应、非杀牌不生效、下一轮失效",
      A.raptor1.active === true && A.raptor1.round === 3 && A.raptor1.slash && !A.raptor1.tactic
      && A.raptor2.active === false && !A.raptor2.slash, { r1: A.raptor1, r2: A.raptor2 });
    ck("S8 怪盗神影手：摸牌阶段发动/跳过选择、跳过正常摸牌、发动少摸一半且选敌态锁定",
      A.phantom1.active === true && A.phantom1.picker === true && A.phantom1.drawBase === 4
      && A.phantom1.drawActive === 2 && A.phantom1.locked === true
      && A.phantom1.choice.queued && A.phantom1.choice.prompt && A.phantom1.choice.locked
      && A.phantom1.choice.beforeDraw === 4
      && !A.phantom1.skipped.active && !A.phantom1.skipped.picker
      && !A.phantom1.skipped.locked && A.phantom1.skipped.draw === 4, A.phantom1);
    ck("S9 神影手真实点击链：先选 2 名不同敌人、统一发动后逐敌各弹展示各取 1 张、自动收口",
      domBefore.has && /selectable-target/.test(domBefore.cls)
      && selections.length === 2 && selections.every(r => r.stage === "select" && !r.reveal)
      && selections[0].victims.length === 1 && selections[1].victims.length === 2
      && new Set(selections[1].victims).size === 2
      && panels.length === 2 && panels.every(r => r.mode === "chelseaPhantom"
        && r.buttons >= 2 && r.locked === true && r.sel == null && !r.skill)
      && new Set(panels.map(r => r.target)).size === 2
      && clicks.length === 2 && clicks[0].picks === 1 && clicks[1].picks === null
      && clicks[0].enemyHand === 4 && clicks[1].enemyHand === 4
      && clicks[1].stolenFromUid === 2 && P.picker === false,
      { domBefore, selections, panels, clicks, picker: P.picker });
    const thiefLogs = P.logs.filter(x => /的盗贼灵巧发动/.test(x)).length;
    const skillLogs = P.logs.filter(x => /发动技能【盗贼灵巧】/.test(x)).length;
    ck("S10 盗贼灵巧：获得其他角色手牌摸1张、自己来源不触发",
      T.ok === true && T.handAfterGain === 2 && T.selfLogs.filter(x => /盗贼灵巧/.test(x)).length === 0
      && /盗贼灵巧/.test(T.logs.join(" ")), T);
    ck("S11 每次获得牌恰好 1 条【盗贼灵巧】发动战报（2 名敌人各 1 张 = 2 条），台词无重复叠加",
      thiefLogs === 2 && skillLogs === 2, { thiefLogs, skillLogs, logs: P.logs.slice(0, 24) });
    const bad = HELP.relevantErrors(errors);
    ck("S12 真实链零 JS 错误", bad.length === 0, bad);
  } catch (e) {
    console.log("FATAL " + String(e.stack || e).slice(0, 1200));
    fail += 1;
  } finally { await br.close(); }
  console.log("\n679 三角色技能实际效果实机  " + pass + " 通过 / " + fail + " 失败");
  if (fail) process.exit(1);
})();
