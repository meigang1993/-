// 456【删除根目录无零冗余原图】静态护栏：删除资源算断言（400 K 组同口径）。
// 只删根目录 PNG；游戏内 VP8L lossless WebP 与无零角色立绘一字不动。
// REVERT=<组名> 只改内存文本，对应断言必须精准打红。
const fs = require("fs"), path = require("path"), crypto = require("crypto");
const ROOT = path.resolve(__dirname, "..");
const REVERT = String(process.env.REVERT || "").trim();
const PNG = "鬼舞辻无零.png";
const WEBP = "publish/assets/new-portraits/muzan.92051f03.webp";

const INJECT = {
  noManifest: { "tools/deleted-arts-456.json": [
    ['"path": "鬼舞辻无零.png"', '"path": "鬼舞辻无零X.png"']] },
  noKeptSha: { "tools/deleted-arts-456.json": [
    ['46c80f0afb2f992e475f265d364890cdca7479a9', '0000000000000000000000000000000000000000']] },
  noArtRef: { "src/original/data-muzan.js": [
    ['const ART = "./assets/new-portraits/muzan.92051f03.webp";',
      'const ART = "./assets/new-portraits/muzan-other.webp";']] },
  noCodeClean: { "src/original/data-muzan.js": [
    ['456 按用户补指令删除根目录冗余原图，本 WebP 是唯一保留副本。',
      '456 按用户补指令删除根目录冗余原图鬼舞辻无零.png，本 WebP 是唯一保留副本。']] },
  noNotice456: { "src/original/update-notice-recent.js": [
    ['【456 删除冗余原图】', '【456X 删除冗余原图】']] },
  noAgents456: { ".ohmyagent/AGENTS.md": [
    ['456 删除根目录冗余原图纪律', '456X 删除根目录纪律']] },
  noDiary456: { "docs/开发日记.md": [
    ['## 2026-12-10 · §456（删除根目录无零冗余原图', '## 2026-12-10 · 已移除（']] },
  noContract456: { "docs/original/game-settings.md": [
    ['456 deleted redundant root art (canonical)', '456X deleted root art']] },
  noCatalog: { "tools/qa-test-catalog.js": [
    ['  "check-456-deleted-art.js",\n', '']] },
  noLiveCases: { "tools/test-456-muzan-art-live.js": [
    ['check("A1 无零立绘仍指向游戏内 lossless WebP', 'check("A1X 无零立绘仍指向']] },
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
let pass = 0, total = 0;
const red = [];
function check(id, name, ok) {
  total += 1;
  if (ok) pass += 1;
  else { red.push(id); console.log(`❌ ${id} ${name}`); }
}

// A1 删除本身 + 数据化清单
const manifest = (() => {
  try { return JSON.parse(read("tools/deleted-arts-456.json")); } catch (_) { return null; }
})();
const d = manifest?.deleted?.[0] || null;
check("A1", "根目录冗余原图已删除，清单记旧路径 / 旧 blob / 旧体积 / png-to-webp-lossless 关系",
  !fs.existsSync(path.join(ROOT, PNG))
  && !!d && d.path === PNG
  && d.sha === "be0607d749c33e57fa640bee09d5157e42bbb7b6"
  && d.size === 342360 && d.relation === "png-to-webp-lossless"
  && d.kept === WEBP);

// A2 保留副本精确匹配且仍被引用
check("A2", "游戏内 VP8L WebP 在位、blob 精确匹配、data-muzan.js 的 art/avatar 仍引用",
  fs.existsSync(path.join(ROOT, WEBP))
  && sha(fs.readFileSync(path.join(ROOT, WEBP))) === (d?.keptSha || "")
  && (d?.keptSha || "") === "46c80f0afb2f992e475f265d364890cdca7479a9"
  && (d?.keptSize || 0) === 262972
  && has("src/original/data-muzan.js", 'const ART = "./assets/new-portraits/muzan.92051f03.webp";')
  && read("src/original/data-muzan.js").includes("art: ART, avatar: ART"));

// A3 源码 / 产物 / 资源清单零旧文件名残留（清单与 3 个历史回执文档豁免）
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
const dirty = scan.filter(p => read(p).includes(PNG));
check("A3", "全库源码 / publish 产物 / 资源清单零旧文件名残留",
  dirty.length === 0 && scan.length > 500, dirty.slice(0, 5));

// A4 公告内嵌追加、仍 150 行、历史日期区不动
const notice = read("src/original/update-notice-recent.js");
check("A4", "公告首期 items 末尾内嵌【628 四项复查 / 公告清理】、仍 150 行、无旧文件名",
  notice.includes("【628 四项复查 / 公告清理】")
  && notice.includes("删除动作走 DELETE 1 白名单")
  && notice.split("\n").length === 6
  && !notice.includes(PNG));

// A5 文档同步
check("A5", "AGENTS / 开发日记 §456 / 英文契约 456 canonical / 公告均同步",
  has(".ohmyagent/AGENTS.md", "456 删除根目录冗余原图纪律")
  && has(".ohmyagent/AGENTS.md", "tools/deleted-arts-456.json")
  && has("docs/开发日记.md", "## 2026-12-10 · §456（删除根目录无零冗余原图")
  && has("docs/开发日记.md", "tools/deleted-arts-456.json")
  && has("docs/original/game-settings.md", "456 deleted redundant root art (canonical)")
  && has("docs/original/game-settings.md", "sha:null"));

// A6 QA catalog + 专项实机登记与关键断言
check("A6", "护栏与实机登记 QA catalog，实机覆盖 WebP 加载 / 旧路径失效 / 零引用",
  has("tools/qa-test-catalog.js", '"check-456-deleted-art.js"')
  && has("tools/qa-test-catalog.js", '"test-456-muzan-art-live.js"')
  && ["check(\"A1 无零立绘仍指向游戏内 lossless WebP",
    "check(\"A2 真实加载成功", "1248", "check(\"A3 根目录旧路径",
    "check(\"Z 除 A3 故意触发的预期 404 外零 JS 错误"].every(t =>
    has("tools/test-456-muzan-art-live.js", t)));

setImmediate(() => {
  console.log(`\nREVERT=${REVERT || "none"} RED=${JSON.stringify(red)}`);
  console.log(`RESULT ${pass}/${total}`);
  if (!REVERT) { if (red.length) process.exit(1); return; }
  const EXPECT = {
    noManifest: ["A1"], noKeptSha: ["A2"],
    noArtRef: ["A2"], noCodeClean: ["A3"],
    noNotice456: ["A4"], noAgents456: ["A5"], noDiary456: ["A5"],
    noContract456: ["A5"], noCatalog: ["A6"], noLiveCases: ["A6"],
  }[REVERT] || [];
  const same = JSON.stringify(red) === JSON.stringify(EXPECT);
  console.log(`EXPECTED=${JSON.stringify(EXPECT)} ${same ? "PRECISE_OK" : "PRECISE_FAIL"}`);
  if (!same) process.exit(1);
});
