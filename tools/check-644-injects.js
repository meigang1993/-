// 644 REVERT 反向验证：逐项打红对应护栏断言，防「护栏假绿」。
// 注入对象是内存中的 f.* 视图，护栏的 VM 装配必须读该视图（已按 643 纪律实现）。
const expected = {
  noOriginWrite: ["A1", "A2", "C1"], noFuryDelta: ["B1"],
  noClearFlag: ["A3", "C1"], noHook: ["C2"], no643Bootstrap: ["C2"],
  noNotice: ["C3"], noCatalog: ["C3"], noVersion: ["C3"],
  noDiary: ["C3"], noEnglish: ["C3"], noAgents: ["C3"],
};
const injects = {
  noOriginWrite: f => { f.skills = f.skills.split("if (origin && origin !== card) origin._guyMemoryConsumed = true;").join(""); },
  noFuryDelta: f => { f.skills = f.skills
    .split("unit.stats.handLimit = (unit.stats.handLimit || 0) + gain - (unit.guyFuryLimitBonus || 0);")
    .join("unit.stats.handLimit = base.handLimit + gain;")
    .split("unit.stats.bloodlust = (unit.stats.bloodlust || 0) + gain - (unit.guyFuryBloodlustBonus || 0);")
    .join("unit.stats.bloodlust = base.bloodlust + gain;"); },
  noClearFlag: f => { f.cleanup = f.cleanup.split('"_guyAncientMemoryLayers", "_guyMemoryConsumed"').join('"_guyAncientMemoryLayersX", "_guyMemoryConsumedX"'); },
  noHook: f => { f.runner = f.runner.split('"--require", PRELOAD').join('"--no-require", PRELOAD'); },
  no643Bootstrap: f => { f.bootstrap = f.bootstrap.split("Object.freeze([").join("Object.freezeX(["); },
  noNotice: f => { f.recent = f.recent.split("【645 盖伊英雄级复查】").join("【已撤销】")
    .split("【644 盖伊二次复查】").join("【已撤销】"); },
  noCatalog: f => { f.catalog = f.catalog.split('"check-644-guy-recheck.js",').join('"check-644X.js",'); },
  noVersion: f => { f.html = f.html.split("20260915-719").join("20260915-600"); },
  noDiary: f => { f.diary = f.diary.split("## §644").join("## 已撤销"); },
  noEnglish: f => { f.english = f.english.split("644 guy recheck").join("revoked"); },
  noAgents: f => { f.agents = f.agents.split("644 盖伊二次复查").join("已撤销"); },
};
module.exports = { expected, injects };
