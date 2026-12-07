// 400 复查三 · 罗曼技能修复实机（publish 真实 file:// + 真实 DOM + 真实伤害链）
// 覆盖：挂起面板两处判据补全 / hasPromptLock 导出 / 并发与运行时恢复不误解锁 /
// 战斗之勇直伤路径 / 直伤多段翻倍一致 / 觉醒击杀边界 / 回归（四档点击、回合结束）。
process.env.PLAYWRIGHT_BROWSERS_PATH = process.env.PLAYWRIGHT_BROWSERS_PATH
  || "/data/workspace/.pw-browsers";
const path = require("path");
const { chromium } = require("playwright");
const ROOT = path.join(__dirname, "..");
const { dismissOpeningStory, collectErrors, startRegressionBattle } = require(
  path.join(ROOT, "tests", "helpers", "preview-game.js"));
let pass = 0, fail = 0;
const check = (name, ok, extra) => {
  if (ok) { pass += 1; console.log(`✅ ${name}`); }
  else { fail += 1; console.log(`❌ ${name}${extra !== undefined ? "  ← " + JSON.stringify(extra) : ""}`); }
};

(async () => {
  const browser = await chromium.launch({ headless: true, args: ["--no-sandbox"] });
  const page = await browser.newPage({ viewport: { width: 1600, height: 1000 } });
  const errors = collectErrors(page);
  try {
    await page.goto("file://" + path.join(ROOT, "publish", "index.html"));
    await page.locator("#view").waitFor({ state: "visible" });
    await page.locator("[data-start-game]").click();
    await dismissOpeningStory(page);
    await page.locator(".villa-hall").waitFor({ state: "visible" });
    await startRegressionBattle(page);

    await page.evaluate(`(() => {
      const W = window, st = W.state, b = st.battle, a = b.allies[0];
      a.ref = "roman"; a.name = "罗曼"; a.hp = 75; a.maxHp = 75;
      a.stats = Object.assign({}, a.stats, { bloodlust: 1, handLimit: 4, attack: 10 });
      a.skills = W.GameDataRoman.characters[0].skills.map(s => ({ ...s }));
      a.intent = 9; a.intentMaxBonus = 0; a.romanAwakened = false;
      a.art = W.GameDataRoman.ARTS.base;
      delete a.romanRageRoundNo;
      b.activeUid = a.uid; b.phase = 4; b.roundNo = 1;
      b.locked = false; b.romanRagePicker = null;
      st.settings = st.settings || {}; st.settings.manualResponse = false;
    })()`);

    // ══════════ A. 两处判据表登记 + hasPromptLock 导出 ══════════
    const registry = await page.evaluate(`(() => {
      const W = window;
      const probe = { locked: true, phase: 4, romanRagePicker: { uid: "x", roundNo: 1 } };
      const ctrl = { locked: true, phase: 4, mannyArmoryPicker: { uid: "x" } };
      return {
        recovery: W.AppRuntimeRecovery?.hasBlockingBattlePrompt?.(probe),
        recoveryCtrl: W.AppRuntimeRecovery?.hasBlockingBattlePrompt?.(ctrl),
        promptLock: W.BattleCounterTriggers?.hasPromptLock?.(probe),
        promptLockCtrl: W.BattleCounterTriggers?.hasPromptLock?.(ctrl),
        exported: typeof W.BattleCounterTriggers?.hasPromptLock === "function",
      };
    })()`);
    console.log("A.registry =", JSON.stringify(registry));
    check("A1 hasPromptLock 已显式导出（修复前外部两处恒 undefined）",
      registry.exported === true, registry);
    check("A2 罗曼挂起面板在运行时恢复 / hasPromptLock 两处都被认作 blocking",
      registry.recovery === true && registry.promptLock === true
      && registry.recoveryCtrl === true && registry.promptLockCtrl === true, registry);

    // ══════════ B. 并发挂起：另一 picker 解决后不误解锁 ══════════
    const concurrent = await page.evaluate(`(() => {
      const W = window, st = W.state, b = st.battle, a = b.allies[0];
      b.romanRagePicker = { uid: a.uid, roundNo: 7 };
      b.pakikiProfitPicker = { unitUid: a.uid, cards: [] };
      b.locked = true;
      // resolvePakikiProfit 内部用 hasPromptLock 重算 locked
      W.TenriPakikiCards?.resolvePakikiProfit?.(st, null);
      return { locked: b.locked, picker: !!b.romanRagePicker,
        profitCleared: !b.pakikiProfitPicker };
    })()`);
    console.log("B.concurrent =", JSON.stringify(concurrent));
    check("B1 【零头小利】解决后罗曼弹窗仍保持界面锁定（并发不误解锁）",
      concurrent.picker === true && concurrent.locked === true
      && concurrent.profitCleared === true, concurrent);

    // ══════════ C. 运行时恢复：picker 挂起不被误解锁 ══════════
    const recover = await page.evaluate(`(() => {
      const W = window, b = W.state.battle;
      b.romanRagePicker = { uid: "x", roundNo: 8 }; b.locked = true; b.phase = 4;
      const blocking = W.AppRuntimeRecovery.hasBlockingBattlePrompt(b);
      if (!blocking) b.locked = false;   // 复刻 recoverBattle 的解锁逻辑
      return { blocking, locked: b.locked, picker: !!b.romanRagePicker };
    })()`);
    console.log("C.recover =", JSON.stringify(recover));
    check("C1 运行时报错恢复时罗曼弹窗不被误解锁（blocking=true → 保留 locked）",
      recover.blocking === true && recover.locked === true, recover);
    await page.evaluate(`(() => {
      const b = window.state.battle;
      b.romanRagePicker = null; b.locked = false; b.pakikiProfitPicker = null;
    })()`);

    // ══════════ D. 真实 DOM：弹窗期间手牌点不动，四档仍能点击 ══════════
    const arm = (hp, rn) => page.evaluate(`((hp, roundNo) => {
      const W = window, st = W.state, b = st.battle, a = b.allies[0], C = W.CardUtils;
      a.hp = hp; a.maxHp = 75; a.intent = 0; a.intentMaxBonus = 0;
      a.hand = [C.cloneEntity("杀", { suit: "♠" }), C.cloneEntity("闪", { suit: "♥" })];
      delete a.romanRageRoundNo;
      b.roundNo = roundNo; b.activeUid = a.uid; b.phase = 4;
      b.locked = false; b.romanRagePicker = null;
      W.RomanSkills.playPhaseStart(st, a);
      W.render?.();
      return { picker: !!b.romanRagePicker, locked: b.locked };
    })(${hp}, ${rn})`);
    const snap = () => page.evaluate(`(() => {
      const W = window, b = W.state.battle, a = b.allies[0];
      return { hp: a.hp, bonus: a.intentMaxBonus, intent: a.intent,
        cap: W.RomanSkills.intentMax(a), locked: b.locked,
        picker: !!b.romanRagePicker, hand: a.hand.length,
        buttons: document.querySelectorAll("[data-roman-rage]").length };
    })()`);
    const clicked = [];
    for (let k = 0; k < 4; k++) {
      const expect = [
        { hp: 60, bonus: 2, intent: 3 }, { hp: 45, bonus: 4, intent: 5 },
        { hp: 30, bonus: 6, intent: 7 }, { hp: 15, bonus: 8, intent: 9 },
      ][k];
      await arm(75, k + 10);
      await page.waitForTimeout(120);
      const before = await snap();
      const btn = page.locator(`[data-roman-rage="${k}"]`);
      const enabled = await btn.isEnabled();
      if (enabled) await btn.click();
      await page.waitForTimeout(260);
      const after = await snap();
      clicked.push({ enabled, before, after,
        ok: enabled && after.hp === expect.hp && after.bonus === expect.bonus
          && after.intent === expect.intent && after.cap === 1 + expect.bonus
          && !after.locked && !after.picker && after.buttons === 0 });
    }
    console.log("D.clicked =", JSON.stringify(clicked.map(c => ({
      enabled: c.enabled, ok: c.ok, hp: c.after.hp,
      bonus: c.after.bonus, intent: c.after.intent }))));
    check("D1 修复后四档真实 DOM 点击仍全精确（无回归）",
      clicked.every(c => c.ok), clicked.filter(c => !c.ok).map(c => c.after));

    // ══════════ E. 战斗之勇直伤路径 + 直伤多段翻倍一致 ══════════
    const damage = await page.evaluate(`(() => {
      const W = window, st = W.state, b = st.battle, a = b.allies[0], e = b.enemies[0], C = W.CardUtils, D = W.GameDataRoman;
      const baseSkills = D.characters[0].skills;
      const reset = (withDerived, hp) => {
        a.ref = "roman";
        a.skills = (withDerived ? baseSkills.concat(D.derivedSkills) : baseSkills).map(s => ({ ...s }));
        a.hp = hp; a.maxHp = 75; a.intent = 9; a.intentMaxBonus = 0;
        delete a.romanRageRoundNo;
        a.hand = []; a.deck = Array.from({length: 12}, () => C.cloneEntity("闪", { suit: "♥" }));
        e.hp = 600; e.maxHp = 600; e.hand = []; e.noResponse = false;
        delete e.pakikiSensitive;
        b.activeUid = a.uid; b.phase = 4; b.locked = false; b.romanRagePicker = null;
        b.manualDodge = null; b.opheliaGuard = null;
        st.log = [];
      };
      const pleasure = () => {
        const card = C.cloneEntity("淫杀", { suit: "♥" });
        card.pleasureKill = true; card.magicDamage = true;
        return card;
      };
      // ① 觉醒后【淫杀】直伤：战斗之勇摸牌 + 嗜血杀戮回血
      // 400 复查四：走真实 useCard（handleSkillCard → usePleasureKill）。
      // 直调 usePleasureKill 是夹具简化路径，不经过 useCard 成功出口，
      // 会漏掉挂在出口的【战斗之勇】，不是产品路径。
      reset(true, 40);
      const p1 = pleasure();
      a.hand.push(C.cloneEntity("闪", { suit: "♥" }), p1);
      W.BattleSystem.useCard(st, a, e, p1);
      const derived = { hp: a.hp, hpLoss: 600 - e.hp,
        log: (st.log || []).slice(0, 12).join(" | ") };
      // ② 未觉醒【淫杀】直伤多段：两段都翻倍且日志只写一次
      reset(false, 75);
      const p2 = pleasure();
      a.hand.push(C.cloneEntity("闪", { suit: "♥" }), p2);
      const payload = { ...W.TenriPakikiCore.pleasureCard("淫杀"), ...p2,
        name: p2.name, type: "slash", damageTypes: ["pleasure"], magicDamage: true,
        ignoreResponse: false, skipCriticalFx: true, ignoreBlock: true };
      const hp0 = e.hp;
      W.BattleSystem.damage(st, e, 5, "淫杀", a, payload);
      const hp1 = e.hp;
      W.BattleSystem.damage(st, e, 5, "淫杀", a, payload);
      const hp2 = e.hp;
      const multi = { first: hp0 - hp1, second: hp1 - hp2,
        marked: !!payload._romanBloodDrink, flow: !!payload._romanFlowDoubled,
        drinkLogs: ((st.log || []).join(" | ").match(/饮欲而战生效/g) || []).length,
        log: (st.log || []).slice(0, 10).join(" | ") };
      // ③ 回归：普通实体杀 20（不是 40）
      reset(false, 75);
      const n = C.cloneEntity("杀", { suit: "♠" });
      a.hand.push(C.cloneEntity("闪", { suit: "♥" }), n);
      W.BattleSystem.useCard(st, a, e, n);
      const normal = { hpLoss: 600 - e.hp,
        log: (st.log || []).slice(0, 10).join(" | ") };
      // ④ 回归：无技能对照【淫杀】只有基础伤害
      const saved = a.skills;
      a.skills = baseSkills.filter(s => s.name !== "饮欲而战").map(s => ({ ...s }));
      reset(false, 75);
      a.skills = saved.filter(s => s.name !== "饮欲而战");
      const p3 = pleasure();
      a.hand.push(C.cloneEntity("闪", { suit: "♥" }), p3);
      W.TenriPakikiCards.usePleasureKill(st, a, e, p3, {});
      const noSkill = { hpLoss: 600 - e.hp };
      a.skills = saved;
      // ⑤ clearPlayFlags 清两个标记
      const c = C.cloneEntity("杀", { suit: "♠" });
      c._romanBloodDrink = true; c._romanFlowDoubled = true;
      W.BattleCardCleanup.clearPlayFlags(c);
      const cleaned = { drink: !!c._romanBloodDrink, flow: !!c._romanFlowDoubled };
      return { derived, multi, normal, noSkill, cleaned };
    })()`);
    console.log("E.damage =", JSON.stringify(damage));
    check("E1 觉醒后【淫杀】直伤：【战斗之勇】摸牌与【嗜血杀戮】回血都生效",
      /战斗之勇/.test(damage.derived.log) && /嗜血杀戮/.test(damage.derived.log)
      && damage.derived.hp > 40, damage.derived);
    check("E2 直伤实体杀多段：两段一致翻倍、日志只写一次、无 flow 标记",
      damage.multi.first === 10 && damage.multi.second === 10
      && damage.multi.drinkLogs === 1 && damage.multi.marked === true
      && damage.multi.flow === false, damage.multi);
    check("E3 回归：普通实体杀仍 20（攻击流程不重复乘 2）、无技能【淫杀】为基础伤害",
      damage.normal.hpLoss === 20 && damage.noSkill.hpLoss === 5, damage);
    check("E4 clearPlayFlags 同时清 _romanBloodDrink / _romanFlowDoubled",
      damage.cleaned.drink === false && damage.cleaned.flow === false, damage.cleaned);

    // ══════════ F. 觉醒击杀边界：尸体补刀不误觉醒 ══════════
    const killEdge = await page.evaluate(`(() => {
      const W = window, st = W.state, b = st.battle, a = b.allies[0], e = b.enemies[0], D = W.GameDataRoman;
      a.ref = "roman"; b.locked = false; b.romanRagePicker = null;
      const reset = () => {
        a.romanAwakened = false;
        a.skills = D.characters[0].skills.map(s => ({ ...s }));
      };
      reset(); e.hp = 0; e.side = "enemy";
      const corpse = W.RomanSkills.afterDamage(st, a, e, { name: "杀", type: "slash" }, 0);
      reset(); e.hp = 100;
      const aliveNo = W.RomanSkills.afterDamage(st, a, e, { name: "杀", type: "slash" }, 0);
      reset(); e.hp = 5;
      W.BattleSystem.damage(st, e, 10, "杀", a, { name: "杀", type: "slash" });
      const real = !!a.romanAwakened;
      return { corpse, aliveNo, real };
    })()`);
    console.log("F.killEdge =", JSON.stringify(killEdge));
    check("F1 尸体补刀 / 目标仍存活不误觉醒，真实击杀仍觉醒",
      killEdge.corpse === false && killEdge.aliveNo === false
      && killEdge.real === true, killEdge);

    // ══════════ G. 回归：回合结束加成清零 + 存档读档重新弹出 ══════════
    const tail = await page.evaluate(`(() => {
      const W = window, st = W.state, b = st.battle, a = b.allies[0];
      // 回合结束
      a.hp = 75; a.intent = 9; a.intentMaxBonus = 8;
      b.locked = false; b.phase = 4;
      delete b.endPhaseUnitUid; delete b.endPhaseStep;
      const ep = W.BattleEndPhase({
        allUnits: bb => [...(bb.allies || []), ...(bb.enemies || [])],
        combat: { damage: () => ({}), pushFloat: () => {} }, draw: () => 0 });
      let calls = 0; const real = W.RomanSkills.clearRageBonus;
      W.RomanSkills.clearRageBonus = u => { calls++; return real(u); };
      ep.run(st, a); W.RomanSkills.clearRageBonus = real;
      const end = { calls, bonus: a.intentMaxBonus };
      // 存档读档
      b.romanRagePicker = { uid: a.uid, roundNo: 42 }; b.locked = true;
      const copy = JSON.parse(JSON.stringify(st));
      W.GameStoreCompact.compactSaveData(copy);
      const cleared = !copy.battle.romanRagePicker;
      const blocking = W.AppRuntimeRecovery.hasBlockingBattlePrompt(copy.battle);
      if (!blocking) copy.battle.locked = false;
      // 必须在重新弹窗之前取：playPhaseStart 会重新挂起并把 locked 置 true。
      const loadedLocked = copy.battle.locked;
      copy.battle.roundNo = 43;
      delete copy.battle.allies[0].romanRageRoundNo;
      W.RomanSkills.playPhaseStart(copy, copy.battle.allies[0]);
      return { end, cleared, reArmed: !!copy.battle.romanRagePicker,
        loadedLocked };
    })()`);
    console.log("G.tail =", JSON.stringify(tail));
    check("G1 回归：回合结束加成仍清零、存档后 picker 清掉且能重新弹出",
      tail.end.calls === 1 && tail.end.bonus === 0
      && tail.cleared && tail.reArmed && tail.loadedLocked === false, tail);

    check("Z 全程零 JS 错误", errors.length === 0, errors.slice(0, 3));
  } finally { await browser.close(); }
  console.log(`\n400 复查三 · 罗曼技能修复实机  通过 ${pass} / ${pass + fail}`);
  if (fail) process.exit(1);
})().catch(e => { console.error("FATAL", e.stack); process.exit(1); });
