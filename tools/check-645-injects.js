// 645 REVERT 反向验证：逐项打红对应护栏断言，防「护栏假绿」。
// 注入对象是内存中的 f.* 视图，护栏的 VM 装配必须读该视图（已按 643 纪律实现）。
const expected = {
  noUnpaidMark: ["A1", "C1"], noDrawGuard: ["A1", "C1"], noClearFlag: ["A2", "C1"],
  noOriginWrite: ["C1"], noFuryDelta: ["C1"],
  noRelicEnemy: ["C2"], noEliteGroup: ["C2"],
  noNotice: ["C3"], noCatalog: ["C3"], noVersion: ["C3"],
  noDiary: ["C3"], noEnglish: ["C3"], noAgents: ["C3"],
};
const injects = {
  noUnpaidMark: f => { f.skills = f.skills.split("card._guyUnpaidSlash = true;").join(""); },
  noDrawGuard: f => { f.cardFx = f.cardFx.split("if (card.wildSlash && !card._guyUnpaidSlash) wildSlashDraw(state, actor, card);")
    .join("if (card.wildSlash) wildSlashDraw(state, actor, card);"); },
  noClearFlag: f => { f.cleanup = f.cleanup.split('"_guyMemoryConsumed", "_guyUnpaidSlash"').join('"_guyMemoryConsumed", "_guyUnpaidSlashX"'); },
  noOriginWrite: f => { f.skills = f.skills.split("if (origin && origin !== card) origin._guyMemoryConsumed = true;").join(""); },
  noFuryDelta: f => { f.skills = f.skills.split("unit.guyFuryLimitBonus = gain;").join(""); },
  noRelicEnemy: f => { f.relics = f.relics.split('enemy: "four_general_guy"').join('enemy: "someone_else"'); },
  noEliteGroup: f => { f.dungeon = f.dungeon.split("four_general_guy: window.GameDataDemonCastleGuyGroup").join("four_general_guyX: window.GameDataDemonCastleGuyGroup"); },
  noNotice: f => { f.recent = f.recent.split("【645 盖伊英雄级复查】").join("【已撤销】"); },
  noCatalog: f => { f.catalog = f.catalog.split('"check-645-guy-heroic-recheck.js",').join('"check-645X.js",'); },
  noVersion: f => { f.html = f.html.split("20260915-722").join("20260915-600"); },
  noDiary: f => { f.diary = f.diary.split("## §645").join("## 已撤销"); },
  noEnglish: f => { f.english = f.english.split("645 guy heroic recheck").join("revoked"); },
  noAgents: f => { f.agents = f.agents.split("645 盖伊英雄级复查").join("已撤销"); },
};
module.exports = { expected, injects };
