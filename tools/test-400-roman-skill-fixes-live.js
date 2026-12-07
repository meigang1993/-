// 400 复查二 · 罗曼技能修复实机（publish 真实 file:// + 真实 DOM 点击 + 真实回合链）
// 覆盖用户点名的两项检查：① 血之狂暴弹窗能不能点击；② 加的淫气上限回合结束有没有清除。
// 另覆盖三处修复：挂起面板清理登记 / 回合开始淫气钳制 / 直伤实体杀补判定。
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

    // 装配罗曼真实战斗态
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

    // ══════════ A. 血之狂暴弹窗：真实 DOM 点击四档 / 不发动 / 置灰 ══════════
    const arm = async (hp, roundNo) => page.evaluate(`((hp, rn) => {
      const W = window, st = W.state, b = st.battle, a = b.allies[0];
      a.hp = hp; a.maxHp = 75; a.intent = 0; a.intentMaxBonus = 0;
      delete a.romanRageRoundNo;
      b.roundNo = rn; b.activeUid = a.uid; b.phase = 4;
      b.locked = false; b.romanRagePicker = null;
      b.manualDodge = null; b.opheliaGuard = null;
      b.pendingVictory = null; b.pendingDefeat = null;
      W.RomanSkills.playPhaseStart(st, a);
      W.render?.();
      return { picker: !!b.romanRagePicker, locked: b.locked };
    })(${hp}, ${roundNo})`);
    const snapshot = () => page.evaluate(`(() => {
      const W = window, st = W.state, b = st.battle, a = b.allies[0];
      return { hp: a.hp, bonus: a.intentMaxBonus, intent: a.intent,
        cap: W.RomanSkills.intentMax(a), locked: b.locked,
        picker: !!b.romanRagePicker,
        buttons: document.querySelectorAll("[data-roman-rage]").length,
        skip: document.querySelectorAll("[data-roman-rage-skip]").length,
        handSharing: /hand-sharing/.test(
          document.querySelector(".battle-screen")?.className || "") };
    })()`);

    const expect = [
      { i: 0, pct: 20, hp: 60, bonus: 2, intent: 3 },
      { i: 1, pct: 40, hp: 45, bonus: 4, intent: 5 },
      { i: 2, pct: 60, hp: 30, bonus: 6, intent: 7 },
      { i: 3, pct: 80, hp: 15, bonus: 8, intent: 9 },
    ];
    const clicked = [];
    for (let k = 0; k < expect.length; k++) {
      const e = expect[k];
      const armed = await arm(75, k + 1);
      await page.waitForTimeout(140);
      const before = await snapshot();
      const btn = page.locator(`[data-roman-rage="${e.i}"]`);
      const enabled = await btn.isEnabled();
      if (enabled) await btn.click();
      await page.waitForTimeout(320);
      const after = await snapshot();
      clicked.push({ pct: e.pct, armed: armed.picker, enabled,
        before, after,
        ok: enabled && after.hp === e.hp && after.bonus === e.bonus
          && after.intent === e.intent && after.cap === 1 + e.bonus
          && !after.locked && !after.picker && after.buttons === 0 });
    }
    console.log("A.clicked =", JSON.stringify(clicked.map(c => ({
      pct: c.pct, enabled: c.enabled, ok: c.ok,
      hp: c.after.hp, bonus: c.after.bonus, intent: c.after.intent,
      cap: c.after.cap, locked: c.after.locked, buttons: c.after.buttons,
      handSharing: c.before.handSharing }))));
    check("A1 四档按钮在 battle-locked 下都能真实点击（hand-sharing 放行）",
      clicked.every(c => c.before.handSharing && c.enabled), clicked.map(c => c.before.handSharing));
    check("A2 四档点击后自损/上限/淫气/解锁/弹窗关闭全部精确",
      clicked.every(c => c.ok), clicked.filter(c => !c.ok).map(c => c.after));

    // 不发动入口
    const armedDecline = await arm(75, 10);
    await page.waitForTimeout(140);
    const skipBtn = page.locator("[data-roman-rage-skip]");
    const skipEnabled = await skipBtn.isEnabled();
    if (skipEnabled) await skipBtn.click();
    await page.waitForTimeout(320);
    const declined = await snapshot();
    console.log("A.decline =", JSON.stringify({ armedDecline, skipEnabled, declined }));
    check("A3 「不发动」按钮能真实点击：不扣血、不加成、解锁且弹窗关闭",
      skipEnabled && declined.hp === 75 && declined.bonus === 0
      && !declined.locked && !declined.picker && declined.buttons === 0, declined);

    // 置灰档点不动
    await arm(1, 11);
    await page.waitForTimeout(140);
    const grey = await page.evaluate(`(() => {
      const out = [];
      document.querySelectorAll("[data-roman-rage]").forEach(b => out.push(!!b.disabled));
      return { disabled: out };
    })()`);
    const hpBeforeGrey = (await snapshot()).hp;
    await page.locator('[data-roman-rage="3"]').click({ force: true, timeout: 1500 }).catch(() => {});
    await page.waitForTimeout(200);
    const greyAfter = await snapshot();
    console.log("A.grey =", JSON.stringify({ grey, hpBeforeGrey, greyAfter }));
    check("A4 hp=1 四档全置灰且强制点击 80% 档不扣血、面板不关闭",
      grey.disabled.length === 4 && grey.disabled.every(Boolean)
      && greyAfter.hp === hpBeforeGrey && greyAfter.picker === true, greyAfter);
    await arm(75, 12);

    // ══════════ B. 加的淫气上限：回合结束有没有清除 ══════════
    const endPhase = await page.evaluate(`(() => {
      const W = window, st = W.state, b = st.battle, a = b.allies[0];
      const realClear = W.RomanSkills.clearRageBonus;
      let calls = 0;
      W.RomanSkills.clearRageBonus = u => { calls++; return realClear(u); };
      const ep = W.BattleEndPhase({
        allUnits: bb => [...(bb.allies || []), ...(bb.enemies || [])],
        combat: { damage: () => ({}), pushFloat: () => {} },
        draw: () => 0,
      });
      const armBonus = () => {
        a.hp = 75; a.intent = 9; a.intentMaxBonus = 8;
        b.locked = false; b.phase = 4;
        delete b.endPhaseUnitUid; delete b.endPhaseStep;
      };
      // ① 正常结束阶段
      armBonus(); calls = 0;
      let err1 = "";
      try { ep.run(st, a); } catch (e) { err1 = String(e); }
      const normal = { calls, bonus: a.intentMaxBonus,
        intent: a.intent, cap: W.RomanSkills.intentMax(a), err: err1 };
      // ② 时停：steps 被清空，清理仍必须发生
      const savedTS = W.MieryulaTimeStop;
      W.MieryulaTimeStop = { isSkillDisabled: () => true };
      armBonus(); calls = 0;
      let err2 = "";
      try { ep.run(st, a); } catch (e) { err2 = String(e); }
      const stopped = { calls, bonus: a.intentMaxBonus,
        intent: a.intent, cap: W.RomanSkills.intentMax(a), err: err2 };
      W.MieryulaTimeStop = savedTS;
      W.RomanSkills.clearRageBonus = realClear;
      return { normal, stopped };
    })()`);
    console.log("B.endPhase =", JSON.stringify(endPhase));
    check("B1 正常回合结束：clearRageBonus 被调用，+8 加成清零",
      endPhase.normal.calls === 1 && endPhase.normal.bonus === 0, endPhase.normal);
    check("B2 时停清空整个 steps 时，加成清理仍无条件执行（真 BUG 修复点）",
      endPhase.stopped.calls === 1 && endPhase.stopped.bonus === 0, endPhase.stopped);

    // 真实回合链：endPlay → 下一回合开始 intent 不超上限
    const realTurn = await page.evaluate(`(async () => {
      const W = window, st = W.state, b = st.battle, a = b.allies[0];
      // 清空手牌避免弃牌阶段挂起；锁定 active；结束阶段前置标记复位。
      a.hand = []; a.hp = 75; a.intent = 9; a.intentMaxBonus = 8;
      a.skipPlayPhase = false; delete a.skipPlayReason;
      b.locked = false; b.phase = 4; b.activeUid = a.uid;
      b.roundOrder = [a.uid, ...(b.enemies || []).map(e => e.uid)];
      b.roundIndex = 0;
      b.romanRagePicker = null; b.manualDodge = null; b.opheliaGuard = null;
      b.pendingVictory = null; b.pendingDefeat = null;
      delete b.endPhaseUnitUid; delete b.endPhaseStep;
      const realClear = W.RomanSkills.clearRageBonus;
      let clearCalls = 0;
      W.RomanSkills.clearRageBonus = u => { clearCalls++; return realClear(u); };
      let err = "";
      try { await W.BattleSystem.endPlay(st); } catch (e) { err = String(e); }
      W.RomanSkills.clearRageBonus = realClear;
      const afterEnd = { clearCalls, bonus: a.intentMaxBonus, intent: a.intent,
        cap: W.RomanSkills.intentMax(a), err };
      // 模拟时停跳过结束阶段后，下一次 beginTurn 的钳制
      a.intent = 9; a.intentMaxBonus = 8;
      W.BattleTurnState.resetBeginTurn(a, b, 9);
      const afterBegin = { bonus: a.intentMaxBonus, intent: a.intent,
        cap: W.RomanSkills.intentMax(a), over: a.intent > W.RomanSkills.intentMax(a) };
      return { afterEnd, afterBegin };
    })()`);
    console.log("B.realTurn =", JSON.stringify(realTurn));
    check("B3 真实 endPlay 链走到结束阶段：clearRageBonus 触发、加成清零、淫气不超上限",
      realTurn.afterEnd.clearCalls >= 1 && realTurn.afterEnd.bonus === 0
      && realTurn.afterEnd.intent <= realTurn.afterEnd.cap,
      realTurn.afterEnd);
    check("B4 时停跳结束阶段后下一回合 beginTurn 钳制（不再 9/1）",
      realTurn.afterBegin.bonus === 0 && !realTurn.afterBegin.over
      && realTurn.afterBegin.intent === 1, realTurn.afterBegin);

    // ══════════ C. 存档压缩 / 读档后面板可再弹 ══════════
    const save = await page.evaluate(`(() => {
      const W = window, st = W.state, b = st.battle, a = b.allies[0];
      b.romanRagePicker = { uid: a.uid, roundNo: 3 }; b.locked = true;
      const copy = JSON.parse(JSON.stringify(st));
      W.GameStoreCompact.compactSaveData(copy);
      const sb = copy.battle, sa = sb.allies[0];
      const cleared = !sb.romanRagePicker;
      sb.locked = false; sb.roundNo = 4; delete sa.romanRageRoundNo;
      W.RomanSkills.playPhaseStart(copy, sa);
      return { cleared, reArmed: !!sb.romanRagePicker,
        blocking: W.BattleSaveCheckpointValidation?.stable?.(copy) };
    })()`);
    console.log("C.save =", JSON.stringify(save));
    check("C1 存档压缩清掉 romanRagePicker，读档后血之狂暴能重新弹出",
      save.cleared && save.reArmed, save);

    // ══════════ D. 直伤实体杀补判定（【淫杀】）＋不重复翻倍 ══════════
    const drink = await page.evaluate(`(() => {
      const W = window, st = W.state, b = st.battle, a = b.allies[0], e = b.enemies[0], C = W.CardUtils;
      const reset = card => {
        a.hand = [C.cloneEntity("闪", { suit: "♥" }), card];
        a.intent = 9; a.intentMaxBonus = 0; delete a.romanRageRoundNo;
        a.hp = 75; a.maxHp = 75;
        e.hp = 300; e.maxHp = 300; e.hand = []; e.noResponse = false;
        delete e.pakikiSensitive;
        b.activeUid = a.uid; b.phase = 4; b.locked = false;
        b.romanRagePicker = null; b.manualDodge = null; b.opheliaGuard = null;
        st.log = [];
      };
      const run = (kind) => {
        let card, err = "";
        if (kind === "normal") card = C.cloneEntity("杀", { suit: "♠" });
        else if (kind === "virtual") card = C.fromEntity("杀（普攻）", { suit: "♠" });
        else if (kind === "converted") card = C.convertAs("杀", { name: "闪", suit: "♥" }, { suit: "♥" });
        else if (kind === "pleasure") {
          card = C.cloneEntity("淫杀", { suit: "♥" });
          card.pleasureKill = true; card.magicDamage = true;
        } else if (kind === "aoe") card = C.cloneEntity("机枪扫杀", { suit: "♠" });
        reset(card);
        if (kind === "pleasure") {
          try { W.TenriPakikiCards.usePleasureKill(st, a, e, card, {}); }
          catch (ex) { err = String(ex); }
        } else {
          try { W.BattleSystem.useCard(st, a, e, card); }
          catch (ex) { err = String(ex); }
        }
        return { err, hpLoss: 300 - e.hp,
          marked: !!card._romanBloodDrink,
          log: (st.log || []).slice(0, 12).join(" | ") };
      };
      const out = { normal: run("normal"), virtual: run("virtual"),
        converted: run("converted"), pleasure: run("pleasure"), aoe: run("aoe") };
      // 对照组：临时摘掉「饮欲而战」，同一张【淫杀】应只打基础伤害。
      const skills = a.skills;
      a.skills = skills.filter(s => s.name !== "饮欲而战");
      out.pleasureNoSkill = run("pleasure");
      a.skills = skills;
      return out;
    })()`);
    console.log("D.drink =", JSON.stringify(drink));
    check("D1 普通实体杀仍是 20（不是 40，直伤补判定不重复乘 2）",
      drink.normal.hpLoss === 20 && /饮欲而战生效/.test(drink.normal.log), drink.normal);
    check("D2 【淫杀】直伤路径现在触发饮欲而战：伤害恰为无技能对照的 2 倍且不可响应",
      /饮欲而战生效/.test(drink.pleasure.log)
      && /无法使用响应牌响应本次杀/.test(drink.pleasure.log)
      && !/饮欲而战生效/.test(drink.pleasureNoSkill.log)
      && drink.pleasure.hpLoss === drink.pleasureNoSkill.hpLoss * 2
      && drink.pleasure.hpLoss > 0,
      { withSkill: drink.pleasure, noSkill: drink.pleasureNoSkill });
    check("D3 虚拟杀不触发、转换杀触发、群体杀整张翻倍（回归对照）",
      !/饮欲而战生效/.test(drink.virtual.log)
      && /饮欲而战生效/.test(drink.converted.log)
      && /饮欲而战生效/.test(drink.aoe.log), drink);

    check("Z 全程零 JS 错误", errors.length === 0, errors.slice(0, 3));
  } finally { await browser.close(); }
  console.log(`\n400 复查二 · 罗曼技能修复实机  通过 ${pass} / ${pass + fail}`);
  if (fail) process.exit(1);
})().catch(e => { console.error("FATAL", e.stack); process.exit(1); });
