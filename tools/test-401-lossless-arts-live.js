// 401 实机：8 张 lossless WebP 在真实浏览器里能否正常解码 / 显示（素材损坏核查）
process.env.PLAYWRIGHT_BROWSERS_PATH = process.env.PLAYWRIGHT_BROWSERS_PATH
  || "/data/workspace/.pw-browsers";
const fs = require("fs");
const path = require("path");
const { chromium } = require("playwright");
const { startRegressionBattle } = require(
  path.join(__dirname, "..", "tests", "helpers", "preview-game.js"));

const manifest = JSON.parse(fs.readFileSync(
  path.join(__dirname, "replaced-arts-401.json"), "utf8"));
let pass = 0, fail = 0;
const check = (name, ok, extra) => {
  if (ok) { pass += 1; console.log(`✅ ${name}`); }
  else { fail += 1; console.log(`❌ ${name}${extra !== undefined ? "  ← " + JSON.stringify(extra) : ""}`); }
};

(async () => {
  const browser = await chromium.launch({ headless: true, args: ["--no-sandbox"] });
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  const errors = [];
  page.on("pageerror", e => errors.push(String(e)));
  try {
    await startRegressionBattle(page);
    const r = await page.evaluate(async list => {
      const out = [];
      for (const e of list) {
        const url = e.new.replace(/^publish\//, "");
        const img = new Image();
        const loaded = await new Promise(res => {
          img.onload = () => res(true);
          img.onerror = () => res(false);
          img.src = url;
        });
        // file:// 下 canvas 会被视为跨源污染，getImageData 抛 SecurityError，
        // 与图片损坏无关；改用浏览器原生 img.decode() 验证完整解码。
        let decoded = false;
        if (loaded) {
          try { await img.decode(); decoded = true; } catch (_) { decoded = false; }
        }
        out.push({ file: e.new, loaded, decoded,
          w: img.naturalWidth, h: img.naturalHeight, expect: e.size });
      }
      // 敌人数据表 8 处 art 引用是否都指向新 WebP
      const enemies = (window.GameData?.enemies || {});
      const all = Object.values(enemies).flat();
      const arts = all.map(x => x.art || "").filter(Boolean);
      return { imgs: out, artRefs: arts.filter(a => a.includes("tenri-enemies/")),
        newNames: list.map(e => e.new.split("/").pop()) };
    }, manifest.entries);
    console.log("BROWSER_DECODE =", JSON.stringify(r.imgs.map(x => ({
      f: x.file.split("/").pop(), ok: x.loaded, decoded: x.decoded,
      wh: `${x.w}x${x.h}` }))));
    check("401 8 张 lossless WebP 在真实浏览器全部加载成功（无 404 / 解码失败）",
      r.imgs.length === 8 && r.imgs.every(x => x.loaded),
      r.imgs.filter(x => !x.loaded));
    check("401 8 张解码尺寸与清单一致（1024×1024 / 1248×1248 两组）",
      r.imgs.every(x => x.w === x.expect[0] && x.h === x.expect[1]),
      r.imgs.map(x => ({ f: x.file.split("/").pop(), w: x.w, h: x.h, expect: x.expect })));
    check("401 8 张都能被浏览器原生 img.decode() 完整解码（非仅 HTTP 200）",
      r.imgs.every(x => x.decoded && x.w > 0 && x.h > 0),
      r.imgs.filter(x => !x.decoded));
    check("401 敌人数据表 8 处立绘引用全部指向新 WebP 名（零旧 PNG 引用）",
      r.artRefs.length === 8
      && r.artRefs.every(a => r.newNames.some(n => a.endsWith(n)))
      && r.artRefs.every(a => a.endsWith(".webp") && !a.endsWith(".png")),
      r.artRefs);
    check("401 全程零 JS 错误", errors.length === 0, errors.slice(0, 3));
  } finally { await browser.close(); }
  console.log(`\n401 · lossless WebP 浏览器解码专项  通过 ${pass} / ${pass + fail}`);
  if (fail) process.exit(1);
})().catch(e => { console.error("FATAL", e.stack); process.exit(1); });
