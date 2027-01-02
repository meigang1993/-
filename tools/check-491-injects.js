// 491 护栏 REVERT 注入表：纯内存字符串替换，绝不改磁盘文件。
const expected = {
noGroupOrder: ["A1", "B1"],
noStopSignal: ["A2", "B1"], noStopShape: ["A2", "B1"],
noVm: ["B1"],
};
const injects = {
  noGroupOrder: f => { f.skills = f.skills.replace(
    "    const group = !!u?.isGroupTargetCard?.(cost);\n    if (!cost || (!group && !victim)) {",
    "    if (!cost || !victim) {"); },
  noStopSignal: f => { f.skills = f.skills.replace(
    "        return { card: null, target: null };", "        return null;"); },
  noStopShape: f => { f.skills = f.skills.replace(
    "        return { card: null, target: null };", "        return { card: null };"); },
  noVm: f => { f.skills = f.skills.replace(
    "  function useInjection(state, actor, target, api) {\n    if (actor.usedInjection || stopped(actor)) return true;",
    "  function useInjection(state, actor, target, api) {\n    return true;"); },
};
module.exports = injects;
module.exports.expected = expected;
