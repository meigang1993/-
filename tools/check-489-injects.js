// 489 复查护栏 REVERT 注入表：纯内存字符串替换，绝不改磁盘文件。
const expected = {
noTurnComment: ["A1"],
noIntentMaxPass: ["A2"],
noIntentMaxGuard: ["A2", "B1"],
noHealChain: ["A3", "B1"],
noGroupLine: ["A3", "B1"],
noCardUtilsJudge: ["A4", "B1"],
noSlimeHook: ["A5"],
noSkillBodies: ["A6", "B1"],
noVmTurn: ["B1"],
};
const injects = {
  noTurnComment: f => { f.turnState = f.turnState.replace(
    "489 BUG-1：488 两张主动技能卡的限一次标记与剑心展示颜色必须随回合开始清零", "488 回合清理"); },
  noIntentMaxPass: f => { f.flow = f.flow.replace(
    "afterIntentSpend?.(state, actor, spent, deps.intentMax)",
    "afterIntentSpend?.(state, actor, spent)"); },
  noIntentMaxGuard: f => { f.skills = f.skills.replace(
    "actor.intent = Math.min(Math.max(cap, before), before + 1)",
    "actor.intent = Math.min(cap, before + 1)").replace(
    'const cap = typeof intentMax === "function" ? intentMax(actor)',
    'const cap = Math.max(1, actor.stats?.bloodlust ?? 1)'); },
  noHealChain: f => { f.skills = f.skills.replace(
    "api?.specials?.healUnit?.(state, actor, unit, healCard)",
    "api?.specials?.healUnitXX?.(state, actor, unit, healCard)"); },
  noGroupLine: f => { f.skills = f.skills.replace(
    'line(state, actor, "打针", group ? null : victim)',
    'line(state, actor, "打针", victim)'); },
  noCardUtilsJudge: f => { f.skills = f.skills.replace(
    "U()?.isEntityOrVirtualCard?.(card)", "U()?.isEntityOrVirtualXX?.(card)"); },
  noSlimeHook: f => { f.effects = f.effects.replace(
    "window.DemonCastleSkills?.afterIntentSpend?.(state, actor, 1, deps.intentMax);", ""); },
  noSkillBodies: f => { f.skills = f.skills.replace("function useInjection(state, actor, target, api)", "function useInjectionXX(state, actor, target, api)"); },
  noVmTurn: f => { f.skills = f.skills.replace(
    "actor.swordHeartColor = color;", "actor.swordHeartColor = \"black\";"); },
};
module.exports = injects;
module.exports.expected = expected;
