// 462 解锁链护栏：REVERT 注入表（内存替换，不落盘）与期望精确打红组。
const INJECT = {
  // 把 462 修复退回 458 原样：unlockEvent 内裸 flags → VM 真实结算抛错
  noCoreFlags: { "src/original/local-core-events.js": [
    ["(core.flags.preshiUnlockSeen || unlocked(core, \"preshi\"))",
     "(flags.preshiUnlockSeen || unlocked(core, \"preshi\"))"]] },
  noIvandiEvent: { "src/original/local-core-events.js": [
    ['else if (id === "ivandi" && core.flags.ivandiUnlockPending',
     'else if (false && id === "ivandi" && core.flags.ivandiUnlockPending']] },
  noMuzanEvent: { "src/original/local-core-events.js": [
    ['else if (id === "muzan_ghoul" && core.defeatedElites?.includes("tenri_merged_ghouls")',
     'else if (false && id === "muzan_ghoul" && core.defeatedElites?.includes("tenri_merged_ghouls")']] },
  noMuzanButton: { "src/original/app-hall-bindings.js": [
    ['bind("[data-muzan-ghoul-unlock-complete]", window.completeMuzanGhoulUnlockEvent);',
     'bind("[data-muzan-ghoul-unlock-complete]X", window.completeMuzanGhoulUnlockEvent);']] },
  noIvandiButton: { "src/original/app-hall-bindings.js": [
    ['bind("[data-ivandi-unlock-complete]", window.completeIvandiUnlockEvent);',
     'bind("[data-ivandi-unlock-complete]X", window.completeIvandiUnlockEvent);']] },
  noAutoOpen: { "src/original/muzan-unlock-events.js": [
    ["window.FusedGirlUnlock?.openShop?.(state)", "false"]] },
  noDerivedUnlock: { "src/original/fused-girl-unlock.js": [
    ["function openShop(state) { return isEligible(state); }",
     "function openShop(state) { state.flags.fusedGirlShopOpen = true; return true; }"]] },
  noNurseryEligible: { "src/original/app-render-pages.js": [
    ['if (c.id === "fused_girl") return window.FusedGirlUnlock?.isEligible?.(state) === true;',
     'if (c.id === "fused_girl") return false;']] },
  noUnlockGate: { "src/original/local-core-character.js": [
    ['if (id === "fused_girl" && !window.FusedGirlUnlock?.gate?.(core)) return outcomes.rejected;',
     'if (false) return outcomes.rejected;']] },
  noTriggerClear: { "src/original/extra-unlock-events.js": [
    ["window.IvandiUnlockEvents?.triggerClear?.(state, run);", "void 0;"]] },
  noIvandiModal: { "src/original/villa.js": [
    ['ivandiUnlock: state => window.IvandiUnlockEvents?.ivandiUnlock?.(state) || "",',
     'ivandiUnlock: state => "",']] },
  noMuzanModal: { "src/original/villa.js": [
    ['muzanGhoulUnlock: state => window.MuzanUnlockEvents?.muzanUnlock?.(state) || "",',
     'muzanGhoulUnlock: state => "",']] },
  noHints: { "src/original/data.js": [
    ['fused_girl: "解锁鬼舞辻无零后自动开放兑换，消耗精华宝珠 ×110",', '']] },
  noProgress: { "src/original/unlock-event-progress.js": [
    ["ivandi: state => !!state.flags?.ivandiUnlockSeen || unlocked(state, \"ivandi\"),",
     "ivandi: state => true,"]] },
  noQa: { "tools/qa-test-catalog.js": [
    ['"check-462-unlock-chain.js",', '"check-462-unlock-chainX.js",']] },
  noNotice: { "src/original/update-notice-recent.js": [
    ["【462 三新角色解锁链复查】", "【462X 三新角色解锁链复查】"]] },
};
const EXPECTED = {
  noCoreFlags: ["A1", "A2", "A4"],
  noIvandiEvent: ["A1", "A2"],
  noMuzanEvent: ["A3"],
  noMuzanButton: ["B1"],
  noIvandiButton: ["B4"],
  noAutoOpen: ["B2"],
  noDerivedUnlock: ["B2"],
  noNurseryEligible: ["B3"],
  noUnlockGate: ["B3"],
  noTriggerClear: ["B4"],
  noIvandiModal: ["B4"],
  noMuzanModal: ["B1"],
  noHints: ["B3", "B5"],
  noProgress: ["B5"],
  noQa: ["B7"],
  noNotice: ["B8"],
};
module.exports = { INJECT, EXPECTED };
