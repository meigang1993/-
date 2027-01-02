// 635 convertAs 转换产物归属继承 · REVERT 反向注入矩阵
const expected = {
noInheritExport: ["A1"], noInheritComment: ["A1"],
noInheritLanded: ["A1"],
noOriginSide: ["A1"], noStolenUid: ["A1"], noOnlyExisting: ["A1"],
noConvertHook: ["A2"], noExtraOverride: ["A2"], noConvertComment: ["A2"],
noSkillPoint: ["A3"], noBundles: ["A3"],
noLanded: ["A4"], noPutLanded: ["A4"], noTrailLanded: ["A4"],
noLive634A8: ["A4"], noGuard634Hook: ["A4"],
};
const injects = {
  noInheritLanded: f => { f.ownership = f.ownership
    .split("const origin = landed(costCard);")
    .join("const origin = costCard;"); },
  noInheritExport: f => { f.ownership = f.ownership
    .split("return { sideOf, fix, destination, trailSide, landed, inheritOwnership };")
    .join("return { sideOf, fix, destination, trailSide, landed };"); },
  noInheritComment: f => { f.ownership = f.ownership
    .split("634 续轮：convertAs 产物必须继承代价牌的阵营归属")
    .join("历史注释"); },
  noOriginSide: f => { f.ownership = f.ownership
    .split("if (origin?.originSide) out.originSide = origin.originSide;")
    .join(""); },
  noStolenUid: f => { f.ownership = f.ownership
    .split("if (origin?.stolenFromUid) out.stolenFromUid = origin.stolenFromUid;")
    .join(""); },
  noOnlyExisting: f => { f.ownership = f.ownership
    .split("只继承已有字段").join("继承全部字段"); },
  noConvertHook: f => { f.cardUtils = f.cardUtils
    .split("...(window.CardOwnership?.inheritOwnership?.(costCard) || {})")
    .join(""); },
  noExtraOverride: f => { f.cardUtils = f.cardUtils
    .split("...extra }); }").join("...extraX }); }"); },
  noConvertComment: f => { f.cardUtils = f.cardUtils
    .split("634 续轮：产物归属继承由 CardOwnership.inheritOwnership 单一真相源提供。")
    .join("历史注释"); },
  noSkillPoint: f => { f.pakiki = f.pakiki
    .split('convertAs("淫杀", cost,').join('convertAsX("淫杀", cost,'); },
  noBundles: f => { f.bundles = f.bundles
    .split('"card-utils.js"').join('"card-utils-x.js"'); },
  noLanded: f => { f.ownership = f.ownership
    .split("const landed = card => window.CardUtils?.revertConvertedCopy?.(card) || card;")
    .join("const landed = card => card;"); },
  noPutLanded: f => { f.cards = f.cards
    .split("(zone[pile] ||= []).push(landed);")
    .join("(zone[pile] ||= []).push(card);"); },
  noTrailLanded: f => { f.trail = f.trail
    .split("const landed = window.CardOwnership?.landed?.(card) ?? card;")
    .join("const landed = card;"); },
  noLive634A8: f => { f.live634 = f.live634
    .split('ck("A8 convertAs 新建产物 635 起继承归属')
    .join('ckX("A8 历史口径'); },
  noGuard634Hook: f => { f.guard634 = f.guard634
    .split('has(f.cardUtils, "window.CardOwnership?.inheritOwnership?.(costCard)")')
    .join('has(f.cardUtils, "历史挂点")'); },
};
module.exports = injects;
module.exports.expected = expected;
