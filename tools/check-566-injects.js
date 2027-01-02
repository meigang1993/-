// 566 全库飞牌锚点自愈护栏 REVERT 注入表：纯内存字符串替换，绝不改磁盘文件。
const expected = {
noRefresh: ["A1", "B2", "B3", "B4", "B5", "B6"],
noUid: ["B2", "B6"], noZone: ["A1", "B3"], noPile: ["A1", "B4"], noHand: ["A1", "B4"],
noUtils: ["B6"], noOffscreen: ["A4"],
};
const injects = {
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
};
module.exports = injects;
module.exports.expected = expected;
