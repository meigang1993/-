window.GameDataFutureDungeons = [
  {
    id: "orc_dungeon",
    name: "兽人地下城",
    kind: "dungeon",
    requiresFlag: "orcDungeonUnlocked",
    lockedHint: "首次通关水下列车·冒险级后触发剧情开放",
    reward: { gold: 0, ...window.GameEconomy.missionRewards.orc_dungeon },
    subtitle: "被魔王军占领的兽人领地，凋零者潜伏其间寻找混沌之子",
    bgm: "./assets/new-bgm/orc-dungeon-battle.ogg",
    route: { type: "fixed-random", layers: 13, rest: [12], chest: [7], boss: [13] }
  },
  ...(window.GameDataRuinsSandCity ? [window.GameDataRuinsSandCity.mission] : []),
  // 天日国鹰7研究所：条件展开，未加载该数据文件的工具链会自动略过，不影响既有副本断言。
  ...(window.GameDataTenriInstitute ? [window.GameDataTenriInstitute.mission] : []),
  // 481 魔国首都布兰迪克：魔王城；573 正式开放，594 因副本未完成回锁入口，
  // 639 副本做完按用户「开放魔王城」成对去掉 devLocked / devHint 重新开放。
  // 18 层：第 1 层起点、第 17 层篝火固定在 BOSS 前、第 18 层 BOSS。
  // 怪物池：592 起三型节点只从魔王城自有分组解析（4 普通 + 精英 + 领主）；
  // 493 自有分组供测试选怪 / 模板 / 手册解析，不新增 GameData.enemies key。
  {
    id: "demon_castle",
    name: "魔国首都布兰迪克：魔王城",
    kind: "dungeon",
    // 639 开放态：requiresFlag 仍由 481 剧情标记把关；villa-team / 悬赏 / 手册 /
    // 结算 / 存档迁移共用的 devLocked 守卫保留源码，但本 mission 不再带标记，
    // 8 处守卫自然放行（338 研究所开放同款口径）。
    requiresFlag: "demonCastleUnlocked",
    lockedHint: "首次通关天日国鹰7研究所·冒险级后触发剧情开放",
    reward: { gold: 0, ...window.GameEconomy.missionRewards.demon_castle },
    subtitle: "贝丝妲向魔后艾恩寄出挑战书，魔王军四大将普雷希、盖伊、凯西姆、玛薇卡迎战",
    // 501：素材合集包「魔王城普通战斗.ogg」逐字节接入，作为魔王城副本战斗曲。
    // 4 只正式普通怪无专属 BGM（台账 482/487：4 张立绘无对应 BGM），
    // battleTrack 按「敌人专属曲 → mission.bgm → 默认 battle」回落到此曲；
    // 测试战斗纯选 4 只新怪时由 testBattleMissionId 反查为 demon_castle，同一链生效。
    bgm: "./assets/new-bgm/demon-castle-battle.18fcfadd.ogg",
    route: { type: "fixed-random", layers: 18, rest: [17], boss: [18] },
  },
];
