// 566 全库飞牌锚点自愈护栏 REVERT 注入表：纯内存字符串替换，绝不改磁盘文件。
const expected = {
  noRefresh: ["A1", "B2", "B3", "B4", "B5", "B6"],
  noUid: ["B2", "B6"], noZone: ["A1", "B3"], noPile: ["A1", "B4"], noHand: ["A1", "B4"],
  noUtils: ["B6"], noOffscreen: ["A4"],
  noNotice: ["A3"], noAgents: ["A3"], noDiary: ["A3"], noEnglish: ["A3"],
  noCatalog: ["A3"], noAudit475: ["A3"], noVersion: ["A3"],
};
const injects = {
  // 退回 565 版：center 直接读元素 rect，失效锚点不再自愈。
  noRefresh: f => { f.geometry = f.geometry.replace(
    "    const rect = refreshAnchor(element)?.getBoundingClientRect?.();",
    "    const rect = element.getBoundingClientRect();"); },
  noUid: f => { f.geometry = f.geometry.replace(
    /    if \(uid\) \{\n      const fresh = document\.querySelector\(`\[data-target="\$\{uid\}"\] \.unit-art`\);\n      if \(fresh\) return fresh;\n    \}\n/,
    ""); },
  noZone: f => { f.geometry = f.geometry.replace(
    /    if \(element\.classList\?\.contains\("public-zone"\)\)\n      return document\.querySelector\("\.public-zone"\);\n/, ""); },
  noPile: f => { f.geometry = f.geometry.replace(
    '    const pile = element.dataset?.pileZone;\n' +
    '    if (pile) {\n' +
    '      const side = element.closest?.(".pile-stats")?.classList.contains("enemy")\n' +
    '        ? "enemy" : "ally";\n' +
    '      return document.querySelector(`.pile-stats.${side} [data-pile-zone="${pile}"]`);\n' +
    '    }\n', ""); },
  noHand: f => { f.geometry = f.geometry.replace(
    '    const owner = element.dataset?.handOwner;\n    if (owner) return document.querySelector(`.active-hand[data-hand-owner="${owner}"]`);\n', ""); },
  noUtils: f => { f.utils = f.utils.replace("...window.BattleEffectGeometry,", "...{},"); },
  noOffscreen: f => { f.dom = f.dom.replace(
    '    shell.style.left = "-9999px";\n    shell.style.top = "-9999px";\n', ""); },
  noNotice: f => { f.notice = f.notice.replace("【628 四项复查 / 公告清理", "【628X 公告清理"); },
  noAgents: f => { f.agents = f.agents.replace("- **566 全库飞牌锚点自愈**", "- **566X 全库飞牌锚点自愈**"); },
  noDiary: f => { f.diary = f.diary.replace(/## §566/g, "## §599"); },
  noEnglish: f => { f.english = f.english.replace("566 card flight anchor self-healing (canonical)", "566X"); },
  noCatalog: f => { f.catalog = f.catalog.replace('"check-566-card-anchor-stale.js",', '"check-566X.js",'); },
  noAudit475: f => { f.audit475 = f.audit475.replace(/C\.tests\.length === 820/g, "C.tests.length === 802"); },
  noVersion: f => { f.html = f.html.replace(/20260915-685/g, "20260915-566"); },
};
module.exports = injects;
module.exports.expected = expected;
