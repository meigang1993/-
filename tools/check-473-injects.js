// 473 REVERT 注入表：纯内存字符串替换，绝不改磁盘文件。
// 每项撤销一处 473 修复，要求对应断言组精准打红、其它组保持绿。
const expected = {
  noSuppressionMark: ["B1"], noRevengeMark: ["B2"],
  noMarkApi: ["B3", "C1", "C2"],
  noRecordIcon: ["C1"],
  noHandlerFly: ["C3"],
  noPlainSlash: ["D1"],
  noBondiLegacy: ["D2"],
  noQuickReloadGuard: ["D3"],
  no383Guard: ["B1", "D4"],
  no373Count: ["E1"],
  noCatalog: ["E2"],
  noNotice: ["E3"],
  noDocs: ["E4"],
  noBeastIcon: ["A1"],
  noBondiIcon: ["A2"],
  noIconSource: ["A3"],
};
const injects = {
  noSuppressionMark: f => { f.orc = f.orc.replace(
    '    window.BattleTargetLine?.mark?.(state, actor, target, "火力压制");\n', ""); },
  noRevengeMark: f => { f.bondi = f.bondi.replace(
    '    window.BattleTargetLine?.mark?.(state, target, actor, "以牙还牙");\n', ""); },
  noMarkApi: f => { f.record = f.record.replace(
    "  function mark(state, actor, targets, cardName) {",
    "  function unusedMark(state, actor, targets, cardName) {").replace(
    "  return { record, mark, isSkillLike", "  return { record, isSkillLike"); },
  noRecordIcon: f => { f.record = f.record.replaceAll(
    "      icon: icon.text, iconHtml: icon.html, iconKind: icon.kind,\n", ""); },
  noHandlerFly: f => { f.handler = f.handler.replace(
    "iconFlight.fly(state, event, active)", "false"); },
  noPlainSlash: f => { f.orc = f.orc.replace(
    'originalName === "杀（普攻）" && !card.virtual && !card._pendingDraw',
    "!card.virtual"); },
  noBondiLegacy: f => { f.bondi = f.bondi.replace(
    'sourceCard?._skill || sourceCard?.type === "consume" ||', ""); },
  noQuickReloadGuard: f => { f.cardUtils = f.cardUtils.replace(
    "window.CardUtils =", "// 快速装弹 残留\nwindow.CardUtils ="); },
  no383Guard: f => { f.orc = f.orc.replace(
    "window.BattleLines?.skill(state, actor, \"火力压制\", target);",
    "window.BattleEffectCardDOM.front(card);"); },
  no373Count: f => { f.g373 = f.g373.replace("marks.length === 26", "marks.length === 23"); },
  noCatalog: f => { f.catalog = f.catalog.replace(
    '"test-473-leftover-skill-lines-live.js",', '"test-473-removed-live.js",'); },
  noNotice: f => { f.notice = f.notice.replace("【628 四项复查 / 公告清理", "【628X 公告清理"); },
  noDocs: f => { f.agents = f.agents.replace(/473/g, "472"); },
  noBeastIcon: f => { f.beastData = f.beastData.replace(
    'name: "火力压制", type: "passive", icon: "⭐"',
    'name: "火力压制", type: "active", icon: "⚔️"'); },
  noBondiIcon: f => { f.bondiData = f.bondiData.replace(
    'name: "以牙还牙", type: "passive", icon: "⭐"',
    'name: "以牙还牙", type: "active", icon: "⚔️"'); },
  noIconSource: f => { f.icon = f.icon.replace(
    "const model = () => window.UICommonSkillModel?.() || null;",
    "const model = () => null;"); },
};
module.exports = injects;
module.exports.expected = expected;
