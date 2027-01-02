// 645 REVERT 反向验证：逐项打红对应护栏断言，防「护栏假绿」。
// 注入对象是内存中的 f.* 视图，护栏的 VM 装配必须读该视图（已按 643 纪律实现）。
const expected = {
noDrawGuard: ["A1", "C1"], noClearFlag: ["A2", "C1"],
noOriginWrite: ["C1"], noFuryDelta: ["C1"],
noRelicEnemy: ["C2"], noEliteGroup: ["C2"],
};
const injects = {
  noDrawGuard: f => { f.cardFx = f.cardFx.split("if (card.wildSlash && !card._guyUnpaidSlash) wildSlashDraw(state, actor, card);")
    .join("if (card.wildSlash) wildSlashDraw(state, actor, card);"); },
  noClearFlag: f => { f.cleanup = f.cleanup.split('"_guyMemoryConsumed", "_guyUnpaidSlash"').join('"_guyMemoryConsumed", "_guyUnpaidSlashX"'); },
  noOriginWrite: f => { f.skills = f.skills.split("if (origin && origin !== card) origin._guyMemoryConsumed = true;").join(""); },
  noFuryDelta: f => { f.skills = f.skills.split("unit.guyFuryLimitBonus = gain;").join(""); },
  noRelicEnemy: f => { f.relics = f.relics.split('enemy: "four_general_guy"').join('enemy: "someone_else"'); },
  noEliteGroup: f => { f.dungeon = f.dungeon.split("four_general_guy: window.GameDataDemonCastleGuyGroup").join("four_general_guyX: window.GameDataDemonCastleGuyGroup"); },
};
module.exports = { expected, injects };
