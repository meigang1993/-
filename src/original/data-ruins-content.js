window.GameDataRuinsContent = {
  cards: [
    { name: "拼杀", enemy: "mech_ai_dragon", price: 1200, type: "slash", scale: "attack", clashResponse: true, suits: { "♠": 1, "♥": 1 }, text: "指定一名敌方角色，造成等同于攻击力的伤害；若你的【杀】牌数量多于该角色，此牌不可被响应。使用此牌需消耗1点淫气。" },
    { name: "魔之连杀", enemy: "mech_ai_dragon", price: 1400, type: "slash", scale: "magic", attackType: "magic", chainBySlash: true, randomTarget: true, suits: { "♣": 1, "♦": 1 }, text: "指定一名敌方角色，造成等同于魔力值的伤害；根据你【杀】牌数量，额外随机指定目标攻击等量次数，每次造成等同于魔力值的伤害（每次独立随机，可重复指定同一目标）。使用此牌需消耗1点淫气。" },
    { name: "魅惑术", enemy: "witherer_1312", price: 1200, type: "obstacle", statusKey: "confusion", suits: { "♥": 1, "♦": 1 }, text: "令一名敌方角色生成一张【混乱】状态牌。" },
    { name: "魅杀", enemy: "witherer_1312", price: 1400, type: "slash", scale: "magic", attackType: "magic", vulnerable: true, suits: { "♠": 1, "♣": 1 }, text: "指定一名敌方角色，造成等同于魔力值的魔法伤害，并施加脆弱标记（受到伤害+50%）。使用此牌需消耗1点淫气。" },
    { name: "偷袭", enemy: "hilde", price: 1100, type: "response", ambush: true, suits: { "♠": 1, "♣": 1 }, text: "敌方使用战术牌后，对其造成攻击力物理伤害。" },
    { name: "冰冻术", enemy: "hilde", price: 1500, type: "obstacle", statusKey: "freeze", suits: { "♥": 1, "♦": 1 }, text: "指定敌方一名角色，使其手牌区生成一张【冰冻】状态牌；判定阶段进行判定，若结果为♦方块或♣梅花，本回合无法使用【杀】牌。" },
    { name: "流星杀", enemy: "attack_helicopter", price: 1200, type: "slash", scale: "magic", attackType: "magic", sweep: true, targetless: true, responseKind: "dodge", suits: { "♥": 1, "♦": 1 }, text: "对所有敌方角色造成魔力魔法伤害。使用此牌需消耗1点淫气。" },
    { name: "吸魔杀", enemy: "attack_helicopter", price: 1600, type: "slash", scale: "magic", attackType: "magic", stealCard: true, suits: { "♣": 1, "♠": 1 }, text: "造成魔法伤害后获得目标一张牌。使用此牌需消耗1点淫气。" },
    { name: "物资私分", enemy: "armored_carrier", price: 1700, type: "consume", allyTarget: true, excludeSelf: true, drawCards: 3, allyDrawCards: 3, suits: { "♥": 1, "♣": 1 }, text: "指定我方其他一名角色，双方各摸3张牌。" },
    { name: "枪林弹雨", enemy: "armored_carrier", price: 1400, type: "tactic", hybridAttack: true, sweep: true, targetless: true, responseKind: "dodge", suits: { "♠": 1, "♦": 1 }, text: "对所有敌方角色造成攻击力与魔力之和的复合伤害；敌方可用【闪】抵消。" },
  ],
  relics: {
    "推进器": { icon: "推", stats: {}, effect: "锁定技，根据你使用牌指定的目标数，你摸等量牌。", lore: "世界贵族为了占领这个国家，出动了几十万军队，反抗军奋力抵抗。", source: "机械AI龙", enemy: "mech_ai_dragon" },
    "智能大脑": { icon: "脑", stats: {}, effect: "锁定技，战术牌造成的伤害翻倍。", lore: "机械龙是天界国提供的杀人AI，见活物就袭击，会造成大量平民伤亡。", source: "机械AI龙", enemy: "mech_ai_dragon" },
    "魅魔钢叉": { icon: "叉", skillType: "active", stats: {}, effect: "出牌阶段限一次，你可以将♥红桃牌当做【魅杀】使用，若如此做不消耗淫气。", lore: "1312号是魅魔型凋零者，没有头，身上有很多眼睛，看到她的任何生命都会发狂。", source: "XX型凋零者1312号", enemy: "witherer_1312", activeCard: { name: "魅魔钢叉", type: "tactic", succubusFork: true } },
    "粉色魅魔装": { icon: "装", skillType: "passive", stats: {}, effect: "锁定技，红色牌对你无效，你使用的红色牌不可响应。", lore: "1312号有着淫神莉莉丝血脉，混沌女神与自己女儿莉莉丝交合所生。", source: "XX型凋零者1312号", enemy: "witherer_1312" },
    "冰心双刺剑": { icon: "刺", skillType: "passive", stats: {}, effect: "锁定技，你获得的实体单体【杀】牌转换为【刺杀】，转换的【刺杀】牌不消耗淫气。该牌离开你的手牌区后恢复为原牌。", lore: "希尔德是伊迪斯从富豪别墅救出来的精灵少女，少女爱上了同为女性的伊迪斯。她经过多年修行，掌握了暗影魔法和暗杀术。", source: "废墟沙城内英组杀手希尔德", enemy: "hilde" },
    "刺客胶衣": { icon: "胶", skillType: "active", stats: {}, effect: "出牌阶段限一次，你可以将黑色牌当做【刺杀】使用，不消耗淫气。", lore: "伊迪斯被安洁莉卡打败了一次还被羞辱了，希尔德被NTR了，为了打败安洁莉卡，不断训练自己变强。", source: "废墟沙城内英组杀手希尔德", enemy: "hilde", activeCard: { name: "刺客胶衣", type: "tactic", assassinLatex: true } },
    "螺旋桨": { icon: "旋", stats: {}, effect: "锁定技，出牌阶段，当你摸牌时，你随机对敌方一名角色视为使用一张虚拟【杀（普攻）】。", lore: "贵族军武装直升机的旋翼。", source: "废墟沙城武装直升机", enemy: "attack_helicopter" },
    "导弹发射器": { icon: "弹", stats: {}, effect: "锁定技，你使用的【杀】牌指定目标时，目标角色需要额外弃置1张【杀】牌才能响应【闪】。", lore: "贵族军对反抗军使用的不人道武器。", source: "废墟沙城武装直升机", enemy: "attack_helicopter" },
    "物资货物": { icon: "货", stats: {}, effect: "锁定技，摸牌阶段，你摸牌时，其他角色根据你摸的牌数摸等量的牌。", lore: "贵族军长期作战的物资储备。", source: "废墟沙城装甲运输车", enemy: "armored_carrier" },
    "武器库": { icon: "库", skillType: "active", stats: {}, effect: "出牌阶段限一次，你可以让我方所有其他角色从摸牌堆里摸1张【杀】牌，此【杀】牌不消耗淫气。", lore: "装甲运输车的弹药储备。", source: "废墟沙城装甲运输车", enemy: "armored_carrier", activeCard: { name: "武器库", type: "tactic", arsenal: true } },
  },
};
if (window.GameDataCards) {
  const cardEntry = item => ({
    ...item, power: item.power || 0, scale: item.scale || null,
    attackType: item.attackType || null, magicDamage: item.attackType === "magic",
    targetless: !!item.targetless, sweep: !!item.sweep, ...(item.responseKind ? { responseKind: item.responseKind } : {}), fixedRepeats: item.fixedRepeats || 0,
    statusKey: item.statusKey || "", ignoreResponse: !!item.ignoreResponse,
    price: item.price, suits: item.suits,
  });
  // 必须展开成单张牌，与 data-cards.js 的 makeDeck 同形态（每卡带具体 suit）：
  // 此前塞进 eliteCards 的是带 suits 对象、没有 suit 的卡定义，探索掉落与赏金奖励
  // 直接 {...card} 发出去就是无花色牌，经 GameStoreSaveSchema.rebuildCard 校验
  // （suits.has(card.suit)）时被判无效丢弃，玩家永远拿不到这 10 张牌。
  const cardFields = window.GameDataCards.cardFields;
  const expand = item => {
    const { suits, ...fields } = { ...(cardFields ? cardFields(item) : {}), ...cardEntry(item) };
    return Object.entries(suits || {}).flatMap(([suit, n]) =>
      Array.from({ length: n }, () => ({ ...fields, suit })));
  };
  const cards = window.GameDataRuinsContent.cards.flatMap(expand);
  window.GameDataCards.eliteCards.push(...cards);
  // 388：本文件在 data-world.js / data.js 之前加载，此时 window.GameData 还没
  // 装配 enemies，靠可选链反查必然落回 enemy id，图鉴「来源」会显示成
  // 「废墟沙城·mech_ai_dragon」这类英文 id 而不是怪物名。改为本文件内的本地
  // 映射，名字与 data-ruins-sand-city-enemies.js 逐字一致，和研究所四个 content
  // 的硬编码中文 source 同口径，不受加载顺序影响。
  const ruinsEnemyNames = {
    mech_ai_dragon: "机械AI龙",
    witherer_1312: "XX型凋零者1312号",
    hilde: "内英组杀手希尔德",
    attack_helicopter: "武装直升机",
    armored_carrier: "装甲运输车",
  };
  const enemyName = id => ruinsEnemyNames[id] || id;
  window.GameDataCards.cardCodex.push(...window.GameDataRuinsContent.cards.map(card => ({
    ...cardEntry(card), suitsText: Object.entries(card.suits).map(([s, n]) => `${s}×${n}`).join(" "),
    source: `废墟沙城·${enemyName(card.enemy)}`,
  })));
  // 按敌人 ID 分组登记：解锁遍历的是 battle.defeatedEnemyIds（敌人ID），
  // 不能挂副本ID ruins_sand_city，否则 10 张牌永远不会解锁。
  window.GameDataCards.eliteUnlocks ||= {};
  cards.forEach(card => {
    if (!card.enemy) return;
    const list = window.GameDataCards.eliteUnlocks[card.enemy] ||= [];
    if (!list.includes(card.name)) list.push(card.name);
  });
}
