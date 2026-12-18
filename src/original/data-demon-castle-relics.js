// 571 四大将普雷希掉落饰品（用户稿）
// 合入 data-relics.js 的 GameDataRelics 之后再被 relics.js 的 special 快照消费，
// 故本文件在 publish-bundles.json 的 startup-app 组里夹在两者之间。
// lore 为用户稿背景，逐字落地；effect 用全库统一「淫」口径（欲就是淫）。
window.GameDataDemonCastleRelics = (() => {
  const source = "【魔国首都布兰迪克：魔王城】四大将普雷希 (精英)";
  const relics = {
    "魅魔女王鞭": { icon: "鞭", stats: {},
      effect: "锁定技，你使用实体单体【杀】牌造成伤害后，对同一个目标角色视为使用1张虚拟【淫杀】牌。",
      lore: "很多年前，圣魔大战时期，魅魔女王摩尔妮塔趁天界无暇顾及魅魔国，对人类发动了侵略战争，捕获优质的人类男性繁衍补充族群。最终她遭到普雷希背叛，在大勇者“贝尔格斯”帮助下击败了母亲，使用魅魔族秘术“归巢”将母亲封印在体内永久囚禁，之后担任新女王，慢慢恢复魅魔国。",
      source, enemy: "four_general_preshi" },
    "魅魔女王母乳": { icon: "乳", skillType: "active", stats: {},
      effect: "出牌阶段限一次，你可以生成2张带有虚无属性的【淫杀】牌，此【杀】不消耗淫气。虚无：离开手牌后进入消耗牌堆，回合结束时未使用的虚无牌也会被消耗。",
      lore: "自从普雷希把母亲封印后，贝丝妲对妹妹普雷希怀恨在心，想要抢夺王位，结果妹妹实力超过了自己，争夺王位失败了。为了变强，她需要大量男性魔力精华来修炼魔法。但是人类的精华效率低，需要稀有的男魅魔精华，而男魅魔出生率低、数量少，加上男魅魔都被普雷希隔离了，贝丝妲决定自己生，生了7个女儿后成功生下男婴“罗卡尔”。",
      source, enemy: "four_general_preshi",
      activeCard: { name: "魅魔女王母乳", type: "tactic", queenMilk: true,
        targetless: true, noIntentCost: true, icon: "⚔️" } },
  };
  Object.assign(window.GameDataRelics, relics);
  return { source, relics };
})();
