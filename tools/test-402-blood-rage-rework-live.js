// 402【血之狂暴重做】publish 真实 file:// + 真实 DOM 点击专项。
// 覆盖：满血发动 / 50% 自损 / 弃所有非【杀】牌 / X=保留杀牌数 / 淫气上限与重置、
// 未满血置灰且结算入口拒绝、恢复为满血后重绘解除置灰、不发动、【杀】判据边界、
// 时停守卫、回合结束清加成、零 JS 错误。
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

const HAND = {
  kill: n => ({ name: n, type: "slash", suit: "♠" }),
  other: n => ({ name: n, type: "tactic", suit: "♥" }),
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

    await page.evaluate(() => {
      const W = window, st = W.state, b = st.battle, a = b.allies[0];
      a.ref = "roman"; a.name = "罗曼"; a.hp = 75; a.maxHp = 75;
      a.stats = Object.assign({}, a.stats,
        { bloodlust: 1, handLimit: 99, maxHp: 75, attack: 10 });
      a.skills = W.GameDataRoman.characters[0].skills.map(s => ({ ...s }));
      a.art = W.GameDataRoman.ARTS.base;
      b.activeUid = a.uid; b.phase = 4; b.roundNo = 1;
      b.locked = false; b.romanRagePicker = null;
      st.settings = st.settings || {}; st.settings.manualResponse = false;
    });

    // hand 用 JSON 传入，避免 page.evaluate 字符串拼接转义问题
    const arm = (hp, hand, roundNo) => page.evaluate(({ hp, hand, roundNo }) => {
      const W = window, st = W.state, b = st.battle, a = b.allies[0];
      a.hp = hp; a.maxHp = 75; a.intent = 0; a.intentMaxBonus = 0;
      a.hand = hand.map(c => ({ ...c }));
      delete a.romanRageRoundNo; delete a._stopped;
      // F 段（时停守卫）会把 statuses 留成 ["时停"]；不复位会让 I 段
      // playPhaseStart 的 stopped 守卫直接 return，picker 与预览角标都不渲染。
      a.statuses = [];
      b.roundNo = roundNo; b.activeUid = a.uid; b.phase = 4;
      b.locked = false; b.romanRagePicker = null; b.animQueue = [];
      b.played = []; b.shownPlayed = [];
      b.manualDodge = null; b.opheliaGuard = null;
      b.pendingVictory = null; b.pendingDefeat = null;
      W.RomanSkills.playPhaseStart(st, a);
      W.render?.();
      return { picker: !!b.romanRagePicker, locked: b.locked };
    }, { hp, hand, roundNo });

    const snap = () => page.evaluate(() => {
      const W = window, st = W.state, b = st.battle, a = b.allies[0];
      return {
        hp: a.hp, bonus: a.intentMaxBonus, intent: a.intent,
        cap: W.RomanSkills.intentMax(a), locked: b.locked,
        picker: !!b.romanRagePicker,
        hand: a.hand.map(c => c.name),
        discard: (a.pileStats?.discard || []).map(c => c.name),
        buttons: document.querySelectorAll("[data-roman-rage]").length,
        disabled: document.querySelectorAll("[data-roman-rage][disabled]").length,
        skip: document.querySelectorAll("[data-roman-rage-skip]").length,
        prompt: document.querySelector(".discard-prompt")?.textContent || "",
        handSharing: /hand-sharing/.test(
          document.querySelector(".battle-screen")?.className || ""),
        log: (st.battleLog || st.log || []).slice(0, 16).join(" | "),
      };
    });

    // ══ A. 满血发动：50% 自损 + 弃非杀 + X=保留杀牌数 + 淫气上限与重置 ══
    const handA = [HAND.kill("杀"), HAND.other("闪"), HAND.kill("淫杀"),
      HAND.other("战术牌"), HAND.other("状态牌")];
    const armedA = await arm(75, handA, 1);
    await page.waitForTimeout(160);
    const beforeA = await snap();
    check("A1 满血挂起：提示条按新机制重写，只有 1 个发动按钮 + 1 个不发动，battle-locked 下可点",
      armedA.picker && armedA.locked && beforeA.buttons === 1
      && beforeA.skip === 1 && beforeA.disabled === 0 && beforeA.handSharing
      && beforeA.prompt.includes("损失当前50%生命值")
      && beforeA.prompt.includes("弃置所有非【杀】牌手牌")
      && beforeA.prompt.includes("X为保留的【杀】牌数")
      && !beforeA.prompt.includes("选择损失当前生命值的比例"), beforeA);
    const btnA = await page.locator("[data-roman-rage]");
    const btnTextA = (await btnA.textContent())?.trim() || "";
    const btnTitleA = await btnA.getAttribute("title") || "";
    check("A2 404 发动按钮只留「发动」2字", btnTextA === "发动", btnTextA);
    check("A2b 实时代价 / 保留杀数 / 淫气上限迁到 title（402 信息零丢失）",
      /损失38点生命值/.test(btnTitleA) && /弃置3张非【杀】牌/.test(btnTitleA)
      && /保留2张【杀】/.test(btnTitleA) && /淫气上限\+2/.test(btnTitleA), btnTitleA);

    await page.locator('[data-roman-rage="0"]').click();
    await page.waitForTimeout(420);
    const afterA = await snap();
    check("A3 真实点击发动：扣 38 点（75 的 50% 四舍五入），存活 hp=37",
      afterA.hp === 37, afterA);
    check("A4 弃置所有非【杀】牌（闪 / 战术牌 / 状态牌），保留 2 张【杀】",
      afterA.hand.length === 2 && afterA.hand.includes("杀") && afterA.hand.includes("淫杀")
      && afterA.discard.includes("闪") && afterA.discard.includes("战术牌")
      && afterA.discard.includes("状态牌"), afterA);
    check("A5 X=2：淫气上限 3、淫气重置为 3/3、解锁且弹窗关闭",
      afterA.bonus === 2 && afterA.cap === 3 && afterA.intent === 3
      && !afterA.locked && !afterA.picker && afterA.buttons === 0, afterA);
    check("A6 战报写明损失 / 弃牌数 / 保留杀牌数 / 淫气上限",
      /发动血之狂暴/.test(afterA.log) && /保留2张【杀】牌/.test(afterA.log)
      && /淫气上限\+2/.test(afterA.log), afterA.log);

    // ══ B. 生命值未满置灰 + 结算入口拒绝 ══
    const armedB = await arm(60, [HAND.kill("杀")], 2);
    await page.waitForTimeout(160);
    const beforeB = await snap();
    check("B1 未满血挂起：弹窗仍在但发动按钮置灰、不发动仍可点",
      armedB.picker && beforeB.buttons === 1 && beforeB.disabled === 1
      && beforeB.skip === 1, beforeB);
    const bypass = await page.evaluate(() => {
      const W = window, st = W.state, a = st.battle.allies[0];
      const ok = W.RomanSkills.chooseRage(st, 0);
      return { ok, hp: a.hp, bonus: a.intentMaxBonus, picker: !!st.battle.romanRagePicker };
    });
    check("B2 结算入口二次复核：绕过置灰直接调用 chooseRage 也被拒绝，血量/加成/picker 不变",
      bypass.ok === false && bypass.hp === 60 && bypass.bonus === 0
      && bypass.picker === true, bypass);

    // ══ C. 恢复为满血 → 重绘自动解除置灰 → 真实点击可发动 ══
    await page.evaluate(() => {
      const W = window, a = W.state.battle.allies[0];
      a.hp = 75; W.render?.();
    });
    await page.waitForTimeout(160);
    const afterC = await snap();
    check("C1 挂起期间恢复为满血后，下一次重绘自动解除置灰（判据实时读 hp）",
      afterC.disabled === 0 && afterC.picker && afterC.buttons === 1, afterC);
    await page.locator('[data-roman-rage="0"]').click();
    await page.waitForTimeout(420);
    const clickedC = await snap();
    check("C2 解禁后真实点击成功：X=1、上限 2、淫气 2/2、解锁",
      clickedC.hp === 37 && clickedC.bonus === 1 && clickedC.cap === 2
      && clickedC.intent === 2 && !clickedC.locked && !clickedC.picker, clickedC);

    // ══ D. 不发动 ══
    const armedD = await arm(75, [HAND.kill("杀"), HAND.other("闪")], 3);
    await page.waitForTimeout(160);
    await page.locator("[data-roman-rage-skip]").click();
    await page.waitForTimeout(320);
    const afterD = await snap();
    check("D1 不发动：不扣血、不弃牌、不加成、解锁且弹窗关闭",
      armedD.picker && afterD.hp === 75 && afterD.hand.length === 2
      && afterD.bonus === 0 && afterD.intent === 0 && !afterD.locked
      && !afterD.picker && /放弃发动血之狂暴/.test(afterD.log), afterD);

    // ══ E. X 边界：全是杀 / 全是非杀 ══
    const armedE1 = await arm(75, [HAND.kill("杀"), HAND.kill("大乱杀"), HAND.kill("淫杀")], 4);
    await page.waitForTimeout(140);
    await page.locator('[data-roman-rage="0"]').click();
    await page.waitForTimeout(380);
    const e1 = await snap();
    check("E1 手牌全是【杀】：X=3、一张不弃、上限 4、淫气 4/4",
      armedE1.picker && e1.hand.length === 3 && e1.bonus === 3
      && e1.cap === 4 && e1.intent === 4, e1);

    const armedE2 = await arm(75, [HAND.other("闪"), HAND.other("战术牌")], 5);
    await page.waitForTimeout(140);
    await page.locator('[data-roman-rage="0"]').click();
    await page.waitForTimeout(380);
    const e2 = await snap();
    check("E2 手牌全是非【杀】：X=0、全弃、上限仍 1、淫气 1/1（字面口径，不额外禁用）",
      armedE2.picker && e2.hand.length === 0 && e2.bonus === 0
      && e2.cap === 1 && e2.intent === 1 && e2.discard.includes("闪"), e2);

    // ══ F. 时停守卫（400 复查五保留） ══
    const armedF = await arm(75, [HAND.kill("杀")], 6);
    await page.waitForTimeout(140);
    const f = await page.evaluate(() => {
      const W = window, st = W.state, b = st.battle, a = b.allies[0];
      a._stopped = true; a.statuses = ["时停"];
      const ok = W.RomanSkills.chooseRage(st, 0);
      return { ok, hp: a.hp, bonus: a.intentMaxBonus,
        picker: !!b.romanRagePicker, locked: b.locked };
    });
    check("F1 挂起后才被时停：拒绝发动、清挂起与锁定、不扣血不加成",
      armedF.picker && f.ok === true && f.hp === 75 && f.bonus === 0
      && !f.picker && !f.locked, f);

    // ══ G. 回合结束清加成（402 保留 400 口径） ══
    const g = await page.evaluate(() => {
      const W = window, a = W.state.battle.allies[0];
      a.intentMaxBonus = 5; a.intent = 6;
      W.RomanSkills.clearRageBonus(a);
      return { bonus: a.intentMaxBonus, cap: W.RomanSkills.intentMax(a) };
    });
    check("G1 clearRageBonus 清掉本回合加成，上限回 1",
      g.bonus === 0 && g.cap === 1, g);

    // ══ I. 402 收尾：安全拆分等价 / 两处真 BUG / 手牌区弃置预览 ══
    const handI = [HAND.kill("杀"), HAND.other("闪"), HAND.kill("淫杀"),
      HAND.other("战术牌")];
    await arm(75, handI, 20);
    await page.waitForTimeout(160);
    const split = await page.evaluate(() => {
      const W = window, b = W.state.battle, a = b.allies[0];
      const marked = [...document.querySelectorAll(
        ".hand.active-hand .play-card.rage-discard")]
        .map(el => el.querySelector(".card-title b")?.textContent?.trim());
      // 构造两张「脏牌」：一张带饮欲而战运行时标记，一张是获得即转换的产物。
      a.hand[1]._romanBloodDrink = true; a.hand[1]._diagMark = 402;
      a.hand[3]._revertSnapshot = { name: "原牌A", type: "tactic", suit: "♦" };
      a.hand[3]._diagMark = 402;
      return { marked, hasModule: !!W.RomanRage,
        forwarded: W.RomanSkills.playPhaseStart === W.RomanRage.playPhaseStart
          && W.RomanSkills.chooseRage === W.RomanRage.chooseRage
          && W.RomanSkills.rageOptionState === W.RomanRage.rageOptionState,
        hasHpValue: !!W.BattleHpValue?.maxHp,
        hasRevert: !!W.CardUtils?.revertConvertedCopy,
        // A~G 段已往弃牌堆弃过牌；I3 只验「本次发动新增」的那几张。
        pileBefore: (a.pileStats?.discard || []).length };
    });
    check("I1 安全拆分等价：子模块在位、聚合层三入口同名转发、提示条预览标记",
      split.hasModule && split.forwarded && split.hasHpValue && split.hasRevert
      && split.marked.length === 2 && split.marked.includes("闪")
      && split.marked.includes("战术牌"), split);

    // IEEE754 尾巴：74.99999999999999 界面就是满血，不能被判成未满血置灰。
    const floatFull = await page.evaluate(() => {
      const W = window, a = W.state.battle.allies[0];
      a.hp = 74.99999999999999; a.maxHp = 75;
      const st = W.RomanSkills.rageOptionState(a);
      a.hp = 75;
      return { disabled: st.disabled, loss: st.loss,
        cleanHp: W.BattleHpValue.hp({ hp: 74.99999999999999 }) };
    });
    check("I2 浮点尾巴满血仍可发动（BattleHpValue clean 口径）",
      floatFull.disabled === false && floatFull.loss === 38
      && floatFull.cleanHp === 75, floatFull);

    await page.locator('[data-roman-rage="0"]').click();
    await page.waitForTimeout(420);
    const cleanPile = await page.evaluate(before => {
      const W = window, st = W.state, b = st.battle, a = b.allies[0];
      const pile = (a.pileStats?.discard || []).slice(before);
      return { names: pile.map(c => c.name),
        dirty: pile.filter(c => Object.keys(c).some(k => k.startsWith("_"))).length,
        hasReverted: pile.some(c => c.name === "原牌A"),
        hasTactic: pile.some(c => c.name === "战术牌"),
        hand: a.hand.map(c => c.name),
        markedAfter: document.querySelectorAll(".hand.active-hand .rage-discard").length,
        selectedIdx: b.selectedCardIndex ?? null,
        hp: a.hp, bonus: a.intentMaxBonus, intent: a.intent };
    }, split.pileBefore);
    check("I3 弃牌入堆前剥运行时标记 + 还原转换态：弃牌堆零下划线字段、原牌归位",
      cleanPile.dirty === 0 && cleanPile.hasReverted && !cleanPile.hasTactic
      && cleanPile.names.includes("闪"), cleanPile);
    check("I4 发动后手牌区只剩【杀】、预览标记清除、旧选牌索引失效、数值仍精确",
      cleanPile.hand.length === 2 && cleanPile.markedAfter === 0
      && cleanPile.selectedIdx === null && cleanPile.hp === 37
      && cleanPile.bonus === 2 && cleanPile.intent === 3, cleanPile);

    check("H1 全程零 JS 错误", errors.length === 0, errors.slice(0, 4));
  } catch (err) {
    console.error("FATAL", err.stack || err);
    fail += 1;
  } finally { await browser.close(); }
  console.log(`\n402 · 血之狂暴重做专项  通过 ${pass} / ${pass + fail}`);
  if (fail) process.exit(1);
})().catch(e => { console.error("FATAL", e.stack); process.exit(1); });
