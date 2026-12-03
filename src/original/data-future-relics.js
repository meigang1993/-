window.GameDataFutureRelics = {
  "影王斧": {
    icon: "斧",
    stats: {},
    effect: "锁定技，你使用的黑色【杀】牌造成的伤害翻倍。",
    lore: "兽人族长期遭人类迫害，只好生活在地底下。",
    source: "【兽人地下城】兽人王邦迪 (精英)",
    enemy: "orc_king_bondi"
  },
  "黑曜石铠甲": {
    icon: "铠",
    stats: {},
    effect: "锁定技，【杀】牌对你无效，你受到战术牌伤害翻倍。",
    lore: "兽人王不听从魔王合军计划，城市被魔王占领，自己也被打败而被驱逐。",
    source: "【兽人地下城】兽人王邦迪 (精英)",
    enemy: "orc_king_bondi"
  },
  "精灵女神守护之剑": {
    icon: "剑",
    stats: {},
    effect: "锁定技，当你使用的单体【杀】造成生命值伤害后，你获得X点护甲（X为此伤害值）。",
    lore: "精灵国被人类侵略，许多精灵被杀，精灵少女们都被抓卖给奴隶商人，高价出售，凯丽就是其中一个。",
    source: "【兽人地下城】特坚组护卫凯丽 (精英)",
    enemy: "guard_kelly"
  },
  "精灵女神守护之盾": {
    icon: "盾",
    stats: {},
    effect: "锁定技，当你使用手牌中的战术牌后，你获得1点护甲。",
    lore: "奴隶商人把凯丽卖给了变态世界贵族富豪，富豪把凯丽切成人棍折磨。精灵解放组织配合内英组特工将所有被卖的精灵解救了。",
    source: "【兽人地下城】特坚组护卫凯丽 (精英)",
    enemy: "guard_kelly"
  },
  "写给艾尔拉娜的情书": {
    icon: "书",
    stats: {},
    effect: "锁定技，当我方女性角色受到生命值伤害后，我方全体女性角色各摸一张牌。",
    lore: "丽莎是志贺计划受害者之一。天日国政府创立了一所名为“英雄学院”的公立学校给贫困家庭孩子上学，去上学的孩子再也见不到了，都成为了志贺计划实验体。丽莎是少数保留意识的成功实验体。鹰7部队最终目的是制造更多食尸鬼不死军团，用于军事，打算再次对“钟龙国”发动侵略战争。",
    source: "【兽人地下城】内英组杀手樱羽丽莎 (精英)",
    enemy: "assassin_sakura_risa"
  },
  "血色刺伞": {
    icon: "伞",
    // 玩家经通用反击面板「发动/跳过」选择，属于可选发动的非锁定技：
    // effect 必须带「非锁定技，」前缀，并由 skillType:trigger 动态挂 🔵 图标。
    // 286 轮「19 个 🔵 技能补前缀」与 651 轮「2 个 🔵 饰品补前缀」都漏了
    // data-future-relics.js 这个数据源，此件一直显示 ⭐ 且无标签。
    skillType: "trigger",
    stats: {},
    effect: "非锁定技，当你为响应实体或虚拟【杀】而使用或打出响应牌后，你可以视为使用一张虚拟【机枪扫杀】牌；响应战术牌等其它场景不触发。",
    lore: "克罗博士参与了鹰7部队人体实验后，借走了实验体食尸鬼丽莎，对她做了很多变态实验和研究。满足变态欲望后，克罗叫艾尔拉娜将丽莎还回去。艾尔拉娜没有把丽莎还回去，交给了与自己有谍报合作关系的伊迪斯。从此丽莎爱上了救命恩人，有机会就去找艾尔拉娜相亲相爱。",
    source: "【兽人地下城】内英组杀手樱羽丽莎 (精英)",
    enemy: "assassin_sakura_risa"
  },
  "凋零者胸部": {
    icon: "胸",
    stats: {},
    effect: "锁定技，当你受到生命值伤害后，若你仍存活，我方其他一名角色恢复等同于你魔力值的生命值。",
    lore: "时空裂缝里所有凋零者都是混沌女神所生，她们只听从混沌女神命令。",
    source: "【兽人地下城】凋零者1124号分裂体 (精英)",
    enemy: "witherer_1124_split"
  },
  "凋零者长舌头": {
    icon: "舌",
    stats: {},
    effect: "锁定技，你使用的【杀】牌造成生命值伤害后，吸取目标角色1点手牌上限。",
    lore: "混沌女神跟自己儿子混沌之子乱伦生下了无数个畸形异形的女儿，这群女儿被人类称为凋零者，她们非常凶猛，越危险级别越高。",
    source: "【兽人地下城】凋零者1124号分裂体 (精英)",
    enemy: "witherer_1124_split"
  },
  "1124号镰刀": {
    icon: "镰",
    stats: {},
    effect: "锁定技，当你杀死敌人后，结束回合后额外获得一个回合。",
    lore: "混沌女神为了报复人类杀害了自己儿子混沌之子，大规模召唤时空裂缝，操控低级凋零者女儿们袭击人类。",
    source: "【兽人地下城】XX型凋零者1124号 (BOSS)",
    enemy: "xx_witherer_1124"
  },
  "1124号长舌头": {
    icon: "舌",
    skillType: "active",
    stats: {},
    effect: "出牌阶段限一次，你没有淫气后，你可以指定敌方一名角色，视为对其使用一张【勒杀】。",
    lore: "混沌女神为了寻找儿子灵魂，派出了大量实力强大的XX级凋零者女儿，寻找儿子灵魂转生者，就算毁灭人类也无所谓。",
    source: "【兽人地下城】XX型凋零者1124号 (BOSS)",
    enemy: "xx_witherer_1124",
    activeCard: { name: "1124号长舌头", type: "tactic", withererTongueActive: true }
  },
  "军令状": {
    icon: "令",
    skillType: "active",
    stats: {},
    effect: "出牌阶段，你可以将2张花色完全相同的牌当【魔王军入侵】使用。",
    lore: "巴卡尔听从妹妹艾恩的计划与兽人王合军；若兽人王不同意，就占领兽人城。魔王没有实权，魔国由魔后艾恩掌控，她还管理暗部三大组。暗部成员都受过严格训练，背叛者会被永久追杀。",
    source: "【兽人地下城】魔王巴卡尔 (BOSS)",
    enemy: "demon_king_bakaar",
    activeCard: { name: "军令状", type: "tactic", targetless: true, armyOrder: true }
  },
  "女勇者鲁妮的戒指": {
    icon: "戒",
    stats: {},
    effect: "锁定技，当你的生命值不高于30%时，你使用伤害牌造成的伤害翻倍。",
    lore: "巴卡尔曾是喜欢旅行和美食的冒险者，与人类女勇者鲁妮·海因结伴旅行。鲁妮因得罪世界贵族被抓走，巴卡尔找到她时，她已遭残害身亡。为报仇，巴卡尔不断修行，打败前任魔王成为新魔王；妹妹艾恩为他制定了需要多年准备的复仇计划。",
    source: "【兽人地下城】魔王巴卡尔 (BOSS)",
    enemy: "demon_king_bakaar"
  },
};
Object.assign(window.GameDataFutureRelics, window.GameDataRuinsContent?.relics || {});
// 【魔王军枪炮师杰明】2 件掉落饰品（2026-11-28）。
Object.assign(window.GameDataFutureRelics, window.GameDataTenriJaminContent?.relics || {});
// 【影眼组幻梦师帕琦琦】2 件掉落饰品（2026-11-29）。
Object.assign(window.GameDataFutureRelics, window.GameDataTenriPakikiContent?.relics || {});
// 【夏娃重刃】2 件掉落饰品（2026-12-02）。
Object.assign(window.GameDataFutureRelics, window.GameDataTenriEvaContent?.relics || {});
// 【被合体的食尸鬼少女们】2 件掉落饰品（2026-12-03）。
Object.assign(window.GameDataFutureRelics, window.GameDataTenriGhoulContent?.relics || {});
