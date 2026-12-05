// 387 浏览器实机：迅捷螳螂刀「选第二名敌人后再次点击即使用牌」+
// 受击类弹窗挂起时额外目标不再断续（真实 publish bundle + Chromium）。
//
// 交互路径每条用独立页面，避免上一条路径的异步出牌污染下一条状态。
// 断续验收用两类产品内真实弹窗：
//   ① BattleCounterTriggers（「受到伤害后可发动」的非锁定技面板，open 真实置 locked）；
//   ② 半魅魔血交牌弹窗（真实 useCard 链路触发），再真实点击【不交】解锁续算。
process.env.PLAYWRIGHT_BROWSERS_PATH = process.env.PLAYWRIGHT_BROWSERS_PATH
  || "/data/workspace/.pw-browsers";
const path = require("path");
const { chromium } = require("playwright");
const { openGame, startRegressionBattle, collectErrors } = require(
  path.join(__dirname, "..", "tests", "helpers", "preview-game.js"));
const results = [];
const check = (name, ok, detail = "") => results.push({ name, ok: !!ok, detail });

const SETUP = `(() => {
  const W = window, st = W.state, b = st.battle;
  b.animQueue = []; b.played = []; b.locked = false; b.phase = 4;
  b.turn = 7; b.selectedCardIndex = null; b.selectedSkillCard = null;
  b.pendingTargetUid = null; b.pendingTargetUids = null;
  b.mantisExtraPickable = false; b.reactionQueue = null;
  b.kaiichiShare = null; b.kaiichiShareQueue = null;
  b.counterTrigger = null; b.counterTriggerQueue = null;
  delete b.demonInvasionResume; delete b.manualDodgeResume;
  b.enemies = ["e0", "e1", "e2"].map((uid, i) => ({
    ...b.enemies[0], uid, name: "敌" + i, side: "enemy",
    hp: 500, maxHp: 500, block: 0, hand: [], deck: [], discard: [],
    statuses: [], skills: [], battleRelics: [], defenseSystem: 0,
  }));
  const a = b.allies[0];
  a.side = "ally"; a.hp = 500; a.maxHp = 500; a.block = 0;
  a.hand = [{ name: "杀（普攻）", type: "slash", suit: "♠", scale: "attack" }];
  a.deck = []; a.discard = []; a.statuses = []; a.skills = [];
  a.battleRelics = ["迅捷螳螂刀"];
  a.stats = { ...(a.stats || {}), attack: 20, magic: 20, speed: 10 };
  a.intent = 2;
  b.activeUid = a.uid;
  W.BattleEffects?.recover?.(st); W.render?.();
  return true;
})()`;

const SNAP = `(() => {
  const b = window.state.battle, st = window.state;
  const btn = document.querySelector("[data-confirm-target]");
  const logs = (st.battleLog || st.log || []).map(String);
  return {
    hand: b.allies[0].hand.map(c => c.name), sel: b.selectedCardIndex,
    pickable: !!b.mantisExtraPickable, uids: (b.pendingTargetUids || []).slice(),
    pending: b.pendingTargetUid || null, hp: b.enemies.map(u => u.hp),
    btnDisabled: btn ? btn.hasAttribute("disabled") : null,
    logs: logs.slice(0, 8),
    mantisLogs: logs.filter(t => t.includes("迅捷螳螂刀触发")).length,
  };
})()`;

// settle：这一步会真正出牌。并行跑大批量实机时，固定 500ms 的等待偶尔赶不上
// useCard 的异步收尾（牌离手 / 伤害落地 / cancelSelection），读快照会误判成
// 「点了没反应」。出牌步骤改为显式等选中态落定后再读，消除批次间抖动。
async function click(page, sel, ms = 500, settle = false) {
  const ok = await page.evaluate(s => {
    const n = document.querySelector(s);
    if (!n) return false;
    n.click(); return true;
  }, sel);
  await page.waitForTimeout(ms);
  if (settle) {
    await page.waitForFunction(() => {
      const b = window.state?.battle;
      return b && b.selectedCardIndex == null && !b.mantisExtraPickable;
    }, null, { timeout: 10000 }).catch(() => null);
    await page.waitForTimeout(150);
  }
  return ok;
}

async function runPath(browser, steps) {
  const page = await browser.newPage({ viewport: { width: 1600, height: 1000 } });
  const errors = collectErrors(page);
  await openGame(page);
  await startRegressionBattle(page);
  await page.evaluate(SETUP);
  const trace = [];
  for (const s of steps) {
    const ok = await click(page, s.sel, 500, !!s.settle);
    trace.push({ step: s.name || s.sel, ok, ...(await page.evaluate(SNAP)) });
  }
  await page.close();
  return { trace, errors };
}

(async () => {
  const browser = await chromium.launch({ headless: true, args: ["--no-sandbox"] });
  const CARD = "[data-card-index='0']";
  const selectAndPick = [
    { name: "选牌", sel: CARD },
    { name: "点主目标e0", sel: '[data-target="e0"]' },
    { name: "点第二名敌人e1", sel: '[data-target="e1"]' },
  ];

  // ── A 再次点击第二名敌人：应当把牌使用出去 ──
  {
    const { trace, errors } = await runPath(browser, [
      ...selectAndPick,
      { name: "再次点击e1", sel: '[data-target="e1"]', settle: true },
    ]);
    const [t0, t1, t2, t3] = trace;
    check("A1 选实体单体杀进入螳螂刀多选态，确定按钮初始不可用",
      t0.ok && t0.pickable && t0.btnDisabled === true && t0.uids.length === 0, t0);
    check("A2 点主目标 / 点第二名敌人只登记选中，牌不提前使用",
      t1.uids.length === 1 && t1.btnDisabled === false
      && t2.uids.length === 2 && t2.uids[1] === "e1"
      && t2.hand.length === 1 && t2.mantisLogs === 0, { t1: t1.uids, t2: t2.uids });
    check("A3 再次点击第二名敌人：牌离手、选中态清空",
      t3.ok && t3.hand.length === 0 && t3.sel === null
      && !t3.pickable && t3.uids.length === 0, t3);
    check("A4 再次点击第二名敌人：主目标与额外目标各掉 20、螳螂刀战报一次",
      t3.hp[0] === 480 && t3.hp[1] === 480 && t3.hp[2] === 500
      && t3.mantisLogs === 1 && t3.logs.some(t => t.includes("额外指定敌1")),
      { hp: t3.hp, mantisLogs: t3.mantisLogs });
    check("A5 交互路径零 JS 错误", errors.length === 0, errors.slice(0, 2));
  }

  // ── B 既有两条确认路径不退化 ──
  {
    const { trace } = await runPath(browser, [
      ...selectAndPick,
      { name: "点确定使用", sel: "[data-confirm-target]", settle: true },
    ]);
    const t = trace[3];
    check("B1 点【确定使用】仍正常出牌（主+额外各掉 20）",
      t.ok && t.hand.length === 0 && t.hp[0] === 480 && t.hp[1] === 480
      && t.mantisLogs === 1, { hp: t.hp, hand: t.hand });
  }
  {
    const { trace } = await runPath(browser, [
      ...selectAndPick,
      { name: "再次点击主目标e0", sel: '[data-target="e0"]', settle: true },
    ]);
    const t = trace[3];
    check("B2 再次点击主目标仍正常出牌（340 语义不退化）",
      t.ok && t.hand.length === 0 && t.hp[0] === 480 && t.hp[1] === 480
      && t.mantisLogs === 1, { hp: t.hp, hand: t.hand });
  }
  {
    const { trace } = await runPath(browser, [
      { name: "选牌", sel: CARD },
      { name: "点主目标e0", sel: '[data-target="e0"]' },
      { name: "再次点击主目标e0（不追加）", sel: '[data-target="e0"]', settle: true },
    ]);
    const t = trace[2];
    check("B3 只选主目标时再点主目标：只打主目标、不追加额外目标",
      t.hand.length === 0 && t.hp[0] === 480 && t.hp[1] === 500
      && t.mantisLogs === 0, { hp: t.hp, mantisLogs: t.mantisLogs });
  }
  {
    const { trace } = await runPath(browser, [
      ...selectAndPick,
      { name: "点第3名敌人e2（替换额外目标）", sel: '[data-target="e2"]' },
      { name: "再次点击e2出牌", sel: '[data-target="e2"]', settle: true },
    ]);
    const t3 = trace[3], t4 = trace[4];
    check("B4 点第 3 名敌人只替换额外目标、不提前出牌",
      t3.hand.length === 1 && t3.uids[0] === "e0" && t3.uids[1] === "e2",
      { uids: t3.uids, hand: t3.hand });
    check("B5 替换后再点 e2 出牌：额外目标按新选择生效",
      t4.hand.length === 0 && t4.hp[0] === 480 && t4.hp[2] === 480
      && t4.hp[1] === 500 && t4.logs.some(t => t.includes("额外指定敌2")),
      { hp: t4.hp });
  }

  // ── C 断续：真实 BattleCounterTriggers 弹窗 ──
  {
    const page = await browser.newPage({ viewport: { width: 1600, height: 1000 } });
    const errors = collectErrors(page);
    await openGame(page); await startRegressionBattle(page);
    const r = await page.evaluate(() => {
      const W = window, st = W.state, b = st.battle;
      b.animQueue = []; b.played = []; b.locked = false; b.phase = 4; b.turn = 7;
      b.selectedCardIndex = null; b.selectedSkillCard = null;
      b.pendingTargetUid = null; b.pendingTargetUids = null;
      b.mantisExtraPickable = false; b.reactionQueue = null;
      b.kaiichiShare = null; b.kaiichiShareQueue = null;
      b.enemies = ["f0", "f1"].map((uid, i) => ({
        ...b.enemies[0], uid, name: "敌" + i, side: "enemy",
        hp: 500, maxHp: 500, block: 0, hand: [], deck: [], discard: [],
        statuses: [], skills: [], battleRelics: [], defenseSystem: 0,
      }));
      const a = b.allies[0];
      a.side = "ally"; a.hp = 500; a.maxHp = 500; a.hand = [];
      a.deck = []; a.discard = []; a.statuses = []; a.skills = [];
      a.battleRelics = ["迅捷螳螂刀"];
      a.stats = { ...(a.stats || {}), attack: 20, magic: 20 };
      b.activeUid = a.uid;
      W.BattleEffects?.recover?.(st); W.render?.();
      const opened = W.BattleCounterTriggers?.open?.(st, {
        skill: "复仇反击", unitUid: a.uid, sourceUid: b.enemies[0].uid });
      const card = { name: "杀（普攻）", type: "slash", suit: "♠", scale: "attack" };
      W.TenriEvaSkills?.chainExtraTarget?.(st, a, b.enemies[0], card,
        W.BattleSystem.damage, { hpLoss: 20 }, 20, 20);
      const during = { locked: !!b.locked, hp: b.enemies.map(u => u.hp),
        queue: (b.reactionQueue || []).length };
      W.BattleCounterTriggers?.resolve?.(st, false);
      if (b.reactionQueue?.length) W.BattleReactionQueue?.flush?.(st, W.BattleSystem.damage);
      return { opened, during,
        after: { locked: !!b.locked, hp: b.enemies.map(u => u.hp),
          queue: (b.reactionQueue || []).length } };
    });
    check("C1 受击面板真实挂起：额外目标这一击入队保留而非被吞",
      r.opened === true && r.during.locked === true && r.during.queue === 1
      && r.during.hp[1] === 500, r.during);
    check("C2 解锁后补跑：额外目标掉 20、队列清零、锁定解除",
      r.after.locked === false && r.after.hp[1] === 480
      && r.after.queue === 0, r.after);
    check("C3 该路径零 JS 错误", errors.length === 0, errors.slice(0, 2));
    await page.close();
  }

  // ── D 断续：真实 useCard + 半魅魔血交牌弹窗，真实点【不交】解锁 ──
  {
    const page = await browser.newPage({ viewport: { width: 1600, height: 1000 } });
    const errors = collectErrors(page);
    await openGame(page); await startRegressionBattle(page);
    const r = await page.evaluate(async () => {
      const W = window, st = W.state, b = st.battle;
      b.animQueue = []; b.played = []; b.locked = false; b.phase = 4; b.turn = 7;
      b.selectedCardIndex = null; b.selectedSkillCard = null;
      b.pendingTargetUid = null; b.pendingTargetUids = null;
      b.mantisExtraPickable = false; b.reactionQueue = null;
      b.kaiichiShare = null; b.kaiichiShareQueue = null;
      b.kaiichiShareScheduled = false; b.demonInvasionResume = null;
      b.manualDodgeResume = null; b.counterTrigger = null;
      b.counterTriggerQueue = null; delete b._deferSharePrompts;
      const pad = n => Array.from({ length: n }, (_, i) =>
        ({ name: "牌" + i, type: "tactic", suit: "♥" }));
      b.allies = ["h0", "h1", "h2"].map((uid, i) => ({
        ...b.allies[0], uid, name: "友" + i, side: "ally",
        hp: 500, maxHp: 500, block: 0,
        hand: i === 0 ? pad(3) : [], deck: pad(8), discard: [],
        statuses: [], battleRelics: [],
        skills: i === 0 ? [{ name: "半魅魔血", type: "trigger" }] : [],
        ref: i === 0 ? "hoshino_kaiichi" : "other",
      }));
      b.enemies = ["x0"].map(uid => ({
        ...b.enemies[0], uid, name: "螳螂刀使用者", side: "enemy",
        hp: 500, maxHp: 500, block: 0, hand: [], deck: pad(8), discard: [],
        statuses: [], skills: [], battleRelics: ["迅捷螳螂刀"],
        ai: "tenri_eva", ref: "tenri_eva",
        stats: { ...(b.enemies[0]?.stats || {}), attack: 20, magic: 20 },
      }));
      b.activeUid = b.enemies[0].uid;
      W.BattleEffects?.recover?.(st); W.render?.();
      const slash = { name: "杀（普攻）", type: "slash", suit: "♠",
        scale: "attack", noIntentCost: true };
      W.BattleSystem?.useCard?.(st, b.enemies[0], b.allies[0], slash);
      await new Promise(res => setTimeout(res, 350));
      const logs = (st.battleLog || st.log || []).slice(0, 14).map(String);
      return { hp: b.allies.map(u => u.hp), locked: !!b.locked,
        share: !!b.kaiichiShare, queue: (b.reactionQueue || []).length,
        mantisLogs: logs.filter(t => t.includes("迅捷螳螂刀触发")).length,
        shareVisible: !!W.HoshinoSkills?.shareVisible?.(b),
        skipVisible: !!document.querySelector("[data-kaiichi-share-skip]") };
    });
    check("D1 真实交牌弹窗挂起：主目标掉血、螳螂刀已指定额外目标但该击留队列",
      r.locked === true && r.share === true && r.queue === 1
      && r.hp[0] === 480 && r.hp[1] === 500 && r.hp[2] === 500
      && r.mantisLogs === 1, r);
    // 优先真实点击【不交】；本夹具直接调 useCard，动画链不总由战斗循环驱动，
    // shareVisible 可能暂为 false（真实对局里动画播完即出现）。按钮没出现时
    // 退到产品自己的 resolveKaiichiShare(state, null, render)：同样会 finishShare
    // 解锁并驱动 resumeInterruptedActions → flush，仍是产品链路而非手写解锁。
    const skip = page.locator("[data-kaiichi-share-skip]").first();
    await skip.waitFor({ state: "visible", timeout: 6000 }).catch(() => null);
    let unlocked, via;
    if (await skip.count() && await skip.isVisible().catch(() => false)) {
      await skip.click(); unlocked = true; via = "DOM 点击【不交】";
    } else {
      const ok = await page.evaluate(() =>
        !!window.BattleSystem?.resolveKaiichiShare?.(window.state, null, window.render));
      unlocked = !!ok; via = "产品 API resolveKaiichiShare";
      await page.waitForTimeout(400);
    }
    check("D2 交牌弹窗通过 DOM 按钮或产品 API 成功解锁", unlocked, { unlocked, via });
    const after = await page.waitForFunction(() => {
      const b = window.state?.battle;
      return b && !b.locked && !(b.reactionQueue || []).length
        && b.allies.filter(u => u.hp < 500).length >= 2;
    }, null, { timeout: 15000 }).then(() => page.evaluate(() => {
      const b = window.state.battle;
      return { hp: b.allies.map(u => u.hp), locked: !!b.locked,
        queue: (b.reactionQueue || []).length, share: !!b.kaiichiShare };
    })).catch(() => null);
    check("D3 解锁后额外目标补跑掉 20、锁定与队列清零",
      !!after && after.hp[0] === 480
      && (after.hp[1] === 480 || after.hp[2] === 480)
      && !after.locked && after.queue === 0 && !after.share, after);
    check("D4 该路径零 JS 错误", errors.length === 0, errors.slice(0, 2));
    await page.close();
  }

  // ── E 无弹窗正常路径：仍同步结算，不入队 ──
  {
    const page = await browser.newPage({ viewport: { width: 1600, height: 1000 } });
    const errors = collectErrors(page);
    await openGame(page); await startRegressionBattle(page);
    const r = await page.evaluate(() => {
      const W = window, st = W.state, b = st.battle;
      b.animQueue = []; b.locked = false; b.phase = 4; b.turn = 7;
      b.reactionQueue = null; b.selectedCardIndex = null;
      b.pendingTargetUids = null; b.mantisExtraPickable = false;
      b.kaiichiShare = null; b.kaiichiShareQueue = null;
      b.enemies = ["g0", "g1"].map((uid, i) => ({
        ...b.enemies[0], uid, name: "敌" + i, side: "enemy",
        hp: 500, maxHp: 500, block: 0, hand: [], deck: [], discard: [],
        statuses: [], skills: [], battleRelics: [],
      }));
      const a = b.allies[0];
      a.side = "ally"; a.hp = 500; a.hand = []; a.deck = []; a.discard = [];
      a.battleRelics = ["迅捷螳螂刀"];
      a.stats = { ...(a.stats || {}), attack: 20, magic: 20 };
      b.activeUid = a.uid;
      W.BattleEffects?.recover?.(st); W.render?.();
      const card = { name: "杀（普攻）", type: "slash", suit: "♠", scale: "attack" };
      W.TenriEvaSkills?.chainExtraTarget?.(st, a, b.enemies[0], card,
        W.BattleSystem.damage, { hpLoss: 20 }, 20, 20);
      return { hp: b.enemies.map(u => u.hp), locked: !!b.locked,
        queue: (b.reactionQueue || []).length };
    });
    check("E1 无挂起时额外目标立即结算且不入队（正常时序不变）",
      r.hp[1] === 480 && !r.locked && r.queue === 0, r);
    check("E2 该路径零 JS 错误", errors.length === 0, errors.slice(0, 2));
    await page.close();
  }

  await browser.close();
  const fail = results.filter(r => !r.ok);
  results.forEach(r => console.log(`  ${r.ok ? "OK" : "FAIL"} ${r.name}${r.detail ? " — " + JSON.stringify(r.detail) : ""}`));
  console.log(`387 螳螂刀二次点击出牌 + 受击弹窗续算 · 实机  通过 ${results.length - fail.length} / ${results.length}`);
  if (fail.length) process.exit(1);
})().catch(e => { console.error("FATAL", e.stack); process.exit(1); });
