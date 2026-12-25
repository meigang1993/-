// 464 护栏 REVERT 注入表（内存替换，不落盘）与期望精确打红组。
// 670：删除只服务已过期时点快照断言（B1/B2/B3/C2/D3 及 664 已删 F1/F2）的
// REVERT 组；保留的组全部对应当前有效断言 A1/C1/C3/D1/D2/D4/F3。
const INJECT = {
  noMuzanX: { "src/original/app-modal-actions.js": [
    ["muzanGhoulUnlock: window.completeMuzanGhoulUnlockEvent,\n", ""]] },
  noSharedComplete: { "src/original/app-hall-bindings.js": [
    ['bind("[data-muzan-ghoul-unlock-complete]", window.completeMuzanGhoulUnlockEvent);',
     'bind("[data-muzan-ghoul-unlock-complete]", void 0);']] },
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
  noTacticsUse: { "src/original/battle-card-tactics.js": [
    ["const duelSlash = (card, duelCard) => !!window.CardDuelSlash?.isDuelSlash?.(card, duelCard);",
     "const duelSlash = (card) => card?.name === '杀（普攻）' && !card._pendingDraw;"]] },
  noPickerModule: { "tools/publish-bundles.json": [
    ['    "battle-target-line-picker.js",\n', '']] },
  noPickerBind: { "src/original/battle-action-target-bindings.js": [
    ["window.BattleTargetLinePicker?.aim?.(actionState, targetUid);", "void 0;"]] },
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
};
const EXPECTED = {
  noMuzanX: ["A1"], noSharedComplete: ["A1"],
  noPhysicalText: ["C1"], noMagicText: ["C1"], noMagicDamageText: ["C1"],
  noDuelSlashModule: ["F3"], noTacticsUse: ["C3"],
  noPickerModule: ["D1", "F3"], noPickerBind: ["D2"], noHold: ["D2"],
  noClearHold: ["D4"], noTurnCleanup: ["D4"], noGlobals: ["F3"],
};
module.exports = { INJECT, EXPECTED };
