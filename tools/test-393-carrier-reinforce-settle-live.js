// 393 用户现场回归：装甲运输车 10% 血复活 1 名队友自损致死后，
// 玩家击杀那名复活的队友 → 胜利界面必须出现且「继续」可点、点后离开战斗。
//
// 两种战斗口径都跑：测试战斗（返回配置）/ 普通任务战斗（返回据点）。
// 真实产品链路：BattlePrepareSequence.resolve → BattleSystem.useCard →
// 真实动画 drain / settlePending → 真实 DOM 点击，不手写 b.locked。
process.env.PLAYWRIGHT_BROWSERS_PATH = process.env.PLAYWRIGHT_BROWSERS_PATH
  || "/data/workspace/.pw-browsers";
const path = require("path");
const { chromium } = require("playwright");
const { startRegressionBattle, collectErrors } = require(
  path.join(__dirname, "..", "tests", "helpers", "preview-game.js"));

let pass = 0, total = 0;
const T = (name, ok, extra) => {
  total += 1; if (ok) pass += 1;
  console.log(`${ok ? "✅" : "❌"} ${name}` + (ok ? "" : `  ← ${JSON.stringify(extra || {})}`));
  return !!ok;
};

const SETUP = mode => `(() => {
  const W = window, st = W.state, b = st.battle;
  const base = b.enemies[0];
  const mkDead = i => ({
    ...base, uid: "dead393v_" + i, name: "援军" + i, side: "enemy", ai: "",
    hp: 0, maxHp: 100, block: 0, hand: [], deck: [], discard: [], skills: [], statuses: [],
    stats: { ...(base.stats || {}), maxHp: 100, attack: 10, magic: 10, speed: 1 },
  });
  const carrier = {
    ...base, uid: "carrier393v", name: "装甲运输车", side: "enemy",
    ai: "ruins_carrier", hp: 50, maxHp: 500, block: 0,
    stats: { ...(base.stats || {}), maxHp: 500, attack: 24, magic: 16, speed: 99, handLimit: 4 },
    hand: [{ name: "杀（普攻）", type: "slash", suit: "♠", scale: "attack" }],
    deck: [], discard: [], skills: [], statuses: [],
  };
  b.enemies = [carrier, mkDead(1), mkDead(2), mkDead(3)];
  b.allies.forEach(u => {
    u.hp = 300; u.maxHp = 300; u.hand = []; u.skills = [];
    u.stats = { ...(u.stats || {}), attack: 999, magic: 999, speed: 1, handLimit: 99 };
  });
  b.test = ${JSON.stringify(mode === "test")};
  b.exploration = false; b.nodeType = null;
  b.missionId = (W.GameData?.missions?.[0]?.id) || null;
  b.locked = false; b.animQueue = []; b.played = [];
  b.pendingVictory = false; b.victoryScreen = false; b.defeat = false;
  b.failedTriggered = false; b.pendingDefeat = false; b.testComplete = false;
  b.phase = 1; b.turn = 1; b.roundNo = 1; b.roundIndex = 0;
  b.activeUid = carrier.uid; b.prepareUnitUid = carrier.uid; b.prepareStep = 0;
  b.roundOrder = [carrier.uid, ...b.enemies.slice(1).map(u => u.uid), ...b.allies.map(u => u.uid)];
  st.log = []; st.battleLog = [];
  W.BattleEffects?.recover?.(st);
  W.render?.();
  return { carrierHp: carrier.hp, dead: 3, missionId: b.missionId, test: b.test };
})()`;

const PREPARE = `(() => {
  const W = window, st = W.state, b = st.battle, carrier = b.enemies[0];
  const deps = {
    combat: W.BattleSystem,
    draw: (...a) => W.BattleSystem?.draw?.(...a),
    intentMax: () => 9, nextAnim: () => 1,
    record: (s, t) => W.BattleLog?.add?.(s, t), relicPrepare: () => {},
  };
  W.BattlePrepareSequence(deps).resolve(st, carrier);
  const floats = (b.animQueue || []).filter(e => e.type === "float")
    .map(e => ({ uid: e.uid, kind: e.kind }));
  return {
    carrierHp: carrier.hp,
    revived: b.enemies.filter(u => u.uid.startsWith("dead") && u.hp > 0).map(u => u.uid),
    stillDead: b.enemies.filter(u => u.uid.startsWith("dead") && u.hp <= 0).length,
    floats, pendingVictory: !!b.pendingVictory, victoryScreen: !!b.victoryScreen,
    logs: (st.battleLog || st.log || []).slice(0, 6).map(String),
  };
})()`;

const KILL = `(() => {
  const W = window, st = W.state, b = st.battle;
  const revived = b.enemies.find(u => u.uid.startsWith("dead") && u.hp > 0);
  if (!revived) return { noRevived: true };
  const actor = b.allies[0];
  const card = { name: "杀（普攻）", type: "slash", suit: "♠", scale: "attack",
    noIntentCost: true, _playedFromHand: true };
  actor.hand = [card];
  W.BattleSystem.useCard(st, actor, revived, card);
  return { revivedHp: revived.hp, aliveEnemies: b.enemies.filter(u => u.hp > 0).length,
    floats: (b.animQueue || []).filter(e => e.type === "float").map(e => ({ uid: e.uid, kind: e.kind })) };
})()`;

const SNAP = `(() => {
  const W = window, st = W.state, b = st.battle;
  if (!b) return { battle: false, view: st.view };
  const dead = new Set(b.allies.concat(b.enemies)
    .filter(u => u.hp <= 0 && !W.SakuraRisaSkills?.pendingRevival?.(u)).map(u => u.uid));
  const pendingFatal = !!dead.size && (b.animQueue || []).some(e => e.type === "float"
    && ["damage", "hp-loss"].includes(e.kind) && dead.has(e.uid));
  return {
    view: st.view, pendingVictory: !!b.pendingVictory, victoryScreen: !!b.victoryScreen,
    locked: !!b.locked, pendingFatal, animQueue: (b.animQueue || []).length,
    animating: !!W.BattleEffects?.animating, draining: !!W.BattleEffects?.draining,
    ready: !!document.querySelector(".victory-screen.ready"),
    buttons: [...document.querySelectorAll(".victory-screen button")]
      .map(el => ({ text: el.textContent.trim().slice(0, 24), disabled: !!el.disabled })),
  };
})()`;

async function runMode(browser, mode) {
  const tag = mode === "test" ? "测试战斗" : "普通任务";
  const page = await browser.newPage({ viewport: { width: 1600, height: 1000 } });
  const errors = collectErrors(page);
  await startRegressionBattle(page);
  const setup = await page.evaluate(SETUP(mode));
  T(`${tag} A0 场景：车 50/500 血 + 3 名阵亡友军`,
    setup.carrierHp === 50 && setup.dead === 3, setup);

  const prep = await page.evaluate(PREPARE);
  T(`${tag} A1 只复活付得起的 1 名、车自损到 0、其余 2 名仍阵亡`,
    prep.carrierHp === 0 && prep.revived.length === 1 && prep.stillDead === 2, prep);
  T(`${tag} A2 致死不再推指向死车的 hp-loss 浮字（pendingFatalAnim 根因）`,
    !prep.floats.some(f => f.uid === "carrier393v" && f.kind === "hp-loss"), prep.floats);
  T(`${tag} A3 车正规阵亡结算已跑（非测试战斗写「被击倒，弃置所有手牌」）`,
    mode === "test" || prep.logs.some(s => s.includes("被击倒，弃置所有手牌")), prep.logs);
  T(`${tag} A4 此时不误报胜利（还有复活的队友活着）`,
    !prep.pendingVictory && !prep.victoryScreen, prep);

  await page.waitForTimeout(900);
  const kill = await page.evaluate(KILL);
  T(`${tag} B1 真实 useCard 击杀复活的队友，敌方全灭`,
    kill.revivedHp === 0 && kill.aliveEnemies === 0, kill);
  T(`${tag} B2 击杀后 animQueue 只剩该队友自身伤害浮字，无死车残留`,
    !kill.floats.some(f => f.uid === "carrier393v"), kill.floats);

  let ready = null;
  for (let i = 0; i < 24; i++) {
    await page.waitForTimeout(250);
    const s = await page.evaluate(SNAP);
    if (s.ready && s.buttons.length && !s.buttons[0].disabled) { ready = s; break; }
  }
  T(`${tag} B3 真实动画 drain 后出现可点的胜利界面（不再卡关）`,
    !!ready && ready.victoryScreen && !ready.pendingFatal
    && !ready.animating && !ready.draining, ready);

  if (ready) {
    await page.locator(".victory-screen.ready button").first().click({ timeout: 3000 });
    await page.waitForTimeout(1000);
    const after = await page.evaluate(SNAP);
    T(`${tag} B4 真实点击「继续」离开战斗回到大厅`,
      after.view === "hall" && after.battle === false, after);
  } else T(`${tag} B4 真实点击「继续」离开战斗回到大厅`, false, { noReady: true });
  T(`${tag} C1 全程零 JS 错误`, errors.length === 0, errors.slice(0, 2));
  await page.close();
}

(async () => {
  const browser = await chromium.launch({ headless: true, args: ["--no-sandbox"] });
  try {
    for (const mode of ["test", "mission"]) await runMode(browser, mode);
  } finally { await browser.close(); }
  console.log(`393 装甲运输车增援结算 · 实机  通过 ${pass} / ${total}`);
  if (pass !== total) process.exit(1);
})().catch(e => { console.error("FATAL", e.stack); process.exit(1); });
