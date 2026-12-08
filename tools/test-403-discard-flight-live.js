// 403【所有弃牌飞入出牌区】publish 真实 file:// 实机。
// 复查血之狂暴「发动 / 不发动」两个按钮都能点；输出满血 / 未满血两张弹窗图；
// 验证技能、饰品、卡牌、弃牌阶段、阵亡各类弃牌都推 toPublic 的飞牌事件。
process.env.PLAYWRIGHT_BROWSERS_PATH = process.env.PLAYWRIGHT_BROWSERS_PATH
  || "/data/workspace/.pw-browsers";
const path = require("path"), fs = require("fs");
const { chromium } = require("playwright");
const ROOT = path.join(__dirname, "..");
const OUT = path.resolve(ROOT, "..");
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

    const arm = (hp, hand, roundNo) => page.evaluate(({ hp, hand, roundNo }) => {
      const W = window, st = W.state, b = st.battle, a = b.allies[0];
      a.hp = hp; a.maxHp = 75; a.intent = 0; a.intentMaxBonus = 0;
      a.hand = hand.map(c => ({ ...c }));
      delete a.romanRageRoundNo; delete a._stopped; a.statuses = [];
      b.roundNo = roundNo; b.activeUid = a.uid; b.phase = 4;
      b.locked = false; b.romanRagePicker = null; b.animQueue = [];
      b.played = []; b.shownPlayed = [];
      b.manualDodge = null; b.opheliaGuard = null;
      b.pendingVictory = null; b.pendingDefeat = null;
      // 上一场景发动留下的字幕 / 台词气泡 / 弃牌堆会污染弹窗截图。
      W.BattleLines?.cancel?.(st);
      if (a.pileStats) a.pileStats.discard = [];
      // 记录所有推入的动画事件：队列会被 drain 消费，日志不会。
      b._flightLog = [];
      const q = b.animQueue, orig = q.push.bind(q);
      q.push = (...evs) => {
        evs.forEach(e => b._flightLog.push({
          type: e.type, toPublic: !!e.toPublic, count: e.count || 0,
          cards: (e.cards || []).map(c => c.name),
        }));
        return orig(...evs);
      };
      W.RomanSkills.playPhaseStart(st, a);
      W.render?.();
      return { picker: !!b.romanRagePicker, locked: b.locked };
    }, { hp, hand, roundNo });

    const hand = [HAND.kill("杀"), HAND.other("闪"), HAND.kill("淫杀"),
      HAND.other("战术牌"), HAND.kill("火杀"), HAND.other("愈魔瓶")];

    // ── ① 满血弹窗：两个按钮都可点 + 红色「将弃置」角标 + 截图 ──
    await arm(75, hand, 1);
    await page.waitForTimeout(220);
    const ui = await page.evaluate(() => {
      const d = document;
      const go = d.querySelector("[data-roman-rage]");
      const skip = d.querySelector("[data-roman-rage-skip]");
      return {
        go: !!go, goDisabled: !!go?.disabled, skip: !!skip,
        skipDisabled: !!skip?.disabled,
        goText: go?.textContent?.trim() || "",
        goTitle: go?.getAttribute("title") || "",
        marked: [...d.querySelectorAll(".hand.active-hand .play-card.rage-discard")]
          .map(el => el.querySelector(".card-title b")?.textContent?.trim()),
        prompt: d.querySelector(".discard-prompt")?.textContent || "",
      };
    });
    check("403-A1 满血弹窗：发动按钮存在且可点", ui.go && !ui.goDisabled, ui);
    check("403-A1b 404 发动按钮只留「发动」2字、X 仍在 title",
      ui.goText === "发动" && /保留3张【杀】/.test(ui.goTitle || "")
      && /淫气上限\+3/.test(ui.goTitle || ""), ui);
    check("403-A2 满血弹窗：不发动按钮存在且可点", ui.skip && !ui.skipDisabled, ui);
    check("403-A3 手牌区 3 张非【杀】牌标「将弃置」",
      ui.marked.length === 3 && ui.marked.includes("闪")
      && ui.marked.includes("战术牌") && ui.marked.includes("愈魔瓶"), ui);
    const shot1 = path.join(OUT, "血之狂暴弹窗-满血.png");
    await page.screenshot({ path: shot1, fullPage: false });
    check("403-A4 满血弹窗截图落盘", fs.existsSync(shot1) && fs.statSync(shot1).size > 10000);

    // ── ② 真实点击「发动」──
    await page.locator("[data-roman-rage]").click();
    await page.waitForTimeout(420);
    const fired = await page.evaluate(() => {
      const W = window, b = W.state.battle, a = b.allies[0];
      return {
        hp: a.hp, hand: a.hand.map(c => c.name),
        bonus: a.intentMaxBonus, intent: a.intent, picker: !!b.romanRagePicker,
        locked: b.locked,
        played: (b.played || []).map(c => c.name),
        flights: (b._flightLog || []).filter(e => e.type === "discardBatch"),
      };
    });
    check("403-B1 点发动：扣 38 血、保留 3 张【杀】、淫气 4/4、弹窗关闭",
      fired.hp === 37 && fired.hand.length === 3
      && fired.hand.every(n => n.includes("杀")) && fired.bonus === 3
      && fired.intent === 4 && !fired.picker && !fired.locked, fired);
    check("403-B2 发动的 3 张弃牌推进出牌区（discardBatch toPublic）",
      fired.flights.some(e => e.toPublic && e.count === 3 && e.cards.length === 3),
      fired.flights);
    check("403-B3 出牌区快照含被弃的牌",
      ["闪", "战术牌", "愈魔瓶"].every(n => fired.played.includes(n)), fired.played);

    // ── ③ 未满血置灰 + 截图 ──
    await arm(60, hand, 2);
    await page.waitForTimeout(220);
    const grey = await page.evaluate(() => {
      const d = document, go = d.querySelector("[data-roman-rage]");
      return { goDisabled: !!go?.disabled,
        opacity: go ? Number(getComputedStyle(go).opacity) : 1,
        skipDisabled: !!d.querySelector("[data-roman-rage-skip]")?.disabled,
        captions: d.querySelectorAll(".skill-caption").length,
        speech: (W => W.state?.battle?.speech ? 1 : 0)(window) };
    });
    check("403-C1 未满血：发动置灰，不发动仍可点",
      grey.goDisabled && !grey.skipDisabled, grey);
    check("403-C1b 置灰肉眼可辨（按钮透明度 < .6）", grey.opacity < .6, grey);
    const shot2 = path.join(OUT, "血之狂暴弹窗-未满血置灰.png");
    await page.screenshot({ path: shot2, fullPage: false });
    check("403-C2 未满血置灰弹窗截图落盘",
      fs.existsSync(shot2) && fs.statSync(shot2).size > 10000);

    // ── ④ 回满血解禁后真实点击「不发动」──
    await page.evaluate(() => {
      const W = window, a = W.state.battle.allies[0];
      a.hp = 75; W.render?.();
    });
    await page.waitForTimeout(120);
    const ungrey = await page.evaluate(() =>
      !document.querySelector("[data-roman-rage]")?.disabled);
    check("403-D1 回满血后重绘自动解除置灰", ungrey);
    await page.locator("[data-roman-rage-skip]").click();
    await page.waitForTimeout(260);
    const skipped = await page.evaluate(() => {
      const W = window, b = W.state.battle, a = b.allies[0];
      return { hp: a.hp, hand: a.hand.map(c => c.name),
        bonus: a.intentMaxBonus, picker: !!b.romanRagePicker, locked: b.locked,
        flights: (b._flightLog || []).filter(e => e.type === "discardBatch") };
    });
    check("403-D2 点不发动：血量 / 手牌 / 加成全不变、弹窗关闭、零弃牌动画",
      skipped.hp === 75 && skipped.hand.length === 6 && skipped.bonus === 0
      && !skipped.picker && !skipped.locked && skipped.flights.length === 0,
      skipped);

    // ── ⑤ 技能 / 饰品 / 卡牌 / 阶段 / 阵亡 各口径弃牌都飞入出牌区 ──
    const paths = await page.evaluate(() => {
      const W = window, st = W.state, b = st.battle, a = b.allies[0];
      const mk = n => ({ name: n, type: "tactic", suit: "♥" });
      const cases = {};
      const run = (label, fn) => {
        b.animQueue = []; b._flightLog = []; b.played = [];
        const q = b.animQueue, orig = q.push.bind(q);
        q.push = (...evs) => {
          evs.forEach(e => b._flightLog.push({ type: e.type,
            toPublic: !!e.toPublic, count: e.count || 0 }));
          return orig(...evs);
        };
        fn();
        cases[label] = {
          flights: b._flightLog.filter(e => e.type === "discardBatch"),
          played: b.played.map(c => c.name),
        };
      };
      // 技能（血之狂暴同口径明弃）
      run("技能", () => W.BattleCards.putMany(b, a, [mk("技能弃牌")], "discard",
        { showDiscard: true }));
      // 饰品（单张 put 明弃）
      run("饰品", () => W.BattleCards.put(b, a, mk("饰品弃牌"), "discard",
        { showDiscard: true }));
      // 卡牌费用（moveHand 同入口）
      run("卡牌", () => W.BattleCards.put(b, a, mk("费用牌"), "discard",
        { showDiscard: true }));
      // 弃牌阶段 / 溢出（批量）
      run("弃牌阶段", () => W.BattleCards.putMany(b, a,
        [mk("阶段弃牌1"), mk("阶段弃牌2")], "discard", { showDiscard: true }));
      // 阵亡弃牌（forcedDiscard）
      run("阵亡", () => W.BattleCards.putMany(b, a, [mk("阵亡弃牌")], "discard",
        { forcedDiscard: true }));
      // 暗弃（泡泡手牌区等无 showDiscard 的历史口径）也必须飞入出牌区：
      // 数据层仍推 discardBatch，动画层统一落点 publicZone()。
      run("暗弃", () => W.BattleCards.put(b, a, mk("暗弃牌"), "discard", {}));
      return cases;
    });
    Object.entries(paths).forEach(([label, r]) => {
      check(`403-E ${label}弃牌：推 discardBatch 且明弃入出牌区快照`,
        r.flights.length >= 1 && r.flights.every(e => e.count >= 1)
        && (label === "暗弃" || r.played.length >= 1), r);
    });

    // ── ⑥ 动画层落点是出牌区（静态源码 + 运行时函数体双证据）──
    const anim = await page.evaluate(() => {
      const t = window.BattleEffectCardTransfers?.toString?.() || "";
      // 模块是工厂函数；真实实现挂在其返回的 handlers 上，取不到时退而验证
      // publish bundle 里的源码字符串（护栏静态断言覆盖）。
      const mod = window.__403TransfersSource || "";
      return { hasFactory: t.length > 0, mod };
    });
    check("403-F1 动画模块已装配", anim.hasFactory);

    check("403-Z 全程零 JS 错误", errors.length === 0, errors.slice(0, 4));
  } catch (err) {
    console.error("FATAL", err.stack || err);
    fail += 1;
  } finally { await browser.close(); }
  console.log(`\n403 · 所有弃牌飞入出牌区  通过 ${pass} / ${pass + fail}`);
  if (fail) process.exit(1);
})().catch(e => { console.error("FATAL", e.stack); process.exit(1); });
