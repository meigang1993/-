// 633 四大将凯西姆掉落饰品（用户稿）
// 与 591/606/620 同款：并入 data-relics.js 的 GameDataRelics 之后再被 relics.js 的
// special 快照消费，故本文件在 publish-bundles.json 的 startup-app 组里夹在两者之间。
// lore 为用户稿背景逐字落地；effect 用全库统一「淫气」口径。
window.GameDataDemonCastleKasimRelics = (() => {
  const source = "【魔国首都布兰迪克：魔王城】四大将凯西姆 (精英)";
  const relics = {
    "海神之叉": { icon: "叉", skillType: "active", stats: {},
      effect: "出牌阶段限一次，若你的手牌中没有【杀】牌，你可以指定敌方一名角色，对其造成等同于你攻击力+魔力值的复合伤害。",
      lore: "人鱼族曾遭人类大规模猎捕，因为人鱼肉可以延寿和治疗各种疾病。从此人鱼族再也不与人类交流，隐居在深海人鱼岛最安全的地方。",
      source, enemy: "four_general_kasim",
      activeCard: { name: "海神之叉", type: "skill", seaGodFork: true,
        noIntentCost: true, icon: "⚔️" },
      aiLogic: "手牌中没有【杀】牌时指定敌方一名角色发动。" },
    "人鱼女王母乳": { icon: "乳", stats: {},
      effect: "锁定技，当你使用一张实体牌时，使我方手牌数最少的角色摸一张牌。",
      lore: "人鱼国与魅魔国关系很好，为了两国外交往来，制造了通往魅魔国水下航线的列车，魅魔游客对人鱼国带来了巨大的经济利益。",
      source, enemy: "four_general_kasim" },
  };
  Object.assign(window.GameDataRelics, relics);
  return { source, relics };
})();
