// 465 真实 publish + file:// 实机：登场台词 / 摸到的杀 / 全单体杀矩阵 / AI 被决斗。
process.env.PLAYWRIGHT_BROWSERS_PATH = process.env.PLAYWRIGHT_BROWSERS_PATH
  || "/data/workspace/.pw-browsers";
const path = require("path");
const { chromium } = require(require.resolve("playwright", {
  paths: ["/data/workspace/repo", "/data/workspace/lib/node_modules", "/data/workspace"] }));
const HELP = require("./../tests/helpers/preview-game.js");
const ROOT = path.resolve(__dirname, "..", "publish");
const SCENES = [require("./test-465-scenes-intro.js"),
  require("./test-465-scenes-duel.js"), require("./test-465-scenes-control.js")];
(async () => {
  const browser = await chromium.launch({ headless: true, args: ["--no-sandbox"] });
  const T = [];
  const check = (name, ok, detail) => T.push({ name, ok: !!ok, detail });
  const collect = errors => check("Z 全程零 JS 错误", errors.length === 0,
    errors.slice(0, 3));
  try {
    const page = await browser.newPage({ viewport: { width: 1600, height: 1000 } });
    const errors = HELP.collectErrors(page);
    await page.goto("file://" + path.join(ROOT, "index.html"));
    await page.locator("#view").waitFor({ state: "visible" });
    await page.locator("[data-start-game]").click();
    await HELP.dismissOpeningStory(page);
    await page.locator(".villa-hall").waitFor({ state: "visible" });
    await HELP.startRegressionBattle(page);
    for (const scene of SCENES) await scene({ page, check });
    collect(errors); await page.close();
  } finally { await browser.close(); }
  T.forEach(x => console.log(`${x.ok ? "✅" : "❌"} ${x.name}${x.ok ? ""
    : "  ← " + JSON.stringify(x.detail || {}).slice(0, 600)}`));
  const red = T.filter(x => !x.ok);
  console.log(`465 登场台词 / 摸到的杀 / 全单体杀 / AI 决斗 真实实机  通过 ${T.length - red.length} / ${T.length}`);
  process.exit(red.length ? 1 : 0);
})().catch(e => { console.error("FATAL", e.stack); process.exit(1); });
