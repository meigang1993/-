// 出牌阶段「手牌条件」可用性判定：从 battle-card-playability.js 整体拆出。
// 该文件加入【淫技技师手套】接入后顶到 191 行，超过 189 行硬约束；按 316
// 安全拆分纪律整组搬走，不删注释、不合并空行凑行数。零加载期副作用，
// 只依赖传入的 actor / card / hasHand 与 window.BakarSkills（惰性）。
window.BattleCardPlayabilityHand = (() => {
  function blockedByHand(actor, card, hasHand) {
    if ((card.bloodPact || card.elranaBag || card.ailengBet || card.elranaHeal)
      && !hasHand) return true;
    if (card.aceContribution && !hasHand) return true;
    if (card.demonPoker && !actor.hand.some(item => item.type !== "tactic" && !item._pendingDraw)) return true;
    if (card.succubusFork && !actor.hand.some(item => item.suit === "♥" && !item._pendingDraw)) return true;
    if (card.assassinLatex && !actor.hand.some(item => (item.suit === "♠" || item.suit === "♣") && !item._pendingDraw)) return true;
    if (card.crazyShooting && !actor.hand.some(item => ["♥", "♦"].includes(item.suit) && !item._pendingDraw)) return true;
    // 手牌里没有红牌时整张手套技能卡置灰，避免点了才写「发动失败」。
    if (card.pakikiGlove && !actor.hand.some(item => ["♥", "♦"].includes(item.suit) && !item._pendingDraw)) return true;
    // 【魔王名器】：牌面条件只有「手牌里有消耗牌」，淫气多少不是发动条件。
    // 338 复核修正：337 首版额外要求淫气耗尽，玩家淫气充足时整张饰品被置灰、
    // 点了没反应，与技能描述不符。出牌阶段限一次由 usedEvaMasterworkTurn
    // 单独把关（skill-once-per-turn.js），AI 不会反复选中；手上没有消耗牌时
    // 仍置灰，避免点了才写「发动失败」。
    if (card.evaMasterwork && !(actor.hand || [])
      .some(item => item.type === "consume" && !item._pendingDraw)) return true;
    if (card.armyOrder && !window.BakarSkills?.armyOrderIndexes?.(actor).length) return true;
    if (card.bestaEndSlash && !actor.hand.some(item => !item._pendingDraw && ["♠", "♣"].includes(item.suit))) return true;
    if (card.idolKiss && !actor.hand.some(item => !item._pendingDraw && !window.BattleStatusCardRegistry?.isStatus?.(item))) return true;
    // 【支援】：除自身外至少要还有 1 张可见手牌能交出去，否则整张牌置灰。
    if (card.supportChoice && (actor.hand || []).filter(item => !item._pendingDraw).length < 2) return true;
    // 331【快乐梦境】：必须凑齐 4 种不同花色的手牌才能弃置。花色不足时整张
    // 技能卡置灰——玩家侧点不动，AI 侧 skillMove 的 canPlay 过滤也把它摘掉，
    // 否则 AI 会反复选中这张 targetless 技能卡却发动失败，把 autoEnemy 循环
    // 拖到 48 次上限「卡住」。判据内联（与 core.dreamPick 同口径），保持本
    // 子模块零外部依赖、可通过安全拆分护栏的等价对照。
    if (card.pakikiHappyDream) {
      const suits = new Set((actor.hand || [])
        .filter(item => item && !item._pendingDraw
          && ["♥", "♦", "♠", "♣"].includes(item.suit))
        .map(item => item.suit));
      if (suits.size < 4) return true;
    }
    return false;
  }

  return { blockedByHand };
})();
