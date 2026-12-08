// 【影眼组幻梦师帕琦琦】掉落内容：2 张牌 + 2 件饰品（2026-11-29）。
// 自建注册 IIFE，仿 data-tenri-jamin-content.js：展开进 eliteCards / cardCodex / eliteUnlocks，
// 饰品由 data-future-relics.js 末尾并入 GameDataFutureRelics，使 hasHuntDrop /
// 讨伐任务 / 管家手册自动纳入该精英。立绘与 BGM 取自「研究所素材」包，逐字节复制，
// 未压缩、未转码、未裁 padding（ pakiki.34df257b.webp / pakiki.fc9e11ec.ogg ）。
window.GameDataTenriPakikiContent = {
  cards: [
    { name: "淫杀", enemy: "tenri_pakiki", price: 2000, type: "slash", pleasureKill: true,
      // 345：淫杀造成的是「等同于魔力值的快乐属性伤害」，结算载荷与
      // 【快乐玩具】转换出的淫杀都带 magicDamage / scale:"magic"；唯独这张
      // 实体掉落牌的牌面缺字段，被 CardUtils.isPhysicalSingleKill 误判成
      // 「物理单体【杀】」——女王之尾据此本该触发，却因走 usePleasureKill
      // 专用结算绕过 attack-flow 的 prepareQueenTail / modifySlashDamage，
      // 呈现「不转换、不播台词、不弃牌追击」的半触发状态。牌面补齐魔法
      // 口径后，三种淫杀形态统一按设计不触发女王之尾（它只管物理单体杀）。
      magicDamage: true, scale: "magic", attackType: "magic",
      suits: { "♠": 1, "♥": 1, "♣": 1, "♦": 1 },
      text: "指定敌方一名角色，对其造成等同于你魔力值的快乐属性伤害，并施加“敏感”标记，持续2回合。拥有“敏感”标记的角色受到快乐属性伤害翻倍。使用此牌需消耗1点淫气。" },
    { name: "零头小利", enemy: "tenri_pakiki", price: 1300, type: "tactic", smallProfit: true, targetless: true,
      suits: { "♠": 1, "♥": 1, "♣": 1, "♦": 1 },
      text: "使用后展示摸牌堆顶3张牌，你可以选择1张加入手牌，其余2张置入弃牌堆。" },
  ],
  relics: {
    "淫技技师手套": {
      icon: "套", skillType: "active", stats: {},
      activeCard: { name: "淫技技师手套", type: "tactic", pakikiGlove: true },
      effect: "出牌阶段限一次，你可以将红色牌当做【淫杀】使用，不消耗淫气。",
      lore: "帕琦琦是猫耳族与魅魔族混血儿，有魅魔特性和猫耳族外貌，擅长梦魔法。她的能力被魔后艾恩看中，邀请她加入了暗部影眼组，从事谍报工作。",
      source: "【天日国鹰7研究所】影眼组幻梦师帕琦琦 (精英)", enemy: "tenri_pakiki",
    },
    "快乐玩具": {
      icon: "玩", stats: {},
      effect: "锁定技，你手牌里的战术牌视为【淫杀】转换牌，不消耗淫气。",
      lore: "帕琦琦接到了特殊任务，潜入天日国寻找消失很多年的食尸鬼女王“鬼舞辻无零”。她利用梦魔法潜入政府高官梦境，收集了无零的下落。",
      source: "【天日国鹰7研究所】影眼组幻梦师帕琦琦 (精英)", enemy: "tenri_pakiki",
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
  const cards = window.GameDataTenriPakikiContent.cards.flatMap(expand);
  G.eliteCards.push(...cards);
  G.cardCodex.push(...window.GameDataTenriPakikiContent.cards.map(card => ({
    ...cardEntry(card), suitsText: Object.entries(card.suits).map(([s, n]) => `${s}×${n}`).join(" "),
    source: "天日国鹰7研究所·影眼组幻梦师帕琦琦",
  })));
  G.eliteUnlocks ||= {};
  const list = G.eliteUnlocks.tenri_pakiki ||= [];
  cards.forEach(card => { if (!list.includes(card.name)) list.push(card.name); });
  // 饰品在 data-future-relics.js 末尾合并（GameDataFutureRelics 在 startup-app 才定义）。
})();
