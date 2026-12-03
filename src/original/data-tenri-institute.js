// 天日国鹰7研究所 · 正式副本（338 开放入口，2026-12-02）
// 复用既有副本范式：mission 由 data-future-dungeons.js 聚合进 GameData.missions，
// 路线走 DungeonMap.fixedRandomLayers，敌人池走 GameData.enemies，经验走
// CharacterProgression.dungeonExpMultiplier，金币走 GameEconomy.missionRewards。
// 怪物表：自有 8 只正式怪 = 4 普通 + 2 精英【杰明】【帕琦琦】+ 2 领主【夏娃重刃】【被合体的食尸鬼少女们】。
// 338 起彻底删除 11-21 骨架期「临时借用废墟沙城怪物池」的口径：本副本只用
// GameDataTenriInstituteEnemies，与 ruins_sand_city 池完全隔离（实机交叉比对 0 重叠）。
// 精英节点在「杰明单挑」与「防爆队+帕琦琦+突击队」间随机；BOSS 节点在夏娃单人战
// 与「无垢食尸鬼+被合体的食尸鬼少女们+无垢食尸鬼」三人组间等概率随机。
// 338 正式开放入口：去掉 devLocked / devHint，大厅面板、客户端、本地核心、
// 悬赏生成与管家手册按 requiresFlag 的剧情解锁状态自动纳入（不再显示「未开发完成」）。
// 剧情解锁仍由 tenriInstituteUnlocked 控制：普雷希与米尔尤拉解锁后首次通关
// 废墟沙城·冒险级回大厅触发剧情，之后即可出征。
window.GameDataTenriInstitute = (() => {
  const ID = "tenri_institute";
  const mission = {
    id: ID,
    name: "天日国鹰7研究所",
    kind: "dungeon",
    requiresFlag: "tenriInstituteUnlocked",
    lockedHint: "解锁普雷希与米尔尤拉后首次通关废墟沙城·冒险级触发剧情开放",
    reward: { gold: 0, ...(window.GameEconomy?.missionRewards?.[ID] || {}) },
    subtitle: "天日国南都海域无人小岛上的秘密研究所，橘千樱调查拥鹰派罪证与英雄学院学生失踪真相",
    // 研究所专属战斗曲：已做首尾零样本闭合 + LOOPSTART/LOOPLENGTH 循环点（无缝循环）。
    bgm: "./assets/new-bgm/tenri-institute-battle.c9d87b58.ogg",
    // 14 层：第 7 层宝箱、第 13 层休整、第 14 层 BOSS，其余层按难度掷精英。
    route: { type: "fixed-random", layers: 14, rest: [13], chest: [7], boss: [14] },
  };
  const lore = [
    "天日国南都海域有个无人小岛，天日国政府在这个小岛上建了个秘密研究所。",
    "橘千樱想去收集拥鹰派罪证，调查英雄学院学生不知所踪的真相。",
  ];
  return {
    ID,
    mission,
    lore,
    // getter 延迟取值，避免加载顺序差异导致怪物池为空。
    get enemies() { return window.GameDataTenriInstituteEnemies || []; },
    // 解锁前置：普雷希与米尔尤拉都已在角色栏解锁。
    unlockCastReady(state) {
      const chars = state?.chars || [];
      return ["preshi", "mieryula"].every(id => chars.some(c => c.id === id && !c.locked));
    },
    // 是否通关过废墟沙城·冒险级：本次通关 run 或管家手册通关记录任一成立。
    // 后者让「更新前已通关」的老存档也能在回大厅时补触发剧情。
    clearedRuinsAdventure(state, run) {
      const byRun = run?.missionId === "ruins_sand_city"
        && run?.difficultyId === "adventure" && run?.complete === true;
      const byRecord = !!window.ButlerManualProgress?.has?.(state, "clear", "ruins_sand_city", "adventure");
      return byRun || byRecord;
    },
  };
})();
