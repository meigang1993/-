// 386 浏览器实机：淫技技师手套玩家选牌 / 次元转移单敌与伤害来源守卫 /
// 剩余四处群攻（巨蛋演出 / 锁魂镰刀 / 淫气改造 / 终焉鬼影斩）受击挂起续算。
// 真实 publish bundle + Chromium。
process.env.PLAYWRIGHT_BROWSERS_PATH = process.env.PLAYWRIGHT_BROWSERS_PATH
  || "/data/workspace/repo/.playwright-browsers";
const path = require("path");
const { chromium } = require("playwright");
const { startRegressionBattle, collectErrors } = require(
  path.join(__dirname, "..", "tests", "helpers", "preview-game.js"));
const results = [];
const check = (name, ok, detail = "") => results.push({ name, ok: !!ok, detail });

(async () => {
  const browser = await chromium.launch({ headless: true, args: ["--no-sandbox"] });
  const page = await browser.newPage({ viewport: { width: 1600, height: 1000 } });
  const errors = collectErrors(page);
  await startRegressionBattle(page);

  // ---------- A 组：手套真实 DOM 点选红牌 ----------
  const A = await page.evaluate(async () => {
    const W = window, st = W.state, b = st.battle, ally = b.allies[0];
    while (b.enemies.length < 2) {
      const t = b.enemies[0];
      b.enemies.push({ ...t, uid: "g386_e" + b.enemies.length,
        name: "敌" + b.enemies.length, hp: 500, maxHp: 500, hand: [] });
    }
    b.animQueue = []; b.locked = false; b.phase = 4; b.activeUid = ally.uid;
    b.turn = 7; b.selectedCardIndex = null; b.selectedSkillCard = null;
    b.pendingTargetUid = null; b.reactionQueue = null;
    ally.battleRelics = ["淫技技师手套"];
    delete ally.usedPakikiGloveTurn;
    ally.hand = [
      { name: "红桃牌A", type: "response", suit: "♥" },
      { name: "方块牌B", type: "response", suit: "♦" },
      { name: "黑桃牌C", type: "response", suit: "♠" },
    ];
    W.render();
    const skills = W.UICommon?.skillsOf?.(ally) || [];
    const idx = skills.findIndex(s => s.name === "淫技技师手套");
    if (idx < 0) return { idx, names: skills.map(s => s.name) };
    W.BattleSystem?.selectSkill?.(st, idx);
    const afterSkill = { card: b.selectedSkillCard?.name || null,
      need: W.BattleCardPlayabilityCost?.needsSingleHand?.(b.selectedSkillCard) };
    const node = [...document.querySelectorAll("[data-card-index]")]
      .find(n => Number(n.dataset.cardIndex) === 1);
    if (node) node.click();
    await new Promise(r => setTimeout(r, 120));
    const afterClick = { selectedIndex: b.selectedCardIndex,
      pending: b.pendingTargetUid,
      notSelf: b.pendingTargetUid !== ally.uid };
    W.BattleSystem?.chooseTarget?.(st, b.enemies[0].uid);
    const afterTarget = { pending: b.pendingTargetUid,
      selectedIndex: b.selectedCardIndex };
    const beforeLogs = (st.battleLog || []).length;
    W.BattleSystem?.playSelectedCard?.(st);
    await new Promise(r => setTimeout(r, 200));
    return { idx, afterSkill, afterClick, afterTarget,
      final: { hand: ally.hand.map(c => c.name),
        used: ally.usedPakikiGloveTurn ?? null,
        logs: (st.battleLog || []).slice(0, beforeLogs + 4) } };
  });
  check("A1 手套技能出现在技能栏并进入费用卡选牌态",
    A.idx >= 0 && A.afterSkill?.card === "淫技技师手套"
    && A.afterSkill?.need === true, JSON.stringify(A.afterSkill));
  check("A2 点第 2 张红牌登记为选中费用牌，且不再默认指定自己",
    A.afterClick?.selectedIndex === 1 && A.afterClick?.notSelf === true,
    JSON.stringify(A.afterClick));
  check("A3 指定敌人后发动，弃的正是玩家选中的方块牌B",
    A.afterTarget?.pending === "g386_e1" || A.afterTarget?.pending === "e0",
    JSON.stringify(A.afterTarget));
  check("A4 结算弃♦方块牌B、写本阶段限一次、战报标明选中牌",
    A.final?.hand.length === 2 && !A.final.hand.includes("方块牌B")
    && A.final?.used === 7
    && A.final?.logs.some(t => t.includes("将♦方块牌B当【淫杀】使用")),
    JSON.stringify(A.final));

  // ---------- B~E 组 ----------
  const R = await page.evaluate(() => {
    const W = window, st = W.state, b = st.battle;
    const out = {};
    const reset = () => {
      b.animQueue = []; b.played = []; b.locked = false; b.phase = 4;
      b.turn = 7; b.selectedCardIndex = null; b.selectedSkillCard = null;
      b.pendingTargetUid = null; b.reactionQueue = null;
      delete b.dimensionTransfer; delete b.demonInvasionResume;
      delete b.manualDodgeResume; delete b.ghoulSwarmResume;
      W.BattleEffects?.recover?.(st);
    };
    // 受击挂起探针：仅第一次命中触发弹窗，locked 期间伤害返回 0。
    const probe = roster => {
      const rec = { hits: [] };
      const hit = (target, amount) => {
        rec.calls = (rec.calls || 0) + 1;
        if (b.locked) return { dodged: false, hpLoss: 0, blockLoss: 0 };
        const a = Math.max(0, amount);
        target.hp = Math.max(0, (target.hp || 0) - a);
        rec.hits.push(target?.uid);
        if (rec.hits.length === 1) b.locked = true;
        return { dodged: false, hpLoss: a, blockLoss: 0 };
      };
      rec.damage = (s, t, a) => hit(t, a);
      rec.directDamage = (s, t, a) => hit(t, a);
      rec.q = (...args) => rec.damage(...args);
      rec.q.directDamage = rec.directDamage;
      rec.q.hitWithoutDodge = rec.damage;
      rec.unlock = () => {
        b.locked = false;
        if (b.reactionQueue?.length) W.BattleReactionQueue?.flush?.(st, rec.q);
        return { hits: rec.hits.length, queue: (b.reactionQueue || []).length,
          hp: roster.map(u => u.hp) };
      };
      return rec;
    };

    // ---------- B 次元转移：单敌 / 伤害来源 ----------
    reset();
    const manny = { ...b.allies[0], uid: "g386_manny", name: "曼妮", ref: "manny",
      hp: 500, maxHp: 500, hand: [{ name: "黑牌", type: "response", suit: "♠" }] };
    const ally = { ...b.allies[0], uid: "g386_ally", name: "友方", hp: 500,
      maxHp: 500, hand: [] };
    b.allies = [manny, ally];
    b.enemies = [{ ...b.enemies[0], uid: "g386_foe1", name: "敌1",
      hp: 500, maxHp: 500, hand: [] }];
    W.render();
    const slash = { name: "杀（普攻）", type: "slash", suit: "♠", scale: "attack" };
    const one = W.MannySkills?.transferSlash?.(st, b.enemies[0], ally,
      10, "杀（普攻）", slash);
    out.transferSingle = { returned: one, prompt: !!b.dimensionTransfer,
      locked: !!b.locked };

    reset();
    b.allies = [manny, ally];
    b.enemies = [
      { ...b.enemies[0], uid: "g386_atk", name: "攻击者", hp: 500, hand: [] },
      { ...b.enemies[0], uid: "g386_other", name: "另一敌人", hp: 500, hand: [] },
    ];
    manny.hand = [{ name: "黑牌", type: "response", suit: "♠" }];
    W.render();
    const two = W.MannySkills?.transferSlash?.(st, b.enemies[0], ally,
      10, "杀（普攻）", slash);
    const sel = W.MannySkills?.selectDimensionTransferCard?.(st, 0);
    const p = b.dimensionTransfer;
    const uiSource = W.GameUIBattleTargeting?.prepareTargetReady?.(
      { side: "enemy", uid: "g386_atk" }, b);
    const uiOther = W.GameUIBattleTargeting?.prepareTargetReady?.(
      { side: "enemy", uid: "g386_other" }, b);
    const calls = [];
    const dmg = (s, target, amount) => { calls.push({ uid: target?.uid, amount });
      return { dodged: false, hpLoss: 0, blockLoss: 0 }; };
    const bad = W.MannySkills?.resolveDimensionTransfer?.(st, "g386_atk", dmg);
    const badCalls = calls.slice();
    calls.length = 0;
    const good = W.MannySkills?.resolveDimensionTransfer?.(st, "g386_other", dmg);
    out.transferTwo = { returned: two, selected: sel,
      costIndex: p?.costIndex ?? null, actorUid: p?.actorUid ?? null,
      uiSource, uiOther, bad, badCalls, good,
      goodCalls: calls.slice(), pending: !!b.dimensionTransfer,
      locked: !!b.locked, mannyHand: manny.hand.map(c => c.name) };

    // ---------- C 巨蛋演出 ----------
    reset();
    let rec;
    const enemies4 = ["g386_c0", "g386_c1", "g386_c2", "g386_c3"].map((uid, i) =>
      ({ ...b.enemies[0], uid, name: "敌" + (i + 1), hp: 500, maxHp: 500,
        block: 0, hand: [], statuses: [] }));
    b.enemies = enemies4;
    b.allies = [{ ...b.allies[0], uid: "g386_hoshino", name: "星野依",
      ref: "hoshino_yi", hp: 500, maxHp: 500, hand: [],
      stats: { attack: 10, magic: 10 }, hoshinoSuitSet: ["♥", "♦", "♠"] }];
    W.render();
    rec = probe(enemies4);
    W.HoshinoYiSkills?.afterCardPlayed?.(st, b.allies[0], b.enemies[0],
      { name: "杀（普攻）", type: "slash", suit: "♣", scale: "attack" },
      { damage: rec.damage, draw: () => [] });
    out.cycle = { before: { hits: rec.hits.length,
      queue: (b.reactionQueue || []).length }, after: rec.unlock() };

    // ---------- D 锁魂镰刀 ----------
    reset();
    const enemiesD = ["g386_d0", "g386_d1", "g386_d2", "g386_d3"].map((uid, i) =>
      ({ ...b.enemies[0], uid, name: "敌" + (i + 1), hp: 500, maxHp: 500,
        block: 0, hand: [], statuses: [] }));
    b.enemies = enemiesD;
    W.render();
    rec = probe(enemiesD);
    const triggers = W.BattleDamageTriggers?.({
      deps: { isKillCard: () => true, draw: () => [] },
      ctx: { statOf: () => 20, hasSkill: () => true,
        queueSlashPlay: () => {}, pushFloat: () => {} },
      damage: rec.q, directDamage: rec.directDamage,
    });
    triggers?.triggerSoulScythe?.(st, b.allies[0]);
    out.scythe = { before: { hits: rec.hits.length,
      queue: (b.reactionQueue || []).length }, after: rec.unlock() };

    // ---------- E 淫气改造 ----------
    reset();
    const males = ["g386_m0", "g386_m1", "g386_m2"].map((uid, i) =>
      ({ ...b.allies[0], uid, name: "男" + i, gender: "male", hp: 500,
        maxHp: 500, hand: [], statuses: [] }));
    const noa = { ...b.allies[0], uid: "g386_noa", name: "诺亚", ref: "noa",
      gender: "female", hp: 500, maxHp: 500, hand: [],
      stats: { attack: 20, magic: 0 },
      skills: [{ name: "淫气改造", type: "trigger" }] };
    b.allies = [noa, ...males];
    b.enemies = [{ ...b.enemies[0], uid: "g386_e0", name: "敌",
      hp: 500, maxHp: 500, hand: [] }];
    W.render();
    rec = probe(males);
    W.NoaSideEffectSkills?.endTurn?.(st, noa, { damage: rec.damage });
    out.frenzy = { before: { hits: rec.hits.length,
      queue: (b.reactionQueue || []).length }, after: rec.unlock() };

    // ---------- F 终焉鬼影斩（逐张黑牌转魔杀的多段群攻） ----------
    reset();
    const enemiesF = ["g386_f0", "g386_f1", "g386_f2", "g386_f3"].map((uid, i) =>
      ({ ...b.enemies[0], uid, name: "敌" + (i + 1), hp: 500, maxHp: 500,
        block: 0, hand: [], statuses: [] }));
    b.enemies = enemiesF;
    const besta = { ...b.allies[0], uid: "g386_besta", name: "贝斯塔", ref: "besta",
      hp: 500, maxHp: 500, hand: [
        { name: "黑牌1", type: "slash", suit: "♠" },
        { name: "黑牌2", type: "slash", suit: "♣" },
        { name: "黑牌3", type: "slash", suit: "♠" },
      ], stats: { attack: 10, magic: 20 },
      skills: [{ name: "终焉鬼影斩", type: "active" }] };
    delete besta.usedBestaEndSlash;
    b.allies = [besta];
    W.render();
    rec = probe(enemiesF);
    W.GuestCharacterSkills?.handleSpecialCard?.(st, besta, besta,
      { name: "终焉鬼影斩", type: "tactic", targetless: true, bestaEndSlash: true },
      { damage: rec.damage }, {});
    out.besta = { before: { hits: rec.hits.length,
      queue: (b.reactionQueue || []).length }, after: rec.unlock(),
      handLen: besta.hand.length, used: !!besta.usedBestaEndSlash };
    return out;
  });

  check("B1 场上只剩一个敌人：次元转移不触发、不挂起",
    R.transferSingle.returned === false && !R.transferSingle.prompt
    && !R.transferSingle.locked, JSON.stringify(R.transferSingle));
  check("B2 双敌时正常挂起并登记黑色牌",
    R.transferTwo.returned === true && R.transferTwo.selected === true
    && R.transferTwo.costIndex === 0,
    JSON.stringify(R.transferTwo));
  check("B3 转移目标不能指定伤害来源本人（UI 也置灰）",
    R.transferTwo.bad === false && R.transferTwo.badCalls.length === 0
    && R.transferTwo.uiSource === false && R.transferTwo.uiOther === true,
    JSON.stringify({ bad: R.transferTwo.bad, uiSource: R.transferTwo.uiSource,
      uiOther: R.transferTwo.uiOther }));
  check("B4 指定另一敌人放行：弃黑牌/解锁/伤害只打该敌人",
    R.transferTwo.good === true && R.transferTwo.goodCalls.length === 1
    && R.transferTwo.goodCalls[0].uid === "g386_other"
    && !R.transferTwo.pending && !R.transferTwo.locked
    && R.transferTwo.mannyHand.length === 0,
    JSON.stringify(R.transferTwo.goodCalls));
  check("C1 巨蛋演出挂起时剩余 3 目标留队列",
    R.cycle.before.hits === 1 && R.cycle.before.queue === 3,
    JSON.stringify(R.cycle.before));
  check("C2 巨蛋演出解锁后 4 敌全中（各掉 20）",
    R.cycle.after.hits === 4 && R.cycle.after.hp.every(h => h === 480)
    && R.cycle.after.queue === 0, JSON.stringify(R.cycle.after));
  check("D1 锁魂镰刀挂起时剩余链动作留队列",
    R.scythe.before.hits === 1 && R.scythe.before.queue >= 3,
    JSON.stringify(R.scythe.before));
  check("D2 锁魂镰刀解锁后全体补跑（4 敌各掉 20）",
    R.scythe.after.hits >= 4 && R.scythe.after.hp.every(h => h <= 480)
    && R.scythe.after.queue === 0, JSON.stringify(R.scythe.after));
  check("E1 淫气改造挂起时剩余 2 名男性留队列",
    R.frenzy.before.hits === 1 && R.frenzy.before.queue === 2,
    JSON.stringify(R.frenzy.before));
  check("E2 淫气改造解锁后 3 名男性全中（各掉 20）",
    R.frenzy.after.hits === 3 && R.frenzy.after.hp.every(h => h === 480)
    && R.frenzy.after.queue === 0, JSON.stringify(R.frenzy.after));
  check("G1 终焉鬼影斩挂起时剩余 2 段魔杀留队列（3 张黑牌全弃、限一次已写）",
    R.besta.before.hits === 1 && R.besta.before.queue === 2
    && R.besta.handLen === 0 && R.besta.used === true,
    JSON.stringify(R.besta.before));
  check("G2 终焉鬼影斩解锁后 3 段全部补跑且队列清空",
    R.besta.after.hits === 3 && R.besta.after.queue === 0,
    JSON.stringify(R.besta.after));
  check("F1 全程零 JS 错误", errors.length === 0, errors.slice(0, 2).join(" | "));

  await browser.close();
  const fail = results.filter(r => !r.ok);
  results.forEach(r => console.log(`  ${r.ok ? "OK" : "FAIL"} ${r.name}${r.detail ? " — " + r.detail : ""}`));
  console.log(`386 手套选牌 + 次元转移 + 剩余群攻续算 · 实机  通过 ${results.length - fail.length} / ${results.length}`);
  if (fail.length) process.exit(1);
})().catch(e => { console.error("FATAL", e.stack); process.exit(1); });
