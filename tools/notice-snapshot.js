// 651 批量动态化：628/629/630/634/635 的「本轮公告内嵌 + 该轮计数/版本戳」
// 时点快照口径统一收敛到本模块，与 631 A7/A8 的动态一致性口径同源。
// 只吃护栏传进来的 f.* 字符串（REVERT 注入改的也是 f.*），实测计数从磁盘取，
// 因此注入仍可精准打红，而轮次推进本身不再造成漂移。
const fs = require("fs"), path = require("path");
const ROOT = path.resolve(__dirname, "..");

module.exports = function noticeSnapshot(f) {
  const catalogTests = require("./qa-test-catalog.js").tests.length;
  const liveCount = fs.readdirSync(path.join(ROOT, "tools"))
    .filter(name => name.startsWith("test-") && name.endsWith(".js")).length;
  const htmlVer = (f.html.match(/20260915-(\d+)/) || [])[1] || "";
  const pkgVer = (f.pkg.match(/"version": "26\.0915\.(\d+)"/) || [])[1] || "";
  return {
    catalogTests, liveCount,
    // 693 起 475 C1 改为与 catalog / 磁盘 tools 动态同源，不再写死时点数字；
    // 锚点同步为 475 里的动态表达式，五个护栏的 snap 判据恢复轮次无关。
    auditTests: "C.tests.length === groupFiles.size",
    auditLives: 'lives.length === C.tests.filter(t => t.file.startsWith("test-")).length + standaloneNames.length',
    htmlVer, pkgVer,
    // 版本戳由 index.html 与 electron-entry/package.json 互校，不写死某一轮
    verOK: !!htmlVer && htmlVer === pkgVer,
  };
};

function has(s, x) { return !!s && s.includes(x); }
