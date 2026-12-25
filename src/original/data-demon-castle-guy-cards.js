// 642 四大将盖伊掉落 / 商店新牌（用户稿「远古记忆 7000」「狂野杀 7000」）
// 装配与 591/606/620/633 同款：eliteCards / marketCards / cardCodex / eliteUnlocks
// 四处同源，让商店、掉落、卡牌图鉴与讨伐任务（BountyRewards.hasHuntDrop）同时生效。
// 【远古记忆】机制参考「蓄力」（下一张战术牌伤害翻倍，层数可叠加）；
// 【狂野杀】是标准实体单体【杀】，伤害走 scale:"attack"，其余效果由
// demon-castle-guy-card-effects.js 的 afterCardPlayed / afterDamage 挂点落地。
// 671：两张牌补齐专属卡图（384×384 暗黑厚涂、去水印、按内容 SHA256 前 8 位命名），
// 已在 card-art.js 注册；此前用户稿未给素材，暂按 type 回退既有同类型卡图。
window.GameDataDemonCastleGuyCards = (() => {
  const suits = { "♥": 1, "♦": 1, "♣": 1, "♠": 1 };
  const defs = [
    { name: "远古记忆", price: 7000, type: "tactic", ancientMemory: true,
      targetless: true, suits,
      text: "对自己使用，使你使用的下一张战术牌伤害翻倍。" },
    { name: "狂野杀", price: 7000, type: "slash", scale: "attack", wildSlash: true,
      suits, text: "对敌方一名角色造成等同于你攻击力的伤害。使用后，你从摸牌堆摸一张【杀】牌，造成伤害后恢复1点淫气。需要消耗1点淫气，可以被【闪】抵消。" },
  ];
  const C = window.GameDataCards;
  const fields = d => ({
    ancientMemory: !!d.ancientMemory, wildSlash: !!d.wildSlash,
    targetless: !!d.targetless,
  });
  const cards = defs.flatMap(d => Object.entries(d.suits)
    .flatMap(([suit, n]) => Array.from({ length: n },
      () => ({ ...C.cardFields(d), suit, ...fields(d) }))));
  const source = "魔国首都布兰迪克：魔王城·四大将盖伊 (精英)";
  const codex = defs.map(d => ({ ...C.cardFields(d), ...fields(d),
    suitsText: Object.entries(d.suits).map(([s, n]) => `${s}×${n}`).join(" "), source }));
  C.eliteCards.push(...cards);
  C.marketCards.push(...cards);
  C.cardCodex.push(...codex);
  // 讨伐任务 / 精英掉落：盖伊携带这两张牌。
  C.eliteUnlocks.four_general_guy = defs.map(d => d.name);
  return { defs, cards, codex, source };
})();
