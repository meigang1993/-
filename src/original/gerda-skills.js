window.GerdaSkills = (() => {
  const alive = unit => unit && unit.hp > 0;
  const hasSkill = (unit, name) => (unit?.skills || []).some(skill => skill.name === name);
  // 396：萌虎跑跑由「额外弃置 1 张响应牌」改为「交给格尔达任意 1 张手牌」。
  // 可见手牌（排除待摸牌）即可，不再限定 type:"response"；交出的牌进格尔达
  // 手牌而非弃置堆，跨阵营沿用【心血之咒】的归属/状态牌/动画链。
  const visibleHand = unit => (unit?.hand || []).filter(card => !card._pendingDraw);
  const isKill = card => window.CardUtils?.isKillCard?.(card) || card?.type === "slash" || /杀(?:（[^）]*）)?$/.test(card?.name || "");
  function allowKill(state, actor, target, card) {
    if (!alive(target) || target.ref !== "gerda" || !hasSkill(target, "萌虎跑跑") || !isKill(card) || actor?.uid === target.uid) return true;
    // 605 口径修正：萌虎跑跑与【半魅魔血】同为「一次攻击交一张」的逐段触发，
    // 不是 603 误判的「一次出牌只判一次」。判据挂本次结算的牌面：
    // 群体杀每段是新拷贝（sweepDamage 的 sweepCard → targetCard → hitCard），
    // 故【魔天剑制】3 段每段各交 1 张、各播 1 条移牌动画；单体杀多段共用
    // 同一 card 对象，【拉米亚暴虐】4 段仍只交 1 张（既有表现，非 BUG）。
    const paid = card._gerdaRunPaid ||= {};
    if (Object.hasOwn(paid, target.uid)) return paid[target.uid];
    const given = visibleHand(actor)[0];
    if (!given) {
      paid[target.uid] = false;
      window.BattleLines?.skill(state, target, "萌虎跑跑", actor);
      window.BattleLog.add(state, `${actor?.name || "伤害来源"}没有可交给${target.name}的手牌，本次【杀】对${target.name}无效。`);
      return false;
    }
    const battle = state?.battle;
    actor.hand.splice(actor.hand.indexOf(given), 1);
    // 标明原主：跨阵营交牌，牌弃置时须回到原主牌堆，不变成我方资源。
    if (!given.stolenFromUid && !given.originSide) given.stolenFromUid = actor.uid;
    if (battle?.animQueue) given._pendingDraw = true;
    target.hand.push(given);
    window.NoaCharmSkills?.onHandGained?.(state, target, actor, [given]);
    window.BattleCards?.syncStatusCards?.(target);
    battle?.animQueue?.push({
      type: "stealCard", fromUid: actor.uid, fromSide: actor.side,
      toUid: target.uid, toSide: target.side, count: 1, cards: [given],
    });
    window.BattleCards?.afterHandLost?.(battle, actor);
    paid[target.uid] = true;
    window.BattleLines?.skill(state, target, "萌虎跑跑", actor);
    window.BattleLog.add(state, `${actor.name}为使【杀】对${target.name}生效，交给${target.name}了一张${given.suit || ""}${given.name}。`);
    return true;
  }
  // 【兽女王之命】：所有结束阶段技能（含【萌虎慰劳】的玩家选人挂起）跑完、
  // 回合真正收口时才登记额外回合；不插入 roundOrder，由 nextRoundUnit 优先取。
  function resolveQueenDecreeEndTurn(state, unit) {
    const b = state?.battle;
    if (!b) return;
    const decree = b.queenDecree;
    delete b.queenDecreeSkipUid;
    if (!decree) return;
    delete b.queenDecree;
    if (decree.unitUid !== unit?.uid || decree.roundNo !== (b.roundNo || 1)) return;
    const target = b.allies.find(item => item.uid === decree.targetUid && alive(item));
    if (!target) {
      window.BattleLog.add(state, `${decree.targetName || "被指定的队友"}已无法行动，兽女王之命的额外回合失效。`);
      return;
    }
    b.queenDecreeExtraUid = { uid: target.uid, name: target.name };
    window.BattleLog.add(state, `${unit.name}的回合结束，${target.name}因兽女王之命获得一个额外回合。`);
  }
  function endTurn(state, unit) {
    const b = state.battle;
    if (!b || !alive(unit) || unit.ref !== "gerda" || !hasSkill(unit, "萌虎慰劳")) return true;
    const targets = b.allies.filter(target => target.uid !== unit.uid && alive(target));
    if (!targets.length) return true;
    b.gerdaComfort = { unitUid: unit.uid };
    b.locked = true;
    window.BattleLog.add(state, `${unit.name}可以发动萌虎慰劳。`);
    return false;
  }
  function resolveComfort(state, targetUid, deps) {
    const b = state.battle, picker = b?.gerdaComfort;
    const unit = picker && b.allies.find(item => item.uid === picker.unitUid);
    const target = targetUid && b.allies.find(item =>
      item.uid === targetUid && item.uid !== unit?.uid && alive(item));
    if (!picker || !unit) return false;
    if (targetUid && !target) return false;
    b.gerdaComfort = null;
    b.locked = false;
    if (!target) {
      window.BattleLog.add(state, `${unit.name}放弃发动萌虎慰劳。`);
      return true;
    }
    const entries = [
      { unit, cards: deps.draw(unit, 2, b) },
      { unit: target, cards: deps.draw(target, 2, b) },
    ];
    window.BattleLines?.skill(state, unit, "萌虎慰劳", target);
    window.BattleLog.add(state, `${unit.name}对${target.name}发动萌虎慰劳，${window.BattleDrawFeedback.team(entries, 2, "双方")}。`);
    return true;
  }
  return { allowKill, endTurn, resolveComfort, resolveQueenDecreeEndTurn };
})();
