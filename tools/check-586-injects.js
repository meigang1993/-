// 586 护栏 REVERT 注入表：纯内存字符串替换，绝不改磁盘文件。
const expected = {
  noEspreeWiring: ["A1"], noEnsureDepsDir: ["A1"],
  noWhipGuard: ["A2"], noTrainingGuard: ["A3"],
  noProfitCatalog: ["A4"], noWhipCatalog: ["A4"], noAuditCount: ["A4"],
  noNotice586: ["A5"], noAgents586: ["A6"], noDiary586: ["A6"], noEnglish586: ["A6"],
  noVersion: ["A7"], noProfitLive: ["A8"], noWhipLive: ["A8"],
};
const injects = {
  noEspreeWiring: f => { f.ensure = f.ensure.replace('"espree", "acorn", "acorn-jsx", "eslint-visitor-keys",', '"acorn",'); },
  noEnsureDepsDir: f => { f.ensure = f.ensure.replace('const QA_DEPS = "/data/workspace/qa-deps";', 'const QA_DEPS = "/tmp/qa-deps";'); },
  noWhipGuard: f => { f.effects = f.effects.replace("if (card?._extraSlashResolution) return;", "if (false) return;"); },
  noTrainingGuard: f => { f.elite = f.elite.replace("if (card?._extraSlashResolution) return;", "if (false) return;"); },
  noProfitCatalog: f => { f.catalog = f.catalog.replace('"test-586-profit-picker-live.js",', '"test-586X.js",'); },
  noWhipCatalog: f => { f.catalog = f.catalog.replace('"test-586-queen-whip-conflict-live.js",', '"test-586Y.js",'); },
  noAuditCount: f => { f.audit475 = f.audit475.replace("C.tests.length === 829", "C.tests.length === 827"); },
  noNotice586: f => { f.notice = f.notice.replace("【586 依赖接线 / 女王鞭冲突 / 零头小利复查】", "【586X】"); },
  noAgents586: f => { f.agents = f.agents.replace("586 依赖接线 / 女王鞭冲突 / 零头小利复查", "586X"); },
  noDiary586: f => { f.diary = f.diary.replace("## §586 依赖接线 / 女王鞭冲突 / 零头小利复查", "## §586X"); },
  noEnglish586: f => { f.english = f.english.replace("586 dependency wiring and relic conflict audit (canonical)", "586X"); },
  noVersion: f => { f.html = f.html.replace(/20260915-587/g, "v-legacy"); },
  noProfitLive: f => { f.profitLive = f.profitLive.replace('waitForSelector("[data-pakiki-profit]"', 'waitForTimeout(1'); },
  noWhipLive: f => { f.whipLive = f.whipLive.replace("全库饰品逐件组合覆盖", "占位"); },
};
module.exports = injects;
module.exports.expected = expected;
