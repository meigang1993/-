// 【影眼组幻梦师帕琦琦】核心辅助：弃牌出牌区轨迹 + 快乐梦境 4 花色判据。
// 331 从 tenri-pakiki-core.js 整体拆出（core 加完 331 修复顶到 205 行，越过
// 189 行硬约束）。按 316 安全拆分纪律：整组搬走同职责函数、不切断函数体、
// 不删注释凑行数；本模块零闭包依赖，只碰 window.BattleCards（惰性），
// 必须在 tenri-pakiki-core.js 之前装配，core 严格引用转发、不复制实现。
window.TenriPakikiCoreHelpers = (() => {
  const DREAM_SUITS = ["♥", "♦", "♠", "♣"];

  // 331【快乐梦境】「可弃置的 4 种花色」唯一真相源：aiMove / useHappyDream /
  // 玩家侧技能栏置灰（battle-card-playability-hand.js）三处共用同一手牌口径。
  // 排除 _pendingDraw，只认标准 4 花色（无花色、自定义花色不能凑数）；不经过
  // canPlay——弃牌不消耗淫气，因淫气不足打不出的牌照样能弃，按 canPlay 过滤
  // 会少算花色。手牌不足 4 种时 AI 的 skillMove 仍会给这张 targetless 技能卡
  // 60 分并反复选中；useCard 失败不消耗任何东西 → autoEnemy 的 while 循环
  // 一直打到 48 次上限、每轮白等 450ms 播空动画，表现为「战斗卡住」。
  function dreamPick(actor) {
    const picked = [], seen = new Set();
    (actor?.hand || []).forEach(c => {
      if (picked.length < 4 && c && !c._pendingDraw
        && DREAM_SUITS.includes(c.suit) && !seen.has(c.suit)) {
        seen.add(c.suit); picked.push(c);
      }
    });
    return picked;
  }

  // 327：弃置手牌必须进「出牌区」轨迹（showDiscard 写 b.played），
  // 否则快乐梦境弃的 4 张牌、手套转化的红牌只飞去弃牌堆、玩家看不到。
  const discard = (state, unit, cards) => {
    if (!cards?.length) return;
    if (window.BattleCards?.putMany) {
      window.BattleCards.putMany(state.battle, unit, cards, "discard",
        { showDiscard: true });
    } else {
      cards.forEach(card => window.BattleCards?.put?.(state.battle, unit, card, "discard", {}));
    }
  };

  return { dreamPick, discard, DREAM_SUITS };
})();
