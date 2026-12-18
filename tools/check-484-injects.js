// 484 风险记忆护栏 REVERT 注入表：纯内存字符串替换，绝不改磁盘文件。
const expected = {
  noAgentsRisk: ["A1", "A2"],
  noDiaryRisk: ["A3"],
  noSettingsRisk: ["A4"],
  noScriptNote: ["B1"],
  noReceiptNote: ["B2"],
  noHookUntouched: ["B3"],
  noCatalog: ["B4"],
  noAuditSync: ["B5"],
};
const injects = {
  noAgentsRisk: f => { f.agents = f.agents.replace("- **484 本地提交性能优化风险记忆", "- **484X 本地提交性能优化风险记忆")
    .replace(/484 本地提交性能优化风险记忆[\s\S]*$/, ""); },
  noDiaryRisk: f => { f.diary = f.diary.replace("## §484 本地提交性能优化风险记忆", "## §484X 本地提交性能优化风险记忆"); },
  noSettingsRisk: f => { f.settings = f.settings.replace("## 484 git commit performance optimization and risk (canonical)", "## 484 git commit performance (draft)"); },
  noScriptNote: f => { f.script = f.script.replace(/# 已知风险[\s\S]*?提交与长验证链拆开跑。\n/, ""); },
  noReceiptNote: f => { f.receipt = f.receipt.replace("用户 2026-12-14 明确要求「记住风险」", "用户 2026-12-14 风险提示"); },
  noHookUntouched: f => { f.hook = f.hook.replace("git diff --quiet --", "git diff --cached --quiet --"); },
  noCatalog: f => { f.catalog = f.catalog.replace('"check-484-git-perf-risk.js",', '"check-484-git-perf-risk-x.js",'); },
  noAuditSync: f => { f.audit = f.audit.replace("C.tests.length === 820", "C.tests.length === 763"); },
};
module.exports = injects;
module.exports.expected = expected;
