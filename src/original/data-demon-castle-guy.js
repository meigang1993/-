// 642 魔王城第四精英：四大将盖伊（用户稿，2026-12-23）
// 与 571/620/633 同口径：精英挂 window.GameDataDemonCastleElite 数组末尾（data-world
// 的 concat 自动展平进魔王城自有分组，既有选怪 index 不漂移）。
// drawPerTurn / initialDraw 存加成值 N（引擎按 2+N / 4+N 结算），故用户稿
// 「每回合摸牌数基础2+1」「初始摸牌数基础4+2」分别落为 1 / 2。
// 淫气上限参数按 312/568 长期统一口径写作 bloodlust；用户稿「杀意」在产品
// 文案统一写作「淫气」（旧资源名零残留纪律）。
// ⭐ 锁定技带「锁定技，」前缀（399 描述契约）；台词见 battle-line-data.js。
// 立绘与 BGM 取自 482/487 魔王城素材合集（四大将盖伊.webp / .ogg），
// 按内容 SHA256 前 8 位命名接入 publish/assets/，与 637 凯西姆同口径。
window.GameDataDemonCastleGuy = (() => {
  const elite = {
    id: "four_general_guy", name: "四大将盖伊", type: "elite",
    role: "霸龙斩压制与迅猛成长", gender: "female", face: "盖",
    ai: "four_general_guy",
    art: "./assets/demon-castle-enemies/four-general-guy.09d9f954.webp",
    bgm: "./assets/new-bgm/four-general-guy.31ab0606.ogg",
    hp: 1000, attack: 62, magic: 51, speed: 64, bloodlust: 1, handLimit: 4,
    drawPerTurn: 1, initialDraw: 2,
    entrance: "你就是把艾恩手下打得落花流水的强者？本王会会你吧，看看是不是真的。",
    evaluation: "魔王军四大将之一，霸龙族女王。霸龙族是世界上最强魔物，连身为女神的盖亚妮丝都不敢得罪龙族；女神曾被龙族始祖打败过，为了不让霸龙族干预人类，盖亚妮丝为她们建造了空中城市「悬空龙城」。盖伊已经强到没有人能打败了，她加入魔王军是为了挑战更多强者，梦想是打败女神盖亚妮丝、争夺天界、自封为神。霸龙斩按黑红牌数压制响应与淫气消耗，狂龙之吼按敌方回合内实体受击次数翻面，狮子奋迅以「迅猛」标记持续成长。",
    skills: [
      { name: "霸龙斩", type: "passive", icon: "⭐", text: "锁定技，当你使用实体单体【杀】牌指定敌方一名角色为目标时，若你的黑色牌数大于目标角色，此【杀】不可响应；若你的红色牌数大于目标角色，此【杀】不消耗淫气。" },
      { name: "狂龙之吼", type: "passive", icon: "⭐", text: "锁定技，敌方一名角色的回合内，当你受到实体牌伤害的次数达到你的手牌数时，使该角色陷入翻面状态。" },
      { name: "狮子奋迅", type: "passive", icon: "⭐", text: "锁定技，结束阶段，若你本回合的出牌阶段使用过【杀】牌，你获得1枚“迅猛”标记（可叠加，显示在头像上）。每有1枚“迅猛”标记，你的基础攻击力+20%；每有10枚“迅猛”标记，你的手牌上限和淫气上限各+1。" },
    ],
    aiLogic: "优先发动【远古记忆】再打战术牌、优先用【狂野杀】铺杀牌；装备【龙眼双刃斧】且手中有【杀】牌时复制一张临时杀，手中无【杀】牌时发动【霸龙女王母乳】补至手牌上限；其余交回通用评分链。",
  };
  (window.GameDataDemonCastleElite ||= []).push(elite);
  // 642 用户稿怪物池「龙人剑士，四大将盖伊，龙人剑士」：精英居中，
  // 两只同名普通怪分列两侧；赏金战 eliteGroup 与节点固定组合同源。
  window.GameDataDemonCastleGuyGroup = Object.freeze([
    "dragon_swordsman", "four_general_guy", "dragon_swordsman",
  ]);
  return { elite, group: window.GameDataDemonCastleGuyGroup };
})();
