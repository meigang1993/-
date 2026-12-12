// 464 护栏 REVERT 注入表（内存替换，不落盘）与期望精确打红组。
const INJECT = {
  noMuzanX: { "src/original/app-modal-actions.js": [
    ["muzanGhoulUnlock: window.completeMuzanGhoulUnlockEvent,\n", ""]] },
  noSharedComplete: { "src/original/app-hall-bindings.js": [
    ['bind("[data-muzan-ghoul-unlock-complete]", window.completeMuzanGhoulUnlockEvent);',
     'bind("[data-muzan-ghoul-unlock-complete]", void 0);']] },
  noPreDraw: { "src/original/ivandi-duel.js": [
    ["    const drawnA = actor.hp > 0 ? (draw?.(actor, 1, b) ?? []) : [];\n"
     + "    const drawnT = target.hp > 0 ? (draw?.(target, 1, b) ?? []) : [];",
     "    const drawnA = [];\n    const drawnT = [];"]] },
  postDraw: { "src/original/ivandi-duel.js": [
    ["    const ok = useCard(state, actor, target, v);",
     "    const ok = useCard(state, actor, target, v);\n    draw?.(actor, 1, b);"]] },
  noPreDrawLog: { "src/original/ivandi-duel.js": [
    ["文武决斗发动，拼杀前各摸一张：", "文武决斗结算完毕："]] },
  noDuelText: { "src/original/data-ivandi.js": [
    ["发动时你与目标角色各摸一张牌，再以此虚拟牌拼杀。", "此虚拟牌结算完毕后，你与目标角色各摸一张牌。"]] },
  noPhysicalText: { "src/original/data-cards.js": [
    ["目标先打出1张物理单体【杀】，然后你与其轮流打出1张物理单体【杀】",
     "目标先打出1张【杀（普攻）】，然后你与其轮流打出1张【杀（普攻）】"]] },
  noMagicText: { "src/original/data-cards.js": [
    ["目标先打出1张魔法单体【杀】，然后你与其轮流打出1张魔法单体【杀】",
     "目标先打出1张【魔杀】，然后你与其轮流打出1张【魔杀】"]] },
  noMagicDamageText: { "src/original/data-cards.js": [
    ["受到等同于该角色魔力的魔法伤害。", "受到等同于该角色魔力的物理伤害。"]] },
  noDuelSlashModule: { "tools/publish-bundles.json": [
    ['    "card-duel-slash.js",\n', '']] },
  noSingleKill: { "src/original/card-duel-slash.js": [
    ['if (!window.CardUtils?.isSingleKill?.(card)) return "";', 'if (false) return "";']] },
  pendingFiltered: { "src/original/card-duel-slash.js": [
    ['if (!window.CardUtils?.isSingleKill?.(card)) return "";',
     'if (card?._pendingDraw || !window.CardUtils?.isSingleKill?.(card)) return "";']] },
  noMagicKind: { "src/original/card-duel-slash.js": [
    ['card?.scale === "magic" || card?.attackType === "magic"', 'false || false']] },
  noNeed: { "src/original/card-duel-slash.js": [
    ['const duelSlashNeed = duelCard => duelCard?.magicDuel ? "magic"\n'
     + '    : duelCard?.duel ? "physical" : "";',
     'const duelSlashNeed = duelCard => "physical";']] },
  noTacticsUse: { "src/original/battle-card-tactics.js": [
    ["const duelSlash = (card, duelCard) => !!window.CardDuelSlash?.isDuelSlash?.(card, duelCard);",
     "const duelSlash = (card) => card?.name === '杀（普攻）' && !card._pendingDraw;"]] },
  noPickerModule: { "tools/publish-bundles.json": [
    ['    "battle-target-line-picker.js",\n', '']] },
  noPickerBind: { "src/original/battle-action-target-bindings.js": [
    ["window.BattleTargetLinePicker?.aim?.(actionState, targetUid);", "void 0;"]] },
  noPrompts: { "src/original/battle-target-line-picker.js": [
    ['    ["gerdaComfort", "unitUid", "格尔达的安慰"],\n', '']] },
  noAwaiting: { "src/original/battle-target-line-picker.js": [
    ['    ["awaitingQueenDecreeUid", "兽女王之命"],\n', '']] },
  noHold: { "src/original/battle-target-line-picker.js": [
    ["    b.targetLineHold = {\n", "    void 0; /*"]] },
  noClearHold: { "src/original/battle-effect-target-line.js": [
    ["    if (event.clearHold && hold && hold.actorUid === event.uid\n"
     + "      && hold.targetUid === uids[0]) delete state.battle.targetLineHold;",
     "    void hold;"]] },
  noTurnCleanup: { "src/original/battle-turn-state.js": [
    ["delete b.targetLineHold; ", ""]] },
  noGlobals: { "src/original/runtime-globals.js": [
    ['"BattleTargetLinePicker", "CardDuelSlash", ', '']] },
  noNotice: { "src/original/update-notice-recent.js": [
    ["【464 无零 X 解锁", "【464X 无零 X 解锁"]] },
  noDocs: { ".ohmyagent/AGENTS.md": [
    ["464 四项复查纪律", "464X 四项复查纪律"]] },
  noQa: { "tools/qa-test-catalog.js": [
    ['"check-464-duel-lines.js",', '"check-464-duel-linesX.js",']] },
};
const EXPECTED = {
  noMuzanX: ["A1"], noSharedComplete: ["A1"],
  noPreDraw: ["B1"], postDraw: ["B1", "B2"], noPreDrawLog: ["B1"],
  noDuelText: ["B3"],
  noPhysicalText: ["C1"], noMagicText: ["C1"], noMagicDamageText: ["C1"],
  noDuelSlashModule: ["C2", "F3"], noSingleKill: ["C2"],
  pendingFiltered: ["C2"], noMagicKind: ["C2"], noNeed: ["C2"],
  noTacticsUse: ["C3"],
  noPickerModule: ["D1", "F3"], noPickerBind: ["D2"],
  noPrompts: ["D3"], noAwaiting: ["D3"], noHold: ["D2"],
  noClearHold: ["D4"], noTurnCleanup: ["D4"], noGlobals: ["F3"],
  noNotice: ["F1"], noDocs: ["F2"], noQa: ["F2"],
};
module.exports = { INJECT, EXPECTED };
