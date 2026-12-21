// 622 护栏 REVERT 注入表：纯内存字符串替换，绝不改磁盘文件。
// 618 纪律：一律全局替换，避免记忆回执二次提及锚点造成假绿。
const expected = {
  noRuntimeReal: ["A1", "A3"], noBattleReal: ["A1"], noAutoReal: ["A1", "A3"],
  noGuard: ["A1", "A3"], noDarkPower: ["A2", "A3"],
  noCardsCountsForHand: ["A4"], noNotice: ["A5"], noCatalog: ["A5"], noAudit: ["A5"],
};
const injects = {
  noRuntimeReal: f => { f.runtime = f.runtime.split("const realHand = unit => window.GuestCharacterSkills?.realHandCount?.(unit)").join("const realHandX = unit => window.GuestCharacterSkills?.realHandCount?.(unit)"); },
  noBattleReal: f => { f.battle = f.battle.split("    realHand,\n    combat,").join("    combat,"); },
  noAutoReal: f => { f.auto = f.auto.split("const realHand = deps.realHand").join("const realHand = () => 0"); },
  noGuard: f => { f.auto = f.auto.split("(!move.card._skill && realHand(actor) === 0)) break;").join("(!move.card._skill && deps.visibleHand(actor) === 0)) break;"); },
  noDarkPower: f => { f.guest = f.guest.split(`!(unit?.ref === "besta" && hasSkill(unit, "黑暗之力") && black(card))`).join("!(false)"); },
  noCardsCountsForHand: f => { f.cardsSystem = f.cardsSystem.split("function countsForHand(unit, card)").join("function countsForHandX(unit, card)"); },
  noNotice: f => { f.notice = f.notice.split("【622 黑暗之力同类复查 / 英雄级贝丝妲出牌】").join("【622X 黑暗之力同类复查 / 英雄级贝丝妲出牌】"); },
  noCatalog: f => { f.catalog = f.catalog.split('"check-622-dark-power-exempt.js"').join('"check-622-dark-power-exempt-x.js"'); },
  noAudit: f => { f.audit475 = f.audit475.split("C.tests.length === 898").join("C.tests.length === 897"); },
};
module.exports = injects;
module.exports.expected = expected;
