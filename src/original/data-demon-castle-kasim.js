// 633 魔王城第三精英：四大将凯西姆（用户稿，2026-12-22）
// 与 571/620 同口径：精英挂 window.GameDataDemonCastleElite 数组末尾（data-world
// 的 concat 自动展平进魔王城自有分组，既有选怪 index 不漂移）。
// drawPerTurn / initialDraw 存加成值 N（引擎按 2+N / 4+N 结算）。
// 淫气上限参数按 312/568 长期统一口径写作 bloodlust。
// ⚔️ 主动技不带标签前缀；⭐ 锁定技带「锁定技，」前缀（399 描述契约）。
// 637 立绘与 BGM 取自 482/487 魔王城素材合集（四大将凯西姆.webp / .ogg），
// 按内容 SHA256 前 8 位命名接入 publish/assets/；与 620 玛薇卡 / 571 普雷希同口径，
// battle-setup 的 elite 专属曲分支与 ui-battle-units 的 art 渲染自动生效。
window.GameDataDemonCastleKasim = (() => {
  const elite = {
    id: "four_general_kasim", name: "四大将凯西姆", type: "elite",
    role: "水牢翻面与海神判定压制", gender: "female", face: "凯",
    ai: "four_general_kasim",
    art: "./assets/demon-castle-enemies/four-general-kasim.396072ba.webp",
    bgm: "./assets/new-bgm/four-general-kasim.331b9390.ogg",
    hp: 1000, attack: 70, magic: 62, speed: 64, bloodlust: 2, handLimit: 3,
    drawPerTurn: 3, initialDraw: 1,
    entrance: "对不起，虽然恩将仇报，但我不得不听从艾恩大人命令。",
    evaluation: "魔王军四大将之一；水牢术逼弃对应花色牌、失败则摸牌并翻面，海神波动按敌方回合实体牌计数追伤，人鱼悲歌按判定花色回血、摸牌、拆牌或打复合伤害。",
    skills: [
      { name: "水牢术", type: "active", icon: "⚔️", text: "出牌阶段限一次，你可以指定敌方一名角色并弃置两张牌。目标角色必须弃置两张与你弃置牌花色对应的牌，否则该角色摸两张牌并陷入翻面状态。", card: { name: "水牢术", type: "skill", waterPrison: true, noIntentCost: true, icon: "⚔️" } },
      { name: "海神波动", type: "passive", icon: "⭐", text: "锁定技，敌方角色在回合内使用每5次实体牌，对其造成你攻击力伤害。" },
      { name: "人鱼悲歌", type: "passive", icon: "⭐", text: "锁定技，当我方一名角色受到实体牌伤害后，进行判定：♥红桃牌，恢复你X点生命值（X为该实体牌造成的伤害值）；♦方块牌，你摸两张牌；♣梅花牌，弃置伤害来源两张牌；♠黑桃牌，对伤害来源造成等同于你攻击力+魔力值的复合伤害。" },
    ],
    aiLogic: "同阵营有人带负面标记或状态牌时优先使用人鱼圣水净化；残血时优先使用人鱼肉；两张消耗牌都不发动后才优先发动水牢术拆敌方对应花色手牌；装备海神之叉且手中无【杀】时指定敌方打复合伤害，其余交给通用评分链。",
  };
  (window.GameDataDemonCastleElite ||= []).push(elite);
  // 633 用户稿怪物池「龙人剑士，四大将凯西姆，魅魔护士」：精英居中，
  // 两只普通怪分列两侧；赏金战 eliteGroup 与节点固定组合同源。
  window.GameDataDemonCastleKasimGroup = Object.freeze([
    "dragon_swordsman", "four_general_kasim", "succubus_nurse",
  ]);
  return { elite, group: window.GameDataDemonCastleKasimGroup };
})();
