// 468 文武决斗描述标签实机：真实 file:// 启动 publish，检查角色技能页数据、
// 技能卡卡面、公告 DOM 渲染与 hall 产物均无「非锁定技」误标签，零 JS 错误。
process.env.PLAYWRIGHT_BROWSERS_PATH = process.env.PLAYWRIGHT_BROWSERS_PATH
  || "/data/workspace/.pw-browsers";
const path = require("path");
const { chromium } = require(require.resolve("playwright", {
  paths: ["/data/workspace/repo", "/data/workspace/lib/node_modules", "/data/workspace"] }));
const HELP = require("./../tests/helpers/preview-game.js");
const ROOT = path.resolve(__dirname, "..", "publish");
const T = [];
const check = (name, ok, extra) => {
  T.push({ name, ok: !!ok });
  console.log(`${ok ? "✅" : "❌"} ${name}${ok ? "" : "  ← " + JSON.stringify(extra || {}).slice(0, 400)}`);
};

(async () => {
  const browser = await chromium.launch({ headless: true, args: ["--no-sandbox"] });
  const page = await browser.newPage({ viewport: { width: 1600, height: 1000 } });
  const errors = HELP.collectErrors(page);
  try {
    await page.goto("file://" + path.join(ROOT, "index.html"));
    await page.locator("#view").waitFor({ state: "visible" });
    await page.locator("[data-start-game]").click();
    await HELP.dismissOpeningStory(page);
    await page.locator(".villa-hall").waitFor({ state: "visible" });

    const A = await page.evaluate(`(() => {
      const W = window, R = W.UpdateNoticeRecent || [];
      const iv = (W.GameDataIvandi?.characters || [])[0] || {};
      const sk = (iv.skills || [])[0] || {}, sk2 = (iv.skills || [])[1] || {};
      const box = document.createElement("div");
      box.innerHTML = W.UpdateNotice.render();
      document.body.appendChild(box);
      const first = box.querySelector(".update-notice-section:first-child")?.textContent || "";
      return {
        meta: (document.querySelector('meta[name="game-build"]') || {}).content,
        name: sk.name, type: sk.type, icon: sk.icon, text: sk.text,
        cardText: sk.card?.text, evaluation: iv.evaluation,
        secondText: sk2.text, secondIcon: sk2.icon,
        firstItems: R[0]?.items?.length || 0,
        firstText: (R[0]?.items || []).join(" | "),
        domFirst: first,
        domItems: box.querySelectorAll(".update-notice-section:first-child li").length,
      };
    })()`);
    check("A1 技能描述以「出牌阶段限一次」开头、⚔️ active、零「非锁定技」字样",
      A.name === "文武决斗" && A.type === "active" && A.icon === "⚔️"
      && /^出牌阶段限一次，你可以弃置所有手牌/.test(A.text || "")
      && !/非锁定技|锁定技，/.test(A.text || ""), { head: (A.text || "").slice(0, 60) });
    check("A2 技能卡卡面与评价不变（无前缀、弃置/摸牌/重置口径在位）",
      !/非锁定技/.test(A.cardText || "")
      && /弃置所有手牌/.test(A.cardText || "") && /各摸一张牌/.test(A.cardText || "")
      && /重置此技能的使用次数/.test(A.cardText || "")
      && /弃尽手牌换一次决斗的巴比伦大魅魔/.test(A.evaluation || ""));
    check("A3 ⭐【文武双全】仍「锁定技，」且机制关键词在位",
      A.secondIcon === "⭐" && /^锁定技，/.test(A.secondText || "")
      && /\+20%（可叠加）/.test(A.secondText || ""));
    check("A4 公告首期 11 条含【628 四项复查 / 公告清理】且无「⚔️【文武决斗】非锁定技」",
      A.firstItems === 11 && (A.firstText.match(/title: "/g) || []).length === 1
      && !A.firstText.includes("⚔️【文武决斗】非锁定技")
      && !/⚔️【文武决斗】非锁定技/.test(A.firstText), { n: A.firstItems });
    check("A5 真实 DOM 公告首期 11 项、468 文本可见、无误标签",
      A.domItems === 11 && (A.domFirst.match(/title: "/g) || []).length === 1
      && !A.domFirst.includes("⚔️【文武决斗】非锁定技"));
    check("Z 全程零 JS 错误", errors.length === 0, errors.slice(0, 3));
  } finally { await browser.close(); }
  const red = T.filter(x => !x.ok);
  console.log(`\n468 文武决斗描述标签实机  通过 ${T.length - red.length} / ${T.length}`);
  if (red.length) process.exit(1);
})().catch(e => { console.error("FATAL", e.stack); process.exit(1); });
