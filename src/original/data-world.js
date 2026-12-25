if (!Array.isArray(window.GameDataMachineFactoryEnemies) || window.GameDataMachineFactoryEnemies.length === 0) {
  throw new Error("Missing required enemy data: data-machine-factory-enemies.js");
}
if (!Array.isArray(window.GameDataUnderwaterTrainEnemies) || window.GameDataUnderwaterTrainEnemies.length === 0) {
  throw new Error("Missing required enemy data: data-underwater-train-enemies.js");
}
if (!Array.isArray(window.GameDataRuinsSandCityEnemies) || window.GameDataRuinsSandCityEnemies.length === 0) {
  throw new Error("Missing required enemy data: data-ruins-sand-city-enemies.js");
}

window.GameDataWorld = {
  statDefs: [
    ["attack", "攻击力"], ["magic", "魔力"], ["speed", "速度"], ["maxHp", "生命值"],
    ["bloodlust", "淫气上限"], ["handLimit", "手牌上限"],
    ["drawPerTurn", "每回合摸牌"], ["initialDraw", "初始摸牌"],
  ],
  scaleEnemyStats(base, diff, type) {
    // 难度曲线统一为整数百分比参数（150 = 150% = 四项属性 +50%），实际倍率等价不变；
    // 所有缩放输出继续收敛为整数，避免小数属性漏进战斗结算与面板。
    const cfg = diff.enemy[type] ?? { hp: 100, power: 100, speed: 100 }, next = { ...base };
    // 先乘整数百分比再除 100：避免 1.5 / 3.0 这类浮点倍率产生 1892.0000000000002 尾巴。
    const pct = value => (Number.isFinite(Number(value)) ? Number(value) : 100);
    if (typeof cfg === "number") {
      ["hp", "attack", "magic", "speed", "bloodlust", "handLimit"].forEach(k => { if (Number.isFinite(base[k])) next[k] = Math.ceil(base[k] * cfg); });
      return next;
    }
    if (Number.isFinite(base.hp)) next.hp = Math.ceil(base.hp * pct(cfg.hp) / 100);
    ["attack", "magic"].forEach(k => { if (Number.isFinite(base[k])) next[k] = Math.round(base[k] * pct(cfg.power) / 100); });
    if (Number.isFinite(base.speed) && Number.isFinite(Number(cfg.speed))) next.speed = Math.round(base.speed * Number(cfg.speed) / 100);
    ["bloodlust", "handLimit", "drawPerTurn"].forEach(k => { if (Number.isFinite(base[k]) && Number.isFinite(cfg[k])) next[k] = base[k] + cfg[k]; });
    return next;
  },
  // 648 副本推荐等级（角色等级区间）：与 CharacterProgression 的 30 级成长表对齐，
  // 六副本每 5 级一档。推荐等级上限同时是怪物属性的锚点等级。
  recommendedLevels: Object.freeze({
    machine_factory: [1, 5], underwater_train: [6, 10], orc_dungeon: [11, 15],
    ruins_sand_city: [16, 20], tenri_institute: [21, 25], demon_castle: [26, 30],
  }),
  // 648 「普通级勉强通关、不能简单」压力系数：以推荐等级上限处的全可玩角色
  // 平均四项属性为 1.0，普通怪略低于角色但敌方 3 只一组、精英与领主逐级加厚。
  // 难度倍率（1.5/2/2.5/3）仍叠在此基线之上，高难度必须靠等级成长突破。
  // 649 生命值专项加压：精英 / 领主 ×2（+100%）、普通怪 ×1.5（+50%）。
  // 659 按用户口径撤销普通怪那 +50%：0.7→1.05 回退到 0.7（÷1.5），
  // 精英 / 领主 ×2 保留；攻击 / 魔力 / 速度三档系数与 648 完全一致，只动生命值。
  // 663 用户「把所有副本怪物生命值减少20%」：三档当前值统一 ×0.8
  // 0.7→0.56、3.2→2.56、4.8→3.84，相对 648 基线为 0.8 / 1.6 / 1.6 倍；
  // 攻击 / 魔力 / 速度、特色权重、难度倍率仍一字不动。
  enemyBalance: Object.freeze({
    normal: { hp: 0.56, attack: 0.9, magic: 0.9, speed: 0.95 },
    elite: { hp: 2.56, attack: 1.0, magic: 1.0, speed: 1.0 },
    boss: { hp: 3.84, attack: 1.1, magic: 1.1, speed: 1.05 },
  }),
  recommendedLevelText(mission) {
    const range = this.recommendedLevels?.[mission?.id];
    return range ? `推荐等级 ${range[0]}-${range[1]}级` : "推荐等级 —";
  },
  // 648 怪物属性重平衡（纯函数）：以副本推荐等级上限处的全角色平均属性为锚，
  // 乘三档压力系数，再乘「该怪原值 / 同副本同档均值」的特色权重（clamp 0.8~1.25），
  // 高速怪仍快、坦克仍肉，但整体强度随角色等级成长线性抬升。
  // 缺 CharacterProgression / 角色模板的工具链原样返回，不臆造数值。
  balanceEnemyStats(groups) {
    const P = window.CharacterProgression, chars = window.GameDataCharacters;
    const ranges = this.recommendedLevels, profile = this.enemyBalance;
    if (!P?.statsAt || !Array.isArray(chars) || !chars.length) return groups;
    const keys = ["hp", "attack", "magic", "speed"];
    const charKey = { hp: "maxHp", attack: "attack", magic: "magic", speed: "speed" };
    const cache = new Map();
    const reference = level => {
      if (!cache.has(level)) cache.set(level, Object.fromEntries(keys.map(k => [k,
        chars.reduce((sum, template) =>
          sum + (Number(P.statsAt(template, level)[charKey[k]]) || 0), 0) / chars.length])));
      return cache.get(level);
    };
    const out = {};
    Object.entries(groups || {}).forEach(([missionId, list]) => {
      const range = ranges[missionId];
      if (!Array.isArray(list) || !list.length || !range) { out[missionId] = list; return; }
      const ref = reference(range[1]);
      const means = {};
      ["normal", "elite", "boss"].forEach(type => {
        const tierGroup = list.filter(e => e?.type === type);
        means[type] = Object.fromEntries(keys.map(k => [k, tierGroup.length
          ? tierGroup.reduce((sum, e) => sum + (Number(e[k]) || 0), 0) / tierGroup.length : 0]));
      });
      out[missionId] = list.map(enemy => {
        const tier = profile[enemy?.type];
        if (!tier) return enemy;
        const next = { ...enemy };
        keys.forEach(k => {
          const mean = means[enemy.type][k];
          const weight = mean > 0 ? Math.min(1.25, Math.max(0.8, (Number(enemy[k]) || 0) / mean)) : 1;
          next[k] = Math.max(k === "hp" ? 10 : 1, Math.round(ref[k] * tier[k] * weight));
        });
        return next;
      });
    });
    return out;
  },
  lore: "母亲贝丝妲命罗卡尔收集精华宝珠。精华宝珠为累计消耗型资源，未来可在孕育殿堂中自由选择消耗指定数量解锁姐姐角色；所有角色无前置限制，大姐安洁莉卡不再要求最后解锁。温蒂与芙萝娅为双胞胎，可分别消耗8颗解锁；双胞胎同时在场时将获得连携技能加成。当前初始仅罗卡尔与贝丝妲魔偶出战，后续再按设计补充。",
  // 四档难度的生命/攻击/魔力/速度四项属性统一按 +50%/+100%/+150%/+200% 递增，
  // 普通级保持 100%；精英与首领同倍率；奖励/经验/掉落率维持原表。
  // 精英出现率：所有副本、所有难度统一为普通级 20%（整数百分比，掷点时 /100），
  // 冒险级及以上不再随难度提高；难度选择面板不再显示该项。
  difficulties: {
    normal: { name: "普通级", tone: "green", attrText: "基础", eliteRate: 20, reward: 100, xp: 100, dropRate: 20, layers: 10, unlock: null, enemy: { normal: { hp: 100, power: 100, speed: 100 }, elite: { hp: 100, power: 100, speed: 100 }, boss: { hp: 100, power: 100, speed: 100 } }, weights: { normal: 78, rest: 12, chest: 10 } },
    adventure: { name: "冒险级", tone: "blue", attrText: "生命150%/输出150%/速度150%", eliteRate: 20, reward: 135, xp: 115, dropRate: 40, layers: 10, unlock: "normal", enemy: { normal: { hp: 150, power: 150, speed: 150 }, elite: { hp: 150, power: 150, speed: 150 }, boss: { hp: 150, power: 150, speed: 150 } }, weights: { normal: 75, rest: 10, chest: 15 } },
    warrior: { name: "勇士级", tone: "purple", attrText: "生命200%/输出200%/速度200%", eliteRate: 20, reward: 175, xp: 135, dropRate: 50, layers: 10, unlock: "adventure", enemy: { normal: { hp: 200, power: 200, speed: 200 }, elite: { hp: 200, power: 200, speed: 200 }, boss: { hp: 200, power: 200, speed: 200 } }, weights: { normal: 75, rest: 10, chest: 15 } },
    king: { name: "王者级", tone: "orange", attrText: "生命250%/输出250%/速度250%", eliteRate: 20, reward: 220, xp: 160, dropRate: 60, layers: 10, unlock: "warrior", enemy: { normal: { hp: 250, power: 250, speed: 250 }, elite: { hp: 250, power: 250, speed: 250 }, boss: { hp: 250, power: 250, speed: 250 } }, weights: { normal: 75, rest: 10, chest: 15 } },
    hell: { name: "英雄级", tone: "red", attrText: "生命300%/输出300%/速度300%/精英与BOSS携带掉落饰品技能", eliteRate: 20, reward: 275, xp: 190, dropRate: 70, layers: 10, unlock: "king", enemyRelics: true, enemy: { normal: { hp: 300, power: 300, speed: 300 }, elite: { hp: 300, power: 300, speed: 300 }, boss: { hp: 300, power: 300, speed: 300 } }, weights: { normal: 75, rest: 10, chest: 15 } },
  },
  missions: [
    // 原本没有 route，走 defaultLayers：休整与宝箱靠权重随机，过去高难度精英率偏高
    // 会挤占掷点，约 27% 的路线整张图没有休整点（全队回血的唯一手段），故改为固定层。
    // 现在各难度精英率统一 20%，固定层仍保留。
    { id: "machine_factory", name: "魔国机械工厂", kind: "dungeon", reward: { gold: 0, ...window.GameEconomy.missionRewards.machine_factory }, subtitle: "自动化魔械生产线", route: { type: "fixed-random", layers: 10, rest: [9], chest: [8], boss: [10] } },
    { id: "underwater_train", name: "水下列车", kind: "dungeon", requiresFlag: "underwaterTrainUnlocked", lockedHint: "娜娜莉解锁后触发别墅事件开放", reward: { gold: 0, ...window.GameEconomy.missionRewards.underwater_train }, subtitle: "被狂鲨海盗团劫持的人鱼国航线", bgm: "./assets/sounds/underwater-train-battle.ogg", route: { type: "linear", layers: 15, rest: [14], chest: [8], boss: [15] } },
    ...(window.GameDataFutureDungeons || []),
  ],
  enemies: {
    machine_factory: window.GameDataMachineFactoryEnemies,
    underwater_train: window.GameDataUnderwaterTrainEnemies,
    ruins_sand_city: window.GameDataRuinsSandCityEnemies,
    // 天日国鹰7研究所：338 起只用自有 7 只正式怪（4 普通 + 2 精英 + 1 领主），
    // 不再借用废墟沙城怪物池；条件展开与 mission 聚合同源，未加载新数据文件的
    // 工具链不会产生孤立敌人组 key。ruins_sand_city 仍独立指向 GameDataRuinsSandCityEnemies。
    ...(window.GameDataTenriInstitute ? { tenri_institute: window.GameDataTenriInstitute.enemies } : {}),
    ...(window.GameDataFutureEnemies || {}),
    // 493：488 的 4 只正式普通怪升级为魔王城自有分组。481 骨架期不写 key 是因为
    // 当时只能指回机械工厂池、会让选怪与手册出现重复 id；现在自有 4 只 id 全库唯一，
    // 前提已不成立。分组放在最后，展平出的 testEnemies 只在尾部追加 4 项，
    // 既有存档里按 index 记录的选怪不漂移；选怪、模板解析与管家手册同源。
    // 591 领主魔后艾恩挂在分组最末，既有选怪 index 不漂移。
    ...(window.GameDataDemonCastleEnemies ? { demon_castle: window.GameDataDemonCastleEnemies.concat(window.GameDataDemonCastleElite || [], window.GameDataDemonCastleBoss || []) } : {}),
  },
  testEnemies: [],
};
// Keep the test enemy picker synchronized with every canonical dungeon group.
window.GameDataWorld.testEnemies = Object.values(window.GameDataWorld.enemies)
  .flatMap(group => Array.isArray(group) ? group : []);
// 648 推荐等级挂到 mission 对象上：出征列表、副本内页、悬赏与手册共用同一份数据。
window.GameDataWorld.missions.forEach(mission => {
  mission.recommendedLevel = window.GameDataWorld.recommendedLevels[mission.id] || null;
});
