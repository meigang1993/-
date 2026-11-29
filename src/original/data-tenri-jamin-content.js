// 【魔王军枪炮师杰明】掉落内容：2 张战术牌 + 2 件饰品（2026-11-28）。
// 自建注册 IIFE，仿 data-ruins-content.js：展开进 eliteCards / cardCodex / eliteUnlocks，
// 饰品由 data-future-relics.js 末尾并入 GameDataFutureRelics，使 hasHuntDrop /
// 讨伐任务 / 管家手册自动纳入该精英。
// BGM 与立绘取自并行提交的「研究所素材」压缩包，纯字节复制未做任何压缩或转码。
window.GameDataTenriJaminContent = {
  cards: [
    { name: "嘲讽", enemy: "tenri_jamin", price: 2000, type: "tactic", taunt: true, suits: { "♠": 1, "♥": 1, "♣": 1, "♦": 1 }, text: "指定一名有手牌的敌方角色，令其对你使用一张实体单体【杀】。若其没有【杀】牌，则改为你弃置该角色1张手牌。" },
    { name: "支援", enemy: "tenri_jamin", price: 1400, type: "tactic", support: true, supportChoice: true, allyTarget: true, excludeSelf: true, suits: { "♠": 1, "♥": 1, "♣": 1, "♦": 1 }, text: "使用后，从手牌区选择任意1张牌交给我方一名其他角色；选牌并点击该角色即完成，无需再次确认。" },
  ],
  relics: {
    "火龙火箭筒": {
      icon: "筒", skillType: "trigger", stats: {},
      effect: "非锁定技，结束阶段，你可以将手牌中所有【杀】牌置于你的角色牌上（存储牌：移出游戏、不计手牌上限、不能使用/打出/弃置）。下一个回合准备阶段，你弃置所有以此法存储的【杀】牌，对所有敌方角色造成等同于你当前攻击力的火属性伤害。若在此之前阵亡，这些牌直接置入弃牌堆、不触发齐射。敌方仅在手牌【杀】≥3 张时自动发动；玩家侧可选择发动或跳过。",
      lore: "伊迪斯为了躲避天使追杀，和儿子杰明生活在对魔物友好的人类村庄，但某人背叛她们母子俩，惨遭魔物猎人抓捕，将其高价出售。",
      source: "【天日国鹰7研究所】魔王军枪炮师杰明 (精英)", enemy: "tenri_jamin",
      aiLogic: "手牌中的【杀】牌达到3张及以上时自动发动；不足3张不发动。玩家侧走通用「发动/跳过」面板。",
    },
    "战地功勋": {
      icon: "勋", stats: {},
      effect: "锁定技，当你使用实体牌造成伤害并击倒敌方角色后，本场战斗你的基础攻击力和基础魔力各+100%（按发动时的基础数值线性叠加，每次+100%，不复合计算）。加成跨回合保留，射线/离子导弹/火箭筒齐射等按攻击力结算的伤害同步放大；对已阵亡目标的重复伤害、虚拟牌与技能牌均不触发。",
      lore: "杰明为了协助帕琦琦解救食尸鬼女王无零而潜入研究所，帕琦琦信任杰明的能力。",
      source: "【天日国鹰7研究所】魔王军枪炮师杰明 (精英)", enemy: "tenri_jamin",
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
  const cards = window.GameDataTenriJaminContent.cards.flatMap(expand);
  G.eliteCards.push(...cards);
  G.cardCodex.push(...window.GameDataTenriJaminContent.cards.map(card => ({
    ...cardEntry(card), suitsText: Object.entries(card.suits).map(([s, n]) => `${s}×${n}`).join(" "),
    source: "天日国鹰7研究所·魔王军枪炮师杰明",
  })));
  G.eliteUnlocks ||= {};
  const list = G.eliteUnlocks.tenri_jamin ||= [];
  cards.forEach(card => { if (!list.includes(card.name)) list.push(card.name); });
  // 饰品在 data-future-relics.js 末尾合并（GameDataFutureRelics 在 startup-app 才定义），
  // 与 GameDataRuinsContent.relics 同一口径，避免被后续赋值覆盖。
})();
