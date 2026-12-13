// 472 REVERT 注入表：纯内存字符串替换，绝不改磁盘文件。
// 每项 = 撤销一处修复，要求对应断言组精准打红、其它组保持绿。
const expected = {
  noIconOf: ["C2"],
  noRecordIcon: ["C1"],
  noHandlerFly: ["C3"],
  noTargetless: ["C4"],
  no383Guard: ["C5"],
  noIconModule: ["D1"],
  noFlightModule: ["D1"],
  noGlobals: ["D2"],
  noCss: ["D3"],
  noCatalog: ["D4"],
  noMagatama: ["A3"],
  noDedupe: ["B4"],
  noBadge: ["B3"],
  noSharedGeometry: ["B2"],
  noRunAnim: ["B5"],
};
const injects = {
  noIconOf: f => { f.record = f.record.replace(
    "window.BattleSkillIcon?.of?.(card, actor)", "null"); },
  noRecordIcon: f => { f.record = f.record.replace(
    "      icon: icon.text, iconHtml: icon.html, iconKind: icon.kind,\n", ""); },
  noHandlerFly: f => { f.handler = f.handler.replace(
    "iconFlight.fly(state, event, active)", "false"); },
  noTargetless: f => { f.play = f.play.replace(
    "async function flyTargetlessSkillIcon", "async function unusedTargetlessIcon"); },
  no383Guard: f => { f.play = f.play.replace(
    "    if (isSkillCard(playedSource) || isSkillCard(played)) return commit();\n", ""); },
  noIconModule: f => { f.bundles = f.bundles.replace(
    '"battle-skill-icon.js",\n', ""); },
  noFlightModule: f => { f.bundles = f.bundles.replace(
    '"battle-skill-icon-flight.js",\n', ""); },
  noGlobals: f => { f.globals = f.globals.replace(
    '"BattleSkillIcon", "BattleSkillIconFlight", ', ""); },
  noCss: f => { f.styles = f.styles.replace(
    '    "./battle-skill-icon-flight.css",\n', ""); },
  noCatalog: f => { f.catalog = f.catalog.replace(
    '"check-472-skill-icon-flight.js",', '"check-472-removed.js",'); },
  noMagatama: f => { f.icon = f.icon.replace(
    "const svg = magatama(skill);", 'const svg = "";'); },
  noDedupe: f => { f.flight = f.flight.replace(
    'if (event.card) event.card._skillIconFlightDone = true;\n', ""); },
  noBadge: f => { f.flight = f.flight.replace(
    "className = `skill-icon-flight", "className = `plain-badge"); },
  noSharedGeometry: f => { f.flight = f.flight.replace(
    "from: center(from), to: center(to)", "from: { x: 0, y: 0 }, to: { x: 1, y: 1 }"); },
  noRunAnim: f => { f.flight = f.flight.replace(
    "await runAnim(el, [", "await Promise.resolve(["); },
};
module.exports = injects;
module.exports.expected = expected;
