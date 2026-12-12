// 464 真实 publish + file:// 浏览器实机：无零 X / 先摸再拼 / 决斗牌 / 指向线。
process.env.PLAYWRIGHT_BROWSERS_PATH = process.env.PLAYWRIGHT_BROWSERS_PATH
  || "/data/workspace/.pw-browsers";
const path = require("path");
const { chromium } = require(require.resolve("playwright", {
  paths: ["/data/workspace/repo", "/data/workspace/lib/node_modules", "/data/workspace"] }));
const HELP = require("./../tests/helpers/preview-game.js");
const ROOT = path.resolve(__dirname, "..", "publish");
const SCENES = [require("./test-464-scenes-lines.js"),
  require("./test-464-scenes-duel.js")];

(async () => {
  const browser = await chromium.launch({ headless: true, args: ["--no-sandbox"] });
  const T = [];
  const check = (name, ok, detail) => T.push({ name, ok: !!ok, detail });
  const collect = errors => check("Z 全程零 JS 错误", errors.length === 0,
    errors.slice(0, 3));
  const hall = async () => {
    const page = await browser.newPage({ viewport: { width: 1600, height: 1000 } });
    const errors = HELP.collectErrors(page);
    await page.goto("file://" + path.join(ROOT, "index.html"));
    await page.locator("#view").waitFor({ state: "visible" });
    await page.locator("[data-start-game]").click();
    await HELP.dismissOpeningStory(page);
    await page.locator(".villa-hall").waitFor({ state: "visible" });
    return { page, errors };
  };
  try {
    // ── A. 无零 X 解锁（真实 ServerCore 结算链） ──
    {
      const { page, errors } = await hall();
      await page.evaluate(() => {
        const st = window.state;
        st.view = "hall"; st.hallModal = null; st.battle = null; st.explore = null;
        st.defeatedElites = ["tenri_merged_ghouls"];
        st.flags = st.flags || {};
        delete st.flags.muzanGhoulUnlockSeen; delete st.flags.muzanGhoulUnlocked;
        st.chars.find(c => c.id === "muzan").locked = true;
        window.render?.();
      });
      const before = await page.evaluate(() => window.state.hallModal);
      await page.locator(".villa-modal [data-close-modal]").click();
      await page.waitForTimeout(500);
      const after = await page.evaluate(() => ({ modal: window.state.hallModal,
        seen: window.state.flags?.muzanGhoulUnlockSeen,
        unlocked: window.state.flags?.muzanGhoulUnlocked,
        log: (window.state.log || []).slice(0, 4) }));
      check("A1 450 点 X 等价完成：写双 flag、关弹窗、开放 120+110 两条兑换",
        before === "muzanGhoulUnlock" && after.modal === null
        && after.seen === true && after.unlocked === true
        && (after.log || []).some(x => x.includes("鬼舞辻无零已在孕育殿堂开放兑换"))
        && (after.log || []).some(x => x.includes("合成少女已在孕育殿堂自动开放兑换")),
        { before, after });
      collect(errors); await page.close();
    }
    // ── B/C/D 战斗场景 ──
    {
      const { page, errors } = await hall();
      await HELP.startRegressionBattle(page);
      for (const scene of SCENES) await scene({ page, check, HELP });
      collect(errors); await page.close();
    }
  } finally { await browser.close(); }
  T.forEach(x => console.log(`${x.ok ? "✅" : "❌"} ${x.name}${x.ok ? ""
    : "  ← " + JSON.stringify(x.detail || {}).slice(0, 500)}`));
  const red = T.filter(x => !x.ok);
  console.log(`464 无零 X / 先摸再拼 / 决斗牌 / 指向线 真实实机  通过 ${T.length - red.length} / ${T.length}`);
  process.exit(red.length ? 1 : 0);
})().catch(e => { console.error("FATAL", e.stack); process.exit(1); });
