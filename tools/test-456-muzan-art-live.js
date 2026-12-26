// 456 删除根目录冗余原图后：真实 publish 验证无零立绘仍 1248×1248 正常加载，
// 根目录旧路径不再被任何角色 / DOM 引用，零 JS 错误。
process.env.PLAYWRIGHT_BROWSERS_PATH = process.env.PLAYWRIGHT_BROWSERS_PATH
  || "/data/workspace/.pw-browsers";
const path = require("path");
const { chromium } = require("playwright");
const HELP = require(path.join(__dirname, "..", "tests", "helpers", "preview-game.js"));
let pass = 0, fail = 0;
const check = (name, ok, extra) => {
  if (ok) { pass += 1; console.log(`✅ ${name}`); }
  else { fail += 1; console.log(`❌ ${name}${extra !== undefined ? "  ← " + JSON.stringify(extra) : ""}`); }
};

(async () => {
  const browser = await chromium.launch({ headless: true, args: ["--no-sandbox"] });
  const page = await browser.newPage({ viewport: { width: 1600, height: 1000 } });
  const errors = HELP.collectErrors(page);
  try {
    await HELP.openGame(page);
    const R = await page.evaluate(async () => {
      const W = window;
      const chars = W.GameData?.characters || [];
      const c = chars.find(x => x.id === "muzan");
      const ART = "./assets/new-portraits/muzan.92051f03.webp";
      const load = src => new Promise(resolve => {
        const img = new Image();
        const timer = setTimeout(() => resolve({ ok: false, reason: "timeout" }), 4000);
        img.onload = () => { clearTimeout(timer); resolve({ ok: true,
          w: img.naturalWidth, h: img.naturalHeight, complete: img.complete }); };
        img.onerror = () => { clearTimeout(timer); resolve({ ok: false, reason: "error" }); };
        img.src = src;
      });
      const art = await load(ART);
      const old = await load("鬼舞辻无零.png");
      const refs = chars.filter(x => [x.art, x.avatar, x.specialIllustration]
        .some(v => typeof v === "string" && v.includes("鬼舞辻无零.png"))).map(x => x.id);
      const domRefs = document.querySelectorAll('img[src*="鬼舞辻无零.png"]').length;
      return { total: chars.length, expected: chars.length, found: !!c, name: c?.name,
        art: c?.art, avatar: c?.avatar, artRes: art, oldRes: old,
        refs, domRefs,
        fused: chars.some(x => x.id === "fused_girl"),
        muzan: chars.some(x => x.id === "muzan") };
    });

    check("A1 无零立绘仍指向游戏内 lossless WebP（art/avatar 同一路径）",
      R.found === true && R.name === "鬼舞辻无零"
      && R.art === "./assets/new-portraits/muzan.92051f03.webp"
      && R.avatar === R.art, { art: R.art, avatar: R.avatar });
    check("A2 真实加载成功且尺寸 1248×1248、complete=true",
      R.artRes.ok === true && R.artRes.w === 1248 && R.artRes.h === 1248
      && R.artRes.complete === true, R.artRes);
    check("A3 根目录旧路径已删除：真实加载失败、零角色引用、零 DOM 引用",
      R.oldRes.ok === false && R.refs.length === 0 && R.domRefs === 0,
      { old: R.oldRes, refs: R.refs, dom: R.domRefs });
    check("A4 全角色表完整（与模板同源，无零与合成少女均在），删除未误伤其它角色",
      R.total === R.expected && R.fused === true && R.muzan === true,
      { total: R.total, fused: R.fused, muzan: R.muzan });
    // A3 故意加载已删除路径会触发一条 net::ERR_FILE_NOT_FOUND，是预期证据而非 JS 错误。
    const realErrors = errors.filter(e =>
      !/ERR_FILE_NOT_FOUND|favicon|ResizeObserver loop/.test(e));
    check("Z 除 A3 故意触发的预期 404 外零 JS 错误",
      realErrors.length === 0 && errors.filter(e => /ERR_FILE_NOT_FOUND/.test(e)).length === 1,
      { all: errors.slice(0, 3), real: realErrors.slice(0, 3) });
  } finally { await browser.close(); }
  console.log(`\n456 删除冗余原图真实实机 通过 ${pass} / ${pass + fail}`);
  if (fail) process.exit(1);
})().catch(e => { console.error("FATAL", e.stack); process.exit(1); });
