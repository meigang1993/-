// 457【女大臣新立绘：拉取 / 替换 / 删除原图】静态护栏（400 K 组 / 456 同口径）。
// DELETE 2：根目录上传原图 + 游戏内旧 479×640 立绘都删；新 VP8L lossless WebP
// 像素逐字节等价接入，两处剧情事件引用改指新哈希文件名。
// REVERT=<组名> 只改内存文本，对应断言必须精准打红。
const fs = require("fs"), path = require("path"), crypto = require("crypto");
const { spawnSync } = require("node:child_process");
const ROOT = path.resolve(__dirname, "..");
const REVERT = String(process.env.REVERT || "").trim();
const OLD_PNG = "伊万迪.png";
const OLD_WEBP = "publish/assets/images/succubus-minister-portrait.5f2ba968.webp";
const NEW_WEBP = "publish/assets/images/succubus-minister-portrait.ab29aaa3.webp";
const REF_FILES = ["src/original/extra-unlock-event-views.js", "src/original/villa-family-events.js"];

const INJECT = {
  noManifest: { "tools/replaced-arts-457.json": [
    ['"伊万迪.png",', '"伊万迪X.png",']] },
  noOldPngSha: { "tools/replaced-arts-457.json": [
    ['9b5f130e57f28cf0a3790c6a8515f8376d80b336598e59ed817c97a1079d0348',
      '0000000000000000000000000000000000000000000000000000000000000000']] },
  noOldWebpBlob: { "tools/replaced-arts-457.json": [
    ['2b89213d6bb27aa7fe3cef7546601ffc354b5d51',
      '0000000000000000000000000000000000000000']] },
  noNewBlob: { "tools/replaced-arts-457.json": [
    ['21986a07eb1935fdc8bc18654d7f63c5e1ae457f',
      '0000000000000000000000000000000000000000']] },
  noPixelSha: { "tools/replaced-arts-457.json": [
    ['97be748659a05b275d89ca6810908d696a1cac6a9e3bf682744f594f111c5def',
      '0000000000000000000000000000000000000000000000000000000000000000']] },
  noRef1: { "src/original/extra-unlock-event-views.js": [
    ['succubus-minister-portrait.ab29aaa3.webp', OLD_WEBP.split("/").pop()]] },
  noRef2: { "src/original/villa-family-events.js": [
    ['succubus-minister-portrait.ab29aaa3.webp', OLD_WEBP.split("/").pop()]] },
  noNotice457: { "src/original/update-notice-recent.js": [
    ['【457 女大臣立绘替换】', '【457X 女大臣立绘替换】']] },
  noAgents457: { ".ohmyagent/AGENTS.md": [
    ['457 上传立绘「拉取 + 替换 + 删除原图」纪律', '457X 上传立绘纪律']] },
  noDiary457: { "docs/开发日记.md": [
    ['## 2026-12-10 · §457（女大臣新立绘', '## 2026-12-10 · 已移除（']] },
  noContract457: { "docs/original/game-settings.md": [
    ['457 minister portrait pull-and-replace (canonical)', '457X minister portrait']] },
  noBudget457: { "tools/check-asset-budget.js": [
    ['publishAssetsTotal: 50 * 1024 * 1024', 'publishAssetsTotal: 42 * 1024 * 1024']] },
  noCatalog: { "tools/qa-test-catalog.js": [
    ['  "check-457-minister-art.js",\n', '']] },
  noLiveCases: { "tools/test-457-minister-art-live.js": [
    ['check("A1 女大臣剧情立绘仍指向新 lossless WebP', 'check("A1X 女大臣剧情立绘仍指向']] },
};
const raw = p => fs.readFileSync(path.join(ROOT, p), "utf8");
function read(rel) {
  let s = raw(rel);
  const inject = INJECT[REVERT]?.[rel];
  if (inject) for (const [from, to] of inject) {
    if (!s.includes(from)) throw new Error(`REVERT ${REVERT} 锚点失效: ${rel} :: ${from.slice(0, 70)}`);
    s = s.replace(from, to);
  }
  return s;
}
const has = (p, t) => read(p).includes(t);
const sha = b => {
  const h = crypto.createHash("sha1");
  h.update(Buffer.from(`blob ${b.length}\0`)); h.update(b); return h.digest("hex");
};
const sha256 = b => crypto.createHash("sha256").update(b).digest("hex");
let pass = 0, total = 0;
const red = [];
function check(id, name, ok) {
  total += 1;
  if (ok) pass += 1;
  else { red.push(id); console.log(`❌ ${id} ${name}`); }
}

// A1 DELETE 2 + 清单字段精确（旧 PNG / 旧 WebP）
const M = (() => {
  try { return JSON.parse(read("tools/replaced-arts-457.json")); } catch (_) { return null; }
})();
check("A1", "两张旧文件均已删除；清单记旧 PNG / 旧 WebP 的 blob·SHA256·体积与 DELETE 2 名单",
  !fs.existsSync(path.join(ROOT, OLD_PNG))
  && !fs.existsSync(path.join(ROOT, OLD_WEBP))
  && !!M && M.version === "457"
  && JSON.stringify(M.deleted) === JSON.stringify([OLD_PNG, OLD_WEBP])
  && M.oldPng?.path === OLD_PNG && M.oldPng?.size === 2170777
  && M.oldPng?.sha256 === "9b5f130e57f28cf0a3790c6a8515f8376d80b336598e59ed817c97a1079d0348"
  && M.oldPng?.blob === "00c7447f4821fb2ca26d884a54a9fea3e002228a"
  && M.oldWebp?.path === OLD_WEBP && M.oldWebp?.size === 68382
  && M.oldWebp?.blob === "2b89213d6bb27aa7fe3cef7546601ffc354b5d51"
  && M.oldWebp?.sha256 === "e5ebbbd94e73314261909fe2391dda12342beccfc53ad0f7da611530a83022a6");

// A2 新 WebP 在位、VP8L、blob / SHA256 / 体积精确、像素 SHA 与清单一致
const nb = fs.existsSync(path.join(ROOT, NEW_WEBP))
  ? fs.readFileSync(path.join(ROOT, NEW_WEBP)) : Buffer.alloc(0);
const vp8l = nb.length > 20 && nb.subarray(0, 4).toString() === "RIFF"
  && nb.subarray(8, 12).toString() === "WEBP"
  && nb.subarray(12, 16).toString() === "VP8L";
const pixelProbe = spawnSync("python3", ["-c",
  "from PIL import Image;import hashlib,sys;" +
  "im=Image.open(sys.argv[1]).convert('RGBA');" +
  "print(im.size[0],im.size[1],hashlib.sha256(im.tobytes()).hexdigest())",
  path.join(ROOT, NEW_WEBP)], { encoding: "utf8" });
const px = pixelProbe.status === 0 ? pixelProbe.stdout.trim().split(" ") : [];
check("A2", "新 WebP 在位、VP8L 无损、1248×1248、blob/SHA256/体积精确、解码像素 SHA 与清单一致",
  nb.length === 1514030 && vp8l
  && sha(nb) === (M?.newWebp?.blob || "")
  && sha256(nb) === (M?.newWebp?.sha256 || "")
  && M?.newWebp?.path === NEW_WEBP && M?.newWebp?.short === "ab29aaa3"
  && M?.pixelSame === true && M?.size?.[0] === 1248 && M?.size?.[1] === 1248
  && px[0] === "1248" && px[1] === "1248" && px[2] === M?.pixelSha256
  && M?.pixelSha256 === M?.webpPixelSha256,
  { vp8l, px: px.slice(0, 3) });

// A3 两处引用改指新文件 + 全库源码/产物/资源清单零旧文件名残留
const scan = [];
for (const f of fs.readdirSync(path.join(ROOT, "src/original"))) {
  if (f.endsWith(".js")) scan.push("src/original/" + f);
}
for (const f of fs.readdirSync(path.join(ROOT, "publish/bundles"))) {
  if (f.endsWith(".js") || f.endsWith(".js.map")) scan.push("publish/bundles/" + f);
}
scan.push("publish/index.html", "publish/villa.css",
  "tools/check-resources.js", "tools/check-asset-budget.js",
  "tools/publish-bundles.json", "tools/replaced-arts-401.json");
const dirty = scan.filter(p => read(p).includes("5f2ba968") || read(p).includes(OLD_PNG));
check("A3", "两处剧情事件引用均指向新 WebP；全库源码 / publish 产物 / 资源清单零旧文件名残留",
  REF_FILES.every(f => read(f).includes("succubus-minister-portrait.ab29aaa3.webp"))
  && dirty.length === 0 && scan.length > 500, dirty.slice(0, 5));

// A4 公告内嵌追加、仍 150 行、无被删文件名
const notice = read("src/original/update-notice-recent.js");
check("A4", "公告首期 items 末尾内嵌【628 四项复查 / 公告清理】、仍 150 行、无被删文件名",
  notice.includes("【628 四项复查 / 公告清理】")
  && notice.includes("DELETE 2 白名单")
  && notice.split("\n").length === 6
  && !notice.includes("5f2ba968") && !notice.includes(OLD_PNG));

// A5 文档同步
check("A5", "AGENTS 457 纪律 / 开发日记 §457 / 英文契约 457 canonical / QA catalog 同步",
  has(".ohmyagent/AGENTS.md", "457 上传立绘「拉取 + 替换 + 删除原图」纪律")
  && has("docs/开发日记.md", "## 2026-12-10 · §457（女大臣新立绘")
  && has("docs/开发日记.md", "c807f0921a06caf0e17f9b20635b641f7caf4c13")
  && has("docs/original/game-settings.md", "457 minister portrait pull-and-replace (canonical)")
  && has("tools/replaced-arts-457.json", "DELETE 2"));

// A6 QA catalog + 专项实机登记与关键断言
check("A6", "护栏与实机登记 QA catalog，实机覆盖剧情立绘 / 新图加载 / 旧路径零引用",
  has("tools/qa-test-catalog.js", '"check-457-minister-art.js"')
  && has("tools/qa-test-catalog.js", '"test-457-minister-art-live.js"')
  && ["check(\"A1 女大臣剧情立绘仍指向新 lossless WebP",
    "check(\"A2 新立绘真实加载成功", "1248",
    "check(\"A3 旧立绘路径", "check(\"A4 其它剧情立绘",
    "check(\"Z 除 A3 故意触发的预期 404 外零 JS 错误"].every(t =>
    has("tools/test-457-minister-art-live.js", t)));

// A7 预算增量锁死：457/458 增量注释仍在（488 起删除 50 MiB 总预算断言），
// 且超额完全由这一张无损立绘造成
// （去掉它后 publish/assets 立刻回到原 42 MiB 预算内），不随 HEAD / 其它素材漂移。
function walk(dir) {
  let sum = 0;
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, e.name);
    sum += e.isDirectory() ? walk(full) : fs.statSync(full).size;
  }
  return sum;
}
const assetTotal = walk(path.join(ROOT, "publish/assets"));
const MiB = 1024 * 1024;
const budgetSrc = read("tools/check-asset-budget.js");
check("A7", "457/458 增量注释在位且 488 已删除总预算断言；去掉新立绘后总量回到 43 MiB 内（488 新增 4 张魔王城立绘），净增精确 1,445,648 B",
  budgetSrc.includes("488 用户指令「把资源预算50M测试断言删除」")
  && !budgetSrc.includes("if (total > limits.publishAssetsTotal)")
  && budgetSrc.includes("457 女大臣高清立绘")
  && budgetSrc.includes("458 新角色【伊万迪】")
  && assetTotal > 42 * MiB
  && (assetTotal - nb.length) < 43 * MiB
  && nb.length - (M?.oldWebp?.size || 0) === 1445648,
  { totalMiB: +(assetTotal / MiB).toFixed(2), othersMiB: +((assetTotal - nb.length) / MiB).toFixed(2) });

setImmediate(() => {
  console.log(`\nREVERT=${REVERT || "none"} RED=${JSON.stringify(red)}`);
  console.log(`RESULT ${pass}/${total}`);
  if (!REVERT) { if (red.length) process.exit(1); return; }
  const EXPECT = {
    noManifest: ["A1"], noOldPngSha: ["A1"], noOldWebpBlob: ["A1"],
    noNewBlob: ["A2"], noPixelSha: ["A2"],
    noRef1: ["A3"], noRef2: ["A3"],
    noNotice457: ["A4"], noAgents457: ["A5"], noDiary457: ["A5"],
    noContract457: ["A5"], noBudget457: ["A7"],
    noCatalog: ["A6"], noLiveCases: ["A6"],
  }[REVERT] || [];
  const same = JSON.stringify(red) === JSON.stringify(EXPECT);
  console.log(`EXPECTED=${JSON.stringify(EXPECT)} ${same ? "PRECISE_OK" : "PRECISE_FAIL"}`);
  if (!same) process.exit(1);
});
