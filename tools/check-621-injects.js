// 621 手牌上限豁免牌识别护栏 REVERT 注入表：纯内存字符串替换，绝不改磁盘文件。
// 618 纪律：一律全局替换，避免记忆回执二次提及锚点造成假绿。
const expected = {
noAIReal: ["A1", "A3"],
noUIReal: ["A1"], noUIDisplay: ["A1"],
noUpperGuard: ["A2"], noTacticsVisible: ["A4"],
};
const injects = {
  noAIReal: f => { f.helpers = f.helpers.split("window.GuestCharacterSkills?.realHandCount?.(u)").join("window.GuestCharacterSkills?.visibleHandCount?.(u)"); },
  noUIReal: f => { f.uiCommon = f.uiCommon.split("const realHandCount = unit => window.GuestCharacterSkills?.realHandCount?.(unit)").join("const realHandCount = unit => window.GuestCharacterSkills?.visibleHandCount?.(unit)"); },
  noUIDisplay: f => { f.uiUnits = f.uiUnits.split("${U.realHandCount(unitData)}/${U.handLimit(unitData)}").join("${U.handCount(unitData)}/${U.handLimit(unitData)}"); },
  noUpperGuard: f => { f.cardsSystem = f.cardsSystem.split("function countsForHand(unit, card)").join("function countsForHandX(unit, card)"); },
  noTacticsVisible: f => { f.tactics = f.tactics.split("if (card.organizeBox) return visible(actor) >= 2 ? 74 : 24;").join("if (card.organizeBox) return 74;"); },
};
module.exports = injects;
module.exports.expected = expected;
