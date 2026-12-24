// 634 卡牌归属 × 转换复查 · REVERT 反向注入矩阵
// 每个注入模拟"撤掉一处修复/同步"，护栏必须精准打红对应断言组。
const expected = {
  noLanded: ["A1"], noOwnershipNormalize: ["A1"], noLandedExport: ["A1"],
  noPutLanded: ["A2"], noPutFixLanded: ["A2"], noPutDestLanded: ["A2"], noPutPushLanded: ["A2"],
  noTrailLanded: ["A3"], noCanonicalComment: ["A4"], noCatalog: ["A5"],
  noAudit: ["A5"], noVersion: ["A5"], noNotice: ["A5"], noAgents: ["A5"],
  noDiary: ["A5"], noEnglish: ["A5"], noLive: ["A5"], noLiveA2: ["A5"],
  noLineHard: ["A6"],
};
const injects = {
  noLanded: f => { f.ownership = f.ownership.split(
    "const landed = card => window.CardUtils?.revertConvertedCopy?.(card) || card;")
    .join("const landed = card => card;"); },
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
  noCatalog: f => { f.catalog = f.catalog
    .split('"check-634-card-ownership.js",').join('"check-634-x.js",'); },
  noAudit: f => { f.audit475 = f.audit475.replace(/C\.tests\.length === \d+/, "C.tests.length === 1"); },
  noVersion: f => { f.html = f.html.replace(/20260915-\d+/, "20260915-1"); },
  noNotice: f => { f.recent = f.recent
    .split("window.UpdateNoticeRecent = [{ title:").join("window.UpdateNoticeRecent = [{ headline:"); },
  noAgents: f => { f.agents = f.agents.split("634 卡牌归属").join("634X 内容"); },
  noDiary: f => { f.diary = f.diary.split("## §634").join("## 634-OLD"); },
  noEnglish: f => { f.english = f.english.split("634 canon").join("634X canon"); },
  noLive: f => { f.live = f.live.split("634 卡牌归属 × 转换真实浏览器实机")
    .join("634X 实机"); },
  noLiveA2: f => { f.live = f.live.split('ck("A2').join('ckX("A2'); },
  noLineHard: f => { f.lineCount = f.lineCount
    .split("const HARD = 189;").join("const HARD = 200;"); },
};
module.exports = injects;
module.exports.expected = expected;
