// 463 护栏 REVERT 注入表（内存替换，不落盘）与期望精确打红组。
const INJECT = {
  noMuzanX: { "src/original/app-modal-actions.js": [
    ["muzanGhoulUnlock: window.completeMuzanGhoulUnlockEvent,\n", ""]] },
  noRomanX: { "src/original/app-modal-actions.js": [
    ["romanNurseryUnlock: window.completeRomanNurseryUnlockEvent,\n", ""]] },
  noWallHand: { "src/original/muzan-common.js": [
    ["const wallHand = unit => (unit?.hand || []).filter(c => c);",
     "const wallHand = unit => (unit?.hand || []).filter(c => c && !c._pendingDraw);"],
    ["const killCards = unit => wallHand(unit)", "const killCards = unit => visibleHand(unit)"]] },
  noWallDiscard: { "src/original/muzan-blood-wall.js": [
    ["if (card && window.CardUtils?.isKillCard?.(card)) {",
     "if (card && !card._pendingDraw && window.CardUtils?.isKillCard?.(card)) {"]] },
  noResetPayload: { "src/original/ivandi-duel.js": [
    ["!card?.ivandiDuelVirtual ||", "!card?.duelVirtualX ||"]] },
  noXDoc: { ".ohmyagent/AGENTS.md": [
    ["400 罗曼 / 450 无零 / 458 伊万迪三者全部注册",
     "400 罗曼 / 450 无零 / 458 伊万迪未注册"]] },
  noSharedComplete: { "src/original/app-hall-bindings.js": [
    ['bind("[data-roman-nursery-unlock-complete]", window.completeRomanNurseryUnlockEvent);',
     'bind("[data-roman-nursery-unlock-complete]", void 0);']] },
  noBindX: { "src/original/app-modal-actions.js": [
    ["romanNurseryUnlock: window.completeRomanNurseryUnlockEvent,",
     "romanNurseryUnlock: void 0,"]] },
};
const EXPECTED = {
  noRomanX: ["A1"], noMuzanX: ["A1"],
  noWallHand: ["A2", "A12"],
  noWallDiscard: ["A2"],
  noResetPayload: ["A11"],
  noXDoc: ["A9"],
  noSharedComplete: ["A10"],
  noBindX: ["A1"],
};
module.exports = { INJECT, EXPECTED };
