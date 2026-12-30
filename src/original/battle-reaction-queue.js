window.BattleReactionQueue = (() => {
  const LIMIT = 160;
  // 子模块由 publish-bundles.json 保证在本文件之前加载。
  // 缺失时显式抛错而非 || {} 兜底：兜底会让方法静默消失，
  // 表现为剩余段不结算、且不报错，排查成本极高。
  const store = window.BattleReactionQueueStore;
  const runner = window.BattleReactionQueueRun;
  if (!store || !runner) {
    throw new Error("battle-reaction-queue: 缺少子模块 BattleReactionQueueStore / BattleReactionQueueRun");
  }
  const { current, enqueue, damageAction, pending } = store;
  const { activateShare, run } = runner;

  function captureHitContinuation(battle, actor, target, amount, source, card, remainingHits, group = null) {
    if (!battle || !actor || !target) return false;
    const groupCard = group?.card ? {
      ...group.card,
      targetUids: [...(group.targetUids || group.card.targetUids || [])],
      nextTargetIndex: group.nextTargetIndex,
    } : null;
    const prompt = battle.manualDodge || battle.opheliaGuard;
    if (prompt) {
      prompt.remainingHits = Math.max(0, remainingHits || 0);
      if (groupCard) prompt.groupCard = groupCard;
      return true;
    }
    if (!battle.locked) return false;
    const settling = battle.pendingVictory || battle.pendingDefeat || battle.victoryScreen
      || battle.defeat || battle.testComplete;
    if (settling) return true;
    const base = {
      actorUid: actor.uid,
      // 护驾已把本次伤害转移到护驾者身上，连击追加段须继续打护驾者，
      // 否则会重新以奥菲莉亚为目标再次触发护驾，导致追加段丢失。
      // 转移目标须为存活友方，避免残留/异常值让剩余段打错人
      targetUid: (battle.opheliaGuardRedirectUid
        && (battle.allies || []).some(u => u.uid === battle.opheliaGuardRedirectUid && u.hp > 0))
        ? battle.opheliaGuardRedirectUid : target.uid,
      amount,
      source,
      // 595：本次出牌去重标记随恢复态传递，弹窗解锁后的逐段重放不再重复叠标记。
      card: { ...card, ...(battle.einPlayFlags || {}) },
      remainingHits: Math.max(0, remainingHits || 0),
    };
    if (groupCard) base.groupCard = groupCard;
    // 交牌（半魅魔血）等弹窗同样会置 locked，但交牌不产生 manualDodge 提示，
    // 剩余段若走 manualDodgeResume，伊迪斯狂暴链锯的追加段实测会少结算 1 段
    // （额外结算 4 但只触发 3）。故凡锁定源自交牌，统一改入反应队列，由 flush
    // 在解锁后结算，与疯狂刺刀/幻影剑舞/魔之连杀同一机制。
    // 注：双重打杀两段在两种路径下都齐全；此前「间歇只结算 1 段」是受击方
    // 自动打出【闪】合法抵消了第二段，非段丢失，勿再据此改动。
    // 719【命运邪眼 × 全体杀】：sweepDamage 挂起时把「当前目标剩余次数 +
    // 后续目标」按 711 口径逐段展开进 reactionQueue，由 flushPhaseResume 的
    // Q.flush 一次补跑；每段补跑若再触发命运邪眼挂起，damage 入口的
    // queueLockedHit 会重新入队，形成已验证的逐段闭环。此前统一落到
    // demonInvasionResume，而命运邪眼收口不走玩家响应恢复链，队列残到
    // 回合清理 → 铁甲红怒 × 全体杀实测只落地首目标（改判/不发动都断续）。
    if (battle.fateEyePrompt) {
      const actions = [], left = Math.max(0, remainingHits || 0);
      for (let i = 0; i < left; i += 1) {
        actions.push({ kind: "damage", actorUid: actor.uid, targetUid: base.targetUid,
          amount, source, card: { ...card, ...(battle.einPlayFlags || {}) } });
      }
      const uids = groupCard?.targetUids || group?.targetUids || [];
      const from = groupCard?.nextTargetIndex ?? group?.nextTargetIndex ?? 0;
      for (let i = from; i < uids.length; i += 1) {
        actions.push({ kind: "damage", actorUid: actor.uid, targetUid: uids[i],
          amount, source, prepareGroupKill: true,
          card: { ...(groupCard || group?.card || card), targetUids: [...uids],
            nextTargetIndex: i + 1 } });
      }
      if (actions.length) enqueue({ battle }, actions);
      return true;
    }
    const shareLocked = battle.kaiichiShare || battle.kaiichiShareQueue?.length;
    if (shareLocked) {
      const left = Math.max(0, remainingHits || 0);
      if (left > 0) {
        const actions = [];
        for (let i = 0; i < left; i += 1) {
          actions.push(damageAction(actor, target, amount, source,
            { ...card, ...(battle.einPlayFlags || {}) }));
        }
        enqueue({ battle }, actions);
      }
      if (groupCard?.targetUids?.length
        && groupCard.nextTargetIndex < groupCard.targetUids.length) {
        battle.demonInvasionResume = {
          ...base,
          card: { ...groupCard },
          targetUids: [...groupCard.targetUids],
          nextTargetIndex: groupCard.nextTargetIndex,
        };
      }
      return true;
    }
    if (base.remainingHits > 0) battle.manualDodgeResume = base;
    else if (group?.targetUids?.length && group.nextTargetIndex < group.targetUids.length) {
      battle.demonInvasionResume = {
        ...base,
        card: { ...group.card },
        targetUids: [...group.targetUids],
        nextTargetIndex: group.nextTargetIndex,
      };
    }
    return true;
  }

  // 异步回调（受击浮字 onSettled 等）里新入队的动作，若没人再触发一次 flush
  // 就会滞留到回合流转被 cleanupPrompts 清空，表现为伤害永不落地。
  // requestFlush 允许这类回调在自身结束后重新驱动一轮结算。
  // 只在「当前没有 flush 在跑」时才发起：回调通常发生在动画播完后、此时
  // flush 早已结束，新起一轮即可消费干净。
  // 切勿改回「在 flush 内打标记让外层 do-while 再转一圈」——实测该重入会
  // 打乱交牌弹窗（半魅魔血）的逐段时序：伊迪斯狂暴链锯额外结算 4 段时，
  // 半魅魔血触发从 4 次掉到 3 次、追击从 4 掉到 3（用例 8/9）。
  // 重入只会让已经在循环里的队列被多转一圈，对「回调里才新入队」的场景
  // 并无帮助，收益为零、风险为实。
  function requestFlush(state, damage) {
    const battle = state?.battle;
    if (!battle || !current(state)) return false;
    if (battle._reactionFlushing) return false;
    return flush(state, damage);
  }

  function flush(state, damage) {
    const battle = state?.battle;
    if (!battle || !current(state) || battle._reactionFlushing) return !pending(battle);
    if (activateShare(state) || battle.locked) return false;
    battle._reactionFlushing = true;
    let count = 0;
    try {
      while (current(state) && state.battle === battle && battle.reactionQueue?.length && !battle.locked) {
        if (activateShare(state)) return false;
        if (++count > LIMIT) {
          battle.reactionQueue = [];
          window.BattleLog?.add?.(state, "连续反应达到安全上限，已停止后续反应。");
          break;
        }
        const action = battle.reactionQueue.shift(), nested = [];
        battle._reactionNested = nested;
        try { run(state, action, damage); }
        finally { delete battle._reactionNested; }
        if (nested.length) battle.reactionQueue.unshift(...nested);
        if (activateShare(state)) return false;
      }
    } finally {
      delete battle._reactionNested;
      delete battle._reactionFlushing;
      delete battle._reactionFlushAgain;
      if (!battle.reactionQueue?.length) battle.reactionQueue = null;
    }
    return !pending(battle) && !battle.locked;
  }

  return {
    enqueue: store.enqueue,
    prepend: store.prepend,
    damageAction: store.damageAction,
    directDamageAction: store.directDamageAction,
    resolvedHitAction: store.resolvedHitAction,
    captureHitContinuation,
    flush,
    requestFlush,
    pending: store.pending,
  };
})();
