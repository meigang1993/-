// 588 反向注入：模拟后续更新技能漏补作用域 / 重置后 AI 判据
const expected = {
  noScope: ["A1"], noExtraSegment: ["A1"], noHook: ["A1"],
  noOnce: ["A2"], noSideGuard: ["A2"],
  noReset: ["A3"], noAliveTarget: ["A3"], noMarkedAlive: ["A3"],
  noPursue: ["A4"], noPursueGuard: ["A4"],
  noCatalog: ["A5"], noAuditCount: ["A5"],
  noLive: ["A6"],
};
module.exports = Object.assign({ expected }, {
  noScope: f => { f.elite = f.elite.replace("target.trainedBy !== source.uid", "false"); },
  noExtraSegment: f => { f.elite = f.elite.replace("if (card?._extraSlashResolution) return;", ""); },
  noHook: f => { f.hooks = f.hooks.replace("afterTrainingDamage", "hookRemoved"); },
  noOnce: f => { f.elite = f.elite.replace("|| actor.usedQueenTraining) return false", ") return false"); },
  noSideGuard: f => { f.elite = f.elite.replace("target.side === actor.side || target.hp <= 0", "false"); },
  noReset: f => { f.elite = f.elite.replace("if (!actor.usedQueenTraining && !marked && foes?.length)", "if (false)"); },
  noAliveTarget: f => { f.elite = f.elite.replace("target: foes.find(x => x.hp > 0) || null", "target: foes[0] || null"); },
  noMarkedAlive: f => { f.elite = f.elite.replace("x.trainedBy === actor.uid && x.hp > 0", "x.trainedBy === actor.uid"); },
  noPursue: f => { f.elite = f.elite.replace("return { card: kills[0], target: marked };", "return { card: kills[0], target: actor };"); },
  noPursueGuard: f => { f.elite = f.elite.replace("if (!marked) return null;", ""); },
  noCatalog: f => { f.catalog = f.catalog.replace('"test-588-queen-training-scope-live.js",', '"test-588X.js",'); },
  noAuditCount: f => { f.audit475 = f.audit475.replace("C.tests.length === 830", "C.tests.length === 828"); },
  noLive: f => { f.live = f.live.replace("A1 真实出牌链", "A1X"); },
});
