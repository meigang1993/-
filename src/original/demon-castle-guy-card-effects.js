// 642 四大将盖伊 · 两张新牌专用结算：远古记忆 / 狂野杀
// 主模块 demon-castle-guy-skills.js 必须先加载；实现挂到同一对象的
// handleCardEffect / handleDamageEffect，供单一转发调用。
// 挂点：battle-combat-skill-hooks（handleSkillCard）/ battle-card-resume-hooks
// （afterCardPlayed）/ battle-damage-triggers（afterDamage）。
if (!window.DemonCastleGuySkills)
  throw new Error("[demon-castle-guy-card-effects] 主模块未装配：demon-castle-guy-skills.js 必须先加载");
(() => {
  const S = window.DemonCastleGuySkills, C = window.DemonCastleGuyCommon;
  const { log, line, stopped, visible, intentMax } = C;

  // 【远古记忆】：对自己使用，下一张战术牌伤害翻倍（层数可叠加，参考「蓄力」）。
  // 翻倍的实际结算在 S.modifyOutgoingDamage，只有真实造成战术牌伤害才消耗层数。
  function ancientMemory(state, actor, api = {}) {
    if (stopped(actor)) return false;
    actor.guyAncientMemory = (actor.guyAncientMemory || 0) + 1;
    line(state, actor, "远古记忆");
    log(state, `${actor.name} 使用远古记忆，下一张战术牌伤害×${Math.pow(2, actor.guyAncientMemory)}。`);
    return true;
  }

  // 【狂野杀】「使用后，你从摸牌堆摸一张【杀】牌」：与【武器库】drawKillCard
  // 同口径，最多翻 20 张、非【杀】牌进弃牌堆，取到的牌带动画落位标记。
  function drawKillCard(unit) {
    const search = [];
    for (let i = 0; i < 20 && unit.deck?.length; i += 1) {
      const card = unit.deck.shift();
      search.push(card);
      if (window.CardUtils?.isKillCard?.(card)) {
        (unit.discard ||= []).push(...search.slice(0, -1));
        return card;
      }
    }
    (unit.discard ||= []).push(...search);
    return null;
  }
  function wildSlashDraw(state, actor, card) {
    if (stopped(actor)) return;
    window.BattlePileStats?.reshuffle?.(actor);
    const found = drawKillCard(actor);
    if (!found) {
      log(state, `${actor.name} 使用狂野杀，摸牌堆中已无【杀】牌。`);
      return;
    }
    if (state.battle?.animQueue) found._pendingDraw = true;
    (actor.hand ||= []).push(found);
    state.battle?.animQueue?.push({ type: "gainCards", uid: actor.uid,
      side: actor.side, count: 1, cards: [found] });
    log(state, `${actor.name} 使用狂野杀，从摸牌堆摸到${found.suit || ""}${found.name}。`);
  }
  // 【狂野杀】「造成伤害后恢复1点淫气」：只在真实造成生命值或护甲值伤害后
  // 恢复，被【闪】抵消 / 未命中不恢复；绝不反向砍掉已有淫气。
  function wildSlashIntent(state, actor, card, hpLoss, blockLoss) {
    if (stopped(actor) || !card?.wildSlash
      || !(Number(hpLoss) > 0 || Number(blockLoss) > 0)) return false;
    const before = actor.intent || 0;
    actor.intent = Math.min(intentMax(actor), before + 1);
    if (actor.intent > before)
      log(state, `${actor.name} 的狂野杀造成伤害，恢复1点淫气（${before}→${actor.intent}）。`);
    return true;
  }

  function afterCardPlayed(state, actor, target, card) {
    // 645：淫气不足且红牌未压制 → 攻击流程已判「使用失败」，不算「使用后」，
    // 不能白嫖摸杀牌（真实可达：freeIntentPossible 宽松放行后指定别的目标）。
    if (card.wildSlash && !card._guyUnpaidSlash) wildSlashDraw(state, actor, card);
    // 642【远古记忆】：层数在整张牌结算完（含群体多段）才清零，命中出口只标记；
    // 被响应的牌没有 _guyMemoryConsumed，层数留到下一张能打伤害的战术牌。
    if (card._guyMemoryConsumed && (actor.guyAncientMemory || 0) > 0)
      actor.guyAncientMemory = 0;
  }
  function afterDamage(state, actor, target, card, hpLoss, blockLoss) {
    return wildSlashIntent(state, actor, card, hpLoss, blockLoss);
  }
  function handleCardEffect(state, actor, target, card, api = {}) {
    if (!card.ancientMemory || !ancientMemory(state, actor, api)) return false;
    // 专用结算提前 return 会吞掉【克罗研究记录】的战术牌额外结算，
    // 传原牌（带 _playedFromHand）让 repeatTactic 自己判守卫；重复牌 _repeat
    // 会再叠一层远古记忆后自然终止，不会递归。
    api.repeatTactic?.(state, actor, actor, card);
    return true;
  }
  Object.assign(S, { handleCardEffect, handleDamageEffect: afterDamage,
    ancientMemory, wildSlashDraw, wildSlashIntent, afterCardPlayed,
    drawKillCard });
})();
