window.GameDataCharactersExtra = [
  {
    id: "bertis", name: "贝尔蒂丝", gender: "female", face: "贝", art: "./assets/images/bertis-portrait.f9fc0d13.webp", avatar: "./assets/images/bertis-portrait.f9fc0d13.webp", role: "束缚公主", locked: true, unlockCost: 18,
    stats: { attack: 10, magic: 10, speed: 11, maxHp: 130, bloodlust: 1, handLimit: 3, drawPerTurn: 3, initialDraw: 2 },
    evaluation: "满生命强化与团队资源核心。傲慢雌小鬼在满生命时强化多项属性，苦肉鞭笞以友方伤害换取手牌和淫气，快速生长持续积累共享“粮食”。",
    skills: [
      { name: "傲慢雌小鬼", type: "passive", icon: "⭐", text: "锁定技，当你的生命值为满时，你的攻击力和魔力变为基础值的2倍，淫气上限和手牌上限各翻倍。" },
      { name: "苦肉鞭笞", type: "active", icon: "⚔️", text: "出牌阶段限一次，你可以指定一名其他友方角色，对其造成等同于你攻击力的伤害，然后你摸2张牌并恢复1点淫气。若目标为杰洛特或诺诺卡，伤害、摸牌数和恢复的淫气均翻倍。", card: { name: "苦肉鞭笞", type: "tactic", bertisWhip: true, allyTarget: true, icon: "⚔️", text: "对一名其他友方角色造成攻击力伤害，然后摸2张牌并恢复1点淫气；对杰洛特或诺诺卡时全部效果翻倍。" } },
      { name: "快速生长", type: "passive", icon: "⭐", text: "锁定技，结束阶段，你获得1枚“粮食”标记；每当一名角色因伤害死亡后，你获得3枚“粮食”标记。其他友方角色获得临时技能【取粮】。", derivedSkills: [{ name: "取粮", text: "出牌阶段限一次，你可以移去1枚队伍共享的“粮食”标记，然后摸2张牌。" }] }
    ]
  },
  {
    id: "gerlot", name: "杰洛特", gender: "male", face: "杰", art: "./assets/images/gerlot-portrait.e6f7410f.webp", avatar: "./assets/images/gerlot-portrait.e6f7410f.webp", role: "雌小鬼之子", locked: true,
    stats: { attack: 10, magic: 5, speed: 13, maxHp: 118, bloodlust: 2, handLimit: 4, drawPerTurn: 3, initialDraw: 2 },
    evaluation: "杀牌反击与判定爆发输出。复仇反击围绕自己和贝尔蒂丝遭受的单体杀牌展开反攻，爆头一击通过同色判定翻倍伤害，疯狂屠戮提供一次群体爆发。",
    skills: [
      { name: "复仇反击", type: "trigger", icon: "🔵", text: "非锁定技，当你成为单体【杀】（实体或虚拟）的目标并使用【闪】后，你可以视为对伤害来源使用1张虚拟【杀（普攻）】；贝尔蒂丝以此法使用【闪】后也可以发动此效果。若贝尔蒂丝受到单体【杀】（实体或虚拟）造成的伤害，你可以视为对伤害来源使用2张虚拟【杀（普攻）】。" },
      { name: "爆头一击", type: "passive", icon: "⭐", text: "锁定技，当你使用的【杀】未被【闪】抵消且即将造成伤害时，进行判定。若此【杀】与判定牌颜色相同，此伤害变为2倍。" },
      { name: "疯狂屠戮", type: "active", icon: "🔺", text: "限定技，出牌阶段，你视为使用X张虚拟【机枪扫杀】（X为你本场战斗已经行动过的回合数，至少为1）。", card: { name: "疯狂屠戮", type: "tactic", crazySlaughter: true, targetless: true, icon: "🔺", text: "视为使用等同于本场已行动回合数的虚拟【机枪扫杀】，至少使用1张。" } }
    ]
  },
  {
    id: "angelica", name: "安洁莉卡", gender: "female", face: "安", art: "./assets/images/angelica-portrait.96fc74ac.webp", avatar: "./assets/images/angelica-portrait.96fc74ac.webp", role: "红刃公主", locked: true, unlockCost: 14,
    stats: { attack: 10, magic: 5, speed: 11, maxHp: 154, bloodlust: 1, handLimit: 4, drawPerTurn: 1, initialDraw: 2 },
    evaluation: "实体【杀】牌叠加增伤与承伤蓄力核心。力量爆发在每张实体【杀】结算完成后为其叠加+50%伤害增益（作用于后续所有伤害），狂战意志在每次伤害后积累“狂战”标记、可代替淫气消耗，并可主动把标记一次性转化为过牌与回复。",
    skills: [
      { name: "力量爆发", type: "passive", icon: "⭐", text: "锁定技，每当你使用的实体【杀】牌结算完成后，你获得一层力量爆发：本回合内你造成的伤害+50%（可叠加，第1张杀结算后+50%、第2张后+100%、第3张后+150%，以此类推）。本回合结束后增益清空。虚拟【杀】牌或转换【杀】牌不触发该增益。" },
      { name: "狂战意志", type: "active", icon: "⚔️", text: "锁定技，当你造成或受到伤害后，你获得1枚“狂战”标记（多段或连击伤害时逐段结算，至多10枚）；你使用实体【杀】牌时，可弃1枚“狂战”标记代替1点淫气消耗。出牌阶段限一次，你可以弃置所有“狂战”标记，摸等量的牌，然后回复X点生命值（X为你以此法弃置的“狂战”标记数×你生命值上限的10%）。", card: { name: "狂战意志", type: "tactic", berserkWill: true, targetless: true, icon: "⚔️", text: "弃置所有“狂战”标记，摸等量的牌，然后回复X点生命值，X为你以此法弃置的“狂战”标记数×你生命值上限的10%。" } }
    ]
  },
  {
    id: "luka", name: "鲁卡", gender: "male", face: "鲁", art: "./assets/images/luka-portrait.c94e6540.webp", avatar: "./assets/images/luka-portrait.c94e6540.webp", role: "军人之子", locked: true,
    stats: { attack: 10, magic: 5, speed: 13, maxHp: 130, bloodlust: 1, handLimit: 4, drawPerTurn: 2, initialDraw: 1 },
    evaluation: "自愈型杀牌输出。嗜血杀戮将杀牌生命值伤害转为恢复或满血补牌，狼牙回战让专属【狼牙杀】在战斗开始、使用战术牌后和回合开始时持续回到手牌。",
    skills: [
      { name: "嗜血杀戮", type: "passive", icon: "⭐", text: "锁定技，当你使用【杀】造成生命值伤害后，你恢复等同于此次生命值伤害的生命值；若你的生命值已满，改为摸1张牌。" },
      { name: "狼牙回战", type: "passive", icon: "⭐", text: "锁定技，战斗开始时，你获得1张无色【狼牙杀】。当你使用战术牌后，若【狼牙杀】位于弃牌堆，将其置入你的手牌；你的回合开始时，将【狼牙杀】置入你的手牌。" }
    ]
  },
  {
    id: "elrana", name: "艾尔拉娜", gender: "female", face: "艾", art: "./assets/images/elrana-new-portrait.22a8fa3b.webp", avatar: "./assets/images/elrana-new-portrait.22a8fa3b.webp", role: "科学公主", locked: true, unlockCost: 16,
    stats: { attack: 5, magic: 10, speed: 13, maxHp: 124, bloodlust: 1, handLimit: 3, drawPerTurn: 2, initialDraw: 1 },
    evaluation: "单体与群体治疗核心。回春之手根据弃牌后的手牌颜色切换治疗范围，再生肉体提供结束阶段自愈，疗后护理让实际恢复生命值的友方角色同步补牌。",
    skills: [
      { name: "回春之手", type: "active", icon: "⚔️", text: "出牌阶段限一次，你可以弃置1张手牌并指定一名友方角色，令其恢复X点生命值（X为你弃牌后每张手牌按你当前最大生命值10%计算之和+你的魔力）。若弃牌后你的手牌均为红色，改为令所有友方角色各恢复X点生命值。", card: { name: "回春之手", type: "tactic", elranaHeal: true, allyTarget: true, icon: "⚔️", text: "弃置1张手牌并恢复一名友方角色；若剩余手牌均为红色，改为恢复所有友方角色。" } },
      { name: "再生肉体", type: "passive", icon: "⭐", text: "锁定技，结束阶段，你恢复X点生命值（X为每张红色手牌按你当前最大生命值10%计算之和+你的魔力）；若你的生命值已满，改为摸1张牌。" },
      { name: "疗后护理", type: "passive", icon: "⭐", text: "锁定技，当一名友方角色实际恢复生命值后，该角色摸1张牌。" }
    ]
  },
  {
    id: "little_elrana", name: "小艾尔拉娜", gender: "female", face: "小", art: "./assets/images/elrana-clone.73187ed4.webp", avatar: "./assets/images/elrana-clone.73187ed4.webp", role: "艾尔拉娜的克隆女儿", locked: true,
    stats: { attack: 10, magic: 10, speed: 11, maxHp: 110, bloodlust: 1, handLimit: 3, drawPerTurn: 1, initialDraw: 2 },
    evaluation: "持续毒伤与治疗联动辅助。毒针为杀牌附加可叠加的回合开始伤害，再生之躯提供自愈，协助母亲在艾尔拉娜完成有效治疗后为其补牌。",
    skills: [
      { name: "毒针", type: "passive", icon: "⭐", text: "锁定技，当你使用【杀】造成生命值伤害后，目标获得1枚“毒”标记（多段或连击伤害时逐段结算）。拥有“毒”标记的角色回合开始时，每枚“毒”标记造成施加者攻击力30%的毒属性伤害（四舍五入，至少1点，按施加时攻击力快照叠加结算）。" },
      { name: "再生之躯", type: "passive", icon: "⭐", text: "锁定技，结束阶段，你恢复X点生命值（X为每张红色手牌按你当前最大生命值10%计算之和+你的魔力）；若你的生命值已满，改为摸1张牌。" },
      { name: "协助母亲", type: "passive", icon: "⭐", text: "锁定技，当艾尔拉娜使用恢复类卡牌或技能并实际恢复生命值后，艾尔拉娜摸1张牌。" }
    ]
  },
  {
    id: "ace", name: "艾斯", gender: "male", face: "斯", art: "./assets/images/ace-portrait.115ef71b.webp", avatar: "./assets/images/ace-portrait.115ef71b.webp", role: "医生之子", locked: true,
    stats: { attack: 10, magic: 5, speed: 11, maxHp: 130, bloodlust: 1, handLimit: 5, drawPerTurn: 1, initialDraw: 2 },
    evaluation: "防守夺牌与手牌转移辅助。勾爪陷阱在成功响应敌方牌后夺取手牌，急逃为空手状态提供应急补牌，贡献计划将全部手牌和下回合淫气上限交给队友。",
    skills: [
      { name: "勾爪陷阱", type: "passive", icon: "⭐", text: "锁定技，当你使用响应牌抵消敌方角色对你使用的牌后，你获得该角色1张手牌；若夺得的是状态牌，则改为移除并消耗之。" },
      { name: "急逃", type: "passive", icon: "⭐", text: "锁定技，每回合限一次，当敌方角色使用单体【杀】指定你为目标时，若你没有手牌，你摸2+X张牌（X为你的每回合摸牌数）。" },
      { name: "贡献计划", type: "active", icon: "⚔️", text: "出牌阶段限一次，你可以将所有手牌交给一名其他友方角色，令其下个回合的淫气上限+1。", card: { name: "贡献计划", type: "tactic", aceContribution: true, allyTarget: true, icon: "⚔️", text: "将所有手牌交给一名其他友方角色，令其下个回合的淫气上限+1。" } }
    ]
  },
  {
    id: "nanali", name: "娜娜莉", gender: "female", face: "娜", art: "./assets/images/nanali-portrait.d0a3e4da.webp", avatar: "./assets/images/nanali-portrait.d0a3e4da.webp", role: "纯血公主", locked: true, unlockCost: 15,
    stats: { attack: 10, magic: 10, speed: 11, maxHp: 110, bloodlust: 1, handLimit: 4, drawPerTurn: 1, initialDraw: 2 },
    evaluation: "单体爆发与手牌封锁输出核心。魔刀阿波罗将目标手牌扣置于其角色牌上（存储牌）并补充自身资源，虚弱斩杀惩罚空手目标，依靠高额攻击成长把实体单体【杀】打成一击斩杀。",
    skills: [
      { name: "魔刀阿波罗", type: "passive", icon: "⭐", text: "锁定技，当你使用实体单体【杀】指定一名敌方角色为目标时，你将其X张手牌扣置于该角色的角色牌上（存储牌：移出游戏，不计入手牌，不能使用、打出或弃置；X为你使用此【杀】前的手牌数）；每扣置1张战术牌，你摸1张牌。任意角色回合结束时，该角色获得其角色牌上的这些存储牌并置入手牌；若该角色被击倒，存储牌直接置入弃牌堆。" },
      { name: "虚弱斩杀", type: "passive", icon: "⭐", text: "锁定技，当你使用的实体单体【杀】对没有手牌的敌方角色造成伤害时，此伤害翻倍（虚拟【杀】不触发）。" }
    ]
  },
  {
    id: "ophelia", name: "奥菲莉亚", gender: "female", face: "奥", art: "./assets/images/ophelia-portrait.10278309.webp", avatar: "./assets/images/ophelia-portrait.10278309.webp", role: "人鱼公主", locked: true,
    stats: { attack: 5, magic: 12, speed: 11, maxHp: 104, bloodlust: 1, handLimit: 3, drawPerTurn: 3, initialDraw: 2 },
    evaluation: "物理单体杀牌转换与护驾防守核心。女王之尾将物理单体杀牌改为魔力结算，并在弃到杀牌时连续追击，为我护驾转移闪避或伤害责任，食人鱼公主通过死亡与击杀永久提高淫气上限。",
    skills: [
      { name: "女王之尾", type: "passive", icon: "⭐", text: "锁定技，你使用的物理单体【杀】视为魔法攻击并改为以魔力结算。若此牌造成生命值伤害，弃置目标1张牌；若弃置的是【杀】，你对同一个目标再次使用此【杀】。" },
      { name: "为我护驾", type: "passive", icon: "🔵", text: "非锁定技，当你成为单体【杀】的目标时，你可以指定一名其他友方角色替你使用【闪】；若其没有【闪】，则改为替你承受此次伤害。若指定罗卡尔，其摸2张牌；若指定艾伦格，其摸4张牌。" },
      { name: "食人鱼公主", type: "passive", icon: "⭐", text: "锁定技，当一名角色因伤害死亡时，你于本场战斗获得1点淫气上限。若该角色由你击杀，你额外获得1点淫气上限并重置淫气；若死亡角色为罗卡尔或艾伦格，你摸3张牌。" }
    ]
  },
  {
    id: "aileng", name: "艾伦格", gender: "male", face: "艾", art: "./assets/images/aileng-portrait.5b5e628d.webp", avatar: "./assets/images/aileng-portrait.5b5e628d.webp", role: "充能王子", locked: true,
    stats: { attack: 10, magic: 10, speed: 13, maxHp: 124, bloodlust: 1, handLimit: 5, drawPerTurn: 2, initialDraw: 1 },
    evaluation: "手牌循环与牌权转移角色。计算下注重整手牌并可重置淫气，战斗演练把已结算的实体牌交给队友，征服欲望根据伤害次数或角色死亡觉醒为不同的衍生能力。",
    skills: [
      { name: "计算下注", type: "active", icon: "⚔️", text: "出牌阶段限一次，你可以弃置至少1张手牌，然后摸等量牌。若你弃置了全部手牌，额外摸1张牌并重置淫气。", card: { name: "计算下注", type: "tactic", targetless: true, elranaBag: true, ailengBet: true, icon: "⚔️", text: "弃置至少1张手牌并摸等量牌；若弃置全部手牌，额外摸1张牌并重置淫气。" } },
      { name: "战斗演练", type: "passive", icon: "🔵", text: "非锁定技，当你使用的实体【杀】或实体战术牌结算完毕后，你可以将该牌交给一名其他友方角色。技能生成的牌、虚拟牌与非实体牌不触发。" },
      { name: "征服欲望", type: "passive", icon: "💰", text: "觉醒技，出牌阶段，若你本回合累计造成伤害超过7次，你获得【战斗之勇】；当场上有任意角色死亡后，你失去【计算下注】并获得【充能精华】。", derivedSkills: [
        { name: "战斗之勇", text: "锁定技，当你使用一张实体【杀】或【与我一战】时，你从摸牌堆摸1张牌。若摸到【杀】或【与我一战】，你恢复1点淫气。" },
        { name: "充能精华", text: "出牌阶段限一次，你可以指定一名友方女性角色，你弃置所有红桃牌，令其摸等量牌。若目标为贝丝妲，改为你弃置所有手牌，令贝丝妲摸等量牌，然后你受到等同于贝丝妲魔力的伤害；若你仍存活，你翻面并跳过下一个完整回合。若目标为七位姐姐之一且其对应儿子存活，该儿子获得1枚“绿帽”标记；若目标为娜娜莉或贝丝妲且罗卡尔存活，罗卡尔获得1枚“绿帽”标记。每名角色至多拥有5枚“绿帽”，每枚令手牌上限、淫气上限各+1，攻击力+30%。" }
      ] }
    ]
  },
  {
    id: "besta", name: "贝丝妲", gender: "female", face: "贝", art: "./assets/images/besta-portrait.3dca20b9.webp", avatar: "./assets/images/besta-portrait.3dca20b9.webp", role: "魅魔国长公主", locked: true, unlockCost: 40,
    stats: { attack: 7, magic: 12, speed: 9, maxHp: 96, bloodlust: 1, handLimit: 3, drawPerTurn: 2, initialDraw: 1 },
    evaluation: "黑色手牌驱动的暗属性魔力输出。黑暗之力扩充黑牌容量并转换部分杀牌结算，终焉鬼影斩批量释放黑牌，终焉回旋斩在闪避后按黑色【杀】数量反击。",
    skills: [
      { name: "终焉鬼影斩", type: "active", icon: "⚔️", text: "出牌阶段限一次，你可以依次将所有黑色手牌当【魔杀】使用，随机指定敌方角色为目标；这些【魔杀】不消耗淫气。", card: { name: "终焉鬼影斩", type: "tactic", targetless: true, bestaEndSlash: true, icon: "⚔️", text: "依次将所有黑色手牌当不消耗淫气的【魔杀】使用，并随机指定敌方目标。" } },
      { name: "黑暗之力", type: "passive", icon: "⭐", text: "锁定技，你的黑色牌不计入手牌上限。你使用的黑色且以攻击力结算的【杀】附加暗属性，并改为以魔力结算。" },
      { name: "终焉回旋斩", type: "trigger", icon: "🔵", text: "非锁定技，当你使用【闪】抵消实体或虚拟【杀】后，你可以视为使用X张指定所有敌方角色为目标的虚拟【魔杀】（X为你手牌中的黑色【杀】数量）。" }
    ]
  },
  {
    id: "catherine", name: "凯瑟琳", gender: "female", face: "凯", art: "./assets/images/butler-portrait.d3a5d909.webp", avatar: "./assets/images/butler-portrait.d3a5d909.webp", role: "别墅管家", locked: true,
    stats: { attack: 5, magic: 10, speed: 9, maxHp: 96, bloodlust: 1, handLimit: 3, drawPerTurn: 2, initialDraw: 1 },
    evaluation: "牌权夺取与战术牌精通辅助。窃取将敌方手牌直接转交队友，知识吸收不断回收友方已结算的战术牌，魔力增幅把手牌中的战术牌转化为魔力并让战术牌无法被响应。",
    skills: [
      // 不能标 targetless：标了之后手牌点击走 quickPlayTargetless 直接打出，
      // 玩家看不到「指定敌方一名角色」的选择流程，victim 会退化成随机一名敌人。
      // 去掉后点牌 → 选中 → 点敌方单位 → 才进入接收队友与手牌选择，与技能描述一致。
      { name: "窃取", type: "active", icon: "⚔️", text: "出牌阶段限一次，你可以指定敌方一名角色，然后指定我方其他一名角色，选择敌方角色一张牌转移给你指定的我方其他角色。", card: { name: "窃取", type: "tactic", catherineSteal: true, icon: "⚔️", text: "指定一名敌方角色与一名其他友方角色，将前者一张手牌转移给后者。" } },
      { name: "知识吸收", type: "passive", icon: "⭐", text: "锁定技，当友方角色使用战术牌结算完毕后，你获得使用过的战术牌。" },
      { name: "魔力增幅", type: "passive", icon: "⭐", text: "锁定技，你每有一张战术牌，你魔力+10%（按当前魔力四舍五入，单张至少1点）。若你魔力是全场最多，你使用战术牌不可被响应。" }
    ]
  },
  {
    id: "hitwell", name: "希特威", gender: "male", face: "希", art: "./assets/images/hitwell-portrait.6af64b8e.webp", avatar: "./assets/images/hitwell-portrait.6af64b8e.webp", role: "天使少年·罗卡尔生父", locked: true,
    stats: { attack: 10, magic: 10, speed: 13, maxHp: 118, bloodlust: 2, handLimit: 4, drawPerTurn: 1, initialDraw: 2 },
    evaluation: "自愈、治疗共享与受伤索牌反制。神心自愈在使用或打出红桃牌时以自身魔力值回血，天使血愈把自身的恢复量同步给其他友方角色，心血之咒在受到实体牌或虚拟牌伤害后向伤害来源索取红桃牌，索取失败则以自身攻击力反击。",
    skills: [
      { name: "天使血愈", type: "passive", icon: "⭐", text: "锁定技，当你恢复生命值后，其他友方角色也恢复等量生命值。" },
      { name: "心血之咒", type: "passive", icon: "⭐", text: "锁定技，当你受到实体牌或虚拟牌造成的伤害后，伤害来源须交给你一张♥红桃牌。若其未交牌，你对其造成等同于你攻击力的伤害。" },
      { name: "神心自愈", type: "passive", icon: "⭐", text: "锁定技，当你使用或打出♥红桃牌时，你恢复等同于你魔力值的生命值。" }
    ]
  },
  {
    id: "preshi", name: "普雷希", gender: "female", face: "普", art: "./assets/images/preshi-portrait.97741e33.webp", avatar: "./assets/images/preshi-portrait.97741e33.webp", role: "魅魔女王", locked: true,
    stats: { attack: 10, magic: 10, speed: 11, maxHp: 112, bloodlust: 1, handLimit: 4, drawPerTurn: 1, initialDraw: 1 },
    evaluation: "手牌数量驱动的压制型输出。女王威压在出牌时以手牌数压制敌方响应，并在手牌为全场最多时令自身使用实体牌造成与受到的伤害翻倍；女王榨取以友方男性的手牌换取过牌；女王调教标记敌方后以实体单体【杀】追击换取摸牌、淫气与手牌上限。",
    skills: [
      { name: "女王威压", type: "passive", icon: "⭐", text: "锁定技，当你使用的牌指定敌方角色为目标时，若你的手牌数大于该角色，该角色不可响应你的牌。若你的手牌数为全场最多，你使用实体牌造成或受到的伤害为2倍（技能伤害、技能生成的牌与虚拟牌不触发）。" },
      { name: "女王榨取", type: "active", icon: "⚔️", text: "出牌阶段限一次，你可以指定我方一名男性角色，对其造成等同于你魔力值的伤害，弃置其所有手牌，然后你摸等量的牌。", card: { name: "女王榨取", type: "tactic", preshiDrain: true, allyTarget: true, icon: "⚔️", text: "指定我方一名男性角色，对其造成等同于你魔力值的伤害，弃置其所有手牌，然后你摸等量的牌。" } },
      { name: "女王调教", type: "active", icon: "🔺", text: "限定技，出牌阶段，你可以指定敌方一名角色，对其施加「调教」标记。你使用实体单体【杀】牌对拥有「调教」标记的角色造成伤害后，你摸1张牌并恢复1点淫气。若你使用实体单体【杀】牌击杀了拥有「调教」标记的角色，重置此技能的使用次数，且你本场战斗手牌上限+1。", card: { name: "女王调教", type: "skill", queenTraining: true, noIntentCost: true, icon: "🔺" } }
    ]
  },
  {
    id: "mieryula", name: "米尔尤拉", gender: "female", face: "尤", art: "./assets/images/mieryula-portrait.38ce3440.webp", avatar: "./assets/images/mieryula-portrait.38ce3440.webp", role: "嗜血公主", locked: true, combatRoles: ["输出"],
    stats: { attack: 8, magic: 4, speed: 10, maxHp: 104, bloodlust: 1, handLimit: 3, drawPerTurn: 2, initialDraw: 1 },
    evaluation: "以队友鲜血换取额外出牌的高攻输出。渴血杀戮对友方男性造成伤害后换取一张不消耗淫气的虚拟杀牌，无谋霸姬让她彻底放弃战术牌并换来稳定的伤害翻倍，神奇怀表提供一次全场时停的控场窗口。",
    skills: [
      { name: "渴血杀戮", type: "active", icon: "⚔️", text: "出牌阶段，你可以指定我方一名男性角色，对其造成等同于你攻击力的伤害。之后你可以选择一项“杀”牌的牌名，视为使用一张该牌名的虚拟牌，此牌不消耗淫气。本回合每项限一次。", card: { name: "渴血杀戮", type: "tactic", mieryulaBloodthirst: true, allyTarget: true, icon: "⚔️", text: "指定我方一名男性角色，对其造成等同于你攻击力的伤害，之后选择一项“杀”牌的牌名，视为使用一张该牌名的虚拟牌，此牌不消耗淫气。" } },
      { name: "无谋霸姬", type: "passive", icon: "⭐", text: "锁定技，战术牌对你无效，你无法使用战术牌。若你手牌中没有战术牌，你使用实体牌或虚拟牌造成的伤害为2倍。" },
      { name: "神奇怀表", type: "active", icon: "🔺", text: "限定技，出牌阶段，你可以指定所有敌方角色，对其施加“时停”标记。拥有此标记的角色跳过其回合，不可响应，禁用技能等负面效果。每个被标记的角色跳过一次回合后，其身上的标记消失。", card: { name: "神奇怀表", type: "tactic", mieryulaTimeStop: true, targetless: true, icon: "🔺", text: "指定所有敌方角色并施加“时停”标记：被标记的角色跳过其回合、不可响应且技能失效，每个被标记者跳过一次回合后标记消失。" } }
    ]
  }
];
