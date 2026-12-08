// 天日国鹰7研究所 · 普通怪物表（2026-11-24）
// 数值为「普通级基础值」，五档难度仍走 GameData.scaleEnemyStats 统一缩放。
// 用户稿里的资源上限旧称按全库统一文案写作「淫气上限」(bloodlust)。
// 2026-11-25 修正摸牌字段口径：drawPerTurn / initialDraw 存的是「加成值 N」，
// 引擎按 2 + drawPerTurn / 4 + initialDraw 结算（见 battle-runtime-helpers.js 的
// turnDrawCount / initialDrawCount 与 ui-common.js 的 baseValue），此前误把用户稿的
// 实摸总量 2+N / 4+N 直接写进字段，导致每回合与开局各多摸 2 / 4 张。现按用户稿的 N
// 落库：突击队 1/1、防爆队 2/3、清理机器人 3/2、食尸鬼 1/1，实摸回到 3/5、4/7、5/6、3/5。
// 2026-11-25：应用户要求撤销 11-24 的曲线重平衡，八项数值全部还原为用户原稿。
// 同批按用户新稿修正四个技能的公开描述，并登记每只怪的 aiLogic（AI 实现见 tenri-institute-ai.js）。
// 立绘取自并行提交 fc8c935c 的「研究所怪物立绘与BGM压缩包」，按 ASCII 命名接入 publish。
// 2026-11-28：首个研究所精英【魔王军枪炮师杰明】已补；
// 2026-11-29：第二个精英【影眼组幻梦师帕琦琦】已补，首领怪仍待设计。
// 同批用户更正：梦穴突袭的虚拟牌是【淫杀】（复用淫杀结算），不是稿面误写的另一个牌名。
// 数值口径沿用本表：drawPerTurn / initialDraw 存加成值 N，引擎按 2+N / 4+N 结算，
// 用户稿「每回合摸牌数4、初始摸牌数5」为实摸总量，故落库 2 / 1。
window.GameDataTenriInstituteEnemies = [
  { id: "tenri_assault", name: "机械警卫突击队", type: "normal", role: "杀牌压制", gender: "male", face: "突", art: "./assets/tenri-enemies/assault-guard.af228605.webp", hp: 235, attack: 36, magic: 30, speed: 44, bloodlust: 2, handLimit: 4, drawPerTurn: 1, initialDraw: 1, evaluation: "手牌杀牌数压制的突击型怪物，靠不可响应与每多一张杀牌+100%伤害放大单体输出。", skills: [{ name: "不可挡突袭", type: "passive", icon: "⭐", text: "锁定技，当你使用实体单体【杀】指定目标时，若你手牌中的【杀】牌数量大于该目标角色，你使用的此【杀】不可响应。你的【杀】牌数每超过该目标角色1张，伤害+100%。" }], ai: "tenri_assault", aiLogic: "优先使用蓄力，随后集中使用【杀】牌攻击手牌数最少的敌方角色。" },
  { id: "tenri_guard", name: "机械警卫防爆队", type: "normal", role: "护驾转移", gender: "male", face: "防", art: "./assets/tenri-enemies/riot-guard.0ede58b2.webp", hp: 270, attack: 30, magic: 29, speed: 40, bloodlust: 1, handLimit: 4, drawPerTurn: 2, initialDraw: 3, evaluation: "替同阵营脆弱单位承受单体杀的防御型怪物，转移目标后由自身吃下全部结算。", skills: [{ name: "守护后方", type: "passive", icon: "⭐", text: "锁定技，当我方其他角色成为单体【杀】牌的目标时，若该角色没有此技能，将此【杀】牌的目标转移给你。" }], ai: "tenri_guard", aiLogic: "正常使用卡牌，优先保留【闪】用于响应转移到自身的伤害。" },
  { id: "tenri_railgun", name: "清理机器人", type: "normal", role: "全体压制", gender: "male", face: "清", art: "./assets/tenri-enemies/cleaner-bot.6d8a94bb.webp", hp: 200, attack: 37, magic: 34, speed: 46, bloodlust: 2, handLimit: 3, drawPerTurn: 3, initialDraw: 2, evaluation: "依靠全体类实体牌打面伤的高速清扫单位，全体牌不可响应且伤害翻倍。", skills: [{ name: "极速射线", type: "passive", icon: "⭐", text: "锁定技，你使用的全体类实体牌不可被响应，且造成的伤害翻倍。" }], ai: "tenri_railgun", aiLogic: "优先使用蓄力，随后优先使用【机枪扫杀】等全体攻击牌。" },
  { id: "tenri_ghoul", name: "无垢食尸鬼", type: "normal", role: "不死复生", gender: "female", face: "垢", art: "./assets/tenri-enemies/pure-ghoul.db7965a1.webp", hp: 180, attack: 42, magic: 40, speed: 48, bloodlust: 2, handLimit: 3, drawPerTurn: 1, initialDraw: 1, evaluation: "队友尚存即可于下个回合满血复生的不死单位，与不死食尸鬼共用待复活结算链。", skills: [{ name: "快速复生", type: "passive", icon: "⭐", text: "锁定技，当你死亡后，下一个回合开始时若我方其他角色存活，你复活并恢复所有生命值。" }], ai: "tenri_ghoul", aiLogic: "悍不畏死，优先使用高伤害的【杀】牌进行输出。" },
  { id: "tenri_jamin", name: "魔王军枪炮师杰明", type: "elite", role: "蓄力导弹与卫星压制精英", gender: "male", face: "杰", art: "./assets/tenri-enemies/jamin.8756dc66.webp", bgm: "./assets/new-bgm/jamin.f6fc5ddd.ogg", hp: 630, attack: 45, magic: 42, speed: 42, bloodlust: 1, handLimit: 4, drawPerTurn: 2, initialDraw: 1, evaluation: "魔王军枪炮师，以杀牌叠加蓄力点、满点后发射离子导弹全体雷击并附感电；开场以卫星射线锁定最高生命值目标持续雷击，潜能爆发在手中有杀牌时补牌并重置淫气。", skills: [
    { name: "潜能爆发", type: "active", icon: "⚔️", text: "出牌阶段限一次，若你手牌中有【杀】牌，你可以摸X张牌，然后将淫气重置至上限（X为你手牌中【杀】牌的数量）。手中没有【杀】时发动失败，不消耗本回合限一次。" ,
      card: { name: "潜能爆发", type: "skill", jaminPotential: true, targetless: true, noIntentCost: true } },
    { name: "离子导弹", type: "active", icon: "勾玉", text: "蓄力技 0/4，每次你使用【杀】牌后，你获得1点蓄力点（离子导弹自身不再累计）。蓄力点达到4点时你可以发动：对所有敌方角色造成等同于你当前攻击力的雷属性伤害，并各施加1枚感电标记；发动后蓄力点清零。",
      card: { name: "离子导弹", type: "skill", jaminMissile: true, targetless: true, _jaminMissile: true, magicDamage: true, damageTypes: ["thunder"], skipDamageModify: true, skipCriticalFx: true, noIntentCost: true } },
    { name: "卫星射线", type: "active", icon: "🔺", text: "限定技，出牌阶段，你可以指定一名敌方角色，对其施加“射线”标记。拥有“射线”标记的角色每回合准备阶段受到等同于施加者当前攻击力的雷属性伤害（本场攻击力加成同步生效；施加者离场后按发动时数值继续结算并保留来源）。若该角色死亡，标记自动转移至另一名存活的施加者敌方角色；没有存活目标则消失。指定友方或已阵亡目标时发动失败，限定技不消耗。" ,
      card: { name: "卫星射线", type: "skill", jaminSatellite: true, noIntentCost: true } },
  ], ai: "tenri_jamin", aiLogic: "潜能爆发：淫气耗尽且手中有【杀】时发动；离子导弹：蓄力点满4立即发动；卫星射线：第一个出牌阶段优先对最高生命值敌方发动；常规出牌优先蓄力，随后集中打出【杀】牌。" },

  // 2026-12-02：领主【夏娃重刃】落地，BOSS 节点为单人战（见 dungeon-enemies.js）。
  // 用户稿的旧资源名一律写作「淫气」；摸牌字段存加成值 N（实摸 2+N / 4+N）。
  { id: "tenri_eva", name: "夏娃重刃", type: "boss", role: "义体连击与千影压制领主", gender: "female", face: "夏", art: "./assets/tenri-enemies/eva.ef135ba4.webp", bgm: "./assets/new-bgm/eva.c7fe06c3.ogg", hp: 800, attack: 50, magic: 38, speed: 52, bloodlust: 2, handLimit: 4, drawPerTurn: 1, initialDraw: 1, entrance: "老鼠进来了吗？看起来非常强呀，开始清理这群老鼠，她们要求一个都不放过，但是你这小哥哥很好看，留下来做我的玩具吧。", evaluation: "魔国前任魔王，被三川集团改造成杀戮机器。撕裂伤口对残血目标的单体杀伤翻倍；斯安威斯坦在结束阶段额外获得一个行动回合且该回合实体【杀】不可响应；魔王千影杀按本回合用过的杀牌数对全体敌方连击。掉落【拳斗杀】【大乱杀】与【迅捷螳螂刀】【魔王名器】。", skills: [
    { name: "撕裂伤口", type: "passive", icon: "⭐", text: "锁定技，当你使用单体【杀】牌对生命值不满的目标角色造成伤害时，此伤害翻倍。" },
    { name: "斯安威斯坦", type: "passive", icon: "⭐", text: "锁定技，结束阶段每回合限一次，你额外获得一个行动回合。在额外回合里，你使用实体【杀】牌时，敌方角色不可响应。" },
    { name: "魔王千影杀", type: "active", icon: "🔵", text: "非锁定技，结束阶段，根据你本回合使用的【杀】牌数，你可以对所有敌方角色造成等量次数的攻击力伤害。" },
  ], ai: "tenri_eva", aiLogic: "撕裂伤口优先攻击生命值不满的敌方角色；斯安威斯坦结束阶段自动触发额外回合；魔王千影杀按本回合用杀数自动发动；迅捷螳螂刀场上有多个敌人时自动追加目标；魔王名器手牌有消耗牌时即可发动（淫气耗尽时收益最大），出牌阶段限一次。" },

  { id: "tenri_pakiki", name: "影眼组幻梦师帕琦琦", type: "elite", role: "梦境控制与手牌掠夺精英", gender: "female", face: "梦", art: "./assets/tenri-enemies/pakiki.34df257b.webp", bgm: "./assets/new-bgm/pakiki.fc9e11ec.ogg", hp: 540, attack: 36, magic: 44, speed: 50, bloodlust: 2, handLimit: 3, drawPerTurn: 3, initialDraw: 2, evaluation: "影眼组幻梦师，以快乐梦境给敌方挂“梦”标记并按判定色放大伤害或反噬；贪食之梦借“食能”在敌方回合结束时收走其全部手牌；梦穴突袭惩罚实体消耗牌。掉落【淫杀】【零头小利】与两件梦属性饰品。", skills: [
    { name: "快乐梦境", type: "active", icon: "⚔️", text: "出牌阶段限一次，你可以弃置4张不同花色的手牌，对所有敌方角色施加“梦”标记。拥有“梦”标记的角色对你使用的实体牌或虚拟牌无效。拥有“梦”标记的角色在判定阶段进行判定：若为红色牌，你对该角色造成等同于你魔力值的快乐属性伤害；若为黑色牌，该角色对你造成等同于其攻击力的快乐属性伤害，并清除“梦”标记。", card: { name: "快乐梦境", type: "tactic", pakikiHappyDream: true, targetless: true, icon: "⚔️", text: "弃置4张不同花色手牌，所有敌方角色获得“梦”标记。" } },
    { name: "贪食之梦", type: "passive", icon: "🔵", text: "非锁定技，战斗开始时，你自动获得“食能”标记。结束阶段，你可以指定敌方一名角色，将“食能”转移给该角色。拥有“食能”标记的角色使用【杀】牌不消耗淫气。拥有此标记的角色结束阶段，你获得该角色所有手牌，然后将“食能”标记转移回你。", skillType: "trigger" },
    { name: "梦穴突袭", type: "passive", icon: "⭐", text: "锁定技，当敌方一名角色使用实体消耗牌时，你对其使用1张虚拟【淫杀】。若造成伤害，使该消耗牌无效并将其消耗。" },
  ], ai: "tenri_pakiki", aiLogic: "快乐梦境：手牌凑齐4种花色优先发动；淫技技师手套：有红色牌时把红牌当【淫杀】用；零头小利：正常评分使用；【淫杀】/快乐玩具转换牌优先打魔力收益；结束阶段把“食能”转给手牌最多的敌方。" },
];
