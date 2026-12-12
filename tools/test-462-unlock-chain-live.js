// 462【三新角色解锁流程 / 解锁事件按键】真实 publish + file:// 浏览器实机。
// 450 剧情→殿堂、453 派生资格→兑换、458 通关→剧情→真实 ServerCore 入队。
// 458 历史实机用 VM mock 掉 ServerCore，漏掉 local-core-events 裸 flags 崩溃；
// 本实机必须走真实点击 → 真实 ServerCore.call，零 JS 错误才算通过。
// 场景按 405 纪律拆到 test-462-unlock-chain-scenes*.js，主文件守 189 行红线。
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
  const st = window.state;
  return { modal: st.hallModal, adv: st.adv ? { ...st.adv } : null };
}, src);
const info = page => page.evaluate(() => {
  const st = window.state, ids = ["muzan", "fused_girl", "ivandi", "preshi", "roman"];
  return { modal: st.hallModal, view: st.view, essence: st.resources?.essence,
    flags: Object.fromEntries(Object.entries(st.flags || {}).filter(([k]) =>
      /muzan|fused|ivandi|preshi|roman/i.test(k))),
    chars: Object.fromEntries(ids.map(id => { const c = st.chars.find(x => x.id === id);
      return [id, c ? { locked: c.locked, hp: c.hp } : null]; })),
    log: (st.log || []).slice(0, 5), flash: st.codexFlashId };
});
const adv = page => page.evaluate(() => {
  const b = document.querySelector(".adv-event"), btn = b?.querySelector(".actions button");
  return { title: b?.querySelector("h2")?.textContent || "", total: window.state.adv?.total,
    progress: b?.querySelector(".adv-progress")?.textContent || "",
    speaker: b?.querySelector(".adv-name")?.textContent || "",
    end: btn ? { attr: [...btn.attributes].map(a => a.name).find(n => n.startsWith("data-")),
      text: btn.textContent.trim(), disabled: !!btn.disabled } : null,
    imgs: [...(b?.querySelectorAll(".vn-stage img") || [])].map(i => i.naturalWidth) };
});
const nursery = page => page.evaluate(() => {
  window.state.view = "nursery"; window.render?.();
  return [...document.querySelectorAll(".villa-page .card")].map(c => ({
    name: c.querySelector("b")?.textContent || "",
    hint: c.querySelector(".unlock-line")?.textContent || "",
    btn: (() => { const b = c.querySelector("[data-unlock]");
      return b ? { id: b.dataset.unlock, disabled: !!b.disabled } : null; })() }))
    .filter(x => /无零|合成少女|伊万迪/.test(x.name));
});

(async () => {
  const browser = await chromium.launch({ headless: true, args: ["--no-sandbox"] });
  try {
    const H = { hall, arm, info, adv, nursery, check, collect, browser };
    await require("./test-462-unlock-chain-scenes")(H);
    await require("./test-462-unlock-chain-ivandi-scenes")(H);
    check("Z 全程零 JS 错误（真实 ServerCore 结算链）", allErrors.length === 0, allErrors.slice(0, 3));
  } finally { await browser.close(); }
  console.log(`\n462 三新角色解锁链 / 解锁事件按键 真实实机  通过 ${pass} / ${pass + fail}`);
  if (fail) process.exit(1);
})().catch(e => { console.error("FATAL", e.stack); process.exit(1); });
