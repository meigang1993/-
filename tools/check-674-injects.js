// 674 ⭐【淫气改造】重做稿护栏 REVERT 注入表：纯内存字符串替换，绝不改磁盘文件。
const expected = {
  noName: ["A1"], noIntentText: ["A1"], noLineTip: ["A1"],
  noFreeRemove: ["A2"], noBonus: ["A3", "A7"], noUiSync: ["A3"],
  noHitLine: ["A4"], noHook: ["A4"], noLegacy: ["A5"],
  noCatalog: ["A6"], noAudit475: ["A6"], noNotice: ["A6"],
};
const injects = {
  noName: f => { ["chars", "lineData", "docs"].forEach(k => {
    f[k] = f[k].replace(/淫气改造/g, "魅力改造"); }); },
  noIntentText: f => { f.chars = f.chars.replace(
    "你淫气上限额外+X（X为你手牌上限）。", "你使用【杀】牌不消耗淫气。"); },
  noLineTip: f => { f.docs = f.docs.replace(
    "对男性角色造成伤害台词：全部！全部进来！！", "台词：全部！全部进来！！"); },
  noFreeRemove: f => { f.playability = f.playability.replace(
    "    || window.AbeKarunaBubbleSkills?.isIntentFree?.(card)\n",
    "    || window.AbeKarunaBubbleSkills?.isIntentFree?.(card)\n    || window.NoaCharmSkills?.noIntentCost?.(actor, card)\n"); },
  noBonus: f => { f.noa = f.noa.replace(
    "return isNoa(unit) && hasSkill(unit, \"淫气改造\") ? (handLimit(unit) || 0) : 0;",
    "return 0;"); },
  noUiSync: f => { f.uiHand = f.uiHand.replace(
    " + (window.NoaSideEffectSkills?.intentMaxBonus?.(actor) || 0)", ""); },
  noHitLine: f => { f.noa = f.noa.replace(" noaMaleHit: true,", ""); },
  noHook: f => { f.triggers = f.triggers.replace(
    "    window.NoaSideEffectSkills?.afterDamage?.(state, actor, target, card, hpLoss, blockLoss);\n", ""); },
  noLegacy: f => { f.repair = f.repair.replace(
    'unit.skipPlayReason = "淫气改造";', 'unit.skipPlayReason = "改造副作用";'); },
  noCatalog: f => { f.catalog = f.catalog.replace(
    '"check-674-charm-rework.js",', '"check-674X-charm-rework.js",'); },
  noAudit475: f => { f.audit475 = f.audit475.replace(
    "C.tests.length === " + require("./qa-test-catalog.js").tests.length,
    "C.tests.length === 990"); },
  noNotice: f => { f.notice = f.notice.replace("【新副本内容】", "【674X】"); },
};
module.exports = injects;
module.exports.expected = expected;
