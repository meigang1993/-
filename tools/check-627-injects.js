// 627 护栏 REVERT 注入表：纯内存字符串替换，绝不改磁盘文件（618 全局替换纪律）。
const expected = {
  noRuleModule: ["A1", "A5"], noSpeedInRule: ["A1", "A5"], noDamageWiring: ["A1"],
  noUIHandRule: ["A1", "A5"], noUIPromptRule: ["A1"],
  noManifest: ["A2"], noSplitHard: ["A2"], noSplitDiscipline: ["A2"],
  noLive: ["A3"],
  noNotice: ["A4"], noCatalog: ["A4"], noAudit: ["A4"],
  noVersion: ["A4"], noAgents: ["A4"], noDiary: ["A4"], noEnglish: ["A4"],
  no625Guard: ["A6"], no626Guard: ["A6"],
};
const injects = {
  noRuleModule: f => { f.rule = f.rule
    .split("window.BattleResponseRule = card =>").join("window.BattleResponseRuleX = card =>"); },
  noSpeedInRule: f => { f.rule = f.rule
    .split("card?.speedNoResponse ? { singleKill: false }\n  : ").join(""); },
  noDamageWiring: f => { f.damage = f.damage
    .split("const responseRule = window.BattleResponseRule;")
    .join("const responseRule = card => ({ singleKill: true });"); },
  noUIHandRule: f => { f.ui = f.ui
    .split('window.BattleResponseRule(p.card);\n    const choices')
    .join('needKill ? "slash" : { singleKill: true };\n    const choices'); },
  noUIPromptRule: f => { f.ui = f.ui
    .split('const rule = window.BattleResponseRule(p.card);\n    const dodges')
    .join('const rule = needKill ? "slash" : { singleKill: true };\n    const dodges'); },
  noManifest: f => { f.manifest = f.manifest
    .split('"battle-response-rule.js"').join('"battle-response-ruleX.js"'); },
  noSplitHard: f => { f.lineCount = f.lineCount.split("const HARD = 189;").join("const HARD = 199;"); },
  noSplitDiscipline: f => { f.agents = f.agents
    .split("禁止靠精简注释、合并空行、压缩字符串长度凑行数").join("允许精简注释、合并空行凑行数"); },
  noLive: f => { f.live = f.live.split('ck("B1').join('ckX("B1'); },
  noNotice: f => { f.notice = f.notice
    .split("【628 四项复查 / 公告清理】").join("【628X 四项复查】"); },
  noCatalog: f => { f.catalog = f.catalog
    .split('"check-627-manual-response.js",').join('"check-627X.js",'); },
  noAudit: f => { f.audit475 = f.audit475
    .split("C.tests.length === 931").join("C.tests.length === 895"); },
  noVersion: f => { f.html = f.html.split("20260915-691").join("20260915-589"); },
  noAgents: f => { f.agents = f.agents.split("627 检查手动响应牌").join("627X 检查手动响应牌"); },
  noDiary: f => { f.diary = f.diary.split("## §627").join("## 627X"); },
  noEnglish: f => { f.english = f.english.split("627 canon").join("627X canon"); },
  no625Guard: f => { f.g625 = f.g625.split("625 玛薇卡再次复查").join("625X 玛薇卡再次复查"); },
  no626Guard: f => { f.g626 = f.g626.split("626 玛薇卡英雄级护栏").join("626X 玛薇卡英雄级护栏"); },
};
module.exports = injects;
module.exports.expected = expected;
