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
  noDuelDiscard: { "src/original/ivandi-duel.js": [
    ["const discarded = p.cards.slice();", "const discarded = [];"]] },
  noDuelPut: { "src/original/ivandi-duel.js": [
    ['      window.BattleCards?.putMany?.(b, actor, discarded.map(c.safeDiscard),\n        "discard", { showDiscard: true });',
     "      void 0;"]] },
  noDuelText: { "src/original/data-ivandi.js": [
    ["你可以弃置所有手牌，视为对一名敌方角色使用一张虚拟牌",
     "你可以弃置部分手牌，视为对一名敌方角色使用一张虚拟牌"]] },
  noDuelReason: { "src/original/ivandi-common.js": [
    ['"没有手牌可以弃置"', '"没有手牌"']] },
  noNotice: { "src/original/update-notice-recent.js": [
    ["【463 罗曼 X 解锁", "【463X 罗曼 X 解锁"]] },
  noDocs: { ".ohmyagent/AGENTS.md": [
    ["463 三项复查纪律", "463X 三项复查纪律"]] },
  noQa: { "tools/qa-test-catalog.js": [
    ['"check-463-unlock-wall-duel.js"', '"check-463-unlock-wall-duelX.js"']] },
  noResetPayload: { "src/original/ivandi-duel.js": [
    ["!card?.ivandiDuelVirtual ||", "!card?.duelVirtualX ||"]] },
  noXDoc: { ".ohmyagent/AGENTS.md": [
    ["400 罗曼 / 450 无零 / 458 伊万迪三者全部注册",
     "400 罗曼 / 450 无零 / 458 伊万迪未注册"]] },
  noFixture: { "tools/test-458-ivandi-live.js": [
    ["R.duel.handLeft === 0 && R.duel.putCalls === 1",
     "R.duel.handLeft === 3 && R.duel.putCalls === 0"]] },
  noSharedComplete: { "src/original/app-hall-bindings.js": [
    ['bind("[data-roman-nursery-unlock-complete]", window.completeRomanNurseryUnlockEvent);',
     'bind("[data-roman-nursery-unlock-complete]", void 0);']] },
  noVmComment: { "src/original/ivandi-common.js": [
    ["用户三次重做稿", "用户二次重做稿"]] },
  noEvaluation: { "src/original/data-ivandi.js": [
    ["弃尽手牌换一次决斗", "不弃手牌只比红黑"]] },
  noBindX: { "src/original/app-modal-actions.js": [
    ["romanNurseryUnlock: window.completeRomanNurseryUnlockEvent,",
     "romanNurseryUnlock: void 0,"]] },
};
const EXPECTED = {
  noRomanX: ["A1"], noMuzanX: ["A1"],
  noWallHand: ["A2", "A12"],
  noWallDiscard: ["A2"],
  noDuelDiscard: ["A3"],
  noDuelPut: ["A3"],
  noDuelText: ["A4"],
  noDuelReason: ["A5"],
  noNotice: ["A7"],
  noDocs: ["A8"],
  noQa: ["A8"],
  noResetPayload: ["A11"],
  noXDoc: ["A9"],
  noFixture: ["A6"],
  noSharedComplete: ["A10"],
  noVmComment: ["A5"],
  noEvaluation: ["A4"],
  noBindX: ["A1"],
};
module.exports = { INJECT, EXPECTED };
