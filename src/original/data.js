window.GameData = {
  ...window.GameDataCards,
  ...window.GameDataWorld,
  // 648：运行态怪物四项属性按角色等级成长 × 副本推荐等级重平衡；
  // 原始数据表只保留「特色权重」，不直接作为运行数值（data.js 单一装配点）。
  enemies: window.GameDataWorld.balanceEnemyStats(window.GameDataWorld.enemies),
  characters: window.GameDataCharacters,
  unlockHints: {
    lokar: "初始角色", besta_doll: "初始角色",
    nanali: "消耗精华宝珠 ×15",
    loki: "首次全军覆没后触发剧情", carlos: "第二次全军覆没后触发剧情", miller: "解锁曼妮后触发剧情", gerlot: "解锁贝尔蒂丝后触发剧情",
    luka: "解锁安洁莉卡后触发剧情", cadicis: "解锁温蒂后触发剧情", ace: "解锁艾尔拉娜后触发剧情",
    little_elrana: "艾尔拉娜在队伍中，首次遭遇艾尔拉娜克隆体时触发剧情",
    aileng: "解锁娜娜莉后触发剧情自动加入", ophelia: "首次通关水下列车后触发剧情加入", besta: "艾伦格在队首次通关水下列车后，消耗精华宝珠 ×40",
    sonia: "首次击败XX型凋零者1124号后，消耗精华宝珠 ×50", chiyo: "首次击败机械牛头王后触发剧情加入",
    gerda: "首次击败魔王巴卡尔后，消耗精华宝珠 ×20",
    roman: "首次击败夏娃重刃后触发剧情，消耗精华宝珠 ×120",
    hoshino_yi: "首次通关兽人地下城·冒险级后触发剧情加入",
    hoshino_kaiichi: "首次通关兽人地下城·冒险级后与星野依一同触发剧情加入",
    hitwell: "首次击败内英组杀手伊迪斯后触发剧情加入",
    preshi: "首次击败机械AI龙后触发剧情加入",
    mieryula: "首次击败XX型凋零者1312号后触发剧情加入",
    artina: "首次通关兽人地下城·勇士级触发剧情加入",
    maria: "首次通关兽人地下城·勇士级触发剧情加入",
    catherine: "解锁曼妮后自动加入",
    abe_karuna: "艾尔拉娜在队伍中，首次对战鱼人武士安倍麦克时触发剧情",
    noa: "首次第三次全军覆没后触发剧情，消耗精华宝珠 ×100",
    muzan: "首次击败被合体的食尸鬼少女们后触发剧情，消耗精华宝珠 ×120",
    fused_girl: "解锁鬼舞辻无零后自动开放兑换，消耗精华宝珠 ×110",
    ivandi: "普雷希解锁后，第一次通关水下列车·勇士级触发剧情加入",
    dargalis: "安洁莉卡在队伍里，首次击败四大将盖伊后触发剧情加入",
    virtual_dragon_sword: "安洁莉卡在队伍里，首次击败四大将盖伊后触发剧情，消耗精华宝珠 ×160",
    chelsea: "首次击败破灭者贝丝妲后触发剧情加入",
    emil: "首次击败魔后艾恩后触发剧情，消耗精华宝珠 ×100"
  },
};
// 648 测试战斗选怪与正式副本同一份平衡数值（顺序 / index 与 GameDataWorld 展平一致）。
window.GameData.testEnemies = Object.values(window.GameData.enemies)
  .flatMap(group => Array.isArray(group) ? group : []);
