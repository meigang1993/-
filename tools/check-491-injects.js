// 491 护栏 REVERT 注入表：纯内存字符串替换，绝不改磁盘文件。
const expected = {
  noGroupSkip: ["A1", "B1"], noGroupOrder: ["A1", "B1"],
  noStopSignal: ["A2", "B1"], noStopShape: ["A2", "B1"],
  noNotice: ["A5"], noCounts: ["A5"], noVm: ["B1"],
};
const injects = {
  noGroupSkip: f => { f.skills = f.skills.replace("if (!cost || (!group && !victim)) {",
    "if (!cost || !victim) {"); },
  noGroupOrder: f => { f.skills = f.skills.replace(
    "    const group = !!u?.isGroupTargetCard?.(cost);\n    if (!cost || (!group && !victim)) {",
    "    if (!cost || !victim) {"); },
  noStopSignal: f => { f.skills = f.skills.replace(
    "        return { card: null, target: null };", "        return null;"); },
  noStopShape: f => { f.skills = f.skills.replace(
    "        return { card: null, target: null };", "        return { card: null };"); },
  noNotice: f => { f.notice = f.notice.replace("【491 魔王城 4 只普通怪技能第四轮复查", "【491X 魔王城 4 只普通怪技能第四轮复查"); },
  noCounts: f => { f.audit475 = f.audit475.replace("C.tests.length === 788", "C.tests.length === 778"); },
  noVm: f => { f.skills = f.skills.replace(
    "  function useInjection(state, actor, target, api) {\n    if (actor.usedInjection || stopped(actor)) return true;",
    "  function useInjection(state, actor, target, api) {\n    return true;"); },
};
module.exports = injects;
module.exports.expected = expected;
