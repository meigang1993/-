// 643 REVERT 反向验证：逐项打红对应的护栏断言，防「护栏假绿」。
const expected = {
noRunnerPreload: ["A2"], noSharedOrder: ["A1"],
no394Helpers: ["A3"], noFixtureGap: ["A3"],
brokenPool: ["B1"], brokenLedger: ["B1"],
};
const injects = {
  noRunnerPreload: f => { f.runner = f.runner.split('"--require", PRELOAD').join('"--no-require", PRELOAD'); },
  noSharedOrder: f => { f.bundles = f.bundles.split('"battle-common-helpers.js",\n').join(''); },
  no394Helpers: f => { f.guard394 = f.guard394.split('helpers: read("battle-common-helpers.js")').join('helpers: ""'); },
  noFixtureGap: f => { f.fixtures = f.fixtures.split('"battle-card-playability-cost.js", ').join(''); },
  brokenPool: f => { f.helpers = f.helpers.split('sources.filter(card => card.type === type').join('sources.filter(card => card.type !== type'); },
  brokenLedger: f => { f.ledger = f.ledger.split("value = Math.imul(value, 16777619)").join("value = Math.imul(value, 16777621)"); },
};
module.exports = { expected, injects };
