// 475 REVERT 注入表：纯内存字符串替换，绝不改磁盘文件。
const expected = {
noErrata: ["A1", "B1"], noConvention: ["A2"],
no475Diary: ["B1"], no475English: ["B2"], no475Catalog: ["B2", "C1", "C3"],
noStatus: ["A3"], noStandalone: ["C1"],
};
const injects = {
  noErrata: f => { f.agents = f.agents.replace("474 护栏 **9/9**", "474 护栏 12/12");
    f.agents = f.agents.replace("57 个含 AGENTS 断言的历史护栏中 **47 绿 / 10 个 472 前既有假红**",
      "56 个含 AGENTS 断言的历史护栏全绿");
    f.diary = f.diary.replace("474 护栏 **9/9**", "474 护栏 12/12")
      .replace("〔475 勘误:原写 12/12 与「56 个全绿」,已按实测校正〕", ""); },
  noConvention: f => { f.agents = f.agents.replace("- **勘误例外**", "- **勘误例外X**")
    .replace("57 个 `tools/check-*.js` 护栏的静态契约锚点", "56 个 `tools/check-*.js` 护栏的静态契约锚点"); },
  no475Diary: f => { f.diary = f.diary.replace("## §475 测试与记忆覆盖复查", "## §475X 测试与记忆覆盖复查"); },
  no475English: f => { f.settings = f.settings.replace(
    "475 test/memory coverage audit (canonical)", "475X test/memory coverage audit"); },
  no475Catalog: f => { f.catalog = f.catalog.replace(
    '"check-475-memory-test-audit.js",', '"check-475-removed.js",'); },
  noStatus: f => { f.agents = f.agents.replace(
    "## 当前状态指针(只给指针不记流水) — 474 整理刷新于 2026-12-13",
    "## 当前状态指针(只给指针不记流水)"); },
  noStandalone: f => { f.catalog = f.catalog.replace(
    /const standalone = Object\.freeze\(\[[\s\S]*?\]\);/,
    "const standalone = Object.freeze([]);"); },
};
module.exports = injects;
module.exports.expected = expected;
