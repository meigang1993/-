window.BattleCardCounterInteractions = (deps, ctx, helpers) => {
  const { log } = helpers;
  function responseView(unit, card) {
    const witherer = window.WithererSkills?.responseCard?.(unit, card, "看破") || card;
    return window.GuardKellySkills?.responseCard?.(unit, witherer, "看破") || witherer;
  }

  function counterCandidates(units, actor, target, tactic) {
    if (!window.CardUtils.isCounterableTactic(tactic)) return [];
    const backflips = (
      window.SakuraRisaSkills?.backflipCandidates?.(units, actor, target, tactic)
      || []
    ).filter(choice => !choice.unit?.noResponse)
      .map(choice => ({ ...choice, responseKind: "backflip" }));
    const counters = units.flatMap(unit => unit.hp > 0 && !unit.noResponse
      ? unit.hand.filter(card => (card.counterTactic || card.ambush
        || window.WithererSkills?.canCounterTacticCard?.(unit, card)
        || window.GuardKellySkills?.canCounterTacticCard?.(unit, card))
        && !card._pendingDraw)
        .map(card => ({ unit, card, responseKind: card.ambush && !window.GuardKellySkills?.canCounterTacticCard?.(unit, card) ? "ambush" : "counter" }))
      : []);
    return [...backflips, ...counters];
  }

  function playCounter(state, picked, actor, target, card) {
    const { unit, card: responseCard } = picked;
    if (picked.responseKind === "backflip") {
      const cancelled = window.SakuraRisaSkills?.resolveBackflip?.(
        state, unit, actor, target, card, responseCard,
        { ...deps, useCard: ctx.useCard }
      ) ?? true;
      window.ElranaAceNanaliSkills?.afterResponse?.(
        state, unit, actor, { damage: ctx.damage, triggerCard: card });
      if (cancelled) {
        window.BattleStatusCards?.triggerLandmine?.(state, unit);
        return true;
      }
      const nextTarget = state.battle.allies.concat(state.battle.enemies)
        .find(candidate =>
          card._targetUids?.includes(candidate.uid) && candidate.hp > 0);
      return counterTactic(state, actor, nextTarget, card);
    }
    const visualHandBefore = window.BattleCards.visibleHandCount(unit);
    unit.hand.splice(unit.hand.indexOf(responseCard), 1);
    window.BattleCards?.put(
      state.battle, unit, responseCard, "discard", { skipAnim: true });
    const response = responseView(unit, responseCard);
    window.BattleCards?.queueResponse?.(state.battle, unit, {
      type: "response",
      id: `ct${deps.nextAnim()}`,
      uid: unit.uid,
      side: unit.side,
      card: response,
    }, visualHandBefore);
    window.NonokaLokiSkills?.afterCardResponded?.(
      state, unit, actor, response, { ...deps, useCard: ctx.useCard });
    // 653：突破重围把黑牌当【看破】时，凯丽的黑牌【偷袭】虽自带 ambush，
    // 但语义是看破（counterCandidates 已按 canCounterTacticCard 定为 counter），
    // 必须按响应种类而非原牌字段分流，否则当看破打出会变成偷袭伤害。
    if (picked.responseKind === "ambush") {
      const amount = (unit.stats?.attack || 0) + (unit.tempAttack || 0);
      window.BattleLines?.skill?.(state, unit, "偷袭", actor);
      log(state, `${unit.name} 使用偷袭，对${actor.name}造成${amount}点物理伤害。`);
      const virtual = window.CardUtils?.copyPlayable?.(
        { name: "杀（普攻）", type: "slash", power: 0, scale: "attack", suit: "" },
        { temporary: true, void: true, noIntentCost: true, generatedBySkill: "偷袭" });
      if (virtual) window.BattleCombat?.useVirtualKill?.(state, unit, actor, virtual);
      window.BattleStatusCards?.triggerLandmine?.(state, unit);
      return false;
    }
    const mode = unit.side === "enemy" ? "自动" : "";
    log(state, `${unit.name} ${mode}使用看破，使${actor.name}的${card.name}失效。`);
    window.BattleStatusCards?.triggerLandmine?.(state, unit);
    if (unit.ai === "guard_kelly") {
      window.BattleLines?.skill(state, unit, "突破重围", actor);
    }
    if (target?.uid === unit.uid) {
      window.ElranaAceNanaliSkills?.afterResponse?.(
        state, unit, actor, { damage: ctx.damage, triggerCard: card });
    }
    return true;
  }

  function counterTactic(state, actor, target, card) {
    if (!window.CardUtils.isCounterableTactic(card)) return false;
    const defenders =
      actor.side === "enemy" ? state.battle.allies : state.battle.enemies;
    const list = counterCandidates(defenders, actor, target, card);
    if (!list.length) return false;
    // 326 帕琦琦 AI 响应决策：本就被「梦」无效化的牌、以及帕琦琦方孤身
    // 面对的 AOE，不浪费【看破】。函数只在帕琦琦方防守时介入，其余放行。
    if (window.TenriPakikiSkills?.allowResponse?.(
      state, actor, target, card, "counter") === false) return false;
    if (actor.side === "enemy" && state.settings?.manualResponse) {
      state.battle.manualCounter = {
        actorUid: actor.uid,
        targetUid: target?.uid,
        card: { ...card, _entitySourceCard: card._entitySourceCard || card },
        comboPartnerUid: state.battle.comboPartnerUid,
        selectedIndex: 0,
      };
      state.battle.locked = true;
      log(state, `${actor.name} 使用${card.name}，可以手动使用响应牌。`);
      return true;
    }
    return playCounter(state, list[0], actor, target, card);
  }

  function resolveClash(state, actor, target) {
    if (state.battle?.locked) return false;
    const result = window.BattlePileStats.clash(actor, target);
    const evt = {
      type: "clash",
      ...window.BattlePileStats.clashSnapshot(result),
      a: result.actorCard?.suit || "无",
      t: result.targetCard?.suit || "无",
      result: result.success ? "成功" : "抵抗",
      targetUid: result.success ? null : actor.uid,
      id: `cl${deps.nextAnim()}`,
      uid: actor.uid,
    };
    state.battle.lastClash = evt;
    state.battle.animQueue?.push(evt);
    log(state, `拼花对决：${evt.a} 对 ${evt.t}，${evt.result}。`);
    return result.success;
  }

  return { counterTactic, resolveClash };
};
