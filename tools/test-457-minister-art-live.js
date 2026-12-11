// 457 女大臣新立绘替换后：真实 publish 浏览器验证新图加载 / 旧路径零引用，
// 并用 Node vm 真实执行 villa-family-events.js 的 gerlotUnlock 验证剧情立绘指向新文件、
// 其它剧情立绘未误伤、零 JS 错误。
process.env.PLAYWRIGHT_BROWSERS_PATH = process.env.PLAYWRIGHT_BROWSERS_PATH
  || "/data/workspace/.pw-browsers";
const path = require("path"), fs = require("fs"), vm = require("vm");
const { chromium } = require("playwright");
const HELP = require(path.join(__dirname, "..", "tests", "helpers", "preview-game.js"));
const ROOT = path.resolve(__dirname, "..");
const NEW = "./assets/images/succubus-minister-portrait.ab29aaa3.webp";
const OLD = "./assets/images/succubus-minister-portrait.5f2ba968.webp";
const BUNDLE = fs.readFileSync(path.join(ROOT, "publish/bundles/hall.min.js"), "utf8");
let pass = 0, fail = 0;
const check = (name, ok, extra) => {
  if (ok) { pass += 1; console.log(`✅ ${name}`); }
  else { fail += 1; console.log(`❌ ${name}${extra !== undefined ? "  ← " + JSON.stringify(extra) : ""}`); }
};

// 真实执行剧情事件源码：mock 渲染层，拿到渲染配置的 cast（含女大臣立绘）。
function storyCast() {
  const sandbox = {
    window: {
      VillaEventRenderer: {
        besta: { name: "贝丝妲", art: "./assets/generated/besta-villa-new.3cf7a4f0.webp" },
        render: cfg => JSON.stringify(cfg),
      },
    },
  };
  vm.runInNewContext(
    fs.readFileSync(path.join(ROOT, "src/original/villa-family-events.js"), "utf8"),
    sandbox);
  return JSON.parse(sandbox.window.VillaFamilyEvents.gerlotUnlock({ chars: [] }));
}

(async () => {
  const browser = await chromium.launch({ headless: true, args: ["--no-sandbox"] });
  const page = await browser.newPage({ viewport: { width: 1600, height: 1000 } });
  const errors = HELP.collectErrors(page);
  try {
    await HELP.openGame(page);
    const R = await page.evaluate(async ({ NEW, OLD, BUNDLE }) => {
      const load = src => new Promise(resolve => {
        const img = new Image();
        const timer = setTimeout(() => resolve({ ok: false, reason: "timeout" }), 4000);
        img.onload = () => { clearTimeout(timer); resolve({ ok: true,
          w: img.naturalWidth, h: img.naturalHeight, complete: img.complete }); };
        img.onerror = () => { clearTimeout(timer); resolve({ ok: false, reason: "error" }); };
        img.src = src;
      });
      const artRes = await load(NEW);
      const oldRes = await load(OLD);
      const domOld = document.querySelectorAll(
        'img[src*="5f2ba968"], img[src*="伊万迪.png"]').length;
      return {
        artRes, oldRes, domOld,
        bundleHasNew: BUNDLE.includes("succubus-minister-portrait.ab29aaa3.webp"),
        bundleHasOld: BUNDLE.includes("5f2ba968"),
        bundleHasMinister: BUNDLE.includes("魅魔女大臣"),
        bundleHasPreshi: BUNDLE.includes("preshi-portrait.97741e33.webp"),
        chars: (window.GameData?.characters || []).length,
      };
    }, { NEW, OLD, BUNDLE });

    const cast = storyCast();
    const minister = cast.cast?.find(c => c.name === "魅魔女大臣");
    const preshi = cast.cast?.find(c => c.name === "普雷希");

    check("A1 女大臣剧情立绘仍指向新 lossless WebP（真实 gerlotUnlock 执行 + bundle 同源）",
      minister?.art === NEW
      && R.bundleHasNew === true && R.bundleHasOld === false
      && R.bundleHasMinister === true,
      { art: minister?.art, bundleNew: R.bundleHasNew, bundleOld: R.bundleHasOld });
    check("A2 新立绘真实加载成功且尺寸 1248×1248、complete=true",
      R.artRes.ok === true && R.artRes.w === 1248 && R.artRes.h === 1248
      && R.artRes.complete === true, R.artRes);
    check("A3 旧立绘路径已删除：真实加载失败、零 DOM 引用",
      R.oldRes.ok === false && R.domOld === 0,
      { old: R.oldRes, dom: R.domOld });
    check("A4 其它剧情立绘未误伤（普雷希专用立绘仍在渲染结果里）",
      preshi?.art === "./assets/images/preshi-portrait.97741e33.webp"
      && R.bundleHasPreshi === true && R.chars === 38,
      { preshi: preshi?.art, bundlePreshi: R.bundleHasPreshi, chars: R.chars });
    // A3 故意加载已删除路径会触发一条 net::ERR_FILE_NOT_FOUND，是预期证据而非 JS 错误。
    const realErrors = errors.filter(e =>
      !/ERR_FILE_NOT_FOUND|favicon|ResizeObserver loop/.test(e));
    check("Z 除 A3 故意触发的预期 404 外零 JS 错误",
      realErrors.length === 0
      && errors.filter(e => /ERR_FILE_NOT_FOUND/.test(e)).length === 1,
      { all: errors.slice(0, 3), real: realErrors.slice(0, 3) });
  } finally { await browser.close(); }
  console.log(`\n457 女大臣立绘替换真实实机 通过 ${pass} / ${pass + fail}`);
  if (fail) process.exit(1);
})().catch(e => { console.error("FATAL", e.stack); process.exit(1); });
