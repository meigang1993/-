// 463【罗曼 X 解锁 / 尸鬼术血墙全杀牌 / 文武决斗弃牌重做】真实 publish + file:// 浏览器实机。
// 按 405 纪律拆场景模块守 189 行红线；全部走真实点击 / 真实 useCard，零 JS 错误才算过。
process.env.PLAYWRIGHT_BROWSERS_PATH = process.env.PLAYWRIGHT_BROWSERS_PATH
  || "/data/workspace/.pw-browsers";
const path = require("path");
const { chromium } = require(require.resolve("playwright", {
  paths: ["/data/workspace/repo", "/data/workspace/lib/node_modules", "/data/workspace"] }));
const HELP = require("/data/workspace/repo/tests/helpers/preview-game.js");
const ROOT = "/data/workspace/repo/publish";
let pass = 0, fail = 0, allErrors = [];
const check = (n, ok, x) => { ok ? pass++ : fail++;
  console.log(`${ok ? "✅" : "❌"} ${n}${ok || x === undefined ? "" : "  ← " + JSON.stringify(x)}`); };
const collect = e => { allErrors = allErrors.concat(e); };

async function hall(browser) {
  const page = await browser.newPage({ viewport: { width: 1600, height: 1000 } });
  const errors = HELP.collectErrors(page);
  await page.goto("file://" + path.join(ROOT, "index.html"));
  await page.locator("#view").waitFor({ state: "visible" });
  await page.locator("[data-start-game]").click();
  await HELP.dismissOpeningStory(page);
  await page.locator(".villa-hall").waitFor({ state: "visible" });
  return { page, errors };
}
const arm = (page, src) => page.evaluate(s => {
  new Function("state", "W", s)(window.state, window);
  window.render?.();
  return { modal: window.state.hallModal, adv: window.state.adv ? { ...window.state.adv } : null };
}, src);
const info = page => page.evaluate(() => {
  const st = window.state, ids = ["roman", "muzan", "ivandi"];
  return { modal: st.hallModal, view: st.view,
    flags: Object.fromEntries(Object.entries(st.flags || {}).filter(([k]) =>
      /roman|muzan|ivandi/i.test(k))),
    chars: Object.fromEntries(ids.map(id => { const c = (st.chars || []).find(x => x.id === id);
      return [id, c ? { locked: c.locked } : null]; })),
    log: (st.log || []).slice(0, 4), flash: st.codexFlashId };
});
const nursery = page => page.evaluate(() => {
  window.state.view = "nursery"; window.render?.();
  return [...document.querySelectorAll(".villa-page .card")].map(c => ({
    name: c.querySelector("b")?.textContent || "",
    btn: (() => { const b = c.querySelector("[data-unlock]");
      return b ? { id: b.dataset.unlock, disabled: !!b.disabled } : null; })() }))
    .filter(x => /罗曼|无零/.test(x.name));
});

(async () => {
  const browser = await chromium.launch({ headless: true, args: ["--no-sandbox"] });
  try {
    const H = { hall, arm, info, nursery, check, collect, browser };
    await require("./test-463-scenes-roman")(H);
    await require("./test-463-scenes-wall")(H);
    await require("./test-463-scenes-duel")(H);
    check("Z 全程零 JS 错误", allErrors.length === 0, allErrors.slice(0, 3));
  } finally { await browser.close(); }
  console.log(`\n463 罗曼 X / 血墙全杀牌 / 文武决斗弃牌 真实实机  通过 ${pass} / ${pass + fail}`);
  if (fail) process.exit(1);
})().catch(e => { console.error("FATAL", e.stack); process.exit(1); });
