// 620 四大将玛薇卡掉落 / 商店新牌（用户稿「风杀 4000 莉莉丝元」「花妖秘药 10000」）
// 装配与 591/606 同款：eliteCards / marketCards / cardCodex / eliteUnlocks 四处同源，
// 让商店、掉落、卡牌图鉴、讨伐任务（BountyRewards.hasHuntDrop）同时生效。
// 【风杀】是实体【杀】牌：scale:"speed" 走速度结算，wind 挂牌面让
// BattleDamageAttributes 判为风属性；speedGreaterNoResponse 让速度大于目标时不可响应。
// 【花妖秘药】是消耗牌：复活已死亡的我方其他角色并补牌，专用结算见
// demon-castle-mavica-card-effects.js（616/618 同源单一真相源）。
window.GameDataDemonCastleMavicaCards = (() => {
  const suits = { "♥": 1, "♦": 1, "♣": 1, "♠": 1 };
  const defs = [
    { name: "风杀", price: 4000, type: "slash", scale: "speed", wind: true,
      windSlash: true, speedGreaterNoResponse: true, suits,
      text: "对敌方一名角色造成等同于你速度值的风属性伤害。指定目标时，若你的速度大于目标角色，此【杀】不可响应。需要消耗1点淫气，可以被【闪】抵消。" },
    { name: "花妖秘药", price: 10000, type: "consume", flowerElixir: true,
      allyTarget: true, suits,
      text: "对一名已死亡的我方其他角色使用，复活该角色并恢复30%生命值，然后补齐至其手牌上限数量的手牌。" },
  ];
  const C = window.GameDataCards;
  const fields = d => ({
    wind: !!d.wind, windSlash: !!d.windSlash,
    speedGreaterNoResponse: !!d.speedGreaterNoResponse,
    flowerElixir: !!d.flowerElixir,
  });
  const cards = defs.flatMap(d => Object.entries(d.suits)
    .flatMap(([suit, n]) => Array.from({ length: n },
      () => ({ ...C.cardFields(d), suit, ...fields(d) }))));
  const source = "魔国首都布兰迪克：魔王城·四大将玛薇卡 (精英)";
  const codex = defs.map(d => ({ ...C.cardFields(d), ...fields(d),
    suitsText: Object.entries(d.suits).map(([s, n]) => `${s}×${n}`).join(" "), source }));
  C.eliteCards.push(...cards);
  C.marketCards.push(...cards);
  C.cardCodex.push(...codex);
  // 讨伐任务 / 精英掉落：玛薇卡携带这两张牌。
  C.eliteUnlocks.four_general_mavica = defs.map(d => d.name);
  return { defs, cards, codex, source };
})();
