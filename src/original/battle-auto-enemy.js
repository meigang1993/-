window.BattleAutoEnemy = (deps) => {
  const { combat, record, wait, waitEffects, isCurrentState, reactionPending,
    isKillCard, nextAnim } = deps;
  // 622：守卫按真实可见手牌数（含豁免牌）。缺 deps 时按真实数兜底，
  // 绝不回落到 visibleHand（计入上限数，豁免态恒 0 会吞掉 AI 选出的普通牌）。
  const realHand = deps.realHand
    ?? (u => (u.hand || []).filter(card => !card._pendingDraw).length);
  const ENEMY_AUTO_PLAY_LIMIT = 48;
  const enemyPlayGap = 450;
  const enemyIdleGap = 400;

  return async function autoEnemy(state, actor, onStep, actionCurrent = null) {
    const current = () => isCurrentState(state)
      && (!actionCurrent || actionCurrent());
    let played = false;
    let guard = 0;
    while (current() && state.battle && !state.battle.locked
      && !reactionPending(state.battle) && actor.hp > 0) {
      if (guard++ >= ENEMY_AUTO_PLAY_LIMIT) {
        record(state, `${actor.name} 的自动行动达到上限，已结束出牌阶段。`);
        break;
      }
      const move = window.BattleAI?.choose(state.battle, actor, combat.canPlay);
      if (!move?.target || !move.card
        || (!move.card._skill && realHand(actor) === 0)) break;
      if (played) await wait(enemyPlayGap);
      if (!current() || !state.battle || state.battle.locked
        || reactionPending(state.battle) || actor.hp <= 0) return;
      move.card._playedFlightDone = true;
      move.card._playedTargetUid = move.target.uid;
      if (move.partnerUid) state.battle.comboPartnerUid = move.partnerUid;
      if (move.costCard) move.card._costCard = move.costCard;
      state.battle.animQueue.push({
        id: `p${nextAnim()}`,
        type: "enemyPlay",
        uid: actor.uid,
        side: actor.side,
        targetUid: move.target.uid,
        targetUids: move.card._targetUids,
        card: move.card,
        slashText: isKillCard(move.card),
        commit: () => {
          if (!current()) return;
          try {
            actor._activeCostCard = move.costCard || null;
            if (actor.hp > 0) combat.useCard(state, actor, move.target, move.card);
            combat.checkEnd(state);
          } finally {
            delete actor._activeCostCard;
            if (state.battle) state.battle.comboPartnerUid = null;
          }
        },
      });
      played = true;
      if (onStep) {
        onStep();
        await waitEffects();
      } else await wait(enemyIdleGap);
      if (!current()) return;
    }
    if (!played) await wait(enemyIdleGap);
  };
};
