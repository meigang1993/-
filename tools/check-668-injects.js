// 668 决斗响应 / AI 决策口径护栏 REVERT 注入表：纯内存字符串替换，绝不改磁盘文件。
const expected = {
  noKind: ["A1"], noNeed: ["A1"], noSync: ["A3"], noCanClash: ["A3", "A4"],
  noPleasure: ["A3"], noCatalog: ["A7"], noAudit475: ["A7"], noNotice: ["A6"],
};
const injects = {
  noKind: f => { f.duelSlash = f.duelSlash.replace(
    'return window.CardUtils?.damageStatKey?.({}, card) || "";',
    'return card?.scale === "magic" ? "magic" : "attack";'); },
  noNeed: f => { f.duelSlash = f.duelSlash.replace(
    'const key = duelCard?.duelStatKey || duelCard?._ivandiStatKey;',
    'const key = "";'); },
  noSync: f => { f.tactics = f.tactics.replace(
    'if (card.duel) return duelTarget(ctx, actor, foes, card) ? 92 : 0;',
    'if (card.duel) return duelTarget(ctx, actor, foes) ? 92 : 0;'); },
  noCanClash: f => { f.tactics = f.tactics.replace(
    'const canClash = (ctx, u, card, old) =>',
    'const unusedCanClash = (ctx, u, card, old) =>'); },
  noPleasure: f => { f.tactics = f.tactics.replace(
    'if (card.pleasureDuel) return duelTarget(ctx, actor, foes) || ctx.targetByPolicy(foes) || actor;',
    'if (card.pleasureDuel) return duelTarget(ctx, actor, foes, card) || ctx.targetByPolicy(foes) || actor;'); },
  noCatalog: f => { f.catalog = f.catalog.replace(
    '"check-668-duel-response.js",', '"check-668X-duel-response.js",'); },
  noAudit475: f => { f.audit475 = f.audit475.replace(
    'C.tests.length === ' + require("./qa-test-catalog.js").tests.length,
    'C.tests.length === 990'); },
  noNotice: f => { f.notice = f.notice.replace('【新副本内容】', '【668X】'); },
};
module.exports = injects;
module.exports.expected = expected;
