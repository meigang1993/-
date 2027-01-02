// 644 REVERT 反向验证：逐项打红对应护栏断言，防「护栏假绿」。
// 注入对象是内存中的 f.* 视图，护栏的 VM 装配必须读该视图（已按 643 纪律实现）。
const expected = {
noFuryDelta: ["B1"],
noClearFlag: ["A3", "C1"], noHook: ["C2"], no643Bootstrap: ["C2"],
};
const injects = {
  noFuryDelta: f => { f.skills = f.skills
    .split("unit.stats.handLimit = (unit.stats.handLimit || 0) + gain - (unit.guyFuryLimitBonus || 0);")
    .join("unit.stats.handLimit = base.handLimit + gain;")
    .split("unit.stats.bloodlust = (unit.stats.bloodlust || 0) + gain - (unit.guyFuryBloodlustBonus || 0);")
    .join("unit.stats.bloodlust = base.bloodlust + gain;"); },
  noClearFlag: f => { f.cleanup = f.cleanup.split('"_guyAncientMemoryLayers", "_guyMemoryConsumed"').join('"_guyAncientMemoryLayersX", "_guyMemoryConsumedX"'); },
  noHook: f => { f.runner = f.runner.split('"--require", PRELOAD').join('"--no-require", PRELOAD'); },
  no643Bootstrap: f => { f.bootstrap = f.bootstrap.split("Object.freeze([").join("Object.freezeX(["); },
};
module.exports = { expected, injects };
