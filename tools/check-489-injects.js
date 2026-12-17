// 489 复查护栏 REVERT 注入表：纯内存字符串替换，绝不改磁盘文件。
const expected = {
  noTurnCleanup: ["A1", "B1"],
  noTurnComment: ["A1"],
  noIntentMaxPass: ["A2"],
  noIntentMaxGuard: ["A2", "B1"],
  noHealChain: ["A3", "B1"],
  noGroupLine: ["A3", "B1"],
  noCardUtilsJudge: ["A4", "B1"],
  noSlimeHook: ["A5"],
  noSkillBodies: ["A6", "B1"],
  noNotice: ["A7"],
  noCatalog: ["A7"],
  noSync: ["A7"],
  noCounts: ["A7"],
  noVersion: ["A7"],
  noVmTurn: ["B1"],
};
const injects = {
  noTurnCleanup: f => { f.turnState = f.turnState.replace(
    "unit.usedSwordHeart = false; unit.usedInjection = false; unit.swordHeartColor = null;", ""); },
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
  noNotice: f => { f.notice = f.notice.replace("【489 魔王城 4 只普通怪技能复查", "【489X 复查"); },
  noCatalog: f => { f.catalog = f.catalog.replace('"check-489-demon-castle-skill-audit.js",', ""); },
  noSync: f => { f.agents = f.agents.replace("489 魔王城 4 只普通怪技能复查", "489X 复查"); },
  noCounts: f => { f.audit475 = f.audit475.replace("C.tests.length === 808", "C.tests.length === 772"); },
  noVersion: f => { f.html = f.html.replace(/20260915-569/g, "20260915-540"); },
  noVmTurn: f => { f.skills = f.skills.replace(
    "actor.swordHeartColor = color;", "actor.swordHeartColor = \"black\";"); },
};
module.exports = injects;
module.exports.expected = expected;
