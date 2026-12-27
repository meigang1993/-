// 686【命运邪眼】：当一名角色的判定牌生效前，可以打出一张手牌替换之。
// 机制参考三国杀司马懿「鬼才」（补充说明，不写进游戏内技能描述）。
// 挂点在 BattleStatusCardTriggers.judgement 的 drawJudge 之前：offer 挂起→
// 玩家点手牌 pick 结算改判→settleJudge 完成本次判定→继续剩余状态牌。
window.EmilFateEye = (() => {
  const C = () => window.EmilCore;
  const black = c => ["♠", "♣"].includes(c?.suit);
  // 691：改判成败判据收归判定链单一真相源。此前此处另写一份 judgeOf，
  // 与 BattleStatusCardTriggers.judgeOfKey 语义刚好相同但完全独立；后续新增
  // 状态牌 / 调整判定花色时极易只改一处，导致「改判成功、实际判定失败」。
  const judgeOf = key => window.BattleStatusCardTriggers.judgeOfKey(key);
  function offer(state, unit, status, key) {
    const b = state?.battle, c = C(), d = c.D(), emil = c.emilOf(b);
    if (!b || !unit || !status || !emil || b[d.EYE_PROMPT]) return false;
    if (!c.visible(emil).length) return false;
    b[d.EYE_PROMPT] = { unitUid: unit.uid, emilUid: emil.uid, skill: status.name,
      statusKey: key, status };
    b.locked = true;
    c.record(state, `${emil.name} 可以发动命运邪眼，打出一张手牌替换本次判定牌。`);
    return true;
  }
  function cancel(state) {
    const b = state?.battle, d = C().D();
    if (!b?.[d.EYE_PROMPT]) return false;
    b[d.EYE_PROMPT] = null; b.locked = false;
    return true;
  }
  function pushAnim(state, unit, status, card, success) {
    const b = state?.battle;
    if (!b?.animQueue) return;
    b.animQueue.push({ type: "judgement", id: window.GameRandom.id("fe"),
      skill: status.name, suit: card.suit, name: card.name, card,
      success, color: black(card) ? "black" : "red", uid: unit.uid });
  }
  function pick(state, index = null) {
    const b = state?.battle, c = C(), d = c.D(), p = b?.[d.EYE_PROMPT];
    if (!p) return false;
    const unit = c.byUid(b, p.unitUid), emil = c.byUid(b, p.emilUid);
    if (!unit || !emil || !p.status || !unit.hand.includes(p.status)) {
      cancel(state); return false;
    }
    // 原判定牌不生效，直接进持有者弃牌堆（与既有 drawJudge 同口径）。
    window.BattlePileStats?.reshuffle?.(unit);
    const original = unit.deck.pop() || { suit: "♠", name: "判定" };
    if (!original._pendingDraw) unit.discard.push(original);
    let card = original;
    if (index != null) {
      const chosen = c.visible(emil)[index];
      if (!chosen) return false;  // 非法索引保留挂起，允许重选
      emil.hand.splice(emil.hand.indexOf(chosen), 1);
      // 「打出一张手牌」：归属守卫同源，敌方来源牌归还敌方共享堆，
      // 不会因改判变成我方资源（681/682 口径）。
      window.BattleCards?.put?.(b, emil, chosen, "discard", { skipAnim: true });
      card = chosen;
      c.line(state, emil, "命运邪眼");
      c.record(state, `${emil.name} 发动命运邪眼，打出${chosen.suit}${chosen.name}替换${unit.name} 的判定牌${original.suit}${original.name}。`);
    }
    b[d.EYE_PROMPT] = null; b.locked = false;
    const success = judgeOf(p.statusKey)(card);
    pushAnim(state, unit, p.status, card, success);
    window.BattleStatusCardTriggers?.settleJudge?.(state, unit, p.status, card, success);
    window.BattleStatusCardTriggers?.judgement?.(state, unit);
    return true;
  }
  return { offer, pick, cancel, judgeOf, pushAnim };
})();
