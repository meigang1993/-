// 680 REVERT 注入表：纯内存字符串替换，绝不改磁盘文件。
const injects = {
  noOpenPick: F => { F.chelsea = F.chelsea.replace('    return openPick(state, unit, victim);',
    '    return resolvePhantomPick(state, unit, victim, core.visibleHand(victim)[0]);'); },
  noPhantomDispatch: F => { F.responses = F.responses.replace(
    'if (p.mode === "chelseaPhantom") { if (shown)', 'if (p.mode === "chelseaPhantomX") { if (shown)'); },
  noStolenGuard: F => { F.chelsea = F.chelsea.replace(
    "if (!card.stolenFromUid && !card.originSide) card.stolenFromUid = victim.uid;", "void 0;"); },
  noOnceFlag: F => { F.once = F.once.replace('    ["dargalisCarry", "usedDargalisCarry"],\n', ""); },
  noCarryCost: F => { F.access = F.access.replace(', cost: "cards" },', " },"); },
  noBagChoice: F => { F.cost = F.cost.replace(" || !!card?.dargalisCarry", ""); },
  noAILink: F => { F.aiMoves = F.aiMoves.replace("if (skill?.dargalisCarry) {",
    "if (skill?.dargalisCarryX) {"); },
  noGiveCards: F => { F.dargalis = F.dargalis.replace('type: "giveCards"', 'type: "giveCardsX"'); },
  noLiveAssert: F => { F.live = F.live.replace('ck("S9 选择手牌真实点击链', 'ck("S9X 选择手牌真实点击链'); },
  noCatalog: F => { F.catalog = F.catalog.replace('"check-680-new-character-skills-recheck.js",', '"check-680-x.js",'); },
  noPhantomSave: F => { F.compact = F.compact.replace('"chelseaPhantomHand", ', ""); },
  noTargetGuard: F => { F.targeting = F.targeting.replace(
    "if (card.dargalisCarry && target.uid === actor.uid) return false;", "void 0;"); },
  noChoiceGuard: F => { F.targeting = F.targeting.replace(
    "!card.dargalisCarry && !card.demonPoker", "!card.demonPoker"); },
  noUITarget: F => { F.uiTarget = F.uiTarget.replace(
    "if (card?.dargalisCarry) allowed = unitData.side === actorSide(battle)",
    "if (card?.dargalisCarryX) allowed = unitData.side === actorSide(battle)"); },
  noUIReady: F => { F.handState = F.handState.replace(
    "card?.allyTarget && !card?.dargalisCarry", "card?.allyTarget"); },
  noDoubleClick: F => { F.handBindings = F.handBindings.replace(
    "      && !skillCard?.dargalisCarry\n", ""); },
  noLive680: F => { F.live680 = F.live680.replace('ck("S8 UI 目标可选态', 'ck("S8X UI 目标可选态'); },
  noVersionSync: F => { F.html = F.html.replace(/20260915-\d+/, "20260915-1"); },
};
const expected = {
  noOpenPick: ["A1"], noPhantomDispatch: ["A1"], noStolenGuard: ["A2"],
  noOnceFlag: ["A3"], noCarryCost: ["A4"], noBagChoice: ["A4"], noAILink: ["A4"],
  noGiveCards: ["A5"], noLiveAssert: ["A7"], noCatalog: ["A7"], noVersionSync: ["A8"],
  noPhantomSave: ["A3"], noTargetGuard: ["A4"], noChoiceGuard: ["A4"], noUITarget: ["A4"],
  noUIReady: ["A4"], noDoubleClick: ["A4"], noLive680: ["A7"],
};
module.exports = injects;
module.exports.expected = expected;
