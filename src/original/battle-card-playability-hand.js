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
    if (card.armyOrder && !window.BakarSkills?.armyOrderIndexes?.(actor).length) return true;
    if (card.bestaEndSlash && !actor.hand.some(item => !item._pendingDraw && ["♠", "♣"].includes(item.suit))) return true;
    if (card.idolKiss && !actor.hand.some(item => item.suit === "♥" && !item._pendingDraw)) return true;
    // 【支援】：除自身外至少要还有 1 张可见手牌能交出去，否则整张牌置灰。
    if (card.supportChoice && (actor.hand || []).filter(item => !item._pendingDraw).length < 2) return true;
    return false;
  }

  return { blockedByHand };
})();
