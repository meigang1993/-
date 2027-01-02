// 490 护栏 REVERT 注入表：纯内存字符串替换，绝不改磁盘文件。
const expected = {
noRampageMax: ["A1", "B1"], noShowable: ["A2", "B1"],
noShowFind: ["A2"], noStoppedSword: ["A3"], noStoppedInjection: ["A3", "B1"],
noStoppedActive: ["A3", "B1"], noStoppedAi: ["A3", "B1"], noSameColorAi: ["A4", "B1"],
noVm: ["B1"],
};
const injects = {
  noRampageMax: f => { f.evaCards = f.evaCards.replace("state, actor, spent, api?.intentMax);",
    "state, actor, spent);"); },
  noShowable: f => { f.skills = f.skills.replace("      && showable)\n", ")\n"); },
  noShowFind: f => { f.skills = f.skills.replace(
    "const shown = vis(actor).find(c => colorOf(c));", "const shown = vis(actor)[0];"); },
  noStoppedSword: f => { f.skills = f.skills.replace(
    "if (actor.usedSwordHeart || stopped(actor)) return true;",
    "if (actor.usedSwordHeart) return true;"); },
  noStoppedInjection: f => { f.skills = f.skills.replace(
    "if (actor.usedInjection || stopped(actor)) return true;",
    "if (actor.usedInjection) return true;"); },
  noStoppedActive: f => { f.skills = f.skills.replace(
    "return !stopped(actor) && has(actor, \"剑心\")",
    "return has(actor, \"剑心\")"); },
  noStoppedAi: f => { f.skills = f.skills.replace(
    "if (!actor || !ctx || stopped(actor) || !window.DemonCastleSkills) return null;",
    "if (!actor || !ctx || !window.DemonCastleSkills) return null;"); },
  noSameColorAi: f => { f.skills = f.skills.replace(
    "const picks = kills.length ? kills\n        : hand.filter(c => c.targetless || c.allyTarget);",
    "const picks = kills;"); },
  noVm: f => { f.skills = f.skills.replace(
    "function aiMove(state, actor, mates, foes, rawHand, canPlay, ctx) {",
    "function aiMove(state, actor, mates, foes, rawHand, canPlay, ctx) { return null;"); },
};
module.exports = injects;
module.exports.expected = expected;
