// 485 护栏 REVERT 注入表：纯内存字符串替换，绝不改磁盘文件。
const expected = {
  noAgents485: ["A1", "A2"],
  noDiary485: ["A3"],
  noSettings485: ["A3"],
  noAllParallel: ["B1"],
  noHookParallel: ["B2"],
  noHookTokens: ["B3"],
  noReceiptNote: ["B4"],
  noCatalog: ["B5"],
};
const injects = {
  noAgents485: f => { f.agents = f.agents.replace(/\n- \*\*485 过期项清理与测试提速[\s\S]*$/, "\n"); },
  noDiary485: f => { f.diary = f.diary.replace("## §485 过期项清理与测试提速", "## §485X 过期项清理与测试提速"); },
  noSettings485: f => { f.settings = f.settings.replace("## 485 stale-item audit and parallel gate speedup (canonical)", "## 485 stale-item audit (draft)"); },
  noAllParallel: f => { f.all = f.all.replace("const { spawn, spawnSync }", "const { spawnSync }"); },
  noHookParallel: f => { f.hook = f.hook.replace("gate_cmds=(", "gate_cmds_serial=("); },
  noHookTokens: f => { f.hook = f.hook.replace("check-resources.js", "check-resources-x.js"); },
  noReceiptNote: f => { f.receipt = f.receipt.replace("## 485 补注：门禁并行化", "## 485 补注：门禁串行基线"); },
  noCatalog: f => { f.catalog = f.catalog.replace('"check-485-parallel-gates.js",', '"check-485-parallel-gates-x.js",'); },
};
module.exports = injects;
module.exports.expected = expected;
