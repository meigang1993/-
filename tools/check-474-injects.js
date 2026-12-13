// 474 REVERT 注入表：纯内存字符串替换，绝不改磁盘文件。
const expected = {
  noStatus: ["A1"], noIndex: ["A3"], noConvention: ["A4"],
  no471: ["B1"], no474Catalog: ["C1"],
};
const injects = {
  noStatus: f => { f.agents = f.agents.replace(
    "## 当前状态指针(只给指针不记流水) — 474 整理刷新于 2026-12-13",
    "## 当前状态指针(只给指针不记流水)"); },
  noIndex: f => { const a = f.agents.indexOf("## 编号索引（474 整理"),
    b = f.agents.indexOf("## 记忆文件维护约定");
    if (a >= 0 && b > a) f.agents = f.agents.slice(0, a) + f.agents.slice(b); },
  noConvention: f => { const a = f.agents.indexOf("## 记忆文件维护约定"),
    b = f.agents.indexOf("## 跨 AI 协作硬约束");
    if (a >= 0 && b > a) f.agents = f.agents.slice(0, a) + f.agents.slice(b); },
  no471: f => { f.agents = f.agents.replace(
    "- **471 三件制出包口径（2026-12-12",
    "- **471X 三件制出包口径（2026-12-12"); },
  no474Catalog: f => { f.catalog = f.catalog.replace(
    '"check-474-memory-index.js",', '"check-474-removed.js",'); },
};
module.exports = injects;
module.exports.expected = expected;
