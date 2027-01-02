// 625 护栏 REVERT 注入表：纯内存字符串替换，绝不改磁盘文件（618 全局替换纪律）。
const expected = {
noResponseRule: ["A1", "A6"],
noBattleLog: ["A1"], noCleanup: ["A1"], noSpeedSource: ["A1", "A6"],
noData: ["A2"], no623Chain: ["A2"], no624Chain: ["A2"],
noSplitHard: ["A3"], noSplitDiscipline: ["A3"],
noLive: ["A5"], no624Guard: ["A7"],
};
const injects = {
  noResponseRule: f => { f.rule = f.rule
    .split('card?.speedNoResponse ? { singleKill: false }\n  : ').join(''); },
  noBattleLog: f => { f.resolution = f.resolution
    .split("effectiveCard?.ignoreResponse || effectiveCard?.speedNoResponse || preshiNoResponse")
    .join("effectiveCard?.ignoreResponse || preshiNoResponse"); },
  noCleanup: f => { f.cleanup = f.cleanup
    .split("if (card._tempSpeedNoResponse) delete card.speedNoResponse;\n    ")
    .join("")
    .split('"_tempIgnoreResponse", "_tempSpeedNoResponse", "_tempIgnoreBlock"')
    .join('"_tempIgnoreResponse", "_tempIgnoreBlock"'); },
  noSpeedSource: f => { f.skills = f.skills
    .split('window.BattleHpValue?.currentStat?.(u, "speed")\n      ?? Math.max(0, Number(u?.stats?.speed) || 0)')
    .join('(u?.stats?.speed || 0) + (u?.tempSpeed || 0)'); },
  noData: f => { f.cards = f.cards.split("可以被【闪】抵消").join("可以被闪X抵消"); },
  no623Chain: f => { f.skills = f.skills
    .split("function milkPair(actor) {").join("function milkPairX(actor) {")
    .split("redirectUsedConsumable, blocksResponse, milkPair, hasHurtAlly, canReviveWithElixir };")
    .join("redirectUsedConsumable, blocksResponse, milkPairX, hasHurtAlly, canReviveWithElixir };"); },
  no624Chain: f => { f.fx = f.fx.split('const windHit = (evt?.damageTypes || []).includes("wind");')
    .join('const windHit = false;'); },
  noSplitHard: f => { f.lineCount = f.lineCount.split("const HARD = 189;").join("const HARD = 199;"); },
  noSplitDiscipline: f => { f.agents = f.agents.split("禁止靠精简注释、合并空行、压缩字符串长度凑行数").join("允许精简注释、合并空行凑行数"); },
  noLive: f => { f.live = f.live.split('ck("C2').join('ckX("C2'); },
  no624Guard: f => { f.catalog = f.catalog.split('"check-624-mavica-final-recheck.js",').join('"check-624X.js",'); },
};
module.exports = injects;
module.exports.expected = expected;
