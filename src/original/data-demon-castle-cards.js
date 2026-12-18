// 571 魔王城精英掉落 / 商店新战术牌（用户稿「价格4000莉莉丝元」）
// 用户口径「欲就是淫」：两张新牌按统一淫字命名，旧字牌名复用既有【淫杀】。
// 复用 data-cards.js 的 cardFields / makeDeck 字段口径，额外带 571 结算 flag。
// 装配：eliteCards / marketCards / cardCodex / eliteUnlocks 四处同源，
// 让商店、掉落、卡牌图鉴、讨伐任务（BountyRewards.hasHuntDrop）同时生效。
window.GameDataDemonCastleCards = (() => {
  const suits = { "♥": 1, "♦": 1, "♣": 1, "♠": 1 };
  const defs = [
    { name: "淫斗", price: 4000, type: "tactic", pleasureDuel: true, suits,
      text: "指定一名敌方角色。目标先打出1张【淫杀】，然后你与其轮流打出1张【淫杀】，直至任一方未打出。未打出的角色受到最后打出牌的角色造成的等同于其魔力值的魔法伤害。" },
    { name: "淫肉派对", price: 4000, type: "tactic", pleasureParty: true, targetless: true, suits,
      text: "指定所有敌方角色，对其各造成等同于你魔力值的快乐属性伤害。目标角色需要打出1张【淫杀】牌才能抵消。" },
  ];
  const C = window.GameDataCards;
  const card = (d, suit) => ({ ...C.cardFields(d), suit,
    pleasureDuel: !!d.pleasureDuel, pleasureParty: !!d.pleasureParty });
  const cards = defs.flatMap(d => Object.entries(d.suits)
    .flatMap(([suit, n]) => Array.from({ length: n }, () => card(d, suit))));
  const source = "魔国首都布兰迪克：魔王城·四大将普雷希 (精英)";
  const codex = defs.map(d => ({ ...C.cardFields(d),
    pleasureDuel: !!d.pleasureDuel, pleasureParty: !!d.pleasureParty,
    suitsText: Object.entries(d.suits).map(([s, n]) => `${s}×${n}`).join(" "), source }));
  C.eliteCards.push(...cards);
  C.marketCards.push(...cards);
  C.cardCodex.push(...codex);
  // 讨伐任务 / 精英掉落：普雷希携带这两张牌（BountyRewards.hasHuntDrop 依赖此登记）。
  C.eliteUnlocks.four_general_preshi = defs.map(d => d.name);
  return { defs, cards, codex, source };
})();
