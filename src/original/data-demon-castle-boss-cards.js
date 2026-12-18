// 591 魔后艾恩掉落 / 商店新牌（用户稿「速杀 5000 莉莉丝元」「整理箱 6000 莉莉丝元」）
// 装配与 571 同款：eliteCards / marketCards / cardCodex / eliteUnlocks 四处同源，
// 让商店、掉落、卡牌图鉴、讨伐任务（BountyRewards.hasHuntDrop）同时生效。
// 速杀是实体【杀】牌：消耗 1 点淫气、可用【闪】抵消走既有攻击流程，
// 伤害等同速度值由 DemonCastleBossCardEffects.speedKillAmount 在统一攻击链内改写。
window.GameDataDemonCastleBossCards = (() => {
  const suits = { "♥": 1, "♦": 1, "♣": 1, "♠": 1 };
  const defs = [
    { name: "速杀", price: 5000, type: "slash", speedKill: true, suits,
      text: "对敌方一名角色造成等同于你速度值的伤害。指定目标时，若你的速度大于目标角色，此【杀】造成的伤害翻倍。需要消耗1点淫气，可以使用闪抵消。" },
    { name: "整理箱", price: 6000, type: "consume", organizeBox: true,
      targetless: true, allyTarget: true, suits,
      text: "对自己使用，弃置所有手牌，然后摸等量的牌。" },
  ];
  const C = window.GameDataCards;
  const card = (d, suit) => ({ ...C.cardFields(d), suit,
    speedKill: !!d.speedKill, organizeBox: !!d.organizeBox });
  const cards = defs.flatMap(d => Object.entries(d.suits)
    .flatMap(([suit, n]) => Array.from({ length: n }, () => card(d, suit))));
  const source = "魔国首都布兰迪克：魔王城·魔后艾恩 (领主)";
  const codex = defs.map(d => ({ ...C.cardFields(d),
    speedKill: !!d.speedKill, organizeBox: !!d.organizeBox,
    suitsText: Object.entries(d.suits).map(([s, n]) => `${s}×${n}`).join(" "), source }));
  C.eliteCards.push(...cards);
  C.marketCards.push(...cards);
  C.cardCodex.push(...codex);
  // 讨伐任务 / 领主掉落：艾恩携带这两张牌。
  C.eliteUnlocks.demon_queen_ein = defs.map(d => d.name);
  return { defs, cards, codex, source };
})();
