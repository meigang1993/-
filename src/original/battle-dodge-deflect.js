window.BattleDodgeDeflect = ({
  deps, canDodge, cards, ctx, damage, hammer, triggers, resume,
  settleAssault, clearManual,
}) => {
  function confirmDeflectResult(state) {
    const battle = state.battle;
    const pending = battle?.manualDodge;
    const result = pending?.deflectResult;
    if (!pending || !result) return false;
    if (result.outcome === "tie") {
      pending.deflectResult = null;
      return true;
    }
    const actor = ctx.allUnits(battle)
      .find(unit => unit.uid === pending.actorUid);
    const target = ctx.allUnits(battle)
      .find(unit => unit.uid === pending.targetUid);
    if (!actor || !target) {
      clearManual(battle);
      return false;
    }
    const picked = cards.pick(target, pending.card, pending.deflectIndex);
    if (!picked.length) {
      clearManual(battle);
      return false;
    }
    cards.play(state, target, actor, picked, actor.uid, pending.card);
    clearManual(battle);
    if (result.outcome === "defender") {
      damage(state, actor, pending.amount, "弹反", target, {
        ...pending.card,
        name: "弹反",
        type: "skill",
        ignoreResponse: true,
        skipDamageModify: true,
      });
      triggers.afterDodged(state, actor, target, pending.card);
      resume.queue(battle, pending);
    } else resume.hit(state, actor, target, pending);
    settleAssault(state, pending.card);
    ctx.checkEnd(state);
    return true;
  }
  function autoDodge(state, actor, target, amount, source, card, response) {
    const needTwo = card?.krowFemaleTarget || card?.twoDodgesRequired || card?.evaRampage;
    // 【大乱杀】要求 1 张单体【杀】 + 1 张【闪】：两张必须是不同类型，
    // 不能像双闪威胁那样连出两张【闪】。
    const respType = c => window.CardUtils?.isSingleKillCard?.(c) ? "slash" : "dodge";
    let second = needTwo
      && !target.noResponse
      && target.hand.find(item => item !== response && canDodge(card, item)
        && (!card?.evaRampage || respType(item) !== respType(response)));
    // 344【大乱杀】：第二张必须是「杀」型（与第一张的闪不同类型）。
    // 神速之翼只能造【闪】；若第一张 response 已经是闪，再补一张闪会凑成
    // 「两张闪」冒充「1杀+1闪」错误抵消，战报还会写成「自动打出1张杀+1张闪」。
    // 此时不调用兜底转化，交回下面「需要1张单体【杀】和1张【闪】」的失败分支。
    // 第一张是真杀时 respType 为 "slash"，补一张转化闪才合法。
    const wingCanSupplyKill = !(card?.evaRampage
      && respType(response) === "dodge");
    if (needTwo && !second && !card?.ignoreResponse
      && wingCanSupplyKill) {
      second = window.FloraCarlosSkills?.dodgeAsFlash?.(
        state, target, actor, card,
        {
          ...deps,
          afterCardResponded:
            window.NonokaLokiSkills?.afterCardResponded,
        },
        [response], item => !target.noResponse && canDodge(card, item));
    }
    if (needTwo && !second) {
      window.BattleLog.add(state,
        card?.evaRampage
        ? `${target.name} 需要1张单体【杀】和1张【闪】才能抵消本次杀。`
        : `${target.name} 需要两张闪才能抵消本次杀。`);
      return false;
    }
    cards.play(state, target, actor, [response, second].filter(Boolean), null, card);
    if (response.deflect) {
      if (window.WithererSkills?.deflect?.(
        state, target, actor, amount, source, card, damage)) {
        triggers.afterDodged(state, actor, target, card);
        return true;
      }
      return false;
    }
    window.BattleLog.add(state,
      // 抵消的是「威胁牌」的伤害，不是响应牌的：原写法把 responseLabel（闪/杀）
      // 填进这里，会输出「抵消一次闪伤害」这种语义反了的文案。
      `${target.name} 自动${cards.responseAction(card)}${second ? (card?.evaRampage ? "1张杀+1张闪" : "两张闪") : cards.view(target, response, "闪").name}，抵消一次伤害。`);
    if (hammer.queue(state, actor, target, amount, source, card)) {
      triggers.afterDodged(state, actor, target, card);
      state.battle.thunderHammer.afterDodgedFired = true;
      return true;
    }
    triggers.afterDodged(state, actor, target, card);
    return true;
  }
  return { confirmDeflectResult, autoDodge };
};
