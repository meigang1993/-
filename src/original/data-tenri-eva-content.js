// 【夏娃重刃】掉落内容：2 张牌 + 2 件饰品（2026-12-02）。
// 自建注册 IIFE，仿 data-tenri-pakiki-content.js：展开进 eliteCards / cardCodex /
// eliteUnlocks；饰品由 data-future-relics.js 末尾并入 GameDataFutureRelics，
// 使 hasHuntDrop / 讨伐任务 / 管家手册自动纳入这位领主。
// 用户稿的旧资源名按全库统一文案写作「淫气」。立绘与 BGM 取自「研究所素材」包，
// 逐字节复制，未压缩、未转码（eva.ef135ba4.webp / eva.c7fe06c3.ogg）。
window.GameDataTenriEvaContent = {
  cards: [
    { name: "拳斗杀", enemy: "tenri_eva", price: 3000, type: "slash", fistKill: true,
      scale: "attack", suits: { "♠": 1, "♥": 1, "♣": 1, "♦": 1 },
      text: "指定敌方一名角色，造成等同于你攻击力的伤害。造成生命值或护甲值伤害后，你获得等量的护甲值。需要消耗1点淫气才能使用。" },
    { name: "大乱杀", enemy: "tenri_eva", price: 3000, type: "slash", rampageKill: true,
      evaRampage: true, sweep: true, allTargets: true, targetless: true,
      suits: { "♠": 1, "♥": 1, "♣": 1, "♦": 1 },
      text: "指定所有敌方角色，造成你攻击力和魔力复合伤害。每名敌方角色需要打出1张单体【杀】和1张【闪】才能抵消。需要消耗1点淫气才能使用。" },
  ],
  relics: {
    "迅捷螳螂刀": {
      icon: "螳", skillType: "trigger", stats: {},
      effect: "锁定技，当你使用实体单体【杀】牌指定目标时，你可以额外指定另一名敌方角色为目标。",
      lore: "竞选魔王比赛失败后，夏娃很高兴，摆脱了魔王枷锁自由了，夏娃开始了旅行生活。",
      source: "【天日国鹰7研究所】夏娃重刃 (BOSS)", enemy: "tenri_eva",
      aiLogic: "玩家侧在选目标阶段手动指定另一名敌方（可不选）；敌方 AI 有多个存活目标时自动追加一名；只剩一个敌人时不发动。",
    },
    "魔王名器": {
      icon: "名", skillType: "active", stats: {},
      activeCard: { name: "魔王名器", type: "tactic", evaMasterwork: true, targetless: true },
      effect: "出牌阶段限一次，当你手牌里有消耗牌时，你可以弃置所有消耗牌，然后摸等量的牌并重置你的淫气。",
      lore: "夏娃在旅行中遭遇魔物猎人，被佩戴了禁魔项圈限制了力量，被卖了。魔物猎人把她卖给了天日国公司三川集团，公司把夏娃改造了，控制她成为了性偶和杀戮机器。",
      source: "【天日国鹰7研究所】夏娃重刃 (BOSS)", enemy: "tenri_eva",
      aiLogic: "手牌有消耗牌时即可发动（淫气耗尽时收益最大），出牌阶段限一次。",
    },
  },
};
(() => {
  const G = window.GameDataCards;
  if (!G) return;
  const cardFields = G.cardFields;
  const cardEntry = item => ({ ...(cardFields ? cardFields(item) : {}), ...item });
  const expand = item => {
    const { suits, ...fields } = cardEntry(item);
    return Object.entries(suits || {}).flatMap(([suit, n]) =>
      Array.from({ length: n }, () => ({ ...fields, suit })));
  };
  const cards = window.GameDataTenriEvaContent.cards.flatMap(expand);
  G.eliteCards.push(...cards);
  G.cardCodex.push(...window.GameDataTenriEvaContent.cards.map(card => ({
    ...cardEntry(card),
    suitsText: Object.entries(card.suits).map(([s, n]) => `${s}×${n}`).join(" "),
    source: "天日国鹰7研究所·夏娃重刃",
  })));
  G.eliteUnlocks ||= {};
  const list = G.eliteUnlocks.tenri_eva ||= [];
  cards.forEach(card => { if (!list.includes(card.name)) list.push(card.name); });
  // 饰品在 data-future-relics.js 末尾合并（GameDataFutureRelics 在 startup-app 才定义）。
})();
