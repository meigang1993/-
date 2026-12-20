// 606 破灭者贝丝妲掉落饰品（用户稿）
// 与 591 同款：并入 data-relics.js 的 GameDataRelics 之后再被 relics.js 的
// special 快照消费，故本文件在 publish-bundles.json 的 startup-app 组里夹在
// 两者之间。lore 为用户稿背景逐字落地；effect 用全库统一「淫气」口径。
window.GameDataDemonCastleBestaRelics = (() => {
  const source = "【魔国首都布兰迪克：魔王城】破灭者贝丝妲 (领主)";
  const relics = {
    "妈妈镰刀": { icon: "镰", stats: {},
      effect: "锁定技，当你使用【杀】牌指定敌方角色为目标时，你从摸牌堆里摸一张黑色牌。",
      lore: "异世界贝丝妲成功统治了世界，但失去了自己的儿子和女儿们，孤独地成为了堕邪女神，每天都在汲取男人的精华，却永远不能满足欲望。",
      source, enemy: "breaker_besta" },
    "妈妈母乳": { icon: "乳", skillType: "active", stats: {},
      effect: "出牌阶段限一次，你可以生成2张带有虚无属性的【暗杀】牌，此【杀】不消耗淫气。",
      lore: "梦之爱丽丝找到了异世界贝丝妲，邀请她加入16破灭组织，作为条件传授她混沌之力，并带她去了另一个她儿子活着的异世界。面对如此诱人的条件，贝丝妲毫不犹豫接受了邀请，成为了破灭者。",
      source, enemy: "breaker_besta",
      activeCard: { name: "妈妈母乳", type: "tactic", motherMilk: true,
        targetless: true, noIntentCost: true, icon: "⚔️" },
      aiLogic: "优先生成虚无【暗杀】后再出杀。" },
  };
  Object.assign(window.GameDataRelics, relics);
  return { source, relics };
})();
