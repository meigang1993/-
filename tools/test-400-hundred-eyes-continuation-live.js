// 400 复查七 · 百眼魅魔 × 半魅魔血 × 虚拟牌伤害 断续专项
// 真实 publish file:// + 真实 useVirtualKill / 交牌提示 / 续算链。
// 覆盖：① 4/3 人中所有虚拟杀都指定半魅魔血目标（无随机绕开）；
// ② 整段驱动中途被弹窗挂起（模拟【闪】手动响应）后，剩余虚拟杀必须由
//    hundredEyesResume 补跑，且不能虚报「视为使用」战报；
// ③ 394 纪律：驱动结束只调度交牌提示，不在同步栈内提前置 locked。
process.env.PLAYWRIGHT_BROWSERS_PATH = process.env.PLAYWRIGHT_BROWSERS_PATH
  || "/data/workspace/.pw-browsers";
const path = require("path");
const { chromium } = require("playwright");
const HELP = require("/data/workspace/repo/tests/helpers/preview-game.js");
const ROOT = "/data/workspace/repo";
const sleep = ms => new Promise(r => setTimeout(r, ms));
let pass = 0, fail = 0;
const check = (name, ok, extra) => {
  if (ok) { pass += 1; console.log(`✅ ${name}`); }
  else { fail += 1; console.log(`❌ ${name}${extra !== undefined ? "  ← " + JSON.stringify(extra) : ""}`); }
};
async function newPage(browser) {
  const page = await browser.newPage({ viewport: { width: 1600, height: 1000 } });
  const errors = HELP.collectErrors(page);
  await HELP.openGame(page); await HELP.startFreshGame(page); await HELP.dismissOpeningStory(page);
  await page.evaluate(() => {
    window.state.hallModal = "testBattle";
    window.state.testAllies = ["lokar", "besta_doll", "manny", "elrana"];
    window.state.testEnemies = [0, 1]; window.render();
  });
  await page.locator("[data-start-test-battle]").waitFor({ state: "visible" });
  await page.evaluate(() => {
    window.GameAssets.preloadBattle = async () => {};
    window.state.settings.battleSpeed = 2;
    window.BattleFX.playBattleStart = cb => cb?.();
    window.BattleLines.intro = () => 0; window.render();
  });
  await page.locator("[data-start-test-battle]").click();
  await page.locator(".battle-screen").waitFor({ state: "visible" });
  await page.evaluate(() => {
    const b = window.state.battle;
    window.state.settings.battleSpeed = 1;
    b.animQueue = []; b.locked = false; b.phase = 4; b.activeUid = b.allies[0].uid;
    window.render(); window.BattleEffects.recover(window.state);
  });
  return { page, errors };
}
const SETUP = (mode, n) => `(() => {
  const W = window, st = W.state, b = st.battle;
  const A = b.allies.slice(0, ${n}); b.allies.length = 0; A.forEach(u => b.allies.push(u));
  b.allies.forEach((u, i) => {
    u.name = "友方" + i; u.ref = ""; u.id = ""; u.ai = ""; u.skills = [];
    u.hand = []; u.block = 0; u.statuses = []; u.hp = 300; u.maxHp = 300;
    u.stats = { ...(u.stats || {}), handLimit: 99, attack: 10, magic: 10 };
    u.deck = Array.from({ length: 40 }, () => ({ name: "杀（普攻）", type: "slash", suit: "♠", scale: "attack" }));
    u.discard = [];
  });
  const t = b.allies[0];
  t.name = "星野海一"; t.ref = "hoshino_kaiichi"; t.id = "hoshino_kaiichi";
  t.skills = [{ name: "半魅魔血", type: "trigger", icon: "🔵", text: "半魅魔血" }];
  t.hand = [
    { name: "杀（普攻）", type: "slash", suit: "♠", scale: "attack" },
    { name: "杀（普攻）", type: "slash", suit: "♥", scale: "attack" },
    { name: "杀（普攻）", type: "slash", suit: "♣", scale: "attack" },
    { name: "杀（普攻）", type: "slash", suit: "♦", scale: "attack" },
  ];
  const w = b.enemies[0];
  w.ai = "ruins_witherer"; w.name = "XX型凋零者1312号"; w.gender = "female";
  w.hp = 500; w.maxHp = 500; w.block = 0; w.skills = []; w.statuses = [];
  w.hand = [
    { name: "红桃A", type: "slash", suit: "♥", scale: "attack" },
    { name: "红桃B", type: "slash", suit: "♥", scale: "attack" },
    { name: "黑桃C", type: "slash", suit: "♠", scale: "attack" },
  ];
  w.hand.forEach(c => delete c._pendingDraw);
  b.enemies.length = 1;
  b.locked = false; b.animQueue = []; b.played = [];
  b.kaiichiShare = null; b.kaiichiShareQueue = null; b.kaiichiShareScheduled = false;
  b._deferSharePrompts = false; b.ghoulSwarmResume = null;
  b.reactionQueue = null; b.demonInvasionResume = null;
  b.manualDodge = null; b.manualDodgeResume = null;
  b.pendingVictory = false; b.victoryScreen = false; b.defeat = false;
  b.phase = 4; b.activeUid = t.uid; b.turn = 7;
  st.log = []; st.battleLog = []; window.__400logs = [];
  const orig = W.BattleLog?.add;
  if (orig) W.BattleLog.add = function (...a) { window.__400logs.push(String(a[1] ?? a[0])); return orig.apply(this, a); };
  // 强制每次虚拟杀都指定星野海一（否则随机目标可能完全绕开半魅魔血）
  if (${JSON.stringify(mode)} === "forced" || ${JSON.stringify(mode)} === "lockedMid") {
    const gr = W.GameRandom;
    if (gr) { W.__origSample = gr.sample; gr.sample = arr => (arr || []).find(u => u && u.ref === "hoshino_kaiichi") || (arr || [])[0]; }
  }
  W.render?.();
  return { allies: b.allies.length, first: t.ref };
})()`;
const RUN = (mode) => `(() => {
  const W = window, st = W.state, b = st.battle;
  window.__hpBefore = b.allies.map(u => u.hp);
  ${mode === "lockedMid" ? `
  // 模拟第一段虚拟杀伤害后弹出手动响应提示（【闪】）置 locked：
  // 后续 fireHundredEyes 仍会写「视为使用」日志，但 resolveCard 会静默 return。
  const orig = W.BattleSystem.useVirtualKill;
  W.BattleSystem.useVirtualKill = function (s, a, t, c) {
    const r = orig.call(this, s, a, t, c);
    if (!window.__lockedOnce) { window.__lockedOnce = true; s.battle.locked = true;
      s.battle.manualDodge = { unitUid: t.uid, pending: true }; }
    return r;
  };` : ""}
  W.RuinsWithererSkills.endTurn(st, b.enemies[0]);
  const logs = (window.__400logs || []).slice();
  return { hp: b.allies.map(u => u.hp), locked: !!b.locked, share: !!b.kaiichiShare,
    queueLen: (b.kaiichiShareQueue || []).length, defer: !!b._deferSharePrompts,
    resume: !!(b.hundredEyesResume || b.ghoulSwarmResume),
    reactionQueue: (b.reactionQueue || []).length, animQueue: (b.animQueue || []).length,
    logs,
    virtualLogs: logs.filter(x => x.includes("视为使用一张虚拟【杀】")).length,
    hitLogs: logs.filter(x => /对.*造成\\d+伤害/.test(x)).length,
    bloodLogs: logs.filter(x => x.includes("半魅魔血令其")).length,
  };
})()`;
async function solve(page) {
  let clicks = 0;
  for (let i = 0; i < 30; i++) {
    const s = await page.evaluate(`(() => { const b = window.state?.battle;
      return b ? { locked: !!b.locked, share: !!b.kaiichiShare,
        queueLen: (b.kaiichiShareQueue || []).length, animQueue: (b.animQueue || []).length,
        manualDodge: !!b.manualDodge } : null; })()`);
    if (!s) break;
    if (s.manualDodge) { // 解开模拟的手动响应提示，并驱动产品续算链
      await page.evaluate(async () => {
        const W = window, b = W.state.battle;
        b.manualDodge = null; b.locked = false; W.render?.();
        await W.BattleSystem?.resumeInterruptedActions?.(W.state);
      });
      await sleep(250); continue;
    }
    if (!s.locked && !s.share && !s.queueLen && !s.animQueue) break;
    await page.evaluate(async () => {
      const W = window, b = W.state.battle;
      for (let i = 0; i < 40 && (b.animQueue || []).length; i++) { W.render?.(); await new Promise(r => setTimeout(r, 100)); }
      await new Promise(r => setTimeout(r, 400)); W.render?.();
    });
    await sleep(250);
    await page.evaluate(() => {
      const W = window, st = W.state, b = st.battle;
      if (!b.kaiichiShare && (b.kaiichiShareQueue || []).length) {
        const deps = { alive: u => !!u && u.hp > 0, allUnits: f => (f?.allies || []).concat(f?.enemies || []) };
        W.HoshinoKaiichiShare?.(deps)?.activateShare?.(st); W.render?.();
      }
    });
    const cur = await page.evaluate(`(() => !!window.state.battle?.kaiichiShare)()`);
    if (!cur) { await sleep(200); continue; }
    const skip = page.locator("[data-kaiichi-share-skip]").first();
    if (await skip.count() && await skip.isVisible().catch(() => false)) { await skip.click(); clicks += 1; }
    else { await page.evaluate(async () => { const W = window; await W.BattleSystem?.resolveKaiichiShare?.(W.state, null, () => W.render?.()); }); clicks += 1; }
    await sleep(250);
  }
  return clicks;
}
(async () => {
  const browser = await chromium.launch({ headless: true, args: ["--no-sandbox"] });
  try {
    for (const [mode, n] of [["forced", 4], ["forced", 3], ["lockedMid", 4]]) {
      const tag = `[${mode}/${n}人]`;
      const { page, errors } = await newPage(browser);
      try {
        await page.evaluate(SETUP(mode, n));
        const r = await page.evaluate(RUN(mode));
        console.log(`${tag} RUN=${JSON.stringify({ hp: r.hp, locked: r.locked, share: r.share,
          queueLen: r.queueLen, defer: r.defer, resume: r.resume,
          reactionQueue: r.reactionQueue, animQueue: r.animQueue,
          virtualLogs: r.virtualLogs, hitLogs: r.hitLogs, bloodLogs: r.bloodLogs,
          logs: r.logs.slice(0, 14) })}`);
        const clicks = await solve(page);
        const after = await page.evaluate(`(() => { const W = window, b = W.state?.battle;
          return b ? { hp: b.allies.map(u => u.hp), locked: !!b.locked, share: !!b.kaiichiShare,
            queueLen: (b.kaiichiShareQueue || []).length, reactionQueue: (b.reactionQueue || []).length,
            animQueue: (b.animQueue || []).length, resume: !!(b.hundredEyesResume || b.ghoulSwarmResume),
            logs: (window.__400logs || []).slice() } : null; })()`);
        console.log(`${tag} AFTER=${JSON.stringify({ hp: after?.hp, locked: after?.locked,
          queueLen: after?.queueLen, reactionQueue: after?.reactionQueue,
          animQueue: after?.animQueue, resume: after?.resume, clicks,
          hitLogs: after ? after.logs.filter(x => /对.*造成\\d+伤害/.test(x)).length : null,
          logsTail: after?.logs.slice(-5) })}`);
        check(`${tag} 零 JS 错误`, errors.length === 0, errors.slice(0, 3));
        const finalHits = after ? after.logs.filter(x => /对.*造成\d+伤害/.test(x)).length : 0;
        const finalVirtual = after ? after.logs.filter(x => x.includes("视为使用一张虚拟【杀】")).length : 0;
        check(`${tag} ${n} 段虚拟杀全部落地（含挂起后补跑，断续判据）`,
          finalHits === n && finalVirtual === n,
          { finalHits, finalVirtual, runHits: r.hitLogs, runVirtual: r.virtualLogs,
            resume: r.resume, logs: after?.logs.slice(0, 16) });
        const finalBlood = after ? after.logs.filter(x => x.includes("半魅魔血令其")).length : 0;
        check(`${tag} 半魅魔血被每段「受击」的虚拟牌伤害触发（${n - 1} 次，自出杀段不计）`,
          finalBlood === n - 1, { finalBlood, runBlood: r.bloodLogs });
        if (mode === "lockedMid") {
          check(`${tag} 中途挂起时正确挂 hundredEyesResume 且不虚报后续战报`,
            r.resume === true && r.defer === false && r.share === false
            && r.virtualLogs === 1 && r.hitLogs === 1,
            { resume: r.resume, virtualLogs: r.virtualLogs, hitLogs: r.hitLogs });
        } else {
          check(`${tag} 同步栈结束时不提前置 locked / 交牌只入队（394 纪律）`,
            r.defer === false && r.locked === false && r.share === false
            && r.queueLen === n - 1,
            { defer: r.defer, locked: r.locked, share: r.share, queueLen: r.queueLen });
        }
        check(`${tag} 交牌全部解决后无残留队列/动画/锁定`,
          after && !after.locked && after.queueLen === 0
          && after.reactionQueue === 0 && after.animQueue === 0,
          { after: after && { locked: after.locked, queueLen: after.queueLen,
            reactionQueue: after.reactionQueue, animQueue: after.animQueue } });
      } finally { await page.close(); }
    }
  } finally { await browser.close(); }
  console.log(`\n400 复查七 · 百眼魅魔断续专项  通过 ${pass} / ${pass + fail}`);
  if (fail) process.exit(1);
})().catch(e => { console.error("FATAL", e.stack); process.exit(1); });
