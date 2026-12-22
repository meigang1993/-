// 620 魔王城第二精英：四大将玛薇卡（用户稿，2026-12-21）
// 与 571 同口径：精英挂 window.GameDataDemonCastleElite 数组末尾（data-world
// 的 concat 自动展平进魔王城自有分组，既有选怪 index 不漂移）。
// drawPerTurn / initialDraw 存加成值 N（引擎按 2+N / 4+N 结算）。
// 资源上限按 312/568 长期口径统一写作「淫气上限」(bloodlust)。
// 🔵 触发技按 399 描述契约补「非锁定技，」前缀；⭐ 锁定技带前缀；
// UI/特效补充（黑色血条）按 614 纪律不写进技能描述。
// 立绘与 BGM 取自 482/487 素材合集，按内容 SHA256 前 8 位命名接入 publish/assets/。
window.GameDataDemonCastleMavica = (() => {
  const elite = {
    id: "four_general_mavica", name: "四大将玛薇卡", type: "elite",
    role: "削命毒花与风属性压制", gender: "female", face: "薇",
    ai: "four_general_mavica",
    art: "./assets/demon-castle-enemies/four-general-mavica.68a31a86.webp",
    bgm: "./assets/new-bgm/four-general-mavica.c2dec02f.ogg",
    hp: 920, attack: 54, magic: 62, speed: 58, bloodlust: 2, handLimit: 6,
    drawPerTurn: 2, initialDraw: 3,
    entrance: "汝便是艾恩说的未觉醒的混沌之子？很帅呀，符合吾的胃口。",
    evaluation: "魔王军四大将之一；削命毒花把单体【杀】伤害永久削成生命最大值上限，飞叶快刀在敌方回合开始时逼弃同名牌，植物共体把全场治疗同步到自身。",
    skills: [
      { name: "削命毒花", type: "passive", icon: "⭐", text: "锁定技，你使用单体【杀】牌造成的伤害改为减少目标角色的生命最大值。" },
      { name: "飞叶快刀", type: "trigger", icon: "🔵", text: "非锁定技，当敌方一名角色的回合开始时，你可以弃置一张牌。若你如此做，该角色必须弃置一张同名牌，否则你对其造成等同于你魔力值的风属性伤害。" },
      { name: "植物共体", type: "passive", icon: "⭐", text: "锁定技，每当一名其他角色恢复生命值时，你也恢复等量的生命值。" },
    ],
    aiLogic: "优先使用单体【杀】牌削减敌方生命最大值；敌方回合开始时尽量发动飞叶快刀；装备阿娜温女王母乳时，只有我方任意角色不满血才弃两张同花色牌为全队恢复。",
  };
  (window.GameDataDemonCastleElite ||= []).push(elite);
  // 620 用户稿怪物池「精灵忍者，四大将玛薇卡，精灵忍者」：注意怪物位置，
  // 精英固定组合里玛薇卡居中、两只精灵忍者分列两侧；赏金战 eliteGroup 同源。
  window.GameDataDemonCastleMavicaGroup = Object.freeze([
    "elf_ninja", "four_general_mavica", "elf_ninja",
  ]);
  return { elite, group: window.GameDataDemonCastleMavicaGroup };
})();
