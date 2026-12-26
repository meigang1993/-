window.HitwellSkills = (() => {
  const alive = unit => !!unit && unit.hp > 0;
  const isHitwell = unit => unit?.ref === "hitwell" || unit?.id === "hitwell";
  const hasSkill = (unit, name) =>
    (unit?.skills || []).some(skill => skill.name === name);
  const line = (state, unit, name) => window.BattleLines?.skill(state, unit, name);
  const attackOf = unit => (unit?.stats?.attack || 0) + (unit?.tempAttack || 0);
  const magicOf = unit => (unit?.stats?.magic || 0) + (unit?.tempMagic || 0);
  const heartsOf = unit =>
    (unit?.hand || []).filter(card => card?.suit === "♥" && !card._pendingDraw);

  // 天使血愈：希特威恢复生命值后，其同阵营的其他角色各恢复等量生命值。
  // 敌方不参与恢复——描述为"其他友方角色"，跨阵营回血会让玩家打不动敌人。
  // 只由希特威自身恢复触发；此处直接改 hp 而不走恢复函数，
  // 其他角色因此恢复时不会再触发本技能，避免无限连锁。
  function afterHeal(state, unit, healed, api) {
    if (!isHitwell(unit) || !alive(unit) || !healed || healed <= 0) return;
    if (!hasSkill(unit, "天使血愈")) return;
    const battle = state?.battle;
    if (!battle) return;
    const sideUnits = unit.side === "enemy" ? battle.enemies || [] : battle.allies || [];
    const others = sideUnits.filter(item => alive(item) && item.uid !== unit.uid);
    if (!others.length) return;
    line(state, unit, "天使血愈");
    let any = false;
    others.forEach(other => {
      const amount = window.BattleHpValue.healCap(other, healed);
      if (amount <= 0) return;
      window.BattleHpValue.applyHeal(other, amount);
      window.BattleStats?.heal?.(battle, unit, amount);
      api?.pushFloat?.(battle, other.uid, "heal", amount);
      any = true;
    });
    if (!any) return;
    window.BattleLog.add(state,
      `${unit.name} 触发天使血愈，其他友方角色各恢复${healed}点生命。`);
    window.BertisGerlotSkills?.refreshArrogance?.(state);
  }

  // 神心自愈：希特威使用或打出♥红桃牌结算后，恢复等同于自身魔力值的生命。
  // 恢复后按天使血愈的约定联动：本技能自身恢复会再触发一次天使血愈，
  // 而天使血愈给其他角色恢复时直接改 hp、不再回调，因此不存在无限连锁。
  function afterCardPlayed(state, actor, card, api) {
    if (!isHitwell(actor) || !alive(actor)) return;
    if (!hasSkill(actor, "神心自愈")) return;
    if (card?.suit !== "♥") return;
    const battle = state?.battle;
    if (!battle) return;
    const amount = magicOf(actor);
    const cap = window.BattleHpValue.healCap(actor, amount);
    const blocked = cap > 0
      && window.EnemySkills?.beforeHeal?.(state, actor, amount, actor, card, api?.damage) === 0;
    const healed = blocked ? 0 : cap;
    if (healed <= 0) return;
    line(state, actor, "神心自愈");
    window.BattleHpValue.applyHeal(actor, healed);
    window.BattleStats?.heal?.(battle, actor, healed);
    window.EnemySkills?.clearHolyScar?.(state, actor);
    api?.pushFloat?.(battle, actor.uid, "heal", healed);
    window.BattleLog.add(state,
      `${actor.name} 触发神心自愈，使用♥${card.name}恢复${healed}点生命。`);
    afterHeal(state, actor, healed, api);
    window.BertisGerlotSkills?.refreshArrogance?.(state);
  }

  // 心血之咒：希特威受到生命值伤害后，伤害来源须交出一张♥红桃牌；
  // 没有红桃牌可交时，希特威对其造成等同于自身攻击力的伤害。
  function afterDamage(state, actor, target, card, hpLoss, deps) {
    if (!hpLoss || hpLoss <= 0) return;
    if (!isHitwell(target) || !alive(target)) return;
    if (!hasSkill(target, "心血之咒")) return;
    // 只有实体牌或虚拟牌造成的伤害才触发：燃烧/毒/感电/锁魂镰刀/链锯等技能伤害
    // 传的是 type:"skill" 的伤害载荷，既非实体牌也非虚拟牌，一律不响应。
    // 判据复用 CardUtils.isEntityOrVirtualCard，与【外神之眼】等机制同口径。
    if (!window.CardUtils?.isEntityOrVirtualCard?.(card)) return;
    const battle = state?.battle;
    if (!battle || !actor || actor.uid === target.uid || !alive(actor)) return;
    // 与其他受击类技能（狂战、复仇反击）同口径：把索牌/反击挂到本段受击
    // 动画的浮字上，等这一段演完再结算。原先在伤害结算的同步链里立刻执行，
    // 牌会在受击浮字播出前就转移，玩家看到的是"伤害还没跳完牌已经到手"。
    // 反击分支（伤害来源没有♥红桃牌）结算的是伤害，改为入反应队列而不是
    // 在回调里直接 directDamage —— 后者会打断链锯等多段的剩余结算（实测
    // 吞掉"额外结算N次"战报）。入队曾导致伤害滞留不落地，故已让
    // BattleReactionQueue 支持回调结束后重新 flush（requestFlush），
    // 延后入队由此可正常结算。
    const run = () => resolveHeartbloodCurse(state, actor.uid, target.uid, deps);
    if (!(deps?.damage?.delayUntilHitSettled?.(state, run)
      || window.BattleDamageLifecycle?.delayUntilHitSettled?.(state, run))) {
      const schedule = deps?.damage?.scheduleAfterDamage;
      if (typeof schedule === "function") schedule(run);
      else run();
    }
  }

  // 延后结算的实际执行体：重新按 uid 取人，避免挂起期间有人阵亡/离场。
  function resolveHeartbloodCurse(state, actorUid, targetUid, deps) {
    const battle = state?.battle;
    if (!battle) return false;
    const roster = (battle.allies || []).concat(battle.enemies || []);
    const actor = roster.find(item => item.uid === actorUid);
    const target = roster.find(item => item.uid === targetUid);
    if (!isHitwell(target) || !alive(target)) return false;
    if (!hasSkill(target, "心血之咒")) return false;
    if (!actor || actor.uid === target.uid || !alive(actor)) return false;
    line(state, target, "心血之咒");
    const hearts = heartsOf(actor);
    if (hearts.length) {
      const given = hearts[0];
      actor.hand.splice(actor.hand.indexOf(given), 1);
      // 标明原主：转来的牌弃置时须回到原主牌堆，否则敌方的牌会永久变成我方资源。
      if (!given.stolenFromUid && !given.originSide) given.stolenFromUid = actor.uid;
      if (battle.animQueue) given._pendingDraw = true;
      target.hand.push(given);
      window.NoaCharmSkills?.onHandGained?.(window.state, target, actor, [given]);
      window.BattleCards?.syncStatusCards?.(target);
      battle.animQueue?.push({
        type: "stealCard", fromUid: actor.uid, fromSide: actor.side,
        toUid: target.uid, toSide: target.side, count: 1, cards: [given],
      });
      window.BattleCards?.afterHandLost?.(battle, actor);
      window.BattleLog.add(state,
        `${target.name} 触发心血之咒，${actor.name}交出一张♥${given.name}。`);
      return true;
    }
    const amount = attackOf(target);
    if (amount <= 0) return false;
    const text = `${target.name} 触发心血之咒，${actor.name}未能交出♥红桃牌，受到${amount}点伤害。`;
    window.BattleTargetLine?.mark?.(state, target, actor, "心血之咒");
    // 与疯狂刺刀/幻影剑舞/魔之连杀同一机制：入反应队列，由 requestFlush
    // 在延后回调结束后驱动，多段剩余段不会被打断，伤害也不会滞留。
    const action = window.BattleReactionQueue?.directDamageAction?.(
      target, actor, amount, "心血之咒", { name: "心血之咒", type: "skill" }, 0);
    if (action && window.BattleReactionQueue?.enqueue?.(state, action)) {
      action.logText = text;
      window.BattleReactionQueue?.requestFlush?.(
        state, deps?.damage || window.BattleDamageLifecycle?.damage);
      return true;
    }
    // 兜底：队列不可用时沿用直接调用。
    deps?.directDamage?.(state, actor, amount, "心血之咒", target, 0,
      { name: "心血之咒", type: "skill" });
    window.BattleLog.add(state, text);
    return true;
  }

  return { afterHeal, afterCardPlayed, afterDamage, resolveHeartbloodCurse };
})();
