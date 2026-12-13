// 476 REVERT 注入表：纯内存字符串替换，绝不改磁盘文件。
const expected = {
  noReviveCleanup: ["A1", "B3"],
  noBothSides: ["A2", "B1", "B2", "B3"],
  noPendingGuard: ["A3", "B2"],
  noDeathHook: ["A4"],
  noGrowthRate: ["B1", "B2", "B3", "B5"],
  no476Notice: ["C1"],
  no476Catalog: ["C2"],
  no476Docs: ["C4"],
  no476Spec: ["C2"],
};
const injects = {
  noReviveCleanup: f => { f.evo = f.evo.replace(
    "    all.forEach(u => { if (u && u.hp > 0 && u._muzanDeathCounted) delete u._muzanDeathCounted; });\n", ""); },
  noBothSides: f => { f.evo = f.evo.replace(
    "    const all = [...(b.allies || []), ...(b.enemies || [])];",
    "    const all = [...(b.enemies || [])];"); },
  noPendingGuard: f => { f.evo = f.evo.replace(
    "      && !window.SakuraRisaSkills?.pendingRevival?.(u));", ");"); },
  noDeathHook: f => { f.defeat = f.defeat.replace(
    "window.MuzanSkills?.afterAnyDeath?.(state); window.TenriGhoulLeaderDeath?.settle?.(state);",
    "window.TenriGhoulLeaderDeath?.settle?.(state);"); },
  noGrowthRate: f => { f.evo = f.evo.replace(
    "const rate = c.D()?.GROWTH_RATE ?? 0.1;", "const rate = 0;"); },
  no476Notice: f => { f.notice = f.notice.replace("【476 尸鬼进化双方阵亡复查】", "【476X 尸鬼进化双方阵亡复查】"); },
  no476Catalog: f => { f.catalog = f.catalog.replace(
    '"check-476-evolution-death.js",', '"check-476-removed.js",'); },
  no476Docs: f => { f.agents = f.agents.replace(
    "- **476 尸鬼进化双方阵亡复查", "- **476X 尸鬼进化双方阵亡复查"); },
  no476Spec: f => { f.catalog = f.catalog.replace(
    '"test-476-evolution-death-live.js",', '"test-476-removed-live.js",'); },
};
module.exports = injects;
module.exports.expected = expected;
