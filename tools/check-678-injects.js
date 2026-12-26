// 678 REVERT 注入表：纯内存字符串替换，绝不改磁盘文件。
const injects = {
  noGate: F => { F.coreChar = F.coreChar.replace(
    /    \/\/ 678：带 unlockFlag[\s\S]*?if \(gate && !core\.flags\?\.\[gate\]\) return outcomes\.rejected;\n/, ""); },
  noTriggerClear: F => { F.runRewards = F.runRewards.replace(
    "    window.DargalisUnlockEvents?.triggerClear?.(state, run);\n", "").replace(
    "    window.ChelseaUnlockEvents?.triggerClear?.(state, run);\n", ""); },
  noRunParty: F => { F.dargalisEvents = F.dargalisEvents.replace(
    "state.explore?.activeParty || run?.activeParty || run?.party\n      || state.party || []",
    "state.explore?.activeParty || state.party || []"); },
  noHallChain: F => { F.hall = F.hall.replace(
    "    if (window.DargalisUnlockEvents?.triggerPending?.(state)) return;  // 677\n", "").replace(
    "    if (window.ChelseaUnlockEvents?.triggerPending?.(state)) return;  // 677\n", ""); },
  noButlerSync: F => { F.butler = F.butler.replace(
    "    const tpls = Array.isArray(window.GameData?.characters) ? window.GameData.characters : [];",
    "    const tpls = [];"); },
  noBondPool: F => { F.bondGen = F.bondGen.replace(
    "    const all = Array.isArray(state.chars) ? state.chars : [];",
    "    const all = [];"); },
  noLiveAssert: F => { F.live = F.live.replace('ck("F1', 'ck("FX'); },
  noCatalog: F => { F.catalog = F.catalog.replace(
    '"test-678-unlock-flow-butler-bond-live.js",', '"test-678-x.js",'); },
  noVersionSync: F => { F.html = F.html.replace(/20260915-\d+/, "20260915-1"); },
};
const expected = {
  noGate: ["A1"], noTriggerClear: ["A2"], noRunParty: ["A2"], noHallChain: ["A3"],
  noButlerSync: ["A4"], noBondPool: ["A5"], noLiveAssert: ["A6"], noCatalog: ["A7"],
  noVersionSync: ["A8"],
};
module.exports = injects;
module.exports.expected = expected;
