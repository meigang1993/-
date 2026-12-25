// 669 决斗危险口径护栏 REVERT 注入表：纯内存字符串替换，绝不改磁盘文件。
const expected = {
  noKind: ["A1", "A5"], noNeed: ["A1", "A5"], noTemplate: ["A2"],
  noVirtual: ["A3"], noSync: ["A4"], noCatalog: ["A7"], noAudit475: ["A7"],
  noNotice: ["A6"],
};
const injects = {
  noKind: f => { f.duelSlash = f.duelSlash.replace(
    'return window.CardUtils?.damageStatKey?.({}, card) || "";',
    'return card?.scale === "magic" ? "magic" : "attack";'); },
  noNeed: f => { f.duelSlash = f.duelSlash.replace(
    'const key = duelCard?.duelStatKey || duelCard?._ivandiStatKey;',
    'const key = "";'); },
  noTemplate: f => { f.dataCards = f.dataCards.replace(
    'duel: true, duelStatKey: "attack"', 'duel: true'); },
  noVirtual: f => { f.ivandi = f.ivandi.replace(
    'duelStatKey: statKey,', 'duelStatKey: "",'); },
  noSync: f => { f.tactics = f.tactics.replace(
    'window.CardDuelSlash.isDuelSlash(c, card)) : old(u)',
    'old(u)'); },
  noCatalog: f => { f.catalog = f.catalog.replace(
    '"check-669-duel-danger.js",', '"check-669X-duel-danger.js",'); },
  noAudit475: f => { f.audit475 = f.audit475.replace(
    'C.tests.length === ' + require("./qa-test-catalog.js").tests.length,
    'C.tests.length === 990'); },
  noNotice: f => { f.notice = f.notice.replace('【新副本内容】', '【669X】'); },
};
module.exports = injects;
module.exports.expected = expected;
