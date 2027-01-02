// 571 魔王城精英怪：四大将普雷希（用户稿，2026-12-17）
// 复用 PreshiSkills（女王威压 / 女王榨取）：ref:"preshi" 让 isPreshi 判据命中。
// 用户口径「欲就是淫」：旧字牌名按全库既有【淫杀】落地，不新造旧字牌名；
// 上限与恢复文案按 312 长期口径统一写作淫气。
// drawPerTurn / initialDraw 存加成值 N（引擎按 2+N / 4+N 结算），与 488 同口径。
// 立绘与 BGM 取自 482/487 素材合集，原样接入 publish/assets/。
window.GameDataDemonCastleElite = [
  // 663 角色行按自身技能写：「淫杀连击」来自饰品【魅魔女王母乳】生成 2 张虚无【淫杀】，
  // 不是普雷希的技能；663 曾改用两个自身技能名。745 用户口径：名字下方应写技能效果而非
  // 技能名字，参考其他怪物 role（弃牌补淫气 / 同色不可响应 / 暴虐连击与魔眼夺牌），
  // 改为「手牌压制与杀牌追击」——女王威压的手牌压制 + 女王调教的实体【杀】追击。
  { id: "four_general_preshi", name: "四大将普雷希", type: "elite", role: "手牌压制与杀牌追击",
    gender: "female", face: "普", ref: "preshi", ai: "four_general_preshi",
    art: "./assets/demon-castle-enemies/four-general-preshi.362cfd40.webp",
    bgm: "./assets/new-bgm/four-general-preshi.ffee1de4.ogg",
    hp: 820, attack: 51, magic: 65, speed: 64, bloodlust: 1, handLimit: 4,
    drawPerTurn: 1, initialDraw: 1,
    entrance: "来了啊，要见艾恩先过我这关。",
    evaluation: "魔王军四大将之一；女王威压压制手牌，女王榨取优先抽干友方男性，女王调教标记后以蓄力与单体【杀】持续追击。",
    skills: [
      { name: "女王威压", type: "passive", icon: "⭐", text: "锁定技，使用的牌指定敌方角色为目标时，若你的手牌数多于该角色，该角色不可响应；你是全场手牌最多者之一时，实体牌造成的伤害翻倍。" },
      { name: "女王榨取", type: "active", icon: "⚔️", text: "出牌阶段限一次，你可以指定我方一名男性角色，对其造成等同于你魔力值的伤害，弃置其所有手牌，然后你摸等量的牌。", card: { name: "女王榨取", type: "tactic", preshiDrain: true, allyTarget: true, icon: "⚔️" } },
      { name: "女王调教", type: "active", icon: "🔺", text: "限定技，出牌阶段，你可以指定敌方一名角色，对其施加「调教」标记。你使用实体单体【杀】牌对拥有「调教」标记的角色造成伤害后，你摸1张牌并恢复1点淫气。若你使用实体单体【杀】牌击杀了拥有「调教」标记的角色，重置此技能的使用次数，且你本场战斗手牌上限+1。",
        card: { name: "女王调教", type: "skill", queenTraining: true, noIntentCost: true, icon: "🔺" } },
    ],
    aiLogic: "女王榨取优先对友方男性角色发动；女王调教优先持续使用蓄力+单体【杀】攻击拥有「调教」标记的敌方角色，没有蓄力时持续使用单体【杀】攻击被标记的角色。",
    // 贝丝妲在队伍里触发的战斗前特殊对话（逐气泡交换，10 句）。
    specialDialogue: [
      ["普雷希", "姐姐，没想到，我们还会兵刃相见呀。"],
      ["贝丝妲", "你这个小贱人，果然跟艾恩一伙的！你们有什么阴谋？"],
      ["普雷希", "好歹我是魔王军四大将。艾恩想要的就是罗卡尔的混沌之力，因为他是混沌之子转生者，只不过没有觉醒。"],
      ["贝丝妲", "艾恩怎么确定我的儿子是混沌之子？"],
      ["普雷希", "你想知道，就去问艾恩。不过先打过我，你要是输了，罗卡尔就是我的了，你就乖乖跟我回去吧，艾恩交代过，让我帮她觉醒。"],
      ["贝丝妲", "你怎么帮她觉醒？"],
      ["普雷希", "给他母爱。混沌之子本来就有严重的恋母情结，姐姐你只是在利用罗卡尔，你没有爱过他。"],
      ["贝丝妲", "你说的对，我一直把儿子当做魔力充能工具，没有爱过他，只把他当成修炼魔法的工具而已。不过无论如何，先把你打倒再说。"],
      ["普雷希", "看来，你的力量恢复了一点，罗卡尔的精华果然有治疗效果。那就放马过来吧，姐姐。"],
      ["贝丝妲", "很好，若是你输了，我得好好调教你这个小贱人♥"],
    ],
  },
];

// 573 用户稿「四大将普雷希怪物池忘了」：精英节点固定组合
// 四大将普雷希 + 魔后的精奴 ×2 + 魅魔护士，赏金战 eliteGroup 共用同一真相源。
window.GameDataDemonCastleEliteGroup = Object.freeze([
  "four_general_preshi", "demon_queen_thrall", "demon_queen_thrall", "succubus_nurse",
]);
