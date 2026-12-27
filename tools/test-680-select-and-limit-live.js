// 680 三新角色复查专项实机：真实「技能栏→点手牌→点队友→出牌」链、
// 687 口径：出牌阶段限一次（置灰/守卫/回合清零）、状态牌偷走即消耗、AI 构造 _bagIndexes。
process.env.PLAYWRIGHT_BROWSERS_PATH = process.env.PLAYWRIGHT_BROWSERS_PATH || "/data/workspace/.pw-browsers";
const path = require("path");
const { chromium } = require(require.resolve("playwright", { paths: [__dirname, "/data/workspace/repo"] }));
const HELP = require(path.join(__dirname, "..", "tests", "helpers", "preview-game.js"));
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
        allyIds: ["dargalis", "chelsea", "lokar"], enemies });
      const b = st.battle;
      b.phase = 4; b.locked = false; b.animQueue = []; b.reactionQueue = null; b.floats = [];
      const D = b.allies.find(u => u.ref === "dargalis"), C = b.allies.find(u => u.ref === "chelsea");
      const E = b.enemies, L = b.allies.find(u => u.ref === "lokar");
      const mk = (name, extra = {}) => ({ name, suit: "♠", type: "slash", uid: "z" + Math.random().toString(36).slice(2), ...extra });
      [D, C, L, ...E].forEach(u => { u.hp = u.maxHp = 5000; u.block = 0; u.statuses = []; u.hand = []; });
      b.activeUid = D.uid; b.roundNo = 1;
      const skillIndex = W.UICommon.skillsOf(D).findIndex(s => s.name === "异次元搬运");
      const out = { skillIndex };
      // ---- A 真实技能栏 → 点手牌多选 → 点队友 → 出牌 ----
      D.hand = [mk("交A"), mk("留B"), mk("交C"), mk("留D")];
      st.battleLog = [];
      out.a1 = { selected: W.BattleSystem.selectSkill(st, skillIndex),
        card: b.selectedSkillCard?.name || null };
      out.a2 = { pick0: W.BattleSystem.selectCard(st, 0), pick2: W.BattleSystem.selectCard(st, 2),
        indexes: (b.selectedBagIndexes || []).slice(), skillKept: !!b.selectedSkillCard };
      out.a3 = { target: W.BattleSystem.chooseTarget(st, L.uid), pending: b.pendingTargetUid };
      out.a4 = { played: W.BattleSystem.playSelectedCard(st),
        dHand: D.hand.map(c => c.name), lHand: L.hand.map(c => c.name),
        used: !!D.usedDargalisCarry,
        give: b.animQueue.filter(e => e.type === "giveCards").map(e => ({ count: e.count, stagger: e.stagger })),
        canPlayAgain: W.BattleSystem.canPlay(D, { ...b.selectedSkillCard || {}, _skill: true,
          name: "异次元搬运", dargalisCarry: true }, b),
        blocked: W.SkillOncePerTurn.blocked(D, { _skill: true, dargalisCarry: true }, b),
        logs: (st.battleLog || []).map(String).filter(x => /异次元搬运/.test(x)) };
      // ---- B 同一出牌阶段第二次真实发动：687 限一次应被置灰与守卫拦下 ----
      D.hand = [mk("再交A"), mk("再交B"), mk("留E")];
      out.b0 = { sel: W.BattleSystem.selectSkill(st, skillIndex),
        picks: [W.BattleSystem.selectCard(st, 0), W.BattleSystem.selectCard(st, 1)],
        indexes: (b.selectedBagIndexes || []).slice(),
        target: W.BattleSystem.chooseTarget(st, L.uid),
        played: W.BattleSystem.playSelectedCard(st),
        dHand: D.hand.map(c => c.name), lHand: L.hand.map(c => c.name),
        used: !!D.usedDargalisCarry,
        blocked: W.SkillOncePerTurn.blocked(D, { _skill: true, dargalisCarry: true }, b) };
      // ---- B2 回合开始清零限次标记后，真实链可再发动一次 ----
      W.BattleTurnState.resetBeginTurn(D, b, 1);
      out.b1 = { used: !!D.usedDargalisCarry,
        canPlay: W.BattleSystem.canPlay(D, { _skill: true, name: "异次元搬运",
          dargalisCarry: true, allyTarget: true, noIntentCost: true }, b) };
      D.hand = [mk("再交A"), mk("再交B"), mk("留E")];
      out.b2 = { sel: W.BattleSystem.selectSkill(st, skillIndex),
        picks: [W.BattleSystem.selectCard(st, 0), W.BattleSystem.selectCard(st, 1)],
        target: W.BattleSystem.chooseTarget(st, L.uid),
        played: W.BattleSystem.playSelectedCard(st),
        dHand: D.hand.map(c => c.name), lHand: L.hand.map(c => c.name),
        used: !!D.usedDargalisCarry };
      // ---- C 状态牌被偷走即消耗（【偷窃】口径）----
      const victim = E[0];
      victim.hand = [mk("眩晕", { type: "status", statusKey: "stun" }), mk("敌牌2")];
      C.hand = []; st.battleLog = [];
      b.chelseaPhantomHand = { unitUid: C.uid, picks: 0 }; C.chelseaPhantomActive = false;
      out.c1 = { opened: W.ChelseaSkills.openPick(st, C, victim), mode: b.handReveal?.mode,
        locked: b.locked };
      W.BattleSystem.resolveHandReveal(st, 0);
      out.c2 = { cHand: C.hand.map(c => c.name), victimHand: victim.hand.map(c => c.name),
        picks: b.chelseaPhantomHand?.picks, panel: !!b.handReveal, locked: b.locked,
        consumedLogs: (st.battleLog || []).map(String).filter(x => /状态牌/.test(x)) };
      delete b.chelseaPhantomHand;
      // ---- D AI 自动出牌链：敌方复制技能类角色持有异次元搬运 ----
      // BattleAI.choose 的 team 固定 battle.enemies、foes 固定 battle.allies，
      // 真实自动出牌只驱动敌方单位，故用敌方单位挂技能验证（不能用我方角色喂 choose）。
      const foe = E.find(u => u.uid !== E[0].uid) || E[0];
      const actor = E[0];
      const tpl = Object.values(W.GameData.enemies || {}).flat()
        .find(e => e.id === (actor.id || actor.ref));
      const savedSkills = tpl?.skills;
      if (tpl) tpl.skills = [...(Array.isArray(savedSkills) ? savedSkills : []),
        { name: "异次元搬运", type: "active", card: { name: "异次元搬运", type: "skill",
          dargalisCarry: true, allyTarget: true, noIntentCost: true } }];
      actor.hand = [mk("弱牌1", { type: "tactic" }), mk("弱牌2", { type: "tactic" })];
      b.activeUid = actor.uid; b.phase = 4;
      const move = W.BattleAI.choose(b, actor, W.BattleSystem.canPlay);
      out.d1 = { name: move?.card?.name || null, bag: (move?.card?._bagIndexes || []).slice(),
        target: move?.target?.ref || move?.target?.id || null,
        targetSide: move?.target?.side || null,
        sameTeam: !!move?.target && move.target.side === "enemy" && move.target.uid !== actor.uid,
        skills: W.UICommon.skillsOf(actor).filter(s => s.name === "异次元搬运").length };
      if (tpl) tpl.skills = savedSkills;
      return out;
    });
    ck("S1 真实技能栏可选中异次元搬运", A.skillIndex >= 0 && A.a1.selected && A.a1.card === "异次元搬运", A.a1);
    ck("S2 点手牌走「任意张」多选分支且不清掉技能选择",
      A.a2.pick0 && A.a2.pick2 && A.a2.indexes.join() === "0,2" && A.a2.skillKept, A.a2);
    ck("S3 点队友确定目标后真实出牌：只交选中 2 张、一条 giveCards 整批飞牌、写入限次标记并置灰",
      A.a3.target && A.a4.played && A.a4.dHand.join() === "留B,留D"
      && A.a4.lHand.join() === "交A,交C" && A.a4.used
      && A.a4.give.length === 1 && A.a4.give[0].count === 2 && A.a4.give[0].stagger === 0
      && !A.a4.canPlayAgain && A.a4.blocked, { a3: A.a3, a4: A.a4 });
    ck("S4 同一出牌阶段第二次真实发动被拦下；回合开始清零后可再发动",
      !A.b0.sel && A.b0.indexes.length === 0 && !A.b0.played
      && A.b0.used && A.b0.blocked && !A.b1.used && A.b1.canPlay
      && A.b2.sel && A.b2.picks.every(Boolean) && A.b2.target && A.b2.played
      && A.b2.dHand.join() === "留E" && A.b2.used,
      { b0: A.b0, b1: A.b1, b2: A.b2 });
    ck("S5 选择手牌链：状态牌被偷走立即消耗、不进切尔西手牌、挂起期间保持锁定（弹窗不能使用手牌）",
      A.c1.opened && A.c1.mode === "chelseaPhantom" && A.c1.locked
      && A.c2.cHand.length === 0 && A.c2.victimHand.join() === "敌牌2"
      && A.c2.picks === 1 && !A.c2.panel && A.c2.locked === true
      && A.c2.consumedLogs.length === 1,
      { c1: A.c1, c2: A.c2 });
    ck("S6 AI 自动出牌链为异次元搬运构造 _bagIndexes 与同阵营其他目标",
      A.d1.name === "异次元搬运" && A.d1.bag.length > 0 && A.d1.sameTeam, A.d1);
    const bad = HELP.relevantErrors(errors);
    // ---- UI 口径：目标可选态 / 确定按钮 / 双击手牌不误出牌 ----
    const U = await p.evaluate(async () => {
      const W = window, st = W.state, b = st.battle;
      const D = b.allies.find(u => u.ref === "dargalis"), L = b.allies.find(u => u.ref === "lokar");
      const E0 = b.enemies[0], mk = n => ({ name: n, suit: "♠", type: "slash",
        uid: "u" + Math.random().toString(36).slice(2) });
      W.BattleTurnState.resetBeginTurn(D, b, 1);
      b.activeUid = D.uid; b.phase = 4; b.locked = false; b.animQueue = []; b.floats = [];
      D.hand = [mk("U1"), mk("U2"), mk("U3"), mk("U4")];
      [L, E0].forEach(u => { u.hp = u.maxHp = 5000; u.hand = []; });
      const idx = W.UICommon.skillsOf(D).findIndex(s => s.name === "异次元搬运");
      W.BattleSystem.selectSkill(st, idx);
      await W.render?.();
      const cls = uid => document.querySelector(`[data-target="${uid}"]`)?.className || "";
      const btn = () => document.querySelector("[data-confirm-target]");
      const out = { u1: { self: cls(D.uid), mate: cls(L.uid), enemy: cls(E0.uid),
        btn: !!btn(), btnDisabled: btn()?.disabled } };
      W.BattleSystem.selectCard(st, 0); W.BattleSystem.selectCard(st, 1);
      await W.render?.();
      out.u2 = { indexes: (b.selectedBagIndexes || []).slice(), btnDisabled: btn()?.disabled,
        tip: document.querySelector(".muted")?.textContent || "" };
      W.BattleSystem.chooseTarget(st, L.uid);
      await W.render?.();
      out.u3 = { pending: b.pendingTargetUid, btnDisabled: btn()?.disabled };
      const node = document.querySelector('[data-card-index="2"]');
      node?.dispatchEvent(new MouseEvent("dblclick", { bubbles: true }));
      await new Promise(r => setTimeout(r, 120));
      out.u4 = { indexes: (b.selectedBagIndexes || []).slice(), hand: D.hand.length,
        lHand: L.hand.length, selected: b.selectedCardIndex, skill: !!b.selectedSkillCard };
      return out;
    });
    ck("S8 UI 目标可选态：自己与敌方不可选、存活其他队友可选",
      !/selectable-target/.test(U.u1.self) && /selectable-target/.test(U.u1.mate)
      && !/selectable-target/.test(U.u1.enemy) && U.u1.btn && U.u1.btnDisabled, U.u1);
    ck("S9 选任意张手牌后未点队友时确定按钮仍禁用、提示条同源",
      U.u2.indexes.join() === "0,1" && U.u2.btnDisabled === true
      && /异次元搬运|任意张手牌/.test(U.u2.tip), U.u2);
    ck("S10 点队友后确定按钮启用；双击手牌不误出牌、不多选",
      U.u3.pending === (await p.evaluate(() => window.state.battle.allies.find(u => u.ref === "lokar").uid))
      && U.u3.btnDisabled === false && U.u4.indexes.join() === "0,1"
      && U.u4.hand === 4 && U.u4.lHand === 0 && U.u4.selected == null && U.u4.skill,
      { u3: U.u3, u4: U.u4 });
    ck("S7 真实链零 JS 错误", bad.length === 0, bad);
  } catch (e) {
    console.log("FATAL " + String(e.stack || e).slice(0, 1200));
    fail += 1;
  } finally { await br.close(); }
  console.log("\n680 选牌 / 限次 / 状态牌 / AI / UI 专项实机  " + pass + " 通过 / " + fail + " 失败");
  if (fail) process.exit(1);
})();
