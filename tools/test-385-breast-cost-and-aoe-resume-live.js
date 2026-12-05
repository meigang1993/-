// 385 浏览器实机：尸女乳房玩家侧手牌选弃 + 研究所 AOE 受击挂起续算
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

  // ---------- A 组：乳房真实 DOM 点选手牌弃置 ----------
  const A = await page.evaluate(async () => {
    const W = window, st = W.state, b = st.battle, ally = b.allies[0];
    b.animQueue = []; b.locked = false; b.phase = 4; b.activeUid = ally.uid;
    b.turn = 7; b.selectedCardIndex = null; b.selectedSkillCard = null;
    b.pendingTargetUid = null; b.reactionQueue = null;
    ally.battleRelics = ["尸女乳房"];
    ally.hp = 400; ally.maxHp = 1000;
    ally.stats = { ...(ally.stats || {}), attack: 37, magic: 34 };
    const c0 = { name: "闪", type: "response", suit: "♥" };
    const c1 = { name: "杀（普攻）", type: "slash", suit: "♠", scale: "attack" };
    ally.hand = [c0, c1];
    delete ally.ghoulBreastTurn;
    W.render();
    const skills = W.UICommon?.skillsOf?.(ally) || [];
    const idx = skills.findIndex(s => s.name === "尸女乳房");
    return { idx, skillNames: skills.map(s => s.name), hand: ally.hand.map(c => c.name),
      equipped: W.RelicSystem?.hasEquipped?.(st, ally, "尸女乳房") };
  });
  check("A1 尸女乳房出现在玩家技能栏且已装备",
    A.equipped && A.idx >= 0, JSON.stringify(A));
  if (A.idx >= 0) {
    const clicked = await page.evaluate(async skillIndex => {
      const W = window, st = W.state, b = st.battle;
      W.BattleSystem?.selectSkill?.(st, skillIndex);
      const afterSkill = { card: b.selectedSkillCard?.name || null,
        need: W.BattleCardPlayabilityCost?.needsSingleHand?.(b.selectedSkillCard) };
      // 真实点击第 2 张手牌（费用卡选牌态）
      const node = [...document.querySelectorAll("[data-card-index]")]
        .find(n => Number(n.dataset.cardIndex) === 1);
      if (node) node.click();
      await new Promise(r => setTimeout(r, 120));
      return { afterSkill, selectedIndex: b.selectedCardIndex,
        hand: b.allies[0].hand.map(c => c.name),
        hp: b.allies[0].hp, mark: b.allies[0].ghoulBreastTurn ?? null,
        logs: (st.battleLog || []).slice(-6) };
    }, A.idx);
    check("A2 点技能进入费用卡选牌态（needsSingleHand=true）",
      clicked.afterSkill.card === "尸女乳房" && clicked.afterSkill.need === true,
      JSON.stringify(clicked.afterSkill));
    check("A3 点第 2 张手牌后弃的是玩家选中的那张【杀（普攻）】",
      clicked.hand.length === 1 && clicked.hand[0] === "闪",
      JSON.stringify(clicked.hand));
    check("A4 回血 = 攻击力+魔力 (71) 且写本阶段限一次标记",
      clicked.hp === 471 && clicked.mark === 7,
      JSON.stringify({ hp: clicked.hp, mark: clicked.mark }));
    check("A5 战报写明弃置的是选中的牌",
      clicked.logs.some(t => t.includes("弃置一张杀（普攻）")),
      JSON.stringify(clicked.logs));
  }

  // ---------- B/C/D 组：AOE 受击挂起续算（模块级探针） ----------
  const R = await page.evaluate(() => {
    const W = window, st = W.state, b = st.battle, ally = b.allies[0];
    while (b.enemies.length < 4) {
      const t = b.enemies[0];
      b.enemies.push({ ...t, uid: "r385_" + b.enemies.length,
        name: "敌" + b.enemies.length, hp: 500, maxHp: 500, block: 0,
        hand: [], discard: [], statuses: [] });
    }
    const reset = () => {
      b.animQueue = []; b.played = []; b.locked = false; b.phase = 4;
      b.activeUid = ally.uid; b.turn = 7; b.selectedCardIndex = null;
      b.selectedSkillCard = null; b.pendingTargetUid = null; b.reactionQueue = null;
      delete b.demonInvasionResume; delete b.manualDodgeResume;
      delete b.ghoulSwarmResume; delete b.kaiichiShare; delete b.krowRepeatResume;
      b.enemies.forEach((u, i) => { u.hp = 500; u.maxHp = 500; u.name = "敌" + (i + 1);
        u.block = 0; u.hand = []; u.jaminRay = null; });
      ally.hp = ally.maxHp = 1000; ally.hand = []; ally.intent = 9;
      ally.stats = { ...(ally.stats || {}), attack: 10, magic: 10 };
      W.BattleEffects?.recover?.(st);
    };
    const probe = () => {
      const rec = { calls: [], hits: [] };
      const hit = (target, amount) => {
        rec.calls.push(target?.uid);
        if (b.locked) return { dodged: false, hpLoss: 0, blockLoss: 0 };
        target.hp = Math.max(0, (target.hp || 0) - Math.max(0, amount));
        rec.hits.push(target?.uid);
        if (rec.hits.length === 1) b.locked = true;  // 仅首次命中触发受击弹窗
        return { dodged: false, hpLoss: amount, blockLoss: 0 };
      };
      rec.damage = (s, t, a) => hit(t, a);
      rec.directDamage = (s, t, a) => hit(t, a);
      rec.q = (...args) => rec.damage(...args);
      rec.q.directDamage = rec.directDamage;
      return rec;
    };
    const unlock = rec => {
      b.locked = false;
      if (b.reactionQueue?.length) W.BattleReactionQueue?.flush?.(st, rec.q);
      return { hits: rec.hits.length, hp: b.enemies.map(u => u.hp),
        queue: (b.reactionQueue || []).length };
    };
    const out = {};
    const mkEva = () => ({ ...ally, uid: "r385_eva", name: "夏娃重刃",
      id: "tenri_eva", ai: "tenri_eva", side: "ally", hp: 1000, maxHp: 1000,
      evaSlashThisTurn: 2, stats: { attack: 20, magic: 20, bloodlust: 2 } });
    const mkJamin = () => ({ ...ally, uid: "r385_jamin", name: "杰明",
      id: "tenri_jamin", ai: "tenri_jamin", side: "ally", hp: 1000, maxHp: 1000,
      jaminCharge: W.TenriJaminCore?.MAX_CHARGE || 4,
      stats: { attack: 20, magic: 20, bloodlust: 2 } });

    // B 大乱杀：384 已补 captureHitContinuation，挂起时应建立续算结构
    reset();
    let rec = probe();
    W.TenriEvaCards?.useRampageKill?.(st, ally, ally,
      { ...(W.GameDataCards?.eliteCards || []).find(c => c.name === "大乱杀") },
      { damage: rec.damage, hasNoIntentCost: () => true });
    out.rampage = { hits: rec.hits.length, hp: b.enemies.map(u => u.hp),
      resume: !!b.demonInvasionResume, queue: (b.reactionQueue || []).length };

    // C 魔王千影杀：385 修复后全体动作入队，解锁后全补跑
    reset();
    rec = probe();
    const eva = mkEva(); b.allies.push(eva);
    W.TenriEvaSkills?.endTurn?.(st, eva, { damage: rec.damage });
    const shadowBefore = { hits: rec.hits.length,
      hp: b.enemies.map(u => u.hp), queue: (b.reactionQueue || []).length };
    const shadowAfter = unlock(rec);
    out.shadow = { before: shadowBefore, after: shadowAfter };
    b.allies.pop();

    // D 离子导弹
    reset();
    rec = probe();
    const jamin = mkJamin(); b.allies.push(jamin);
    W.TenriJaminCore?.useSkillCard?.(st, jamin, jamin,
      { jaminMissile: true, targetless: true },
      { damage: { directDamage: rec.directDamage } });
    const missileBefore = { hits: rec.hits.length, queue: (b.reactionQueue || []).length };
    const missileAfter = unlock(rec);
    out.missile = { before: missileBefore, after: missileAfter };
    b.allies.pop();

    // E 火龙火箭筒
    reset();
    rec = probe();
    b.allies.push(jamin);
    W.BattleCharacterCardStorage?.store?.(st, jamin,
      [{ name: "杀（普攻）", type: "slash" }],
      { source: "火龙火箭筒", ownerUid: jamin.uid, release: "manual" });
    W.TenriJaminCombat?.prepare?.(st, jamin, { directDamage: rec.directDamage });
    const rocketBefore = { hits: rec.hits.length, queue: (b.reactionQueue || []).length };
    const rocketAfter = unlock(rec);
    out.rocket = { before: rocketBefore, after: rocketAfter };
    b.allies.pop();

    // F 群尸齐攻：受击挂起后剩余队友虚拟杀挂起并补跑
    reset();
    const boss = { ...b.enemies[0], uid: "r385_gh", name: "合成少女",
      id: "tenri_merged_ghouls", ai: "tenri_merged_ghouls" };
    const mates = [
      { ...b.enemies[0], uid: "r385_m1", name: "无垢1", hp: 500 },
      { ...b.enemies[0], uid: "r385_m2", name: "无垢2", hp: 500 },
      { ...b.enemies[0], uid: "r385_m3", name: "无垢3", hp: 500 },
    ];
    b.enemies = [boss, ...mates];
    const origUVK = W.BattleSystem?.useVirtualKill;
    const uvk = [];
    let hungOnce = false;   // 整个场景只模拟一次受击弹窗
    W.BattleSystem.useVirtualKill = function (state, mate, target, card) {
      uvk.push(mate?.uid);
      if (!hungOnce) { hungOnce = true; state.battle.locked = true; }
      return { hpLoss: 0 };
    };
    const singleKill = { name: "杀（普攻）", type: "slash", suit: "♠", scale: "attack" };
    W.TenriGhoulCore?.beforeKillTargeted?.(st, boss, b.allies[0], singleKill);
    const swarmBefore = { uvk: uvk.slice(), resume: !!b.ghoulSwarmResume,
      left: (b.ghoulSwarmResume?.mateUids || []).length };
    b.locked = false;
    uvk.length = 0;
    W.TenriGhoulSkills?.resumeGhoulSwarm?.(st, W.BattleSystem);
    const swarmAfter = { uvk: uvk.slice(), resume: !!b.ghoulSwarmResume };
    W.BattleSystem.useVirtualKill = origUVK;
    out.swarm = { before: swarmBefore, after: swarmAfter };
    return out;
  });

  check("B1 大乱杀受击挂起时建立群体续算（demonInvasionResume）",
    R.rampage.hits === 1 && R.rampage.resume === true, JSON.stringify(R.rampage));
  check("C1 魔王千影杀挂起时剩余动作全部入队",
    R.shadow.before.hits === 1 && R.shadow.before.queue === 7,
    JSON.stringify(R.shadow.before));
  check("C2 千影杀解锁后 2 段 × 4 敌全部补跑（各掉 40）",
    R.shadow.after.hits === 8 && R.shadow.after.hp.every(h => h === 460)
    && R.shadow.after.queue === 0, JSON.stringify(R.shadow.after));
  check("D1 离子导弹挂起时剩余 3 目标入队",
    R.missile.before.hits === 1 && R.missile.before.queue === 3,
    JSON.stringify(R.missile.before));
  check("D2 离子导弹解锁后 4 敌全部命中（各掉 20）",
    R.missile.after.hits === 4 && R.missile.after.hp.every(h => h === 480),
    JSON.stringify(R.missile.after));
  check("E1 火龙火箭筒挂起时剩余 3 目标入队",
    R.rocket.before.hits === 1 && R.rocket.before.queue === 3,
    JSON.stringify(R.rocket.before));
  check("E2 火龙火箭筒解锁后 4 敌全部命中（各掉 20）",
    R.rocket.after.hits === 4 && R.rocket.after.hp.every(h => h === 480),
    JSON.stringify(R.rocket.after));
  check("F1 群尸齐攻受击挂起后剩余 2 名队友虚拟杀挂起",
    R.swarm.before.uvk.length === 1 && R.swarm.before.resume
    && R.swarm.before.left === 2, JSON.stringify(R.swarm.before));
  check("F2 解锁后剩余 2 名队友虚拟杀全部补跑且无残留",
    R.swarm.after.uvk.length === 2 && !R.swarm.after.resume,
    JSON.stringify(R.swarm.after));
  check("G1 全程零 JS 错误", errors.length === 0, errors.slice(0, 2).join(" | "));

  await browser.close();
  const fail = results.filter(r => !r.ok);
  results.forEach(r => console.log(`  ${r.ok ? "OK" : "FAIL"} ${r.name}${r.detail ? " — " + r.detail : ""}`));
  console.log(`385 乳房选牌 + 研究所 AOE 受击续算 · 实机  通过 ${results.length - fail.length} / ${results.length}`);
  if (fail.length) process.exit(1);
})().catch(e => { console.error("FATAL", e.stack); process.exit(1); });
