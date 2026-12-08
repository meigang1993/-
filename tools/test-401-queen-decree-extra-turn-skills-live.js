// 401 实机：【兽女王之命】额外回合里，被指定队友能否发动技能 / 使用饰品
//
// 用户口径：「兽女王之命，给的额外回合，有额外回合的角色好像不能发动技能或使用饰品」。
// 真实 publish file:// + 真实点击队友 + 真实回合流转 + 真实技能栏 DOM / 饰品准备阶段。
// 覆盖：① 基础额外回合；② 队友本轮已用过限一次技能 / 已行动过；
// ③ 主动技能、饰品主动技能、准备阶段自动饰品三类；④ 主动技能真实结算落地。
process.env.PLAYWRIGHT_BROWSERS_PATH = process.env.PLAYWRIGHT_BROWSERS_PATH
  || "/data/workspace/.pw-browsers";
const path = require("path");
const { chromium } = require("playwright");
const { startRegressionBattle } = require(
  path.join(__dirname, "..", "tests", "helpers", "preview-game.js"));

let pass = 0, fail = 0;
const check = (name, ok, extra) => {
  if (ok) { pass += 1; console.log(`✅ ${name}`); }
  else { fail += 1; console.log(`❌ ${name}${extra !== undefined ? "  ← " + JSON.stringify(extra) : ""}`); }
};

const SETUP = (mode) => `(() => {
  const W = window, st = W.state, b = st.battle;
  b.animQueue = []; b.locked = false; b.thinkingUid = null;
  delete b._startPhaseToken; delete b.endPhaseStep; delete b.endPhaseUnitUid;
  delete b.prepareStep; delete b.prepareUnitUid;
  b.gerdaComfort = null; b.newMoonShare = null; b.kaiichiShare = null;
  b.millerShare = null; b.dimensionTransfer = null; b.opheliaGuard = null;
  b.selectedCardIndex = null; b.selectedSkillCard = null;
  b.pendingTargetUid = null; b.pendingTargetUids = null;
  b.awaitingExtractUid = null; b.awaitingMimicUid = null; b.awaitingSpeedAssaultUid = null;
  b.enemies.forEach(e => { e.hp = 300; e.maxHp = 300; e.hand = []; });
  const g = b.allies[0], m = b.allies[1];
  b.allies.slice(2).forEach(a => { a.hp = 0; });
  g.ref = "gerda"; g.id = "gerda"; g.name = "格尔达";
  g.hp = 300; g.maxHp = 300; g.hand = [];
  g.skipPlayPhase = false; delete g.skipPlayReason;
  g.skills = [{ name: "兽女王之命", type: "trigger", icon: "🔵", text: "诊断" }];
  m.name = "队友"; m.hp = 300; m.maxHp = 300; m.hand = [];
  m.deck = Array.from({ length: 40 }, () => ({
    name: "杀（普攻）", type: "slash", suit: "♠", scale: "attack" }));
  m.skills = [{ name: "次元军火库", type: "active", icon: "⚔️", text: "诊断",
    card: { name: "次元军火库", type: "skill", mannyArmory: true } }];
  // 装备两件饰品：鬼王扑克（主动饰品技能）+ 妖刀村雨（准备阶段自动斩）
  st.testEquipment = st.testEquipment || {}; st.testEquipment[m.ref] = ["鬼王扑克", "妖刀村雨"];
  st.equipment = st.equipment || {}; st.equipment[m.ref] = ["鬼王扑克", "妖刀村雨"];
  st.testRelics = ["鬼王扑克", "妖刀村雨"];
  ${mode === "reused" ? `
  // 模拟队友本轮已用过限一次技能/饰品、且本轮已行动过（速度更高排在格尔达前）
  m.usedMannyArmory = true; m.usedDemonPoker = true;
  m.usedPakikiGloveTurn = b.turn; m.usedEvaMasterworkTurn = b.turn;
  m.stats.speed = 99; g.stats.speed = 1;
  b.roundOrder = [m.uid, g.uid]; b.roundIndex = 2;` : ""}
  b.activeUid = g.uid; b.phase = 1; b.awaitingQueenDecreeUid = g.uid;
  b.queenDecree = null; b.queenDecreeSkipUid = null; b.queenDecreeExtraUid = null;
  b.queenDecreePrompted = true;
  st.log = []; st.battleLog = [];
  W.render?.();
  return { gerda: g.uid, mate: m.uid, turn: b.turn };
})()`;

const CLICK_MATE = `(() => {
  const b = window.state.battle;
  const n = document.querySelector('.ally-row .unit[data-target="' + b.allies[1].uid + '"]');
  if (!n) return "NO_NODE";
  n.click();
  return "OK";
})()`;

const SNAP = `(() => {
  const W = window, st = W.state, b = st.battle;
  const actor = W.BattleSystem.active(b);
  const skills = W.UICommon.skillsOf(actor);
  const iArm = skills.findIndex(s => s.name === "次元军火库" && s.type === "active");
  const iRelic = skills.findIndex(s => s.name === "鬼王扑克" && s.type === "active");
  const stateA = iArm >= 0 ? W.UICommon.skillState(actor, skills[iArm], b) : null;
  const stateR = iRelic >= 0 ? W.UICommon.skillState(actor, skills[iRelic], b) : null;
  const doms = [...document.querySelectorAll("[data-skill-index]")].map(n => ({
    idx: Number(n.dataset.skillIndex), disabled: !!n.disabled, title: n.title || "" }));
  const logs = (st.log || []).slice();
  return {
    phase: b.phase, activeUid: b.activeUid, turn: b.turn, locked: !!b.locked,
    skipPlayPhase: !!actor.skipPlayPhase,
    iArm, iRelic, stateA, stateR, doms,
    used: { manny: !!actor.usedMannyArmory, demon: !!actor.usedDemonPoker,
      gloveTurn: actor.usedPakikiGloveTurn ?? null },
    queen: { decree: !!b.queenDecree, skip: !!b.queenDecreeSkipUid,
      extra: !!b.queenDecreeExtraUid, prompted: !!b.queenDecreePrompted },
    logs,
    relicPrepare: logs.filter(x => x.includes("妖刀村雨自动斩")).length,
    canPlay: logs.filter(x => x.includes("可以出牌")).length,
  };
})()`;

const USE_SKILL = `(() => {
  const W = window, st = W.state, b = st.battle;
  const actor = W.BattleSystem.active(b);
  const skills = W.UICommon.skillsOf(actor);
  const i = skills.findIndex(s => s.name === "次元军火库" && s.type === "active");
  if (i < 0) return { ok: false, why: "NO_SKILL" };
  const selected = W.BattleSystem.selectSkill(st, i);
  if (!selected) return { ok: false, why: "SELECT_FAILED" };
  b.pendingTargetUid = actor.uid;
  const played = W.BattleSystem.playSelectedCard(st);
  return { ok: played === true, selected, played,
    selectedAfter: !!b.selectedSkillCard, logs: (st.log || []).slice(0, 6) };
})()`;

async function runOne(browser, mode) {
  const tag = `[${mode}]`;
  const page = await browser.newPage({ viewport: { width: 1600, height: 1000 } });
  const errors = [];
  page.on("pageerror", e => errors.push(String(e)));
  try {
    await startRegressionBattle(page);
    const setup = await page.evaluate(SETUP(mode));
    const clicked = await page.evaluate(CLICK_MATE);
    await page.waitForFunction(() => {
      const b = window.state?.battle;
      return b && b.phase === 4 && b.activeUid === b.allies[1]?.uid;
    }, null, { timeout: 15000 }).catch(() => {});
    await page.waitForTimeout(500);
    const s = await page.evaluate(SNAP);
    console.log(`${tag} SNAP = ${JSON.stringify({ phase: s.phase, active: s.activeUid,
      turn: s.turn, iArm: s.iArm, iRelic: s.iRelic, stateA: s.stateA, stateR: s.stateR,
      doms: s.doms.map(d => ({ idx: d.idx, disabled: d.disabled })),
      relicPrepare: s.relicPrepare, canPlay: s.canPlay, logs: s.logs.slice(0, 8) })}`);
    check(`${tag} 真实点击队友后额外回合落到被指定队友且进入出牌阶段 phase=4`,
      clicked === "OK" && s.activeUid === setup.mate && s.phase === 4
      && s.locked === false && s.skipPlayPhase === false && s.turn === setup.turn + 1,
      { clicked, phase: s.phase, active: s.activeUid, turn: s.turn });
    check(`${tag} 兽女王之命 4 个一次性标记在额外回合开始全部清空`,
      !s.queen.decree && !s.queen.skip && !s.queen.extra && !s.queen.prompted,
      s.queen);
    check(`${tag} 准备阶段饰品（妖刀村雨自动斩）在额外回合正常触发`,
      s.relicPrepare === 1 && s.canPlay >= 1, { relicPrepare: s.relicPrepare, canPlay: s.canPlay });
    check(`${tag} 主动技能 + 饰品主动技能都在技能栏且未置灰（skillState 可发动）`,
      s.iArm >= 0 && s.iRelic >= 0
      && s.stateA?.usable === true && s.stateR?.usable === true
      && s.doms.length >= 2 && s.doms.every(d => !d.disabled),
      { iArm: s.iArm, iRelic: s.iRelic, stateA: s.stateA, stateR: s.stateR, doms: s.doms });
    check(`${tag} 额外回合刷新「本回合限一次」标记（已用过 / 已行动过仍可发动）`,
      s.used.manny === false && s.used.demon === false
      && (mode !== "reused" || s.used.gloveTurn !== s.turn),
      s.used);
    const used = await page.evaluate(USE_SKILL);
    console.log(`${tag} USE_SKILL = ${JSON.stringify(used)}`);
    check(`${tag} 额外回合里主动技能真实选中并结算成功（不是只能看不能用）`,
      used.ok === true && used.selectedAfter === false, used);
    check(`${tag} 全程零 JS 错误`, errors.length === 0, errors.slice(0, 3));
  } finally { await page.close(); }
}

(async () => {
  const browser = await chromium.launch({ headless: true, args: ["--no-sandbox"] });
  try {
    for (const mode of ["plain", "reused"]) await runOne(browser, mode);
  } finally { await browser.close(); }
  console.log(`\n401 · 兽女王之命额外回合技能 / 饰品专项  通过 ${pass} / ${pass + fail}`);
  if (fail) process.exit(1);
})().catch(e => { console.error("FATAL", e.stack); process.exit(1); });
