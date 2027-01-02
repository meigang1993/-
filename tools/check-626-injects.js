// 626 护栏 REVERT 注入表：纯内存字符串替换，绝不改磁盘文件（618 全局替换纪律）。
const expected = {
no598Paradigm: ["A7"],
noMilkPair: ["A2"], no623Chain: ["A2"], no625Chain: ["A2"],
no624Chain: ["A2"], no620Hook: ["A2"],
noSplitHard: ["A3"], noSplitDiscipline: ["A3"],
noLive: ["A5"], no625Guard: ["A7"],
};
const injects = {
  no598Paradigm: f => { f.g598 = f.g598.split("598 英雄级艾恩").join("598X 英雄级艾恩"); },
  noMilkPair: f => { f.skills = f.skills
    .split("function milkPair(actor) {").join("function milkPairX(actor) {")
    .split("redirectUsedConsumable, blocksResponse, milkPair, hasHurtAlly, canReviveWithElixir };")
    .join("redirectUsedConsumable, blocksResponse, milkPairX, hasHurtAlly, canReviveWithElixir };"); },
  no623Chain: f => { f.effects = f.effects
    .split("window.BattleRuntimeHelpers?.().handLimit?.(target)")
    .join("window.BattleRuntimeHelpers?.handLimitX?.(target)"); },
  no625Chain: f => { f.rule = f.rule
    .split('card?.speedNoResponse ? { singleKill: false }\n  : ').join(''); },
  no624Chain: f => { f.fx = f.fx
    .split('const windHit = (evt?.damageTypes || []).includes("wind");')
    .join('const windHit = false;'); },
  no620Hook: f => { f.turnStart = f.turnStart
    .split("window.DemonCastleMavicaSkills?.onEnemyTurnStart?.(state, unit)")
    .join("window.DemonCastleMavicaSkills?.onEnemyTurnStartX?.(state, unit)"); },
  noSplitHard: f => { f.lineCount = f.lineCount.split("const HARD = 189;").join("const HARD = 199;"); },
  noSplitDiscipline: f => { f.agents = f.agents
    .split("禁止靠精简注释、合并空行、压缩字符串长度凑行数").join("允许精简注释、合并空行凑行数"); },
  noLive: f => { f.live = f.live.split('ck("B6').join('ckX("B6'); },
  no625Guard: f => { f.g625 = f.g625.split("625 玛薇卡再次复查").join("625X 玛薇卡再次复查"); },
};
module.exports = injects;
module.exports.expected = expected;
