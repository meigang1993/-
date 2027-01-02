// 627 护栏 REVERT 注入表：纯内存字符串替换，绝不改磁盘文件（618 全局替换纪律）。
const expected = {
noSpeedInRule: ["A1", "A5"], noDamageWiring: ["A1"],
noUIHandRule: ["A1", "A5"], noUIPromptRule: ["A1"],
noManifest: ["A2"], noSplitHard: ["A2"], noSplitDiscipline: ["A2"],
noLive: ["A3"],
no625Guard: ["A6"], no626Guard: ["A6"],
};
const injects = {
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
  no625Guard: f => { f.g625 = f.g625.split("625 玛薇卡再次复查").join("625X 玛薇卡再次复查"); },
  no626Guard: f => { f.g626 = f.g626.split("626 玛薇卡英雄级护栏").join("626X 玛薇卡英雄级护栏"); },
};
module.exports = injects;
module.exports.expected = expected;
