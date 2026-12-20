// 606 破灭者贝丝妲掉落 / 商店新牌（用户稿「暗杀 4000 莉莉丝元」「冰哈酒 6000」）
// 装配与 591 同款：eliteCards / marketCards / cardCodex / eliteUnlocks 四处同源，
// 让商店、掉落、卡牌图鉴、讨伐任务（BountyRewards.hasHuntDrop）同时生效。
// 暗杀是实体【杀】牌：scale:"magic" 走魔力结算，dark 挂在牌面让
// BattleDamageAttributes 判为暗属性（暗属性攻击特效为既有链），
// curseMark 触发【诅咒】标记（攻/魔 -50%，持续一轮回合）。
window.GameDataDemonCastleBestaCards = (() => {
  const suits = { "♥": 1, "♦": 1, "♣": 1, "♠": 1 };
  const defs = [
    { name: "暗杀", price: 4000, type: "slash", scale: "magic", dark: true,
      curseMark: true, darkAssassination: true, suits,
      text: "对敌方一名角色造成等同于你魔力值的暗属性伤害，并施加「诅咒」标记，持续一轮回合。拥有此标记的角色攻击力和魔力减少50%。使用此牌需消耗1点淫气，可以使用闪抵消。" },
    { name: "冰哈酒", price: 6000, type: "consume", iceHaLiquor: true,
      targetless: true, allyTarget: true, suits,
      text: "对自己使用，本回合你使用【杀】牌不再消耗淫气。" },
  ];
  const C = window.GameDataCards;
  const card = (d, suit) => ({ ...C.cardFields(d), suit,
    dark: !!d.dark, curseMark: !!d.curseMark,
    darkAssassination: !!d.darkAssassination, iceHaLiquor: !!d.iceHaLiquor });
  const cards = defs.flatMap(d => Object.entries(d.suits)
    .flatMap(([suit, n]) => Array.from({ length: n }, () => card(d, suit))));
  const source = "魔国首都布兰迪克：魔王城·破灭者贝丝妲 (领主)";
  const codex = defs.map(d => ({ ...C.cardFields(d),
    dark: !!d.dark, curseMark: !!d.curseMark,
    darkAssassination: !!d.darkAssassination, iceHaLiquor: !!d.iceHaLiquor,
    suitsText: Object.entries(d.suits).map(([s, n]) => `${s}×${n}`).join(" "), source }));
  C.eliteCards.push(...cards);
  C.marketCards.push(...cards);
  C.cardCodex.push(...codex);
  // 讨伐任务 / 领主掉落：贝丝妲携带这两张牌。
  C.eliteUnlocks.breaker_besta = defs.map(d => d.name);
  return { defs, cards, codex, source };
})();
