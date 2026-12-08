// 【被合体的食尸鬼少女们】领主与掉落内容（2026-12-03）。
// 自建注册 IIFE，仿 data-tenri-eva-content.js：怪物并入研究所自有池、
// 两张牌展开进 eliteCards / cardCodex / eliteUnlocks，饰品由
// data-future-relics.js 末尾并入 GameDataFutureRelics，使 hasHuntDrop /
// 讨伐任务 / 管家手册自动纳入这位领主。立绘与 BGM 取自「研究所素材」包，
// 逐字节复制、未压缩未转码（merged-ghouls.8f413ed4.webp /
// merged-ghouls.c9517ec8.ogg）。资源旧称一律写作「淫气」。
// 摸牌字段沿用本表口径：drawPerTurn / initialDraw 存加成值 N（实摸 2+N / 4+N），
// 用户稿「每回合摸牌数基础2+2，初始摸牌数基础4+2」故落库 2 / 2。
window.GameDataTenriGhoulContent = {
  enemy: {
    id: "tenri_merged_ghouls", name: "被合体的食尸鬼少女们", type: "boss",
    role: "六体不死与群尸齐攻领主", gender: "female", face: "合",
    art: "./assets/tenri-enemies/merged-ghouls.8f413ed4.webp",
    bgm: "./assets/new-bgm/merged-ghouls.c9517ec8.ogg",
    hp: 440, attack: 37, magic: 34, speed: 52, bloodlust: 1, handLimit: 4,
    drawPerTurn: 2, initialDraw: 2,
    skills: [
      { name: "六体女尸", type: "passive", icon: "⭐", text: "锁定技，战斗开始时，你获得5枚“女体”标记（显示在头像上）。当你生命值降为0时，消耗1枚“女体”标记，防止此死亡并恢复所有生命值。若你没有“女体”标记且生命值降为0，你死亡。" },
      { name: "群尸齐攻", type: "passive", icon: "⭐", text: "锁定技，当你使用实体单体【杀】牌指定目标时，我方其他存活角色根据你使用的【杀】牌，对你指定的目标角色各视为使用1张同名虚拟【杀】牌。" },
      { name: "尸鬼飞袭", type: "passive", icon: "🔵", text: "非锁定技，准备阶段，你可以指定敌方一名角色，随机造成0倍、1倍或2倍等同于你攻击力的伤害（各三分之一概率，参考狼袭）。" },
    ],
    ai: "tenri_merged_ghouls",
    aiLogic: "六体女尸被动触发，无需操作；群尸齐攻出牌阶段优先蓄力与【杀】牌；尸鬼飞袭准备阶段自动指定敌方生命值最低的角色；佩戴【尸女乳房】且生命值受损时发动。",
  },
  cards: [
    { name: "投掷粪球", enemy: "tenri_merged_ghouls", price: 3000, type: "obstacle",
      statusKey: "poop", suits: { "♠": 1, "♥": 1, "♣": 1, "♦": 1 },
      text: "指定敌方一名角色，对其放入一张【大便】状态牌。此状态牌占用1点手牌上限。当该角色将【大便】使用（移出手牌区）时，对其造成等同于你攻击力的伤害，然后此牌消耗。" },
    { name: "媚药", enemy: "tenri_merged_ghouls", price: 2700, type: "consume",
      ghoulAphrodisiac: true, targetless: true, suits: { "♠": 1, "♥": 1, "♣": 1, "♦": 1 },
      text: "对自己使用，本场战斗你的淫气上限+1。" },
  ],
  // 【大便】状态牌：注册表里的静态定义见 battle-status-card-registry.js，
  // 这里保留文案与占用上限口径，供 UI / 文档 / 护栏共用。
  poop: {
    name: "大便", flag: "poop",
    text: "状态牌，占用1点手牌上限。当你将【大便】移出手牌区时，对其持有者造成施加者攻击力的伤害，然后此牌消耗。",
  },
  relics: {
    "尸女乳房": {
      icon: "乳", skillType: "active", stats: {},
      effect: "出牌阶段限一次，你可以弃置一张手牌，恢复等同于你攻击力+魔力值的生命值。",
      lore: "无零是天日国最初的鬼，她害怕阳光，她拯救不幸的人给人们喝自己的血将其变成鬼获得超能力，比较强的鬼被无零封为鬼月。",
      source: "【天日国鹰7研究所】被合体的食尸鬼少女们 (BOSS)",
      enemy: "tenri_merged_ghouls",
      activeCard: { name: "尸女乳房", type: "tactic", targetless: true, ghoulBreast: true },
      aiLogic: "生命值低于最大值（受损）且有可弃手牌时发动。",
    },
    "尸女鬼淫手": {
      icon: "淫", stats: {},
      effect: "锁定技，你使用实体牌造成的伤害视为快乐属性伤害，且你使用【杀】牌不再消耗淫气。",
      lore: "天日国政府利用鬼杀队抓住了无零将她收容，为了不让民众知道鬼的存在将鬼杀队抹杀。无零遭到惨无人道的实验，被逼迫产下6个女儿。变态所长“石井英郎”将她们6个姐妹缝合在一起，以满足自己变态的癖好。",
      source: "【天日国鹰7研究所】被合体的食尸鬼少女们 (BOSS)",
      enemy: "tenri_merged_ghouls",
    },
  },
};
(() => {
  const D = window.GameDataTenriGhoulContent;
  const pool = window.GameDataTenriInstituteEnemies;
  if (Array.isArray(pool) && !pool.some(e => e.id === D.enemy.id))
    pool.push({ ...D.enemy });
  const G = window.GameDataCards;
  if (!G) return;
  const cardEntry = item => ({ ...(G.cardFields ? G.cardFields(item) : {}), ...item });
  const expand = item => {
    const { suits, ...fields } = cardEntry(item);
    return Object.entries(suits || {}).flatMap(([suit, n]) =>
      Array.from({ length: n }, () => ({ ...fields, suit })));
  };
  const cards = D.cards.flatMap(expand);
  G.eliteCards.push(...cards);
  G.cardCodex.push(...D.cards.map(card => ({
    ...cardEntry(card),
    suitsText: Object.entries(card.suits).map(([s, n]) => `${s}×${n}`).join(" "),
    source: "天日国鹰7研究所·被合体的食尸鬼少女们",
  })));
  G.eliteUnlocks ||= {};
  const unlock = G.eliteUnlocks[D.enemy.id] ||= [];
  cards.forEach(card => { if (!unlock.includes(card.name)) unlock.push(card.name); });
})();
