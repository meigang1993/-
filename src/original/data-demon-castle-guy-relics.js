// 642 四大将盖伊掉落饰品（用户稿）
// 与 591/606/620/633 同款：并入 data-relics.js 的 GameDataRelics 之后再被
// relics.js 的 special 快照消费，故本文件在 publish-bundles.json 的 startup-app
// 组里夹在两者之间。lore 为用户稿背景逐字落地；effect 用全库统一「淫气」口径。
window.GameDataDemonCastleGuyRelics = (() => {
  const source = "【魔国首都布兰迪克：魔王城】四大将盖伊 (精英)";
  const relics = {
    "龙眼双刃斧": { icon: "斧", skillType: "active", stats: {},
      effect: "主动，出牌阶段，你可以选择一张【杀】牌，复制一张相同的【杀】牌生成临时牌加入手牌。以此法生成的临时牌不消耗淫气。",
      lore: "霸龙族是世界上最强魔物，连身为女神的盖亚妮丝都不敢得罪龙族。女神曾被龙族始祖打败过，为了不让霸龙族干预人类，盖亚妮丝为她们建造了空中城市「悬空龙城」。",
      source, enemy: "four_general_guy",
      activeCard: { name: "龙眼双刃斧", type: "tactic", dragonEyeAxe: true,
        targetless: true, noIntentCost: true, icon: "⚔️" },
      aiLogic: "出牌阶段手中有【杀】牌时选择一张复制为临时牌加入手牌；临时牌不消耗淫气，离开手牌或回合结束后销毁，不计入公共牌库。" },
    "霸龙女王母乳": { icon: "乳", skillType: "active", stats: {},
      effect: "出牌阶段限一次，若你手中没有【杀】牌，你可以摸X张牌（X为你手牌上限）。",
      lore: "盖伊已经强到没有人能打败了，她加入魔王军是为了挑战更多强者。盖伊的梦想是打败女神盖亚妮丝，争夺天界，自封为神。",
      source, enemy: "four_general_guy",
      activeCard: { name: "霸龙女王母乳", type: "tactic", dragonQueenMilk: true,
        targetless: true, noIntentCost: true, icon: "⚔️" },
      aiLogic: "手中没有【杀】牌时发动，摸X张牌（X为手牌上限）。" },
  };
  Object.assign(window.GameDataRelics, relics);
  return { source, relics };
})();
