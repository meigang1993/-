// 631 护栏 REVERT 注入表：纯内存字符串替换，绝不改磁盘文件（618 全局替换纪律）。
// 650 收拾时点快照：A7/A8 改动态口径后，4 组依赖旧字面锚点的注入同步重定，
// 全部改成对当前真实口径的有效破坏，21 组 REVERT 恢复精准。
const expected = {
  noCap30: ["A1", "A2", "A3"],
  noScale14: ["A1", "A2", "A4"],
  noExpTail: ["A1", "A2"],
  noExpDiff: ["A1"],
  noProgComment: ["A6"],
  noDesignParam: ["A5"],
  noDesignTodo: ["A5"],
  noWorldLocked: ["A5"],
  noG349: ["A6"],
  noI481: ["A6"],
  noStatsC6: ["A6"],
  noNotice631: ["A7", "A8"],
  noCatalog: ["A7"],
  noAudit: ["A7"],
  noVersion: ["A7"],
  noAgents: ["A7"],
  noDiary: ["A7"],
  noEnglish: ["A7"],
  noLive: ["A7"],
  noG628: ["A8"],
  noSplitHard: ["A8"],
};
const injects = {
  noCap30: f => { f.prog = f.prog.split("const maxLevel = 30;").join("const maxLevel = 25;"); },
  noScale14: f => { f.prog = f.prog.split("const growthScale = 1.4;").join("const growthScale = 1.3;"); },
  noExpTail: f => { f.prog = f.prog
    .split("    11820, 12800, 13820, 14880, 15980,\n").join(""); },
  noExpDiff: f => { f.prog = f.prog
    .split("26~30 级继续递推：+940 / +980 / +1020 / +1060 / +1100")
    .join("26~30 级经验另行设定"); },
  noProgComment: f => { f.prog = f.prog
    .split("631 魔国首都布兰迪克：魔王城设计稿参数落地（479 待办清单第 3 项）：")
    .join("等级上限调整："); },
  noDesignParam: f => { f.design = f.design
    .split("| 等级上限 | 提高至 30 级 |").join("| 等级上限 | 维持 25 级 |"); },
  noDesignTodo: f => { f.design = f.design
    .split("3. 30 级经验曲线、`growthScale` 与 6 倍经验倍率落地；")
    .join("3. 经验曲线另行设定；"); },
  noWorldLocked: f => { f.world = f.world.split("// 639 开放态").join("// 639 开放态 devLocked: true"); },
  noG349: f => { f.g349 = f.g349
    .split("const p21 = partyAt(26), p25 = partyAt(30);")
    .join("const p21 = partyAt(21), p25 = partyAt(25);"); },
  noI481: f => { f.i481 = f.i481
    .split('replace("const maxLevel = 30;", "const maxLevel = 25;")')
    .join('replace("const maxLevel = 25;", "const maxLevel = 30;")'); },
  noStatsC6: f => { f.stats = f.stats
    .split('"C6 罗曼满级插值').join('"C6 罗曼 25 级插值'); },
  noNotice631: f => { f.recent = f.recent.split("window.UpdateNoticeRecent = [{ title:").join("window.UpdateNoticeRecent = [{ headline:"); },
  noCatalog: f => { f.catalog = f.catalog
    .split('"check-631-level-cap-30.js",').join('"check-631X.js",'); },
  noAudit: f => { f.audit475 = f.audit475.replace(/C\.tests\.length === \d+/, "C.tests.length === 1"); },
  noVersion: f => { f.html = f.html.replace(/20260915-\d+/, "20260915-1"); },
  noAgents: f => { f.agents = f.agents.split("631 等级上限 30 级").join("631X 等级上限"); },
  noDiary: f => { f.diary = f.diary.split("## §631").join("## 631X"); },
  noEnglish: f => { f.english = f.english.split("631 canon").join("631X canon"); },
  noLive: f => { f.live = f.live.split('ck("C4').join('ckX("C4'); },
  noG628: f => { f.g628 = f.g628.split("628 四项复查护栏").join("628X 四项复查护栏"); },
  noSplitHard: f => { f.lineCount = f.lineCount.split("const HARD = 189;").join("const HARD = 199;"); },
};
module.exports = injects;
module.exports.expected = expected;
