// 677【达尔格力斯 · 霸龙王子】角色数据、立绘、台词与解锁口径。
// 立绘：646 上传的「新角色立绘.zip」5 张 1248×1248 PNG，转 WebP 后按内容 SHA256 前 8 位命名；
// 默认图进 assets/new-portraits，特殊图进 assets/generated 并与 data-skins.js 同源登记。
// 摸牌字段按项目纪律存「加成值 N」：基础 2+1 / 4+1 → drawPerTurn 1 / initialDraw 1。
window.GameDataDargalis = (() => {
  const ART = "./assets/new-portraits/dargalis.89260b6f.webp";
  const SPECIAL_ART = "./assets/generated/dargalis-special.834fc647.webp";
  const characters = [{
    id: "dargalis", name: "达尔格力斯", gender: "male", face: "达",
    art: ART, avatar: ART, role: "霸龙王子", combatRoles: ["辅助/续航"],
    locked: true, entrance: "安洁莉卡姐姐叫我来的。",
    stats: { attack: 4, magic: 3, speed: 5, maxHp: 78, bloodlust: 1,
      handLimit: 4, drawPerTurn: 1, initialDraw: 1 },
    evaluation: "手牌转运与后期成长核心。【异次元搬运】可把任意张手牌交给一名其他队友；【四次元背包】结束阶段手牌补至上限并每次令手牌上限+1（最多+5），越打越能装。0级攻4、魔3、速5、血78，起手稳、后期靠背包滚手牌优势。",
    skills: [
      { name: "异次元搬运", type: "active", icon: "⚔️", text: "出牌阶段限一次，你可以将任意张手牌交给我方其他一名角色。",
        card: { name: "异次元搬运", type: "skill", dargalisCarry: true, allyTarget: true,
          noIntentCost: true, icon: "⚔️", text: "出牌阶段限一次，将任意张手牌交给我方其他一名角色。" } },
      { name: "四次元背包", type: "passive", icon: "⭐", text: "锁定技，结束阶段，若你的手牌数小于手牌上限，你将手牌摸至手牌上限。每触发一次此技能，你的手牌上限+1，最多+5。" },
    ],
  }];
  const LINES = { dargalis: {
    "异次元搬运": "出来旅行，自然带了很多补给。",
    "四次元背包": "这是四次元背包，能装任何东西。",
  } };
  return { characters, ART, SPECIAL_ART, LINES,
    ID: "dargalis", SWORD_ID: "virtual_dragon_sword",
    UNLOCK_EVENT: "dargalis_caravan", PENDING_FLAG: "dargalisCaravanUnlockPending",
    SEEN_FLAG: "dargalisCaravanUnlockSeen", SWORD_FLAG: "virtualDragonSwordNurseryUnlocked",
    PREREQ_CHAR: "angelica", DEFEAT_TARGET: "four_general_guy",
    CARRY_FLAG: "dargalisCarry", BACKPACK_FLAG: "dargalisBackpack",
    BACKPACK_CAP: 5 };
})();
