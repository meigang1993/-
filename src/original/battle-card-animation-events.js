window.BattleCardAnimationEvents = (() => {
  const clean = card => window.CardUtils?.clean?.(card) || { ...card };
  // 383：技能牌是「发动技能」而非打出的牌，出牌区快照（played）仍完整保留，
  // 但回合结束的公共区回收动画不能再把它飞出去；技能只保留指向线。
  const isSkillFlightCard = card => !!card && !card.virtual && !card.convertedFrom
    && !!(card._skill || card.skillName || card.type === "skill");

  function queueTurnTrailExit(battle, units = []) {
    if (!battle?.animQueue || !battle.played?.length) return;
    const pending = battle.played.filter(card =>
      !card?._destinationSettled && !isSkillFlightCard(card));
    if (!pending.length) return;
    const entries = pending.map(card => {
      const owner = units.find(unit => unit.name === card?._playedByName);
      return {
        card: clean(card),
        side: card?._destinationSide || owner?.side || "ally",
        pile: card?._destinationPile
          || (card?.type === "consume" || card?.void || card?.copiedByEdis
            ? "consumed" : "discard"),
      };
    });
    battle.animQueue.push({ type: "trailExit", entries });
  }

  return { queueTurnTrailExit };
})();
