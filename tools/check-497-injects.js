// 497 今日 BUG 复盘护栏 REVERT 注入表：纯内存字符串替换，绝不改磁盘文件。
const expected = {
noBugCriteria: ["A2"], noChecklist: ["A3"],
noFixAnchors: ["A4"],
noRepeatExclude: ["A4"], noAgents498: ["A8"], noDiary498: ["A8"], noEnglish498: ["A8"], noDeck498: ["A8"],
};
const injects = {
  noBugCriteria: f => { f.agents = f.agents.replace("转换手牌生牌 BUG", "转换手牌生牌问题"); },
  noChecklist: f => { f.agents = f.agents.replace(/PUSH_REGISTRY/g, "REGISTRY_X"); },
  noFixAnchors: f => { f.src = f.src.replace("只移动、绝不复制", "找不到时按模板复制一份"); },
  noRepeatExclude: f => { f.src = f.src.replace(" || card?._repeat", ""); },
  noAgents498: f => { f.agents = f.agents.replace("- **498 再次复查", "- **498X 再次复查"); },
  noDiary498: f => { f.diary = f.diary.replace("## §498", "## §499"); },
  noEnglish498: f => { f.english = f.english.replace("498 recheck (canonical)", "498X recheck"); },
  noDeck498: f => { f.src = f.src.replace(
    "[unit?.hand, unit?.discard, unit?.consumed, unit?.deck]",
    "[unit?.hand, unit?.discard, unit?.consumed]"); },
};
module.exports = injects;
module.exports.expected = expected;
