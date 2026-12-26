// 680 REVERT 注入表：纯内存字符串替换，绝不改磁盘文件。
const injects = {
  noOpenPick: F => { F.chelsea = F.chelsea.replace('    return openPick(state, unit, victim);',
    '    return resolvePhantomPick(state, unit, victim, core.visibleHand(victim)[0]);'); },
  noPhantomDispatch: F => { F.responses = F.responses.replace(
    'if (p.mode === "chelseaPhantom") { if (shown)', 'if (p.mode === "chelseaPhantomX") { if (shown)'); },
  noStolenGuard: F => { F.chelsea = F.chelsea.replace(
    "if (!card.stolenFromUid && !card.originSide) card.stolenFromUid = victim.uid;", "void 0;"); },
  reAddOnceFlag: F => { F.once = F.once.replace(
    "  ];\n  const SPECIAL", "    [\"dargalisCarry\", \"usedDargalisCarry\"],\n  ];\n  const SPECIAL"); },
  reAddCarryFlagWrite: F => { F.dargalis = F.dargalis.replace(
    "    if (b) { b.selectedBagIndexes = null;",
    "    actor.usedDargalisCarry = true;\n    if (b) { b.selectedBagIndexes = null;"); },
  reAddCarryReject: F => { F.dargalis = F.dargalis.replace(
    "if (!card?.dargalisCarry || !core?.hasSkill(actor, \"异次元搬运\")) return false;",
    "if (!card?.dargalisCarry || !core?.hasSkill(actor, \"异次元搬运\")\n      || actor.usedDargalisCarry) return false;"); },
  reAddTurnStateClear: F => { F.turnState = F.turnState.replace(
    "    unit.chelseaPhantomActive = false;",
    "    unit.chelseaPhantomActive = false; unit.usedDargalisCarry = false;"); },
  noRaptorFirstAlly: F => { F.sword = F.sword.replace(
    "unit.raptorPrincessActive = firstAlly === unit.uid;",
    "unit.raptorPrincessActive = true;"); },
  noLive685: F => { F.live685 = F.live685.replace(
    'ck("S3 迅猛龙姬不是最先行动', 'ck("S3X 迅猛龙姬不是最先行动'); },
  noCarryCost: F => { F.access = F.access.replace(', cost: "cards" },', " },"); },
  noBagChoice: F => { F.cost = F.cost.replace(" || !!card?.dargalisCarry", ""); },
  noAILink: F => { F.aiMoves = F.aiMoves.replace("if (skill?.dargalisCarry) {",
    "if (skill?.dargalisCarryX) {"); },
  noGiveCards: F => { F.dargalis = F.dargalis.replace('type: "giveCards"', 'type: "giveCardsX"'); },
  noLiveAssert: F => { F.live = F.live.replace('ck("S9 选择手牌真实点击链', 'ck("S9X 选择手牌真实点击链'); },
  noCatalog: F => { F.catalog = F.catalog.replace('"check-680-new-character-skills-recheck.js",', '"check-680-x.js",'); },
  noOwnershipFix: F => { F.compact = F.compact.replace(
    "    fixBattleOwnership(data);\n", ""); },
  noDexUnifiedHook: F => { F.noaCharm = F.noaCharm.replace(
    "    window.ChelseaSkills?.onHandGained?.(state, unit, from, cards);\n", ""); },
  noDexDedupe: F => { F.chelsea = F.chelsea.replace(
    "card._chelseaDexDone = true;", "void 0;"); },
  noDexPileClean: F => { F.cardsSystem = F.cardsSystem.replace(
    "    delete landed._chelseaDexDone;\n", ""); },
  noConvertInherit: F => { F.cardUtils = F.cardUtils.replace(
    "window.CardOwnership?.inheritOwnership?.(costCard)", "{}"); },
  noCheckpointFix: F => { F.snapshot = F.snapshot.replace(
    "      window.GameStoreCompact.fixBattleOwnership(data);", ""); },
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
  reAddOnceFlag: ["A3", "A6"], reAddCarryFlagWrite: ["A3"], reAddCarryReject: ["A3"],
  reAddTurnStateClear: ["A3"], noRaptorFirstAlly: ["A11"], noLive685: ["A11"],
  noCarryCost: ["A4"], noBagChoice: ["A4"], noAILink: ["A4"],
  noGiveCards: ["A5"], noLiveAssert: ["A7"], noCatalog: ["A7"], noVersionSync: ["A8"],
  noOwnershipFix: ["A3"], noConvertInherit: ["A9"],
  noDexUnifiedHook: ["A10"], noDexDedupe: ["A10"], noDexPileClean: ["A10"], noCheckpointFix: ["A3"], noPhantomSave: ["A3"], noTargetGuard: ["A4"], noChoiceGuard: ["A4"], noUITarget: ["A4"],
  noUIReady: ["A4"], noDoubleClick: ["A4"], noLive680: ["A7"],
};
module.exports = injects;
module.exports.expected = expected;
