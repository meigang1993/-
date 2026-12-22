// 497 今日 BUG 复盘护栏 REVERT 注入表：纯内存字符串替换，绝不改磁盘文件。
const expected = {
  noAgents497: ["A1"], noDiary497: ["A1"], noEnglish497: ["A1"], noNotice497: ["A1", "A8"],
  noBugCriteria: ["A2"], noChecklist: ["A3"], noDynamicRegistry: ["A3"],
  noFixAnchors: ["A4"], noRootCause: ["A5"],
  noCatalog497: ["A6"], noCounts797: ["A6"], noNotice150: ["A6", "A9"],
  noRepeatExclude: ["A4"], noAgents498: ["A8"], noDiary498: ["A8"], noEnglish498: ["A8"], noNotice498: ["A1", "A8"], noDeck498: ["A8"],
};
const injects = {
  noAgents497: f => { f.agents = f.agents.replace("- **497 今日 BUG 复盘", "- **497X 今日 BUG 复盘"); },
  noDiary497: f => { f.diary = f.diary.replace("## §497", "## §498"); },
  noEnglish497: f => { f.english = f.english.replace(
    "497 daily bug discipline (canonical)", "497X daily bug discipline"); },
  noNotice497: f => { f.notice = f.notice.replace("【628 四项复查 / 公告清理", "【628X 公告清理"); },
  noBugCriteria: f => { f.agents = f.agents.replace("转换手牌生牌 BUG", "转换手牌生牌问题"); },
  noChecklist: f => { f.agents = f.agents.replace(/PUSH_REGISTRY/g, "REGISTRY_X"); },
  noDynamicRegistry: f => { f.g496 = f.g496.replace(
    "guardLines.length === assignLines.length", "guardLines.length >= 0"); },
  noFixAnchors: f => { f.src = f.src.replace("只移动、绝不复制", "找不到时按模板复制一份"); },
  noRootCause: f => { f.ownership = f.ownership.replace(
    "if (!card || card.originSide || !card.stolenFromUid) return sideOf(battle, card);",
    "if (!card) return sideOf(battle, card);"); },
  noCatalog497: f => { f.catalog = f.catalog.replace(
    '"check-497-daily-bug-discipline.js",', '"check-497-daily-bug-disciplineX.js",'); },
  noCounts797: f => { f.audit475 = f.audit475.replace("C.tests.length === 931", "C.tests.length === 794"); },
  noNotice150: f => { f.notice += "\n// extra line to break 6"; },
  noRepeatExclude: f => { f.src = f.src.replace(" || card?._repeat", ""); },
  noAgents498: f => { f.agents = f.agents.replace("- **498 再次复查", "- **498X 再次复查"); },
  noDiary498: f => { f.diary = f.diary.replace("## §498", "## §499"); },
  noEnglish498: f => { f.english = f.english.replace("498 recheck (canonical)", "498X recheck"); },
  noNotice498: f => { f.notice = f.notice.replace("【628 四项复查 / 公告清理", "【628X 公告清理"); },
  noDeck498: f => { f.src = f.src.replace(
    "[unit?.hand, unit?.discard, unit?.consumed, unit?.deck]",
    "[unit?.hand, unit?.discard, unit?.consumed]"); },
};
module.exports = injects;
module.exports.expected = expected;
