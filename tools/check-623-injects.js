// 623 护栏 REVERT 注入表：纯内存字符串替换，绝不改磁盘文件（618 全局替换纪律）。
const expected = {
  noTurnReset: ["A1"], noOnceFlag: ["A1"], noNormalGuard: ["A1"],
  noRelicAccess: ["A1"], noPairGuard: ["A1"], noElixirGuard: ["A1"],
  noMilkPair: ["A1", "A3"], noArmorPass: ["A2"],
  noHandLimit: ["A2", "A3"], noDeadTarget: ["A2"], noSelfAliveGuard: ["A2"],
  noArt: ["A4"], noNotice: ["A6"], noCatalog: ["A6"], noAudit: ["A6"],
  noVersion: ["A6"], noLive: ["A7"], no399: ["A8"],
};
const injects = {
  noTurnReset: f => { f.turnState = f.turnState.split("unit.usedAlwenQueenMilk = false;").join(""); },
  noOnceFlag: f => { f.once = f.once.split('["alwenQueenMilk", "usedAlwenQueenMilk"],').join(""); },
  noNormalGuard: f => { f.choose = f.choose.split("&& !mavicaMilk(normalSkill)) return normalSkill;").join(") return normalSkill;"); },
  noRelicAccess: f => { f.playability = f.playability.split(': card?.alwenQueenMilk ? "阿娜温女王母乳" : null;').join(": null;"); },
  noPairGuard: f => { f.playability = f.playability.split("if (card.alwenQueenMilk && window.DemonCastleMavicaSkills?.milkPair\n      && !window.DemonCastleMavicaSkills.milkPair(actor)) return true;").join(""); },
  noElixirGuard: f => { f.playability = f.playability.split("if (card.flowerElixir && !sameSideUnits(battle, actor)\n      .some(unit => unit.uid !== actor?.uid && unit.hp <= 0)) return true;").join(""); },
  noMilkPair: f => { f.skills = f.skills.split("function milkPair(actor) {").join("function milkPairX(actor) {"); },
  noArmorPass: f => { f.damageHit = f.damageHit.split("state, effectiveActor, target, card, hpLoss, blocked))").join("state, effectiveActor, target, card, hpLoss))"); },
  noHandLimit: f => { f.effects = f.effects.split("window.BattleRuntimeHelpers?.().handLimit?.(target)\n      ?? Math.max(0, target?.stats?.handLimit || 0);").join("window.BattleRuntimeHelpers?.handLimit?.(b, target)\n      ?? target.handLimit ?? 4;"); },
  noDeadTarget: f => { f.targeting = f.targeting.split("&& (u.hp > 0 || !!card?.flowerElixir));").join("&& u.hp > 0);"); },
  noSelfAliveGuard: f => { f.targeting = f.targeting.split("card?.allyTarget && !card.flowerElixir && !card.supportChoice").join("card?.allyTarget && !card.supportChoice"); },
  noArt: f => { f.art = f.art.split('"风杀": "./assets/generated/cards/card-art-wind-slash.c65a3a8b.webp"').join('"风杀X": "./assets/generated/cards/card-art-wind-slash.c65a3a8b.webp"'); },
  noNotice: f => { f.notice = f.notice.split("【623 玛薇卡技能卡牌饰品复查 / 英雄级贝丝妲出牌复测】").join("【623X 玛薇卡技能卡牌饰品复查】"); },
  noCatalog: f => { f.catalog = f.catalog.split('"check-623-mavica-recheck.js",').join('"check-623-mavica-recheck-x.js",'); },
  noAudit: f => { f.audit475 = f.audit475.split("C.tests.length === 910").join("C.tests.length === 895"); },
  noVersion: f => { f.html = f.html.split("20260915-659").join("20260915-589"); },
  noLive: f => { f.live = f.live.split('ck("C9').join('ckX("C9'); },
  no399: f => { f.style399 = f.style399.split("dataFiles.length === 46 && skills.length === 204").join("dataFiles.length === 40 && skills.length === 198"); },
};
module.exports = injects;
module.exports.expected = expected;
