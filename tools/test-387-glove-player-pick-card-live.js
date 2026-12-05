// 387 专项复验：【淫技技师手套】到底是不是「玩家自己选一张牌」。
//
// 真实浏览器 + 真实 DOM 点击（技能栏 / 手牌 / 敌人 / 确定使用），不注入假 damage、
// 不直接调结算函数。三条独立场景各开新页面：
//   ① 点第 1 张红牌 → 用的必须是红桃牌A；
//   ② 点第 2 张红牌 → 用的必须是方块牌B（不是默认第一张）；
//   ③ 不选牌直接确定 → 不发动、手牌不变、不写限一次。
// 另验：黑牌点不上、点手牌不会自动发动、选牌态不默认把自己设成目标。
process.env.PLAYWRIGHT_BROWSERS_PATH = process.env.PLAYWRIGHT_BROWSERS_PATH
  || "/data/workspace/.pw-browsers";
const path = require("path");
const { chromium } = require("playwright");
const { openGame, startRegressionBattle, collectErrors } = require(
  path.join(__dirname, "..", "tests", "helpers", "preview-game.js"));
const results = [];
const check = (name, ok, detail = "") => results.push({ name, ok: !!ok, detail });

const SETUP = `(() => {
  const W = window, st = W.state, b = st.battle, ally = b.allies[0];
  b.enemies = ["p0", "p1"].map((uid, i) => ({
    ...b.enemies[0], uid, name: "敌" + i, side: "enemy",
    hp: 500, maxHp: 500, block: 0, hand: [], deck: [], discard: [],
    statuses: [], skills: [], battleRelics: [], defenseSystem: 0,
  }));
  b.animQueue = []; b.played = []; b.locked = false; b.phase = 4; b.turn = 7;
  b.activeUid = ally.uid; b.selectedCardIndex = null; b.selectedSkillCard = null;
  b.pendingTargetUid = null; b.pendingTargetUids = null; b.reactionQueue = null;
  b.mantisExtraPickable = false; b.kaiichiShare = null; b.kaiichiShareQueue = null;
  delete ally.usedPakikiGloveTurn;
  ally.side = "ally"; ally.hp = ally.maxHp = 500; ally.block = 0;
  ally.battleRelics = ["淫技技师手套"];
  ally.hand = [
    { name: "红桃牌A", type: "response", suit: "♥" },
    { name: "方块牌B", type: "response", suit: "♦" },
    { name: "黑桃牌C", type: "response", suit: "♠" },
  ];
  ally.deck = []; ally.discard = []; ally.statuses = [];
  ally.stats = { ...(ally.stats || {}), attack: 20, magic: 20 };
  W.BattleEffects?.recover?.(st); W.render?.();
  return { uid: ally.uid,
    skillIndex: (W.UICommon?.skillsOf?.(ally) || [])
      .findIndex(s => s.name === "淫技技师手套") };
})()`;

const SNAP = `(() => {
  const W = window, st = W.state, b = st.battle, ally = b.allies[0];
  const logs = (st.battleLog || st.log || []).map(String);
  const tip = W.UISelectionTip?.tip?.({ battle: b,
    pickedCard: b.selectedSkillCard || ally.hand[b.selectedCardIndex],
    soulNeed: 2, handChoice: true }) || "";
  const btn = document.querySelector("[data-confirm-target]");
  return {
    selSkill: b.selectedSkillCard?.name || null,
    selCard: b.selectedCardIndex, pending: b.pendingTargetUid || null,
    notSelf: b.pendingTargetUid !== ally.uid,
    hand: ally.hand.map(c => c.name), used: ally.usedPakikiGloveTurn ?? null,
    locked: !!b.locked, tip,
    btnDisabled: btn ? btn.hasAttribute("disabled") : null,
    logs: logs.slice(0, 10),
  };
})()`;

async function click(page, sel, ms = 320) {
  const ok = await page.evaluate(s => {
    const n = document.querySelector(s);
    if (!n) return false;
    n.click(); return true;
  }, sel);
  await page.waitForTimeout(ms);
  return ok;
}

// pickIndex: 0 / 1 / 2 / null（不选）；blackFirst 先点黑牌验证不可选
async function scenario(browser, { pickIndex, blackFirst = false }) {
  const page = await browser.newPage({ viewport: { width: 1600, height: 1000 } });
  const errors = collectErrors(page);
  await openGame(page);
  await startRegressionBattle(page);
  const setup = await page.evaluate(SETUP);
  const trace = {};
  trace.skill = { clicked: await click(page,
    `[data-skill-index="${setup.skillIndex}"]`), ...(await page.evaluate(SNAP)) };
  if (blackFirst) {
    trace.black = { clicked: await click(page, '[data-card-index="2"]'),
      ...(await page.evaluate(SNAP)) };
  }
  if (pickIndex !== null) {
    trace.pick = { clicked: await click(page,
      `[data-card-index="${pickIndex}"]`), ...(await page.evaluate(SNAP)) };
  }
  trace.target = { clicked: await click(page, '[data-target="p0"]'),
    ...(await page.evaluate(SNAP)) };
  trace.confirm = { clicked: await click(page, "[data-confirm-target]"),
    ...(await page.evaluate(SNAP)) };
  // 出牌是异步收尾，等选中态落定再读最终快照
  await page.waitForFunction(() => {
    const b = window.state?.battle;
    return b && b.selectedSkillCard == null && b.selectedCardIndex == null;
  }, null, { timeout: 10000 }).catch(() => null);
  await page.waitForTimeout(220);
  trace.final = await page.evaluate(SNAP);
  await page.close();
  return { setup, trace, errors };
}

(async () => {
  const browser = await chromium.launch({ headless: true, args: ["--no-sandbox"] });

  // 场景①：点第 1 张红牌（♥红桃牌A）
  const A = await scenario(browser, { pickIndex: 0, blackFirst: true });
  check("S1 手套技能在技能栏可点，进入费用卡选牌态并给出专属提示",
    A.setup.skillIndex >= 0 && A.trace.skill.clicked
    && A.trace.skill.selSkill === "淫技技师手套"
    && A.trace.skill.tip.includes("选择一张红色手牌当【淫杀】使用"),
    { skillIndex: A.setup.skillIndex, tip: A.trace.skill.tip });
  check("S2 黑色手牌点不上（canSelectHandCost 只认红牌）",
    A.trace.black.clicked === true && A.trace.black.selCard === null
    && A.trace.black.hand.length === 3, A.trace.black);
  check("S3 点第 1 张红牌后：只登记选中、不自动发动、目标不指向自己",
    A.trace.pick.selCard === 0 && A.trace.pick.used === null
    && A.trace.pick.hand.length === 3 && !A.trace.pick.locked
    && A.trace.pick.notSelf === true, A.trace.pick);
  // 产品语义：单体牌「点一次目标即出牌」（battle-action-selection.js 末尾），
  // 费用卡也一样；选牌态必须先点手牌，确定按钮此时是 disabled。
  check("S4 点敌人即发动，指定的是敌0 而非自己，且无自伤战报",
    A.trace.target.clicked === true && A.trace.target.hand.length === 2
    && A.trace.target.used === 7
    && A.trace.target.logs.some(t => t.includes("指定敌0"))
    && A.trace.target.logs.some(t => t.includes("对敌0造成"))
    && !A.trace.target.logs.some(t => t.includes("对罗卡尔")),
    { hand: A.trace.target.hand, used: A.trace.target.used,
      logs: A.trace.target.logs.slice(0, 4) });
  check("S4b 出牌后再点确定不会二次发动（限一次仍只写一次、手牌不再减少）",
    A.trace.confirm.hand.length === 2 && A.trace.confirm.used === 7
    && A.trace.final.hand.length === 2, A.trace.final.hand);
  check("S5 选第 1 张红牌发动：弃的正是♥红桃牌A、战报标明该牌、写本阶段限一次",
    A.trace.final.hand.length === 2 && !A.trace.final.hand.includes("红桃牌A")
    && A.trace.final.used === 7
    && A.trace.final.logs.some(t => t.includes("将♥红桃牌A当【淫杀】使用")),
    { hand: A.trace.final.hand, used: A.trace.final.used });
  check("S6 场景①零 JS 错误", A.errors.length === 0, A.errors.slice(0, 2));

  // 场景②：点第 2 张红牌（♦方块牌B）——证明不是「默认第一张」
  const B = await scenario(browser, { pickIndex: 1 });
  check("S7 点第 2 张红牌登记为选中费用牌",
    B.trace.pick.selCard === 1 && B.trace.pick.notSelf === true,
    B.trace.pick);
  check("S8 选第 2 张红牌发动：弃的正是♦方块牌B，不是默认第一张",
    B.trace.final.hand.length === 2 && !B.trace.final.hand.includes("方块牌B")
    && B.trace.final.hand.includes("红桃牌A")
    && B.trace.final.used === 7
    && B.trace.final.logs.some(t => t.includes("将♦方块牌B当【淫杀】使用")),
    { hand: B.trace.final.hand, logs: B.trace.final.logs.slice(0, 3) });
  check("S9 场景②零 JS 错误", B.errors.length === 0, B.errors.slice(0, 2));

  // 场景③：不选牌直接确定
  const C = await scenario(browser, { pickIndex: null });
  check("S10 不选牌直接点确定：不发动、三张手牌原封不动、不写限一次",
    C.trace.confirm.clicked === true
    && C.trace.final.hand.length === 3 && C.trace.final.used === null
    && !C.trace.final.logs.some(t => t.includes("发动淫技技师手套")),
    { hand: C.trace.final.hand, used: C.trace.final.used });
  check("S11 场景③零 JS 错误", C.errors.length === 0, C.errors.slice(0, 2));

  await browser.close();
  const fail = results.filter(r => !r.ok);
  results.forEach(r => console.log(`  ${r.ok ? "OK" : "FAIL"} ${r.name}${r.detail ? " — " + JSON.stringify(r.detail) : ""}`));
  console.log(`387 淫技技师手套玩家选牌专项 · 实机  通过 ${results.length - fail.length} / ${results.length}`);
  if (fail.length) process.exit(1);
})().catch(e => { console.error("FATAL", e.stack); process.exit(1); });
