// 634 卡牌归属 × 转换复查 · REVERT 反向注入矩阵
// 每个注入模拟"撤掉一处修复/同步"，护栏必须精准打红对应断言组。
const expected = {
noOwnershipNormalize: ["A1"], noLandedExport: ["A1"],
noPutLanded: ["A2"], noPutFixLanded: ["A2"], noPutDestLanded: ["A2"], noPutPushLanded: ["A2"],
noTrailLanded: ["A3"], noCanonicalComment: ["A4"],
};
const injects = {
  noOwnershipNormalize: f => { f.ownership = f.ownership
    .split("const target = landed(card);").join("const target = card;"); },
  noLandedExport: f => { f.ownership = f.ownership
    .split("return { sideOf, fix, destination, trailSide, landed, inheritOwnership };")
    .join("return { sideOf, fix, destination, trailSide };"); },
  noPutLanded: f => { f.cards = f.cards
    .split("const landed = window.CardOwnership?.landed?.(card) ?? card;")
    .join("const landed = card;"); },
  noPutFixLanded: f => { f.cards = f.cards
    .split("window.CardOwnership?.fix?.(b, landed);")
    .join("window.CardOwnership?.fix?.(b, card);"); },
  noPutDestLanded: f => { f.cards = f.cards
    .split("window.CardOwnership?.destination?.(b, holder, landed)")
    .join("window.CardOwnership?.destination?.(b, holder, card)"); },
  noPutPushLanded: f => { f.cards = f.cards
    .split("(zone[pile] ||= []).push(landed);")
    .join("(zone[pile] ||= []).push(window.CardUtils?.revertConvertedCopy?.(card) ?? card);"); },
  noTrailLanded: f => { f.trail = f.trail
    .split("const landed = window.CardOwnership?.landed?.(card) ?? card;")
    .join("const landed = card;"); },
  noCanonicalComment: f => { f.cardUtils = f.cardUtils
    .split("window.CardOwnership?.inheritOwnership?.(costCard)")
    .join("{}"); },
};
module.exports = injects;
module.exports.expected = expected;
