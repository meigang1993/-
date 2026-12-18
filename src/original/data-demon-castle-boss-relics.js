// 591 魔后艾恩掉落饰品（用户稿）
// 合入 data-relics.js 的 GameDataRelics 之后再被 relics.js 的 special 快照消费，
// 故本文件在 publish-bundles.json 的 startup-app 组里夹在两者之间（与 571 同款）。
// lore 为用户稿背景逐字落地；effect 用全库统一「淫气」口径。
window.GameDataDemonCastleBossRelics = (() => {
  const source = "【魔国首都布兰迪克：魔王城】魔后艾恩 (领主)";
  const relics = {
    "魔后刺剑": { icon: "剑", skillType: "active", stats: {},
      effect: "出牌阶段限一次，若你的手牌中有消耗牌，你可以弃置所有消耗牌，本回合增加等量的淫气上限并重置淫气。",
      lore: "艾恩与巴卡尔是拉米亚族的一对兄妹，父母在圣魔大战中战死，族人也被天使军屠杀。所有参与圣魔战争的魔物种族都遭盖亚妮丝灭族，伊迪斯的族人也是圣魔战争的受害者。",
      source, enemy: "demon_queen_ein",
      activeCard: { name: "魔后刺剑", type: "tactic", queenRapier: true,
        targetless: true, noIntentCost: true, icon: "⚔️" },
      // 用户稿英雄级 AI 逻辑按全库淫气口径落地：淫气耗尽后由专属 AI 发动。
      aiLogic: "英雄级：没有淫气后发动。" },
    "魔后宝石": { icon: "宝", stats: {},
      effect: "锁定技，敌方角色的回合结束阶段，若该敌方角色本回合未使用实体牌对你造成伤害，你摸1张牌。",
      lore: "圣魔战争中魅魔族没有参与，但至少协助过魔王提供了大量魅魔技师。天界也没有制裁魅魔族，因为魅魔是古神莉莉丝的后代，跟盖亚妮丝是同级别神，两人是母女关系，共同统治天界。",
      source, enemy: "demon_queen_ein" },
  };
  Object.assign(window.GameDataRelics, relics);
  return { source, relics };
})();
