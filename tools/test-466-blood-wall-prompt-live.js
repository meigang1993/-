// 466 血墙真实提示链实机：不注入 openBloodWall，走真实点击「结束出牌」→
// BattleSystem.endPlay → advanceToInput → beginTurn → 准备阶段提示链。
// 463 实机直接注入 open，绕过了真实链，正是本轮漏网的原因（与 453 飞袭同款）。
process.env.PLAYWRIGHT_BROWSERS_PATH = process.env.PLAYWRIGHT_BROWSERS_PATH
  || "/data/workspace/.pw-browsers";
const path = require("path");
const { chromium } = require(require.resolve("playwright", {
  paths: ["/data/workspace/repo", "/data/workspace/lib/node_modules", "/data/workspace"] }));
const HELP = require("./../tests/helpers/preview-game.js");
const ROOT = path.resolve(__dirname, "..", "publish");
const T = [];
const check = (name, ok, extra) => T.push({ name, ok: !!ok, extra });
let allErrors = [];
const collect = e => { allErrors = allErrors.concat(e); };

const SETUP = `function (mode) {
  const W = window, st = W.state, b = st.battle;
  b.locked = false; b.animQueue = []; b.prepareUnitUid = null; b.prepareStep = 0;
  ["awaitingBloodWallUid","bloodWallPromptedUid","bloodWallActivatedUid",
   "awaitingExtractUid","awaitingMimicUid","awaitingSpeedAssaultUid",
   "awaitingQueenDecreeUid","awaitingFusedGirlSwoopUid","selectedCardIndex",
   "selectedSkillCard"].forEach(k => b[k] = null);
  b.pendingVictory = false; b.pendingDefeat = false; b.victoryScreen = false;
  b.turn = 3; b.roundNo = 2; b.phase = 4;
  const u = b.allies[0], e = b.enemies[0];
  Object.assign(u, { uid: "a0", name: "鬼舞辻无零", ref: "muzan", side: "ally",
    hp: 300, maxHp: 300, block: 0, statuses: [], battleRelics: [],
    _muzanDeathCounted: false, skipPlayPhase: false,
    skills: [{ name: "尸鬼术血刺" }, { name: "尸鬼术血墙" }, { name: "尸鬼进化" }],
    stats: { attack: 20, magic: 30, speed: 10, handLimit: 99 } });
  const a1 = b.allies[1] || Object.assign({}, u);
  Object.assign(a1, { uid: "a1", name: "队友", ref: "ally1", side: "ally",
    hp: 300, maxHp: 300, block: 0, statuses: [], battleRelics: [], skills: [],
    stats: { attack: 5, magic: 5, speed: 1, handLimit: 99 }, hand: [] });
  b.allies.splice(1, b.allies.length - 1, a1);
  Object.assign(e, { uid: "e0", hp: 300, maxHp: 300, statuses: [], battleRelics: [],
    stats: { attack: 5, magic: 5, speed: 1 } });
  b.enemies.splice(1);
  b.roundOrder = ["a0", "a1", "e0"]; b.roundIndex = 0; b.activeUid = "a1";
  const K = (n, s) => ({ name: n, type: "slash", suit: s || "♠" });
  u.hand = mode === "pending"
    ? [Object.assign(K("杀（普攻）"), { _pendingDraw: true }),
       Object.assign(K("火杀", "♦"), { _pendingDraw: true }),
       { name: "闪", type: "response", suit: "♥" }]
    : [K("杀（普攻）"), K("火杀", "♦"), { name: "闪", type: "response", suit: "♥" }];
  u.deck = []; u.discard = []; u.consumed = [];
  st.battleLog = []; W.__wallDiscarded = [];
  if (!W.__wallHooked) {
    const orig = W.BattleCards?.putMany;
    if (orig) { W.BattleCards.putMany = function (bt, un, cards, ...rest) {
      if (Array.isArray(cards) && W.__wallDiscarded)
        W.__wallDiscarded.push(...cards.map(c => c?.name || ""));
      return orig.call(this, bt, un, cards, ...rest); }; W.__wallHooked = true; }
  }
  W.render?.();
}`;
const SNAP = `function () {
  const W = window, st = W.state, b = st.battle, u = b.allies[0], d = document;
  const pv = W.MuzanSkills?.previewBloodWall?.(u);
  return { phase: b.phase, active: b.activeUid, awaiting: b.awaitingBloodWallUid,
    prompted: b.bloodWallPromptedUid, activated: b.bloodWallActivatedUid,
    preview: { kills: pv?.kills?.length, loss: pv?.loss, canActivate: pv?.canActivate },
    hand: u.hand.map(c => c.name + (c._pendingDraw ? "*" : "")), hp: u.hp,
    block: b.allies.map(x => x.block || 0),
    useBtn: !!d.querySelector("[data-muzan-wall-use]"),
    useDisabled: !!d.querySelector("[data-muzan-wall-use]")?.disabled,
    skipBtn: !!d.querySelector("[data-muzan-wall-skip]"),
    prompt: d.querySelector(".discard-prompt")?.textContent || "",
    discarded: [...(W.__wallDiscarded || [])],
    log: (st.battleLog || []).join(" | "),
    wallHand: typeof W.MuzanCommon?.wallHand };
}`;

async function scene(browser, mode, click) {
  const page = await browser.newPage({ viewport: { width: 1600, height: 1000 } });
  const errors = HELP.collectErrors(page);
  await page.goto("file://" + path.join(ROOT, "index.html"));
  await page.locator("#view").waitFor({ state: "visible" });
  await page.locator("[data-start-game]").click();
  await HELP.dismissOpeningStory(page);
  await page.locator(".villa-hall").waitFor({ state: "visible" });
  await HELP.startRegressionBattle(page);
  await page.evaluate(({ setupSrc, mode }) =>
    new Function("return (" + setupSrc + ")")()(mode), { setupSrc: SETUP, mode });
  await page.locator("[data-end-play]").click();     // 真实回合推进
  await page.waitForTimeout(1000);
  const before = await page.evaluate(s => new Function("return (" + s + ")")()(), SNAP);
  let idle = null, after = null;
  if (!click) {
    await page.waitForTimeout(600);
    idle = await page.evaluate(s => new Function("return (" + s + ")")()(), SNAP);
  } else {
    await page.locator(click === "use" ? "[data-muzan-wall-use]" : "[data-muzan-wall-skip]").click();
    await page.waitForTimeout(900);
    after = await page.evaluate(s => new Function("return (" + s + ")")()(), SNAP);
  }
  collect(errors); await page.close();
  return { before, idle, after };
}

(async () => {
  const browser = await chromium.launch({ headless: true, args: ["--no-sandbox"] });
  try {
    const A = await scene(browser, "pending", null);
    check("A1 真实链路：只有 _pendingDraw 杀牌时 phase 保持 1、发动/跳过按钮真实渲染、提示 2 张",
      A.before.phase === 1 && A.before.active === "a0" && A.before.awaiting === "a0"
      && A.before.useBtn && !A.before.useDisabled && A.before.skipBtn
      && A.before.prompt.includes("2张") && A.before.preview.kills === 2
      && A.before.log.includes("可以发动尸鬼术血墙"), A.before);
    check("A2 挂起后不点任何按钮：零弃牌、不扣血、不加甲、挂起保持（绝不自动发动）",
      A.idle.hand.length === 3 && A.idle.hp === 300 && A.idle.block[0] === 0
      && A.idle.discarded.length === 0 && A.idle.phase === 1
      && A.idle.awaiting === "a0", A.idle);
    const B = await scene(browser, "pending", "use");
    check("B1 点「发动」：实弃 2 张【杀】（含 pending 火杀）、闪保留、自损 50 血、全体 +50 甲",
      B.after.hand.length === 1 && B.after.hand[0] === "闪"
      && B.after.discarded.length === 2 && B.after.discarded.includes("火杀")
      && B.after.hp === 250 && B.after.block.every(x => x === 50), B.after);
    check("B2 发动后干净收口：phase 4、三挂起键全清、战报与「可以出牌」同源",
      B.after.phase === 4 && !B.after.awaiting && !B.after.prompted && !B.after.activated
      && /发动尸鬼术血墙，弃置2张【杀】/.test(B.after.log)
      && B.after.log.includes("可以出牌"), B.after);
    const C = await scene(browser, "pending", "skip");
    check("C1 点「跳过（不发动）」：三张手牌全保留（含 pending）、零弃牌、不扣血不加甲",
      C.after.hand.length === 3 && C.after.hand.filter(x => x.endsWith("*")).length === 2
      && C.after.discarded.length === 0 && C.after.hp === 300
      && C.after.block.every(x => x === 0), C.after);
    check("C2 跳过后干净收口：phase 4、挂起清空、写「放弃发动尸鬼术血墙」",
      C.after.phase === 4 && !C.after.awaiting && !C.after.prompted
      && /放弃发动尸鬼术血墙/.test(C.after.log)
      && C.after.log.includes("可以出牌"), C.after);
    const D = await scene(browser, "normal", null);
    check("D1 普通杀牌对照：真实链路同样弹选择且预览 2 张（463 旧路径零回归）",
      D.before.phase === 1 && D.before.useBtn && D.before.skipBtn
      && D.before.preview.kills === 2 && D.before.prompt.includes("2张"), D.before);
    check("D2 463 wallHand 判据仍在包内产物、pending 杀牌照样计入 killCards",
      A.before.wallHand === "function" && A.before.preview.kills === 2
      && A.before.preview.canActivate, A.before.preview);
    check("Z 全程零 JS 错误", allErrors.length === 0, allErrors.slice(0, 3));
  } finally { await browser.close(); }
  T.forEach(x => console.log(`${x.ok ? "✅" : "❌"} ${x.name}${x.ok ? ""
    : "  ← " + JSON.stringify(x.extra || {}).slice(0, 600)}`));
  const red = T.filter(x => !x.ok);
  console.log(`466 血墙真实提示链 真实实机  通过 ${T.length - red.length} / ${T.length}`);
  process.exit(red.length ? 1 : 0);
})().catch(e => { console.error("FATAL", e.stack); process.exit(1); });
