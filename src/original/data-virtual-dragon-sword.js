// 677【虚龙剑 · 炼金合成兽】角色数据、立绘、台词与解锁口径。
// 解锁：与达尔格力斯共用「安洁莉卡在队、首次击败盖伊」剧情；事件完成后
// 在孕育殿堂消耗 160 精华宝珠兑换唤醒（unlockCost=160 / unlockFlag）。
// 摸牌字段按项目纪律存「加成值 N」：基础 2+2 / 4+1 → drawPerTurn 2 / initialDraw 1。
window.GameDataVirtualDragonSword = (() => {
  const ART = "./assets/new-portraits/virtual-dragon-sword.2029f325.webp";
  const characters = [{
    id: "virtual_dragon_sword", name: "虚龙剑", gender: "female", face: "虚",
    art: ART, avatar: ART, role: "炼金合成兽", combatRoles: ["输出"],
    locked: true, unlockCost: 160, unlockFlag: "virtualDragonSwordNurseryUnlocked",
    entrance: "主人，我会跟着你。",
    stats: { attack: 7, magic: 3, speed: 9, maxHp: 73, bloodlust: 2,
      handLimit: 4, drawPerTurn: 2, initialDraw: 1 },
    evaluation: "实体杀连发与收尾清场核心。【虚龙连斩】令本回合第一张实体【杀】的同名牌不再消耗淫气；【虚龙闪】把本回合实体【杀】造成的伤害总量在结束阶段转给全体敌方；【迅猛龙姬】在队伍最先行动时让本回合【杀】不可响应。0级攻7、魔3、速9、血73，先手压制力强。",
    skills: [
      { name: "虚龙连斩", type: "passive", icon: "⭐", text: "锁定技，你使用本回合第一张实体【杀】牌后，该【杀】牌的同名牌本回合不再消耗淫气。" },
      { name: "虚龙闪", type: "passive", icon: "⭐", text: "锁定技，若你本回合使用实体【杀】牌造成过伤害，结束阶段你对所有敌方角色造成X点伤害（X为你本回合使用实体【杀】牌造成的伤害总量）。" },
      { name: "迅猛龙姬", type: "passive", icon: "⭐", text: "锁定技，每轮回合开始时，若你是队伍中最先行动的角色，本回合你使用的【杀】牌不可响应。" },
    ],
  }];
  const LINES = { virtual_dragon_sword: {
    "虚龙连斩": "杀戮……",
    "虚龙闪": "消除危险！",
    "迅猛龙姬": "追踪敌人……",
  } };
  return { characters, ART, LINES, ID: "virtual_dragon_sword",
    UNLOCK_EVENT: "dargalis_caravan", UNLOCK_COST: 160,
    CHAIN_FLAG: "virtualDragonChain", FLASH_FLAG: "virtualDragonFlash",
    RAPTOR_FLAG: "raptorPrincess", DRAGON_SWORD_REF: "virtual_dragon_sword" };
})();
