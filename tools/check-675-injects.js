// 675/676 用户稿校正护栏 REVERT 注入表：纯内存字符串替换，绝不改磁盘文件。
// 口径：暗影奇袭时机只留「出牌阶段」四字、完整效果描述保留、无限发动、没有黑牌发动不了、限次与机制说明不进描述；
// 技能名淫气改造；对男角色快乐属性伤害。
const expected = {
  noRaidText: ["A1"], noRaidAiLogic: ["A1"],
  noRaidReady: ["A2", "A5"], noRaidCost: ["A2", "A5"],
  noRaidUnlimited: ["A2", "A5"], noRaidAiSetup: ["A2"],
  noName: ["A3"], noPleasure: ["A4", "A5"],
  noPleasureAmount: ["A4", "A5"], noPleasureText: ["A4"],
  noCatalog: ["A6"], noNotice: ["A6"],
};
const injects = {
  noRaidText: f => { f.besta = f.besta.replace('text: "出牌阶段，你可以指定一名有手牌的敌方角色，弃置一张黑色牌，然后弃置该目标角色两张牌。",',
    'text: "出牌阶段限X次，你可以指定一名有手牌的敌方角色，弃置一张黑色牌，然后弃置该目标角色两张牌（X为你出牌阶段开始时黑色牌数）。",'); },
  noRaidAiLogic: f => { f.besta = f.besta.replace("有黑牌就发动；", "有牌就发动；"); },
  noRaidReady: f => { f.bestaSkills = f.bestaSkills.replace(
    "return visible(actor).some(black);", "return visible(actor).length > 0;"); },
  noRaidCost: f => { f.bestaEffects = f.bestaEffects.replace(
    "const cost = visible(actor).find(black);", "const cost = visible(actor)[0];"); },
  noRaidUnlimited: f => { f.bestaSkills = f.bestaSkills.replace(
    "return visible(actor).some(black);",
    "const limit = 1; return (actor.shadowRaidUses || 0) < limit && visible(actor).some(black);"); },
  noRaidAiSetup: f => { f.bestaAI = f.bestaAI.replace(
    "!S().visible(actor).some(S().black) && setup", "setup"); },
  noName: f => { f.chars = f.chars.replace(/淫气改造/g, "魅力改造"); },
  noPleasure: f => { f.noa = f.noa.replace(
    'magicDamage: true, damageTypes: ["pleasure"], skipCriticalFx: true,\n', ""); },
  noPleasureAmount: f => { f.noa = f.noa.replace(
    "window.TenriPakikiCore?.pleasureAmount?.(state, target, base) ?? base;",
    "base;"); },
  noPleasureText: f => { f.chars = f.chars.replace(
    "各造成等同于你攻击力的快乐属性伤害；", "各造成等同于你攻击力的伤害；"); },
  noCatalog: f => { f.catalog = f.catalog.replace(
    '"check-675-user-corrections.js",', '"check-675X-user-corrections.js",'); },
  noNotice: f => { f.notice = f.notice.replace("【新角色·达尔格力斯】", "【675X】"); },
};
module.exports = injects;
module.exports.expected = expected;
