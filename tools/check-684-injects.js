// 684 REVERT 注入表：纯内存字符串替换，绝不改磁盘文件。
const drop = (key, text) => F => { F[key] = F[key].replace(text, ""); };
const injects = {
  noCadicisHook: drop("cadicis-responsibility.js",
    "    window.NoaCharmSkills?.onHandGained?.(state, target, cadicis, [card]);\n"),
  noCatherineAbsorbHook: drop("catherine-absorb-skills.js",
    "        window.NoaCharmSkills?.onHandGained?.(state, unit, actor, [gained]);\n"),
  noEdisHook: drop("edis-skills.js",
    "      window.NoaCharmSkills?.onHandGained?.(state, target, actor, [job.card]);\n"),
  noWendyHook: drop("wendy-skills.js",
    "    window.NoaCharmSkills?.onHandGained?.(state, target, actor, [card]);\n"),
  noBossEyeHook: drop("demon-castle-boss-skills.js",
    "      window.NoaCharmSkills?.onHandGained?.(state, owner, u, [given]);\n"),
  noWithererStealHook: drop("ruins-witherer-skills.js",
    "    window.NoaCharmSkills?.onHandGained?.(state, actor, target, [candidate]);\n"),
  noTrainStealHook: drop("underwater-train-target-actions.js",
    "    window.NoaCharmSkills?.onHandGained?.(state, actor, target, [card]);\n"),
  noBakarHook: drop("bakar-core-skills.js",
    "        window.NoaCharmSkills?.onHandGained?.(state, unit, actor, [gained]);\n"),
  noBondiHook: drop("bondi-skills.js",
    "    window.NoaCharmSkills?.onHandGained?.(state, target, actor, [entity]);\n"),
  noCarryParams: F => { F["dargalis-skills.js"] = F["dargalis-skills.js"].replace(
    "window.NoaCharmSkills?.onHandGained?.(state, receiver, actor, unique)",
    "window.NoaCharmSkills?.onHandGained?.(state, receiver)"); },
  noNoaForward: drop("noa-charm-skills.js",
    "    window.ChelseaSkills?.onHandGained?.(state, unit, from, cards);\n"),
  noDedupe: F => { F["chelsea-skills.js"] = F["chelsea-skills.js"].replace(
    "card._chelseaDexDone = true;", "void 0;"); },
  noPileClean: drop("battle-cards-system.js", "    delete landed._chelseaDexDone;\n"),
  noStealAnim: F => { F["chelsea-skills.js"] = F["chelsea-skills.js"].replace(
    'type: "stealCard", fromUid: victim.uid', 'type: "stealCardX", fromUid: victim.uid'); },
  noGiveAnim: F => { F["dargalis-skills.js"] = F["dargalis-skills.js"].replace(
    'type: "giveCards", fromUid: actor.uid', 'type: "giveCardsX", fromUid: actor.uid'); },
  noDrawRedirect: drop("battle-session.js",
    "        window.ChelseaSkills?.onHandGained?.(window.state, recipient, unit, batch);\n"),
  noRelicRedirect: drop("witherer-relic-skills.js",
    "      window.ChelseaSkills?.onHandGained?.(state, recipient, unit, [card]);\n"),
  noCatalog: F => { F.catalog = F.catalog.replace('"test-684-transfer-dexterity-live.js",', '"test-684-x.js",'); },
  noLiveAssert: F => { F.live = F.live.replace('ck("S1 怪盗神影手有真实 stealCard 移牌动画', 'ck("S1X 怪盗神影手'); },
  noDiary: F => { F.diary = F.diary.replace("## §684", "## 684-OLD"); },
};
const expected = {
  noCadicisHook: ["A1"], noCatherineAbsorbHook: ["A1"], noEdisHook: ["A1"],
  noWendyHook: ["A1"], noBossEyeHook: ["A1"], noWithererStealHook: ["A1"],
  noTrainStealHook: ["A1"], noBakarHook: ["A1"], noBondiHook: ["A6"],
  noCarryParams: ["A1"], noNoaForward: ["A2"], noDedupe: ["A2"], noPileClean: ["A2"],
  noStealAnim: ["A3"], noGiveAnim: ["A3"], noDrawRedirect: ["A4"], noRelicRedirect: ["A4"],
  noCatalog: ["A5"], noLiveAssert: ["A5"], noDiary: ["A5"],
};
module.exports = injects;
module.exports.expected = expected;
