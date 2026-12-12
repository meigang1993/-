// 450【鬼舞辻无零 · 最初食尸鬼】角色数据、立绘与解锁提示。
// 立绘取自 405 拉回的 1248×1248 原图：按 publish 资产惯例转 lossless WebP
// 接入，逐像素等价；456 按用户补指令删除根目录冗余原图，本 WebP 是唯一保留副本。
// 术语：用户稿「杀意上限」按 312 起全库口径写「淫气」（stats.bloodlust 为上限）。
// 摸牌字段按项目纪律存「加成值 N」：基础 2+1 / 4+2 → drawPerTurn 1 / initialDraw 2。
window.GameDataMuzan = (() => {
  const ART = "./assets/new-portraits/muzan.92051f03.webp";
  const characters = [{
    id: "muzan", name: "鬼舞辻无零", gender: "female", face: "无",
    art: ART, avatar: ART, role: "最初食尸鬼", mother: "",
    combatRoles: ["辅助"], locked: true, unlockCost: 120,
    unlockFlag: "muzanGhoulUnlocked", entrance: "最初食尸鬼鬼舞辻无零参战。被囚百年，力量未复，护女儿却不必靠力量。",
    stats: { attack: 3, magic: 4, speed: 3, maxHp: 72, bloodlust: 1,
      handLimit: 4, drawPerTurn: 1, initialDraw: 2 },
    evaluation: "以自身血肉换全队护甲的始祖食尸鬼。【尸鬼术血刺】把实体牌或虚拟牌造成的伤害转回伤害来源：红判反打魔力值伤害，黑判拆其手牌、无牌可拆时自己补牌；【尸鬼术血墙】在准备阶段弃尽【杀】牌、失去攻击力与魔力之和的生命值为我方全体等量加甲；【尸鬼进化】随场上角色阵亡逐次成长，攻魔基础值每阵亡一名各+10%，只作用于本局战斗单位，离开副本即恢复。",
    skills: [
      { name: "尸鬼术血刺", type: "passive", icon: "⭐",
        text: "锁定技，当你受到实体牌或虚拟牌造成的生命值或护甲值伤害后，你进行判定。若判定结果为红色牌，你对伤害来源造成等同于你魔力值的伤害；若判定结果为黑色牌，你弃置伤害来源2张牌，若其没有牌，则改为你摸2张牌。" },
      { name: "尸鬼术血墙", type: "active", icon: "🔵",
        text: "非锁定技，准备阶段，你可以弃置所有【杀】牌，失去等同于你攻击力+魔力值的生命值，然后我方全体角色获得等量护甲值。若你没有【杀】牌，此技能无法发动。" },
      { name: "尸鬼进化", type: "growth", icon: "↑",
        text: "成长技，当场上有角色死亡后，你的攻击力和魔力基础值各+10%，持续本局游戏（离开副本后属性恢复原值）。" },
    ],
  }];
  const skins = [{
    id: "muzan_level_10_special", charId: "muzan", name: "特殊立绘",
    quality: "special", price: 0, unlockLevel: 10,
    specialIllustration: true, art: ART,
  }];
  // 台词单一真相源：战斗台词表 battle-line-data.js 直接引用本表，护栏按三技能逐一断言。
  const LINES = {
    muzan: {
      "尸鬼术血刺": "血刺反攻！被囚禁百年，我的力量变弱了。",
      "尸鬼术血墙": "我的墙能暂时保护你们。",
      "尸鬼进化": "我的力量正在恢复。",
    },
  };
  const unlockHint = "首次击败【被合体的食尸鬼少女们】后回到大厅触发剧情，完成后消耗精华宝珠 ×120 兑换";
  return { characters, skins, ART, LINES, unlockHint,
    UNLOCK_EVENT: "muzan_ghoul", BOSS_ID: "tenri_merged_ghouls",
    GROWTH_RATE: 0.1, WALL_DISCARD_SKILL: "尸鬼术血墙" };
})();
