window.BattleDamageLifecycle = ({
  ctx, utils, getTriggers, getResolveDamage,
}) => {
  const pendingAfterDamage = [];
  let flushingAfterDamage = false;
  function scheduleAfterDamage(fn) {
    if (typeof fn === "function") pendingAfterDamage.push(fn);
  }
  // 711【命运邪眼 × 连击/全体/连续全体】：判定挂起发生在「伤害结算之后的
  // afterDamage 钩子链」里，此时 locked=true，同一次连击剩余段 / AOE 其余目标 /
  // 后续虚拟 AOE 波次的 damage 入口会直接 return 0，既不结算也不进反应队列
  // （captureHitContinuation 只在 resolveDamage 内部跑，这里根本没走到）。
  // 结果是挂起期后续段静默丢失、改判收口后也不补跑（断续 BUG）。
  // 只在 fateEyePrompt 挂起时把这段伤害登记进反应队列，解锁后按序补跑；
  // 其他 locked 提示（手动闪避/护驾/交牌）沿用既有 captureHitContinuation 口径。
  function queueLockedHit(state, kind, args) {
    const b = state?.battle, Q = window.BattleReactionQueue;
    if (!b?.fateEyePrompt || !Q?.enqueue) return;
    const action = kind === "direct"
      ? Q.directDamageAction(args.actor, args.target, args.amount, args.source,
        args.card, args.delay || 0)
      : Q.damageAction(args.actor, args.target, args.amount, args.source, args.card);
    Q.enqueue(state, action);
  }
  function flushAfterDamage(state) {
    if (flushingAfterDamage) return;
    flushingAfterDamage = true;
    try {
      let guard = 0;
      while (pendingAfterDamage.length && guard < 512) {
        guard += 1;
        pendingAfterDamage.shift()(state);
      }
    } finally {
      flushingAfterDamage = false;
    }
  }
  // 把“伤害后”的标记/状态发放挂到该段受击动画的浮字事件上，
  // 等这一段的受击演完再发放。多段/连击时每段各自挂一次，
  // 标记才会一段一枚依次出现，而不是在演动画前一次性跳满。
  // 同一段已挂过回调时串联执行，避免后挂的技能把前一个覆盖掉。
  function delayUntilHitSettled(state, fn) {
    const queue = state?.battle?.animQueue;
    const hitFxId = state?.battle?.hitFxId;
    if (typeof fn !== "function" || !Array.isArray(queue) || !hitFxId) return false;
    // 仅在真实伤害结算栈内挂接，避免直接调用 afterDamage 时误挂到历史浮字上。
    if (!(state.battle._damageDepth > 0)) return false;
    for (let i = queue.length - 1; i >= 0; i -= 1) {
      const evt = queue[i];
      if (!evt || evt.type !== "float" || evt.hitFxId !== hitFxId) continue;
      if (evt.kind !== "damage" && evt.kind !== "hp-loss") continue;
      const prev = evt.onSettled;
      // 回调结束后重新驱动一次反应队列：延后结算里新入队的伤害动作若无人
      // 再 flush，会滞留到回合流转被清空（表现为伤害永不落地）。
      const settle = () => {
        fn();
        window.BattleReactionQueue?.requestFlush?.(state, damage);
      };
      evt.onSettled = typeof prev === "function"
        ? () => { prev(); settle(); } : settle;
      return true;
    }
    return false;
  }
  function directDamage(
    state, target, amount, source, actor, delay = 0, card = null
  ) {
    if (delay && typeof delay === "object") { card = delay; delay = 0; }
    if (state.battle?.locked) {
      queueLockedHit(state, "direct", { actor, target, amount, source, card, delay });
      return { dodged: false, hpLoss: 0 };
    }
    const rootDamage = !state.battle._damageDepth;
    state.battle._damageDepth = (state.battle._damageDepth || 0) + 1;
    try {
      const effectiveActor =
        window.NonokaLokiSkills?.sourceActor?.(state.battle, actor, card) || actor;
      const effectiveSource =
        window.NonokaLokiSkills?.sourceLabel?.(state.battle, actor, source, card)
        || source;
      const result = utils.directDamage(
        state, target, amount, effectiveSource, effectiveActor, delay, card);
      if (result?.hpLoss) {
        window.SakuraRisaSkills?.preventDeath?.(state, target);
        window.BattleStats?.damage?.(
          state.battle, effectiveActor, target,
          Math.min(result.hpBefore, result.hpLoss), result.hpBefore);
      }
      const effectiveCard = result?.card || card
        || { name: source, type: "skill", skipDamageModify: true };
      if (result?.hpLoss && !effectiveCard.noAfterDamageTriggers) {
        getTriggers().afterDamage(
          state, effectiveActor, target, effectiveCard, result.hpLoss, 0, actor);
      } else if (result?.hpLoss) {
        // 时停：【以牙还牙】归属 target（邦迪），被时停时不发动。
        // 此处是 noAfterDamageTriggers 分支，不经过通用触发链，需单独判。
        if (!window.MieryulaTimeStop?.isSkillDisabled?.(target))
        window.BondiSkills?.afterDamage?.(
          state, effectiveActor, target, effectiveCard, result.hpLoss);
      }
      markDefeated(state, target);
      ctx.checkDefeat(state);
      return result;
    } finally {
      state.battle._damageDepth -= 1;
      if (rootDamage) finalizeDamage(state);
    }
  }

  // baseAmount（343）：主目标未做按目标修正的伤害基数，仅供连锁出口重算额外目标；
  // 全库既有调用点不传，为 undefined 时行为完全不变。
  function damage(state, target, amount, source, actor, card, baseAmount) {
    if (state.battle?.locked) {
      queueLockedHit(state, "damage", { actor, target, amount, source, card });
      return { dodged: false, hpLoss: 0 };
    }
    // 米尔尤拉【无谋霸姬】：战术牌对她无效。AOE 战术牌（targetless）不走
    // resolveCard 的单体拦截，兜底放在伤害入口，确保任何路径都打不掉她的血。
    if (window.MieryulaSkills?.blockTacticDamage?.(state, target, card, actor)) {
      return { dodged: false, hpLoss: 0, immune: true };
    }
    const rootDamage = !state.battle._damageDepth;
    state.battle._damageDepth = (state.battle._damageDepth || 0) + 1;
    try {
      return getResolveDamage()(state, target, amount, source, actor, card,
        baseAmount);
    } finally {
      state.battle._damageDepth -= 1;
      if (rootDamage) finalizeDamage(state);
    }
  }

  function finalizeDamage(state) {
    window.EdisSkills?.flushCopies?.(state);
    window.BattleCounterTriggers?.activatePending?.(state.battle);
    flushAfterDamage(state);
    window.BattleReactionQueue?.flush?.(state, damage);
  }

  function markDefeated(state, target) {
    if (!target || target.side !== "enemy" || target.hp > 0
      || window.SakuraRisaSkills?.pendingRevival?.(target) || !target.id) return;
    const ids = state.battle.defeatedEnemyIds ||= [];
    if (!ids.includes(target.id)) ids.push(target.id);
  }

  return { damage, directDamage, finalizeDamage, markDefeated, scheduleAfterDamage, flushAfterDamage, delayUntilHitSettled };
};
