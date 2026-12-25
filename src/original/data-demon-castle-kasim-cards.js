// 633 四大将凯西姆掉落 / 商店新牌（用户稿「人鱼肉 6000」「人鱼圣水 6000」）
// 装配与 591/606/620 同款：eliteCards / marketCards / cardCodex / eliteUnlocks 四处同源，
// 让商店、掉落、卡牌图鉴与讨伐任务（BountyRewards.hasHuntDrop）同时生效。
// 两张都是消耗牌：专用结算见 demon-castle-kasim-card-effects.js，
// 由 BattleCombatSkillHooks.handleSkillCard 单一转发（347「包装既有 API」口径）。
// 671：两张牌补齐专属卡图（384×384 暗黑厚涂、去水印、按内容 SHA256 前 8 位命名），
// 已在 card-art.js 注册；此前用户稿未给素材，暂按 type:"consume" 回退愈魔瓶卡图。
window.GameDataDemonCastleKasimCards = (() => {
  const suits = { "♥": 1, "♦": 1, "♣": 1, "♠": 1 };
  const defs = [
    { name: "人鱼肉", price: 6000, type: "consume", mermaidFlesh: true,
      // 「对自己使用」必须走全库 targetless 口径：此前写的 selfTarget 引擎不认，
      // 选择链会把目标判成敌方角色，玩家得点一个敌人才能吃，敌方全灭时直接点不动。
      targetless: true, suits,
      text: "对自己使用，本场战斗提升20%生命最大值并恢复20%生命值。" },
    { name: "人鱼圣水", price: 6000, type: "consume", mermaidHolyWater: true,
      allyTarget: true, suits,
      text: "对我方一名角色使用，消耗该角色手中的所有状态牌，并清除其身上的负面标记。" },
  ];
  const C = window.GameDataCards;
  const fields = d => ({
    mermaidFlesh: !!d.mermaidFlesh, mermaidHolyWater: !!d.mermaidHolyWater,
    targetless: !!d.targetless, allyTarget: !!d.allyTarget,
  });
  const cards = defs.flatMap(d => Object.entries(d.suits)
    .flatMap(([suit, n]) => Array.from({ length: n },
      () => ({ ...C.cardFields(d), suit, ...fields(d) }))));
  const source = "魔国首都布兰迪克：魔王城·四大将凯西姆 (精英)";
  const codex = defs.map(d => ({ ...C.cardFields(d), ...fields(d),
    suitsText: Object.entries(d.suits).map(([s, n]) => `${s}×${n}`).join(" "), source }));
  C.eliteCards.push(...cards);
  C.marketCards.push(...cards);
  C.cardCodex.push(...codex);
  // 讨伐任务 / 精英掉落：凯西姆携带这两张牌。
  C.eliteUnlocks.four_general_kasim = defs.map(d => d.name);
  return { defs, cards, codex, source };
})();
