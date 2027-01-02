// 486 护栏 REVERT 注入表：纯内存字符串替换/对象改写，绝不改磁盘文件。
const expected = {
noStaleRef: ["A2"],
noJobs: ["B1"], noJobsNote: ["B2"],
noAgents486: ["C1"], noDiary486: ["C2"], noSettings486: ["C2"],
noHookTokens: ["D1"],
};
const injects = {
  noStaleRef: f => { f.injected = 'require("./probe-double-slash")'; },
  noJobs: f => { f.suite = f.suite.replace('"--jobs=1"', '"--jobs=0"'); },
  noJobsNote: f => { f.suite = f.suite.replace("时序 flake", "时序稳定"); },
  noAgents486: f => { f.agents = f.agents.replace(/\n- \*\*486 漏网清理、可删文件与测试再优化[\s\S]*$/, "\n"); },
  noDiary486: f => { f.diary = f.diary.replace("## §486 漏网清理、可删文件与测试再优化", "## §486X 漏网清理"); },
  noSettings486: f => { f.settings = f.settings.replace("## 486 leftover sweep, deletable files and test optimization (canonical)", "## 486 (draft)"); },
  noHookTokens: f => { f.hook = f.hook.replace("check-resources.js", "check-resources-x.js"); },
};
module.exports = injects;
module.exports.expected = expected;
