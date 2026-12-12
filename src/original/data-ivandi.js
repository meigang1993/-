// 458【伊万迪 · 魅魔国大臣·巴比伦大魅魔】角色数据、立绘、台词与解锁口径。
// 立绘已有：457 接入的 1248×1248 VP8L lossless WebP，剧情事件与角色栏共用同一副本。
// 术语：用户稿「杀意上限」按 312 起全库口径写「淫气」（stats.bloodlust 为上限）。
// 摸牌字段按项目纪律存「加成值 N」：基础 2+2 / 4+1 → drawPerTurn 2 / initialDraw 1。
window.GameDataIvandi = (() => {
  const ART = "./assets/images/succubus-minister-portrait.ab29aaa3.webp";
  const characters = [{
    id: "ivandi", name: "伊万迪", gender: "female", face: "伊",
    art: ART, avatar: ART, role: "魅魔国大臣·巴比伦大魅魔", mother: "",
    combatRoles: ["输出"], locked: true, entrance: "巴比伦大魅魔伊万迪参战。文武双全，谁来与我一战？",
    stats: { attack: 4, magic: 4, speed: 4, maxHp: 63, bloodlust: 2,
      handLimit: 3, drawPerTurn: 2, initialDraw: 1 },
    evaluation: "弃尽手牌换一次决斗的巴比伦大魅魔。【文武决斗】弃置所有手牌，按弃置牌里红黑多少把决斗指向敌方：红多视为虚拟【与我一战】、黑多视为虚拟【魔法对决】，红黑相等则无法发动；发动时与目标各摸一张牌再拼杀；只要以此对敌方造成伤害（含决斗拼杀获胜的那一下），使用次数立刻重置，本回合可继续发动。【文武双全】把每次实体／虚拟牌造成的攻击力或魔力伤害转成对应基础值+20%的复利成长，越打越强。0级攻魔速各4、血63、手牌上限仅3，起手偏薄，靠连发与成长滚雪球。",
    skills: [
      { name: "文武决斗", type: "active", icon: "⚔️",
        text: "非锁定技，出牌阶段限一次，你可以弃置所有手牌，视为对一名敌方角色使用一张虚拟牌。若你弃置的红色牌与黑色牌数量相等，此技能无法发动。若红色牌较多，视为对其使用一张虚拟【与我一战】；若黑色牌较多，视为对其使用一张虚拟【魔法对决】。发动时你与目标角色各摸一张牌，再以此虚拟牌拼杀。若你以此技能对敌方角色造成伤害（包含拼杀获胜造成的伤害），重置此技能的使用次数。",
        card: { name: "文武决斗", type: "tactic", ivandiDuel: true, icon: "⚔️",
          text: "出牌阶段限一次。弃置所有手牌并指定敌方一名角色：若弃置的红色牌与黑色牌数量相等，此技能无法发动；红多视为对其使用虚拟【与我一战】，黑多视为虚拟【魔法对决】；发动时双方各摸一张牌再以此虚拟牌拼杀；以此对敌方造成伤害（包含拼杀获胜造成的伤害）则重置此技能的使用次数。" } },
      { name: "文武双全", type: "passive", icon: "⭐",
        text: "锁定技，当你使用实体或虚拟牌造成攻击力伤害后，本场战斗你的攻击力基础值+20%（可叠加）。当你使用实体或虚拟牌造成魔力伤害后，本场战斗你的魔力基础值+20%（可叠加）。" },
    ],
  }];
  // 台词单一真相源：battle-line-data.js 直接引用本表。
  const LINES = { ivandi: {
    "文武决斗": "比试比试，谁是最强！",
    "文武双全": "不要小看我，好歹我是始祖莉莉丝之女，巴比伦大魅魔。",
  } };
  const unlockHint = "普雷希解锁后，第一次通关水下列车·勇士级触发剧情后加入";
  return { characters, ART, LINES, unlockHint,
    ID: "ivandi", UNLOCK_EVENT: "ivandi", MISSION: "underwater_train",
    DIFFICULTY: "warrior", PREREQ_CHAR: "preshi",
    PENDING_FLAG: "ivandiUnlockPending", SEEN_FLAG: "ivandiUnlockSeen",
    DUEL_RED: "与我一战", DUEL_BLACK: "魔法对决", GROWTH_RATE: 0.2 };
})();
