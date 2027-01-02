// 623 护栏 REVERT 注入表：纯内存字符串替换，绝不改磁盘文件（618 全局替换纪律）。
const expected = {
noOnceFlag: ["A1"],
noPairGuard: ["A1"], noElixirGuard: ["A1"],
noMilkPair: ["A1", "A3"], noArmorPass: ["A2"],
noHandLimit: ["A2", "A3"], noDeadTarget: ["A2"],
noArt: ["A4"],
noLive: ["A7"],
};
const injects = {
  noOnceFlag: f => { f.once = f.once.split('["alwenQueenMilk", "usedAlwenQueenMilk"],').join(""); },
  noPairGuard: f => { f.playability = f.playability.split("if (card.alwenQueenMilk && window.DemonCastleMavicaSkills?.milkPair\n      && !window.DemonCastleMavicaSkills.milkPair(actor)) return true;").join(""); },
  noElixirGuard: f => { f.playability = f.playability.split("if (card.flowerElixir && !sameSideUnits(battle, actor).some(").join(""); },
  noMilkPair: f => { f.skills = f.skills.split("function milkPair(actor) {").join("function milkPairX(actor) {"); },
  noArmorPass: f => { f.damageHit = f.damageHit.split("if (slashCap !== \"zero\")").join("state, effectiveActor, target, card, hpLoss))"); },
  noHandLimit: f => { f.effects = f.effects.split("window.BattleRuntimeHelpers?.().handLimit?.(target)\n      ?? Math.max(0, target?.stats?.handLimit || 0);").join("window.BattleRuntimeHelpers?.handLimit?.(b, target)\n      ?? target.handLimit ?? 4;"); },
  noDeadTarget: f => { f.targeting = f.targeting.split("&& (u.hp > 0 || (!!card?.flowerElixir").join("&& u.hp > 0);"); },
  noArt: f => { f.art = f.art.split('"风杀": "./assets/generated/cards/card-art-wind-slash.c65a3a8b.webp"').join('"风杀X": "./assets/generated/cards/card-art-wind-slash.c65a3a8b.webp"'); },
  noLive: f => { f.live = f.live.split('ck("C9').join('ckX("C9'); },
};
module.exports = injects;
module.exports.expected = expected;
