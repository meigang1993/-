// 671 真实 publish 实机：魔王城 12 张掉落牌卡图在浏览器里真实解析、4 张新图真实加载，
// 不读源码猜口径。沿用 669/670 实机装配。
process.env.PLAYWRIGHT_BROWSERS_PATH = process.env.PLAYWRIGHT_BROWSERS_PATH
  || "/data/workspace/.pw-browsers";
const path = require("path");
const fs = require("fs");
const crypto = require("crypto");
const { chromium } = require("playwright");
const HELP = require(path.join(__dirname, "..", "tests", "helpers", "preview-game.js"));
const ROOT = path.resolve(__dirname, "..");
const CARDS = path.join(ROOT, "publish/assets/generated/cards");
const NAMES = ["淫斗", "淫肉派对", "速杀", "整理箱", "暗杀", "冰哈酒", "风杀", "花妖秘药",
  "人鱼肉", "人鱼圣水", "远古记忆", "狂野杀"];
const NEW4 = ["card-art-ancient-memory.91810cd8.webp", "card-art-wild-slash.07661112.webp",
  "card-art-mermaid-flesh.2113c3c6.webp", "card-art-mermaid-holy-water.eee653ec.webp"];
let pass = 0, fail = 0;
const check = (name, ok, extra) => {
  if (ok) { pass += 1; console.log(`OK ${name}`); }
  else { fail += 1; console.log(`FAIL ${name}${extra !== undefined ? " ← " + JSON.stringify(extra).slice(0, 500) : ""}`); }
};

(async () => {
  const browser = await chromium.launch({ headless: true, args: ["--no-sandbox"] });
  const page = await browser.newPage({ viewport: { width: 1600, height: 1000 } });
  const errors = HELP.collectErrors(page);
  try {
    await page.goto("file://" + path.join(ROOT, "publish/index.html"));
    await page.locator("#view").waitFor({ state: "visible" });
    await page.evaluate(() => Promise.all([
      window.GameBundles.load("battle"), window.GameBundles.load("hall"),
    ]));
    const R = await page.evaluate(names => {
      const C = window.CardArt;
      return { ready: typeof C?.url === "function",
        urls: Object.fromEntries(names.map(n => [n, C.url(n)])),
        falls: Object.fromEntries(names.map(n => [n, C.fallbackUrl(n)])),
        html: typeof window.UICommonCardArt === "function"
          ? (() => { const M = window.UICommonCardArt({ esc: s => String(s).replace(/"/g, "&quot;") });
              return names.map(n => M.html({ name: n, type: "tactic" })); })() : [] };
    }, NAMES);
    check("S1 包内 CardArt 装配、12 张掉落牌各指向专属 card-art 且互不重复",
      R.ready && NAMES.every(n => /card-art-.*\.webp/.test(R.urls[n]))
      && new Set(Object.values(R.urls)).size === 12, R.urls);
    check("S2 12 张专属图与各自类型 fallbackUrl 均不同",
      NAMES.every(n => R.urls[n] !== R.falls[n]), R.falls);
    check("S3 4 张 671 新图精确落位（远古记忆/狂野杀/人鱼肉/人鱼圣水）",
      R.urls["远古记忆"].includes("card-art-ancient-memory.91810cd8.webp")
      && R.urls["狂野杀"].includes("card-art-wild-slash.07661112.webp")
      && R.urls["人鱼肉"].includes("card-art-mermaid-flesh.2113c3c6.webp")
      && R.urls["人鱼圣水"].includes("card-art-mermaid-holy-water.eee653ec.webp"));
    check("S4 卡牌 DOM 渲染仍带 <img> 且指向专属图（非技能牌空串口径）",
      R.html.length === 12 && R.html.every(h => /<img/.test(h))
      && R.html.every(h => /card-art-.*\.webp/.test(h)), R.html.slice(0, 2));

    // 真实 <img> 解码 4 张新图，验 384×384 与零破图。
    const loaded = await page.evaluate(files =>
      Promise.all(files.map(f => new Promise(res => {
        const im = new Image();
        im.onload = () => res({ f, w: im.naturalWidth, h: im.naturalHeight, ok: true });
        im.onerror = () => res({ f, w: 0, h: 0, ok: false });
        im.src = "./assets/generated/cards/" + f;
      }))), NEW4);
    check("S5 4 张新图真实浏览器解码成功且均为 384×384",
      loaded.length === 4 && loaded.every(x => x.ok && x.w === 384 && x.h === 384), loaded);
    check("S6 4 张新图文件名内嵌 SHA8 与内容自洽",
      NEW4.every(f => crypto.createHash("sha256")
        .update(fs.readFileSync(path.join(CARDS, f))).digest("hex").slice(0, 8)
        === f.match(/\.([a-f0-9]{8})\.webp$/)[1]));
    check("S7 旧兜底图仍完整（蓄力/普攻杀/愈魔瓶），其它卡不受影响",
      ["card-art-charge.bfb8fcb9.webp", "card-art-basic-slash.9b6ab50a.webp",
        "card-art-healing-mana-bottle.218ba846.webp"].every(f => fs.existsSync(path.join(CARDS, f)))
      && fs.readdirSync(CARDS).filter(f => /^card-art-.*\.webp$/.test(f)).length === 80);
    const bad = errors.filter(e => !/favicon|404 \(Not Found\)|net::ERR_FILE_NOT_FOUND/.test(e));
    check("S8 包内真实链零 JS 错误、4 张新图无资源失败", bad.length === 0
      && !errors.some(e => NEW4.some(f => e.includes(f))), bad.slice(0, 5));
  } catch (e) {
    console.log("FATAL " + String(e.stack || e).slice(0, 600));
    fail += 1;
  } finally { await browser.close(); }
  console.log(`\n671 魔王城卡图实机 ${pass} 通过 / ${fail} 失败`);
  if (fail) process.exit(1);
})();
