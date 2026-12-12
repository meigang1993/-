// 453【合成少女 · 鬼王之女】角色数据、立绘、台词与解锁口径。
// 原 BOSS【被合体的食尸鬼少女们】的可入队版本：三技能结算链全部复用
// tenri-ghoul-core.js（六体女尸 / 群尸齐攻 / 尸鬼飞袭），不重写伤害与续算。
// 术语：用户稿的杀意字段按 312 起全库口径写「淫气」。
// 摸牌字段存加成值：基础 2+2 / 4+1 → drawPerTurn 2 / initialDraw 1。
window.GameDataFusedGirl = (() => {
  const ART = "./assets/tenri-enemies/merged-ghouls.8f413ed4.webp";
  const characters = [{
    id: "fused_girl", name: "合成少女", gender: "female", face: "合",
    art: ART, avatar: ART, role: "鬼王之女", mother: "鬼舞辻无零",
    combatRoles: ["输出"], locked: true, unlockCost: 110, entrance: "六个姐妹，一个身体。母亲大人，这次换我们一起保护你。",
    stats: { attack: 4, magic: 3, speed: 2, maxHp: 42, bloodlust: 2,
      handLimit: 4, drawPerTurn: 2, initialDraw: 1 },
    evaluation: "被缝合的六姐妹以【六体女尸】五次替死换得站桩输出空间；【群尸齐攻】把每一张实体单体【杀】扩散成全队的同名虚拟【杀】；准备阶段还能用【尸鬼飞袭】指定一名敌人赌 0/1/2 倍攻击力的伤害。血薄、起手慢，但队友越多越恐怖。",
    skills: [
      { name: "六体女尸", type: "passive", icon: "⭐",
        text: "锁定技，战斗开始时，你获得5枚“女体”标记（显示在头像上）。当你生命值降为0时，消耗1枚“女体”标记，防止此死亡并恢复所有生命值。若你没有“女体”标记且生命值降为0，你死亡。" },
      { name: "群尸齐攻", type: "passive", icon: "⭐",
        text: "锁定技，当你使用实体单体【杀】牌指定目标时，我方其他存活角色根据你使用的【杀】牌，对你指定的目标角色各视为使用1张同名虚拟【杀】牌。" },
      { name: "尸鬼飞袭", type: "active", icon: "🔵",
        text: "非锁定技，准备阶段，你可以指定敌方一名角色，随机对其造成0倍、1倍或2倍等同于你攻击力的伤害（概率各三分之一）。",
        // 453 复查：按【榨取精华】发动方式——技能栏技能卡 + 点击敌方目标，
        // 走标准 useCard 链；底部提示条只留「跳过（不发动）」。
        card: { name: "尸鬼飞袭", type: "tactic", fusedGirlSwoop: true, icon: "🔵",
          text: "指定敌方一名角色，随机对其造成0倍、1倍或2倍等同于你攻击力的伤害（各三分之一）。" } },
    ],
  }];
  // 台词单一真相源：battle-line-data.js 直接引用；与 BOSS 三句逐字一致。
  const LINES = {
    fused_girl: {
      "六体女尸": "不要，我的姐妹啊，母亲大人救救我们啊！",
      "群尸齐攻": "大家一起上吧！",
      "尸鬼飞袭": "姐姐，飞出去抓住他！",
    },
  };
  const unlockHint = "解锁鬼舞辻无零后自动开放兑换，消耗精华宝珠 ×110 唤醒";
  // SHOP_FLAG 仅作老档兼容读，不再写入：资格由 PREREQ_FLAG / 无零已入队派生。
  return { characters, ART, LINES, unlockHint,
    ID: "fused_girl", SHOP_FLAG: "fusedGirlShopOpen", COST: 110,
    PREREQ_FLAG: "muzanGhoulUnlocked", PREREQ_CHAR: "muzan",
    BODY_MARKS: 5, SKILLS: ["六体女尸", "群尸齐攻", "尸鬼飞袭"] };
})();
