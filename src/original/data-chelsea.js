// 677【切尔西 · 月光公主·怪盗雅典娜】角色数据、立绘、台词与解锁口径。
// 解锁：首次击败破灭者贝丝妲后回大厅触发事件，完成后直接加入角色栏。
// 摸牌字段按项目纪律存「加成值 N」：基础 2+2 / 4+1 → drawPerTurn 2 / initialDraw 1。
window.GameDataChelsea = (() => {
  const ART = "./assets/new-portraits/chelsea.f72d1014.webp";
  const SPECIAL_ART = "./assets/generated/chelsea-special.66ffc6b9.webp";
  const characters = [{
    id: "chelsea", name: "切尔西", gender: "female", face: "切",
    art: ART, avatar: ART, role: "月光公主·怪盗雅典娜", combatRoles: ["控制"],
    locked: true, entrance: "在王宫太无聊了，出来找找乐子，下次去哪里偷珠宝。",
    stats: { attack: 4, magic: 5, speed: 8, maxHp: 63, bloodlust: 2,
      handLimit: 4, drawPerTurn: 2, initialDraw: 1 },
    evaluation: "摸牌阶段换牌权与额外补牌核心。【怪盗神影手】可少摸一半牌，先选择1至4名敌方角色再统一发动，各获得其一张手牌（同一敌人只能选一次，所得【杀】牌不消耗淫气）；【盗贼灵巧】每次获得其他角色的手牌时摸一张牌。0级攻4、魔5、速8、血63、手牌上限4，靠偷牌与灵巧补牌周转。",
    skills: [
      { name: "怪盗神影手", type: "trigger", icon: "🔵", text: "非锁定技，摸牌阶段，你可以少摸一半数量的牌（向下取整），然后指定1至4名敌方角色，各获得其一张手牌；你以此法获得的【杀】牌不消耗淫气。" },
      { name: "盗贼灵巧", type: "passive", icon: "⭐", text: "锁定技，当你获得其他角色的手牌时，你摸一张牌。" },
    ],
  }];
  const LINES = { chelsea: {
    "怪盗神影手": "我的手虽然不干净，但快如闪电。",
    "盗贼灵巧": "我的技巧，你们想学吗？",
  } };
  return { characters, ART, SPECIAL_ART, LINES,
    ID: "chelsea", UNLOCK_EVENT: "chelsea_arrival",
    PENDING_FLAG: "chelseaUnlockPending", SEEN_FLAG: "chelseaUnlockSeen",
    DEFEAT_TARGET: "breaker_besta", DRAW_HALF: true, MAX_TARGETS: 4,
    PICKER_KEY: "chelseaPhantomHand", DEXTERITY_FLAG: "thiefDexterity" };
})();
