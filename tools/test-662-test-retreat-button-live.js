// 662 测试战斗撤退后「开始战斗」置灰修复实机：真实 publish file:// 启动，
// 走完整「配置 → 开始 → 撤退确认 → 回配置 → 再开」链，外加返回配置出口与读档中断恢复。
process.env.PLAYWRIGHT_BROWSERS_PATH = process.env.PLAYWRIGHT_BROWSERS_PATH || "/data/workspace/.pw-browsers";
const path = require("path");
const { chromium } = require(require.resolve("playwright", { paths: [__dirname, "/data/workspace/repo"] }));
const HELP = require(path.join(__dirname, "..", "tests", "helpers", "preview-game.js"));
const ROOT = path.resolve(__dirname, "..");
const sleep = ms => new Promise(r => setTimeout(r, ms));
let pass = 0, fail = 0;
const check = (name, ok, extra) => {
  if (ok) { pass += 1; console.log(`OK ${name}`); }
  else { fail += 1; console.log(`FAIL ${name}${extra !== undefined ? " ← " + JSON.stringify(extra).slice(0, 500) : ""}`); }
};
const SNAP = `(() => { const s = window.state, b = document.querySelector("[data-start-test-battle]");
  return { starting: s.testBattleStarting, view: s.view, modal: s.hallModal, battle: !!s.battle,
    loadingName: s.loadingBattleName, loadingProgress: s.loadingBattleProgress,
    btn: b ? { text: b.textContent, disabled: b.disabled } : null,
    navLocked: [...document.querySelectorAll("[data-view]")].some(x => x.disabled) }; })()`;

(async () => {
  const browser = await chromium.launch({ headless: true, args: ["--no-sandbox"] });
  const page = await browser.newPage({ viewport: { width: 1600, height: 1000 } });
  const errors = HELP.collectErrors(page);
  const snap = () => page.evaluate(SNAP);
  const retreat = async () => {
    await page.locator("[data-retreat]").click();
    await page.locator(".game-confirm-overlay [data-confirm-ok]").waitFor({ state: "visible" });
    await page.locator(".game-confirm-overlay [data-confirm-ok]").click();
    await sleep(700);
  };
  const start = async () => {
    await page.locator("[data-start-test-battle]").click();
    await page.waitForFunction(() => !!window.state.battle, null, { timeout: 60000 });
    await sleep(900);
  };
  try {
    await page.goto("file://" + path.join(ROOT, "publish", "index.html"));
    await page.locator("#view").waitFor({ state: "visible" });
    await sleep(1500);
    await page.locator("[data-start-game]").click();
    await HELP.dismissOpeningStory(page);
    await page.locator(".villa-hall").waitFor({ state: "visible" });
    await page.evaluate(() => Promise.all([window.GameBundles.load("battle"), window.GameBundles.load("hall")]));
    await page.locator('[data-open-modal="team"]').click();
    await page.locator('[data-open-modal="testBattle"]').click();
    await page.locator("[data-start-test-battle]").waitFor({ state: "visible" });
    const A = await snap();
    check("01 配置弹窗初始「开始战斗」可点、启动态为空、导航未锁",
      A.btn?.text === "开始战斗" && A.btn.disabled === false && !A.starting && !A.navLocked, A);

    await start();
    const B = await snap();
    check("02 真实开战后处于战斗视图、启动链尚未清 flag（复现前提）",
      B.view === "battle" && B.battle === true && B.btn === null && B.starting === true, B);

    await retreat();
    const C = await snap();
    check("03 撤退回配置：按钮恢复「开始战斗」且可点、启动态与 loading 全清",
      C.btn?.text === "开始战斗" && C.btn.disabled === false && C.starting === false
      && C.view === "hall" && C.modal === "testBattle" && !C.battle
      && C.loadingName === null && C.loadingProgress === null, C);
    check("04 残留启动态不再锁导航按钮", C.navLocked === false, C);

    await start();
    await retreat();
    const D = await snap();
    check("05 第二次开始再撤退仍可再次开战（动作锁与旧启动链不残留）",
      D.btn?.text === "开始战斗" && D.btn.disabled === false && D.starting === false, D);

    // 返回配置出口（data-return-test 同源）：构造胜利后残留启动态再真调
    const E = await page.evaluate(`(() => {
      const s = window.state;
      s.battle = { test: true }; s.testBattleStarting = true;
      s.loadingBattleName = "测试战斗"; s.loadingBattleProgress = 3;
      window.BattleSystem.backToTestConfig(s); window.render();
      const b = document.querySelector("[data-start-test-battle]");
      return { starting: s.testBattleStarting, view: s.view, modal: s.hallModal,
        battle: !!s.battle, btn: b ? { text: b.textContent, disabled: b.disabled } : null };
    })()`);
    check("06 返回配置出口清空启动态、按钮与撤退口径一致",
      E.starting === false && E.view === "hall" && E.modal === "testBattle" && !E.battle
      && E.btn?.text === "开始战斗" && E.btn.disabled === false, E);

    // 读档中断恢复：view=battleLoading + 残留启动态 → recoverInterruptedBattle
    const F = await page.evaluate(`(() => {
      const s = window.state;
      s.battle = null; s.view = "battleLoading"; s.testBattleStarting = true;
      s.loadingBattleName = "测试战斗";
      const modal = window.StoreUnlockRecovery.recoverInterruptedBattle(s);
      s.hallModal = modal; window.render();
      const b = document.querySelector("[data-start-test-battle]");
      return { modal, starting: s.testBattleStarting, view: s.view,
        btn: b ? { text: b.textContent, disabled: b.disabled } : null };
    })()`);
    check("07 读档中断恢复回测试配置、按钮不置灰",
      F.modal === "testBattle" && F.starting === false && F.view === "hall"
      && F.btn?.text === "开始战斗" && F.btn.disabled === false, F);

    const bad = errors.filter(e => !/favicon|404 \(Not Found\)|net::ERR_FILE_NOT_FOUND/.test(e));
    check("08 全链零 JS 错误", bad.length === 0, bad.slice(0, 5));
  } catch (e) {
    console.log("FATAL " + String(e.stack || e).slice(0, 700));
    fail += 1;
  } finally { await browser.close(); }
  console.log(`\n662 测试战斗撤退实机 ${pass} 通过 / ${fail} 失败`);
  if (fail) process.exit(1);
})();
