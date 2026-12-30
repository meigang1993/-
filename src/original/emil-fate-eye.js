// 686【命运邪眼】：当一名角色的判定牌生效前，可以打出一张手牌替换之。
// 机制参考三国杀司马懿「鬼才」（补充说明，不写进游戏内技能描述）。
// 695 两类挂起：① status 分支（686）在 BattleStatusCardTriggers.judgement 的
// drawJudge 之前 offer；② chain 分支在统一判定源 drawJudge 内由
// EmilFateEyeIntercept.shouldAsk 挂起，pick 后带改判牌重跑整条判定链。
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
    // 702：判定牌先翻开供玩家确认，但尚未生效（生效前可改判）。
    window.EmilFateEyeIntercept?.previewCard?.(state, unit, status.name);
    c.record(state, `${emil.name} 可以发动命运邪眼，打出一张手牌替换本次判定牌。`);
    return true;
  }
  function cancel(state) {
    const b = state?.battle, d = C().D(), p = b?.[d.EYE_PROMPT];
    if (!p) return false;
    // 698：chain 挂起的「放弃 / 异常清理」等价于不发动，继续本张判定，
    // 连续判定链因此还能触发下一次弹窗（与 pick(null) 同口径）。
    if (p.kind === "chain")
      return !!window.EmilFateEyeIntercept?.settle?.(state, p, null);
    b[d.EYE_PROMPT] = null; b.locked = false;
    window.EmilFateEyeIntercept?.dismissPreview?.(state);
    // 696：放弃/异常清理挂起态时，排队的其他判定链照常补跑，不丢效果。
    window.EmilFateEyeIntercept?.flushPending?.(state);
    window.EmilFateEyeIntercept?.flushPhaseResume?.(state);
    return true;
  }
  function pushAnim(state, unit, status, card, success, replacing = false) {
    const b = state?.battle;
    if (!b?.animQueue) return;
    const evt = { type: "judgement", id: window.GameRandom.id("fe"),
      skill: status.name, suit: card.suit, name: card.name, card,
      success, color: black(card) ? "black" : "red", uid: unit.uid,
      // 698 替换演出：状态牌改判与判定链改判共用同一套飞入换牌动画。
      fateEyeReplace: replacing, replaceCard: replacing ? card : undefined };
    b.animQueue.push(evt);
    // 717：状态牌分支与 chain 同口径，预览弹窗软清理后立刻接管为最终判定牌，
    // 不出现「点完牌弹窗闪一下消失、过很久才重新出现」的空窗。
    window.EmilFateEyeIntercept?.adoptJudgementEvent?.(state, b.animQueue.length - 1);
  }
  function pick(state, index = null) {
    const b = state?.battle, c = C(), d = c.D(), p = b?.[d.EYE_PROMPT];
    if (!p) return false;
    // 695 判定类技能 / 觉醒技内含判定 / 饰品判定牌：交拦截层消费改判牌并重跑链。
    if (p.kind === "chain")
      return !!window.EmilFateEyeIntercept?.settle?.(state, p, index);
    const unit = c.byUid(b, p.unitUid), emil = c.byUid(b, p.emilUid);
    if (!unit || !emil || !p.status || !unit.hand.includes(p.status)) {
      cancel(state); return false;
    }
    // 原判定牌不生效，直接进持有者弃牌堆（与既有 drawJudge 同口径）。
    window.BattlePileStats?.reshuffle?.(unit);
    const original = unit.deck.pop() || { suit: "♠", name: "判定" };
    // 706：原判定牌也可能是「我方来源、被敌方摸走」的牌（originSide=ally），
    // 直接 push 判定者弃牌堆会把玩家牌洗成敌方资源。与改判牌同口径走归属守卫。
    if (!original._pendingDraw) window.BattleCards?.put?.(b, unit, original,
      "discard", { skipAnim: true, skipAfterHandLost: true });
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
    window.EmilFateEyeIntercept?.dismissPreview?.(state);
    const success = judgeOf(p.statusKey)(card);
    pushAnim(state, unit, p.status, card, success, index != null);
    window.BattleStatusCardTriggers?.settleJudge?.(state, unit, p.status, card, success);
    window.BattleStatusCardTriggers?.judgement?.(state, unit);
    // 709：剩余状态牌判定完毕（或又挂起）后，收口被暂停的回合开始链。
    window.EmilFateEyeIntercept?.flushPhaseResume?.(state);
    return true;
  }
  // 700：手牌区点击传入的是 emil.hand 的原始下标（U.card 的 interactionIndex），
  // 而 pick / settle 的 index 一直是「可见手牌数组」下标（历史实机与 CLI 同口径）。
  // 换算收在此处，逻辑层不改：_pendingDraw 牌不会造成错位，也不能被打出。
  function pickFromHand(state, rawIndex) {
    const b = state?.battle, c = C(), d = c.D(), p = b?.[d.EYE_PROMPT];
    if (!p || rawIndex == null) return false;
    const emil = c.byUid(b, p.emilUid);
    if (!emil) return false;
    const card = emil.hand[rawIndex];
    if (!card || card._pendingDraw) return false;
    const visibleIndex = c.visible(emil).indexOf(card);
    return visibleIndex >= 0 && pick(state, visibleIndex);
  }
  return { offer, pick, pickFromHand, cancel, judgeOf, pushAnim };
})();
