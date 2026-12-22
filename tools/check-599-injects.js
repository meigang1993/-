// 599 复查护栏 REVERT 注入表：纯内存字符串替换，绝不改磁盘文件。
const expected = {
  noMarkDef: ["A1", "B1", "B2"], noSuitCheck: ["A1", "B2"],
  noAliveCheck: ["A1", "B2"], noEinGuard: ["A1", "B2"],
  noRedBlack: ["A1", "B1"], noTitle: ["A1", "B1", "A3"],
  noExport: ["A1", "B1", "B2"], noInfoExport: ["A1"],
  noUnitHook: ["A1"], noActiveHook: ["A1"],
  noStatusCleanup: ["A1"], noCss: ["A1"],
  noLive599: ["A3"], noCheck591: ["A2"], noLive591: ["A2"],
  noNotice599: ["A4"], noVersion: ["A5"],
  noCatalog: ["A5"], noMemory: ["A4", "A5"],
};
const injects = {
  noMarkDef: f => { f.marks = f.marks.replace(
    "function magicEyeSuitMark(u)", "function magicEyeSuitMarkX(u)"); },
  noSuitCheck: f => { f.marks = f.marks.replace(
    'if (!["♥", "♦", "♠", "♣"].includes(u.magicEyeSuit)) return "";', ""); },
  noAliveCheck: f => { f.marks = f.marks.replace(
    ' || u.hp <= 0) return "";', ') return "";'); },
  noEinGuard: f => { f.marks = f.marks.replace(
    'if (!(u?.ai === "demon_queen_ein" || u?.id === "demon_queen_ein"\n      || u?.ref === "demon_queen_ein") || u.hp <= 0) return "";',
    'if (u.hp <= 0) return "";'); },
  noRedBlack: f => { f.marks = f.marks.replace(
    'const red = u.magicEyeSuit === "♥" || u.magicEyeSuit === "♦";',
    'const red = false;'); },
  noTitle: f => { f.marks = f.marks.replace(
    'title="回归魔眼记录花色 ${u.magicEyeSuit}：当你受到与记录花色相同的实体牌伤害后，你获得所有敌方角色各1张手牌"',
    'title="回归魔眼"');
    f.live599 = f.live599.split("回归魔眼记录花色").join("回归魔眼X"); },
  noExport: f => { f.marks = f.marks.replace(
    "jokerSuitMark, magicEyeSuitMark, artinaSuitMark", "jokerSuitMark, artinaSuitMark"); },
  noInfoExport: f => { f.info = f.info.split(
    "jokerSuitMark, magicEyeSuitMark, artinaSuitMark").join("jokerSuitMark, artinaSuitMark"); },
  noUnitHook: f => { f.units = f.units.replace(
    "${I.jokerSuitMark(unitData)}${I.magicEyeSuitMark(unitData)}",
    "${I.jokerSuitMark(unitData)}"); },
  noActiveHook: f => { f.units = f.units.replace(
    "${I.jokerSuitMark(shown)}${I.magicEyeSuitMark(shown)}",
    "${I.jokerSuitMark(shown)}"); },
  noStatusCleanup: f => { f.status = f.status.replace(
    "599 起改由 GameUIInfoMarks.magicEyeSuitMark", "591 起仍是状态栏胶囊"); },
  noCss: f => { f.css = f.css.replace(
    ".joker-suit-badge.magic-eye-suit-badge {", ".joker-suit-badge.magic-eye-disabled {"); },
  noLive599: f => { f.live599 = f.live599.split(
    "getComputedStyle").join("measureStyleX"); },
  noCheck591: f => { f.check591 = f.check591.replace(
    "function magicEyeSuitMark(u)", "function magicEyeSuitMarkX(u)"); },
  noLive591: f => { f.live591 = f.live591.replace(
    "C.eyeMark.text === C.suit", "C.eyeMarkX.text === C.suit"); },
  noNotice599: f => { f.notice = f.notice.replace("【628 四项复查 / 公告清理", "【628X 公告清理"); },
  noVersion: f => { f.pkg = f.pkg.replace(/"version": "26\.0915\.\d+"/, '"version": "26.0915.001"'); },
  noCatalog: f => { f.catalog = f.catalog.replace(
    '"check-599-magic-eye-suit-badge.js",', '"check-599X.js",'); },
  noMemory: f => { f.agents = f.agents.replace(
    "599 回归魔眼头像花色徽章", "599X 验收"); },
};
module.exports = injects;
module.exports.expected = expected;
