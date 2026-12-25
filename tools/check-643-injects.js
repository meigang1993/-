// 643 REVERT 反向验证：逐项打红对应的护栏断言，防「护栏假绿」。
const expected = {
  noBootstrap: ["A2"], noRunnerPreload: ["A2"], noSharedOrder: ["A1"],
  no394Helpers: ["A3"], noFixtureGap: ["A3"], noHooksText: ["C1"],
  noNotice: ["C2"], noCatalog: ["C2"], noVersion: ["C2"],
  brokenPool: ["B1"], brokenLedger: ["B1"],
};
const injects = {
  noBootstrap: f => { f.bootstrap = f.bootstrap.split('Object.freeze([').join('Object.freezeX(['); },
  noRunnerPreload: f => { f.runner = f.runner.split('"--require", PRELOAD').join('"--no-require", PRELOAD'); },
  noSharedOrder: f => { f.bundles = f.bundles.split('"battle-common-helpers.js",\n').join(''); },
  no394Helpers: f => { f.guard394 = f.guard394.split('helpers: read("battle-common-helpers.js")').join('helpers: ""'); },
  noFixtureGap: f => { f.fixtures = f.fixtures.split('"battle-card-playability-cost.js", ').join(''); },
  noHooksText: f => { f.hooks = f.hooks.split("window.SakuraRisaSkills?.playPhaseStart?.(state, unit);").join(""); },
  // 663 旧时点删除：643/644/645 公告条目已被 654 清空，改用当前结构锚点。
  noNotice: f => { f.recent = f.recent.split("window.UpdateNoticeRecent = [{ title:").join("window.UpdateNoticeRecentX = [{ title:"); },
  noCatalog: f => { f.catalog = f.catalog.split('"check-643-dedup-side-effects.js",').join('"check-643X.js",'); },
  noVersion: f => { f.html = f.html.replace(/20260915-\d+/g, "20260915-600"); },
  brokenPool: f => { f.helpers = f.helpers.split('sources.filter(card => card.type === type').join('sources.filter(card => card.type !== type'); },
  brokenLedger: f => { f.ledger = f.ledger.split("value = Math.imul(value, 16777619)").join("value = Math.imul(value, 16777621)"); },
};
module.exports = { expected, injects };
