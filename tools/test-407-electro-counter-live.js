// 407 · 电磁反制装置口径回正 真实 publish 专项实机。
//
// 覆盖：① 7 类伤害载荷触发矩阵（实体/虚拟牌含战术牌触发，skill 载荷 / DOT 不触发）；
// ② 3 段连击：每段各反制 1 次、3 段伤害全落地、无 locked；
// ③ 全体攻击：逐目标直伤 + 真实 useCard 群体杀，3 目标全掉血、装置只反制 1 次；
// ④ 真实半魅魔血交牌弹窗流程：全程零挂起、零丢段；
// ⑤ 手工 locked 注入：剩余段挂 demonInvasionResume、不虚报反制战报；
// ⑥ 反制执行体载荷不二次触发；⑦ 全程零 JS 错误。
process.env.PLAYWRIGHT_BROWSERS_PATH = process.env.PLAYWRIGHT_BROWSERS_PATH
  || "/data/workspace/.pw-browsers";
const path = require("path");
const { chromium } = require("playwright");
const HELP = require(path.join(__dirname, "..", "tests", "helpers", "preview-game.js"));

let pass = 0, fail = 0;
const check = (name, ok, extra) => {
  if (ok) { pass += 1; console.log(`✅ ${name}`); }
  else { fail += 1; console.log(`❌ ${name}${extra !== undefined ? "  ← " + JSON.stringify(extra) : ""}`); }
};

(async () => {
  const browser = await chromium.launch({ headless: true, args: ["--no-sandbox"] });
  const page = await browser.newPage({ viewport: { width: 1600, height: 1000 } });
  const errors = HELP.collectErrors(page);
  try {
    await HELP.openGame(page);
    await HELP.startFreshGame(page);
    await HELP.dismissOpeningStory(page);
    await HELP.startRegressionBattle(page);

    const out = await page.evaluate(async () => {
      const W = window, st = W.state, b = st.battle;
      const dmg = W.BattleSystem.damage;
      const mkUnit = (uid, name, side, over) => Object.assign({
        uid, name, side, hp: 1000, maxHp: 1000, block: 0,
        hand: [], discard: [], consumed: [], statuses: [], skills: [], battleRelics: [],
        stats: { attack: 10, magic: 10, speed: 10, handLimit: 99 },
        deck: Array.from({ length: 40 }, () => ({ name: "黑判定", type: "slash", suit: "♠" })),
      }, over || {});
      const reset = extraEnemies => {
        b.locked = false; b.animQueue = []; b._damageDepth = 0; b.phase = 4;
        b.reactionQueue = null; b.manualDodgeResume = null; b.demonInvasionResume = null;
        b.comboAttackResume = null; b.greenGatlingResume = null; b.hundredEyesResume = null;
        b.kaiichiShareQueue = null; b.kaiichiShare = null; b.manualDodge = null;
        b.pendingVictory = false; b.pendingDefeat = false; b.victoryScreen = false;
        b.defeat = false; b.testComplete = false;
        st.battleLog = []; st.log = [];
        const A = mkUnit("a0", "玩家", "ally", { hp: 1000, maxHp: 1000 });
        const bull = mkUnit("w", "机械牛头王", "enemy", {
          ai: "mechanical_bull_king", annihilationMode: true, defenseSystem: 0,
          hp: 200, maxHp: 500, stats: { attack: 10, magic: 10, speed: 10 },
        });
        b.allies = [A];
        b.enemies = [bull].concat((extraEnemies || []).map((n, i) =>
          mkUnit("e" + i, n, "enemy", { hp: 100, maxHp: 100 })));
        return { A, bull };
      };
      const countJudge = () => (st.battleLog || []).filter(t => /电磁反制判定/.test(String(t))).length;
      const E = () => ({ name: "杀（普攻）", type: "slash", suit: "♠", scale: "attack" });
      const V = () => ({ ...E(), virtual: true });
      const T = () => ({ name: "枪林弹雨", type: "tactic", suit: "♠", hybridAttack: true });
      const VT = () => ({ ...T(), virtual: true });
      const SK = () => ({ name: "燃烧", type: "skill", burningTick: true });
      const DOT = () => ({ name: "中毒结算", type: "skill", poisonTick: true });
      const hit = (u, card) => dmg(st, u, 10, "407诊断", b.allies[0], card);
      const res = {};

      // ① 触发矩阵
      const rows = [
        ["实体杀", E(), true], ["虚拟杀", V(), true],
        ["实体战术牌", T(), true], ["虚拟战术牌", VT(), true],
        ["技能载荷", SK(), false], ["状态DOT", DOT(), false],
        ["无牌", { name: "无来源", type: "skill" }, false],
      ];
      res.matrix = [];
      for (const [label, card, want] of rows) {
        reset([]);
        let err = null;
        try { hit(b.enemies[0], card); } catch (e) { err = String(e).slice(0, 120); }
        res.matrix.push({ label, want, got: countJudge() > 0, err });
      }

      // ② 3 段连击
      {
        const { A, bull } = reset([]);
        const hp0 = bull.hp, aHp0 = A.hp, per = [];
        for (let i = 0; i < 3; i++) {
          const before = countJudge();
          hit(bull, { ...E(), name: "杀（普攻）·段" + (i + 1) });
          per.push({ hit: i + 1, judgeDelta: countJudge() - before,
            bullHp: bull.hp, aHp: A.hp });
        }
        res.combo = { hp0, aHp0, finalBullHp: bull.hp, finalAHp: A.hp,
          judges: countJudge(), per, locked: b.locked };
      }

      // ③ 全体攻击（逐目标直伤）
      {
        const { A } = reset(["敌1", "敌2"]);
        const before = b.enemies.map(u => u.hp);
        for (const u of b.enemies) {
          hit(u, { ...E(), name: "机枪扫杀", sweep: true, allTargets: ["w", "e0", "e1"] });
        }
        res.aoe = { before, after: b.enemies.map(u => u.hp),
          judges: countJudge(), aHp: A.hp, locked: b.locked };
      }

      // ④ 真实 useCard 群体杀
      {
        const { A } = reset(["敌1", "敌2"]);
        const sweep = { name: "机枪扫杀", type: "slash", suit: "♠", scale: "attack",
          sweep: true, allTargets: ["w", "e0", "e1"], power: 1, _playedFromHand: true };
        A.hand = [sweep];
        b.selectedCardIndex = 0; b.phase = 4; b.activeUid = A.uid;
        let err = null;
        try { W.BattleSystem.useCard(st, A, b.enemies[0], sweep); }
        catch (e) { err = String(e).slice(0, 200); }
        res.aoeUseCard = { err, hps: b.enemies.map(u => u.hp), judges: countJudge(),
          locked: b.locked, demon: !!b.demonInvasionResume,
          manual: !!b.manualDodgeResume, queue: !!(b.reactionQueue?.length) };
      }

      // ⑤ 真实半魅魔血交牌弹窗流程
      {
        const { A } = reset(["敌1", "敌2"]);
        const H = b.allies[0];
        H.name = "星野海一"; H.ref = "hoshino_kaiichi"; H.id = "hoshino_kaiichi";
        H.skills = [{ name: "半魅魔血", type: "trigger", icon: "🔵", text: "半魅魔血" }];
        H.hand = [1, 2, 3, 4].map(() => E());
        const partner = mkUnit("a1", "友方B", "ally", { hp: 300, maxHp: 300 });
        b.allies = [H, partner];
        const sweep = { name: "机枪扫杀", type: "slash", suit: "♠", scale: "attack",
          sweep: true, allTargets: ["w", "e0", "e1"], power: 1, _playedFromHand: true };
        H.hand.unshift(sweep);
        b.selectedCardIndex = 0; b.phase = 4; b.activeUid = H.uid; b.turn = 7;
        b.kaiichiShare = null; b.kaiichiShareQueue = null; b.manualDodge = null;
        let err = null;
        try { W.BattleSystem.useCard(st, H, b.enemies[0], sweep); }
        catch (e) { err = String(e).slice(0, 200); }
        res.realPrompt = { err, hps: b.enemies.map(u => u.hp), judges: countJudge(),
          locked: b.locked, share: !!b.kaiichiShare,
          queue: (b.kaiichiShareQueue || []).length,
          demon: !!b.demonInvasionResume, hHp: H.hp };
      }

      // ⑥ 手工 locked 注入：无虚报 / 挂起标记完整
      {
        const { A } = reset(["敌1", "敌2"]);
        hit(b.enemies[0], { ...E(), name: "段1" });
        const before = { judges: countJudge(), hps: b.enemies.map(u => u.hp) };
        b.locked = true;
        hit(b.enemies[1], { ...E(), name: "段2" });
        hit(b.enemies[2], { ...E(), name: "段3" });
        const during = { judges: countJudge(), hps: b.enemies.map(u => u.hp) };
        b.locked = false;
        hit(b.enemies[1], { ...E(), name: "段2补跑" });
        hit(b.enemies[2], { ...E(), name: "段3补跑" });
        res.lockedInject = { before, during,
          after: { judges: countJudge(), hps: b.enemies.map(u => u.hp) },
          aHp: A.hp };
      }

      // ⑦ 真实 sweep + 弹窗置锁 → demonInvasionResume 内容完整
      {
        const { A } = reset(["敌1", "敌2"]);
        const origH = W.HoshinoSkills && W.HoshinoSkills.afterDamage;
        if (W.HoshinoSkills) W.HoshinoSkills.afterDamage = (state, a, t, c, hp, api) => {
          if (t === A) state.battle.locked = true;
        };
        const sweep = { name: "机枪扫杀", type: "slash", suit: "♠", scale: "attack",
          sweep: true, allTargets: ["w", "e0", "e1"], power: 1, _playedFromHand: true };
        A.hand = [sweep];
        b.selectedCardIndex = 0; b.phase = 4; b.activeUid = A.uid;
        try { W.BattleSystem.useCard(st, A, b.enemies[0], sweep); } catch (e) { /* 记录即可 */ }
        const p = b.demonInvasionResume;
        res.hungResume = { hps: b.enemies.map(u => u.hp), judges: countJudge(),
          locked: b.locked, hasResume: !!p,
          detail: p ? { actorUid: p.actorUid, targetUids: p.targetUids,
            nextTargetIndex: p.nextTargetIndex, amount: p.amount,
            source: p.source } : null };
        b.locked = false;
        if (W.HoshinoSkills && origH) W.HoshinoSkills.afterDamage = origH;
      }

      // ⑧ 反制执行体载荷不二次触发
      {
        reset([]);
        const payload = { name: "电磁反制装置", type: "skill", shock: true,
          ignoreResponse: true, skipDamageModify: true };
        hit(b.enemies[0], payload);
        res.selfRetrigger = { judges: countJudge() };
      }
      return res;
    });

    console.log("OUT =", JSON.stringify(out, null, 1));
    check("407-A1 触发矩阵：实体/虚拟杀与实体/虚拟战术牌触发，skill 载荷 / DOT / 无牌不触发",
      out.matrix.every(r => r.want === r.got && !r.err), out.matrix);
    check("407-A2 连击 3 段：每段各反制 1 次、3 段伤害全落地、攻击者被反制 3 次、无 locked",
      out.combo.judges === 3 && out.combo.per.every(x => x.judgeDelta === 1)
      && out.combo.finalBullHp === 170 && out.combo.finalAHp < out.combo.aHp0
      && out.combo.locked === false, out.combo);
    check("407-A3 全体攻击（逐目标）：3 个目标全掉血、装置只反制 1 次",
      out.aoe.after.every((hp, i) => hp === out.aoe.before[i] - 10)
      && out.aoe.judges === 1 && out.aoe.locked === false, out.aoe);
    check("407-A4 真实 useCard 群体杀：3 目标全掉血、只反制 1 次、零挂起",
      !out.aoeUseCard.err && out.aoeUseCard.hps[0] === 190
      && out.aoeUseCard.hps[1] === 90 && out.aoeUseCard.hps[2] === 90
      && out.aoeUseCard.judges === 1 && !out.aoeUseCard.locked
      && !out.aoeUseCard.demon && !out.aoeUseCard.manual && !out.aoeUseCard.queue,
      out.aoeUseCard);
    check("407-A5 真实半魅魔血弹窗流程：全程零挂起、零丢段、无 locked",
      !out.realPrompt.err && out.realPrompt.hps[0] === 190
      && out.realPrompt.hps[1] === 90 && out.realPrompt.hps[2] === 90
      && out.realPrompt.judges === 1 && !out.realPrompt.locked
      && !out.realPrompt.demon && out.realPrompt.queue === 0, out.realPrompt);
    check("407-A6 手工 locked 注入：locked 期间不写反制虚报战报、解锁后剩余段可补跑",
      out.lockedInject.during.judges === out.lockedInject.before.judges
      && out.lockedInject.during.hps[1] === out.lockedInject.before.hps[1]
      && out.lockedInject.after.hps[1] === 90 && out.lockedInject.after.hps[2] === 90,
      out.lockedInject);
    check("407-A7 中途挂起标记完整（actorUid / targetUids / nextTargetIndex / amount）",
      out.hungResume.hasResume && out.hungResume.detail.actorUid === "a0"
      && out.hungResume.detail.targetUids.join(",") === "w,e0,e1"
      && out.hungResume.detail.nextTargetIndex === 1
      && out.hungResume.detail.amount === 10, out.hungResume);
    check("407-A8 反制执行体载荷（type:skill）不二次触发本装置",
      out.selfRetrigger.judges === 0, out.selfRetrigger);
    check("407-Z 全程零 JS 错误", errors.length === 0, errors.slice(0, 3));
    console.log(`\n407 电磁反制装置专项实机  通过 ${pass} / ${pass + fail}`);
  } finally { await browser.close(); }
  process.exit(fail ? 1 : 0);
})().catch(e => { console.error("FATAL", e.stack); process.exit(1); });
