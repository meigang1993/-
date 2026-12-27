// 686【埃米尔 · 纯血公主·恶魔觉醒者】角色数据、立绘、台词与解锁口径。
// 立绘：用户给的 1248×1248 PNG 转 lossless WebP，按内容 SHA256 前 8 位命名。
// 摸牌字段按项目纪律存「加成值 N」：基础 2+1 / 4+1 → drawPerTurn 1 / initialDraw 1。
// 解锁：首次击败魔后艾恩后回大厅触发事件；事件完成后在孕育殿堂开放 100 精华宝珠兑换。
window.GameDataEmil = (() => {
  const ART = "./assets/new-portraits/emil.82f0f6c1.webp";
  const characters = [{
    id: "emil", name: "埃米尔", gender: "female", face: "埃",
    art: ART, avatar: ART, role: "纯血公主·恶魔觉醒者", combatRoles: ["控制/输出"],
    locked: true, unlockCost: 100, unlockFlag: "emilNurseryUnlocked",
    entrance: "出来旅行，真的好玩。",
    stats: { attack: 3, magic: 4, speed: 6, maxHp: 122, bloodlust: 1,
      handLimit: 3, drawPerTurn: 1, initialDraw: 1 },
    evaluation: "判定改命与状态牌惩罚核心。【命运邪眼】可在判定牌生效前打出一张手牌替换；【触手陷阱】把红牌当【束缚陷阱】令敌方生成【眩晕】；敌方手中状态牌判定成功后，【触手爱抚】按攻击力+魔力值造成快乐属性复合伤害并摸两张。0级攻3、魔4、速6、血122，靠高血量与控制链滚优势。",
    skills: [
      { name: "命运邪眼", type: "trigger", icon: "🔵", text: "当一名角色的判定牌生效前，你可以打出一张手牌替换之。",
        card: { name: "命运邪眼", type: "skill", emilFateEye: true, noIntentCost: true,
          icon: "🔵", text: "打出一张手牌替换判定牌。" } },
      { name: "触手陷阱", type: "active", icon: "⚔️", text: "出牌阶段限一次，你可以将一张红色牌当做【束缚陷阱】使用。",
        card: { name: "触手陷阱", type: "skill", emilTentacleTrap: true, noIntentCost: true,
          icon: "⚔️", text: "将一张红色牌当做【束缚陷阱】使用。" } },
      { name: "触手爱抚", type: "passive", icon: "⭐", text: "锁定技，当一名敌方角色手牌中的状态牌判定成功后，你对其造成等同于你攻击力+魔力值的快乐属性复合伤害，然后你摸两张牌。" },
    ],
  }];
  const LINES = { emil: {
    "命运邪眼": "让我看看，怎么改变好运。",
    "触手陷阱": "我好像觉醒了古代恶魔的力量。",
    "触手爱抚": "看本小姐，用触手好好教育你。",
  } };
  return { characters, ART, LINES,
    ID: "emil", UNLOCK_EVENT: "emil_awakening", UNLOCK_COST: 100,
    PENDING_FLAG: "emilUnlockPending", SEEN_FLAG: "emilUnlockSeen",
    NURSERY_FLAG: "emilNurseryUnlocked", DEFEAT_TARGET: "demon_queen_ein",
    TRAP_FLAG: "emilTentacleTrap", EYE_FLAG: "emilFateEye",
    EYE_PROMPT: "fateEyePrompt", COST_CARD: "束缚陷阱" };
})();
