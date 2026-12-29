window.BattleCombat = (deps) => {
  const hasSkill = (unit, name) => unit.skills?.some(s => s.name === name);
  const cardPower = card =>
    deps.isKillCard(card) ? 0 : card.power ?? card.damage ?? 0;
  function allUnits(b) { return b.allies.concat(b.enemies); }
  const { holdVisual, visualOf, pushFloat, queueSlashText, queueSlashPlay, pendingFatalAnim } = window.BattleCombatVisuals(deps, allUnits);
  const targeting = window.BattleCombatTargeting(deps, { useCard, checkEnd });
  const { sameSideUnits, comboPartner, clearSelection, canSelectHandCost, hasNoIntentCost, canPlay, startSupportHandoff, selectCard, selectSkill, selectExtract, selectMimic, selectPrepareSkill, chooseTarget, cancelSelection, playSelectedCard, playActiveCard } = targeting;
  function selectedCostCard(actor) { const c = actor?._activeCostCard; return c ? actor.hand.indexOf(c) : window.state?.battle?.selectedCardIndex; }
  function selectedHand(state, actor) { const i = selectedCostCard(actor), card = actor.hand[i]; return { i, card, ok: i != null && card && !card._pendingDraw }; }
  function putCard(state, actor, card, pile, opts = {}) { window.BattleCards?.put(state.battle, actor, card, pile, opts); }
  function putMany(state, actor, cards, pile, opts = {}) { window.BattleCards?.putMany?.(state.battle, actor, cards, pile, opts); }
  function afterHandLost(state, unit) { window.BattleCards?.afterHandLost?.(state.battle, unit); }
  function moveHand(state, actor, i, pile, opts = {}) { const [card] = actor.hand.splice(i, 1); putCard(state, actor, card, pile, opts); return card; }
  const statOf = (u, k) => (u.stats?.[k] || 0) + (k === "attack" ? (u.tempAttack || 0) : k === "magic" ? (u.tempMagic || 0) : 0);
  const isSingleSlash = card => window.CardUtils.isEntitySingleKill(card);
  const specialCtx = { allUnits, hasSkill, sameSideUnits, comboPartner, selectedCostCard, selectedHand, moveHand, putCard, putMany, holdVisual, visualOf, pushFloat, queueSlashText, queueSlashPlay, statOf, useCard };
  const specials = window.BattleCardSpecials(deps, specialCtx);
  const repeatIfDone = (state, actor, target, card, done) => { if (done) specials.repeatTactic(state, actor, target, card); };
  const trailSnapshot = window.BattleCombatTrail({ allUnits }).snapshot;
  let resolver, cardResume;

  function useCard(state, actor, target, card) {
    const battleAtStart = state.battle;
    // 研究所【守护后方】：实体单体杀的目标转移必须在所有结算之前生效。
    target = window.TenriInstituteSkills?.redirectTarget?.(state, actor, target, card) ?? target;
    if (window.CharacterSkillAccess?.canResolve
      && !window.CharacterSkillAccess.canResolve(
        state, actor, target, card, canPlay
      )) return false;
    // 最底层防线：AI 直接调 useCard、存档恢复、复制牌等绕过选目标链路的路径，
    // 也不能把单体恢复牌结算到满血目标（返回 false 时牌仍在手牌，不会被消耗）。
    if (window.BattleHealTargetRules?.isSingleHealCard?.(card)
      && !window.BattleHealTargetRules.needsHeal(target)) return false;
    // 主动恢复技能同理：绕过选目标链路时也不能白弃牌 + 白耗限一次。
    if (window.BattleHealTargetRules?.isHealSkillCard?.(card) && !window.BattleHealTargetRules.healSkillValue(battleAtStart, actor, card, target)) return false;
    cardResume?.ensureId(card);
    const trailEntry = card && battleAtStart
      ? trailSnapshot(card, actor, battleAtStart) : null;
    if (trailEntry) (battleAtStart.played ||= []).unshift(trailEntry);
    if (card) { delete card._countAsPlayed; delete card.lastHpLoss; delete card.totalHpLoss; }
    let resolved = true;
    try { resolved = resolveCard(state, actor, target, card); return resolved; }
    finally {
      if (card?.magicMissileVirtual && !state.battle?.locked) window.OrcDungeonSkills?.afterMagicMissile?.(state, actor, target, card);
      const counted = !!card?._countAsPlayed;
      if (counted) {
        card._playedByName = actor.name;
        card._playedAction = window.CardUtils?.playVerb?.(card) || (card._skill ? "发动了" : "使用了");
        if (!card.skipMvpCardCount) window.BattleStats?.cardPlayed?.(battleAtStart, actor);
        window.WithererSkills?.refreshShiftState?.(actor);
      }
      if (trailEntry) {
        if (counted && state.battle === battleAtStart) { Object.keys(trailEntry).forEach(key => delete trailEntry[key]); Object.assign(trailEntry, trailSnapshot(card, actor, battleAtStart)); }
        else { const i = battleAtStart.played.indexOf(trailEntry); if (i >= 0) battleAtStart.played.splice(i, 1); }
      }
      window.BattleCombatPakikiHooks?.revert?.(state, actor, target, card);
      const fin = () => cardResume?.finalizeUse(state, actor, target, card, counted); if (battleAtStart?.fateEyePrompt) (battleAtStart._fateEyeCardFinalizes ||= []).push(fin); else fin(); // 714 前置判定挂起时收尾钩子等判定收口再跑
      // 技能 / 虚拟牌发动时补一条指向目标的线；实体牌由飞牌动画负责，模块内去重。
      if (resolved !== false) window.BattleTargetLine?.record?.(state, actor, target, card);
    }
  }
  deps.useCard = useCard;
  // 虚拟【杀（普攻）】：技能/饰品/状态牌让某角色「视为使用一张杀」时的统一入口。
  // 此前 6 处调用点写的都是 window.BattleCombat.useVirtualKill，而本对象从未导出过它，
  // 于是百眼魅魔、外神之眼、螺旋桨、混乱状态牌、反击类的虚拟杀全部静默不生效
  // （只有「无目标时对自己造成伤害」的兜底分支还会执行）。
  // 走 useCard 而非直接扣血，才能保留【闪】响应判定。
  function useVirtualKill(state, actor, target, card) {
    if (!state?.battle || !actor || !target || !card) return false;
    if (actor.hp <= 0 || target.hp <= 0) return false;
    card.virtual = true;
    // 虚拟杀不在手牌里，必须跳过"从手牌移出"这一步。
    // 此前未设该标记：resolveCard 里 actor.hand.splice(actor.hand.indexOf(card), 1)
    // 对不在手牌的牌返回 -1，splice(-1,1) 会把手牌最后一张牌删掉，
    // 于是外神之眼/百眼魅魔/螺旋桨等一驱动虚拟杀，出杀者就白白丢一张手牌。
    card._skipHandMove = true;
    const ok = useCard(state, actor, target, card);
    checkDefeat(state);
    checkEnd(state);
    return ok;
  }
  function resolveCard(state, actor, target, card) {
    if (state.battle?.locked) return;
    if (card?.withererTongueActive
      && !window.WithererSkills?.canUseTongueActive?.(state, actor, target, useCard)) return false;
    if (card?.armyOrder
      && !window.BakarSkills?.canUseArmyOrder?.(state, actor, card, useCard)) return false;
    // 米尔尤拉【无谋霸姬】：战术牌对她无效。牌照常消耗（从手牌移出、进弃牌堆），
    // 但效果一步都不结算 —— 所以必须拦在所有 specials/effects 分支之前。
    if (window.MieryulaSkills?.interceptTactic?.(state, actor, target, card)) {
      if (!card._skill && !card._skipHandMove) {
        const handIndex = actor.hand.indexOf(card);
        if (handIndex >= 0) actor.hand.splice(handIndex, 1);
        putCard(state, actor, card, card.type === "consume" || card.copiedByEdis || card.void
          ? "consumed" : "discard", {});
      }
      card._countAsPlayed = true;
      return false;
    }
    if (window.BattleCombatPakikiHooks?.intercept?.(state, actor, target, card,
      { putCard, useVirtualKill })) return false;
    state.battle.testRecovery = false; if (actor.hand.includes(card)) card._playedFromHand = true; window.WithererSkills?.convertBerserkCard?.(state, actor, card); if (!card._skill) { window.AngelicaLukaSkills?.beforeCardPlayed?.(state, actor, card); window.ArtinaMariaSkills?.beforeCardPlayed?.(state, actor, card, deps); } window.CatherineSkills?.beforeCardPlayed?.(state, actor, card); window.RuinsEnemySkills?.beforeCardPlayed?.(state, actor, card); window.PreshiSkills?.beforeCardPlayed?.(state, actor, card, target); window.TenriInstituteSkills?.beforeCardPlayed?.(state, actor, card);
    window.BattleCombatPakikiHooks?.beforeCardPlayed?.(state, actor, card);
    window.EdisSkills?.rememberPrePlayHand?.(actor, card);
    window.WithererSkills?.prepareSpeedCard?.(state, actor, card);
    if (card.demonPoker) { const done = specials.demonPoker(state, actor, target, card); repeatIfDone(state, actor, target, card, done); return done; }
    if (card.succubusFork) { const done = specials.succubusFork(state, actor, target, card); repeatIfDone(state, actor, target, card, done); return done; }
    if (card.assassinLatex) { const done = specials.assassinLatex(state, actor, target, card); repeatIfDone(state, actor, target, card, done); return done; }
    if (card.arsenal) { const done = specials.arsenal(state, actor, target, card); repeatIfDone(state, actor, target, card, done); return done; }
    if (window.NonokaLokiSkills?.handleSpecialCard?.(state, actor, target, card, { ...deps, statOf, pushFloat, damage })) { card._countAsPlayed = true; return; }
    if (window.FloraCarlosSkills?.handleSpecialCard?.(state, actor, target, card, deps, { ...specialCtx, damage })) { card._countAsPlayed = true; return; }
    if (window.BertisGerlotSkills?.handleSpecialCard?.(state, actor, target, card, deps, { ...specialCtx, damage })) { card._countAsPlayed = true; return; }
    if (window.PreshiSkills?.handleSpecialCard?.(state, actor, target, card, deps, { ...specialCtx, damage })) { card._countAsPlayed = true; return; }
    if (window.MieryulaSkills?.handleSpecialCard?.(state, actor, target, card, deps, { ...specialCtx, damage })) { card._countAsPlayed = true; return; }
    if (window.WendyCadicisSkills?.handleSpecialCard?.(state, actor, target, card, { ...deps, pushFloat, selectedHand })) { card._countAsPlayed = true; return; }
    if (window.LokarSkills?.handleSpecialCard?.(state, actor, target, card, deps, specialCtx)) { card._countAsPlayed = true; return; }
    if (window.MillerSkills?.handleSpecialCard?.(state, actor, target, card, deps)) { card._countAsPlayed = true; return; }
    if (window.AngelicaLukaSkills?.handleSpecialCard?.(state, actor, target, card, deps, specialCtx)) { card._countAsPlayed = true; return; }
    if (window.NoaUltimateBladeSkills?.handleSpecialCard?.(state, actor, target, card)) { card._countAsPlayed = true; return; }
    if (window.ArtinaMariaSkills?.handleSpecialCard?.(state, actor, target, card, deps)) { card._countAsPlayed = true; return; }
    if (window.ElranaAceNanaliSkills?.handleSpecialCard?.(state, actor, target, card, { ...deps, damage, pushFloat }, specialCtx)) { card._countAsPlayed = true; return true; }
    if (window.HoshinoSkills?.handleSpecialCard?.(state, actor, target, card, { ...deps, damage, pushFloat })) { card._countAsPlayed = true; return true; }
    if (card.catherineSteal && window.CatherineSkills?.handleSpecialCard?.(state, actor, target, card)) { card._countAsPlayed = true; return true; }
    if (card.ailengBet || card.ailengCharge || card.bestaEndSlash) { const ok = window.GuestCharacterSkills?.handleSpecialCard?.(state, actor, target, card, { ...deps, damage, pushFloat, intentMax: deps.intentMax }, specialCtx); if (ok) card._countAsPlayed = true; return !!ok; }
    if (window.GuestCharacterSkills?.handleSpecialCard?.(state, actor, target, card, { ...deps, damage, pushFloat, intentMax: deps.intentMax }, specialCtx)) { card._countAsPlayed = true; return true; }
    // 兜底：牌不在手牌时 indexOf 返回 -1，splice(-1,1) 会误删手牌最后一张。
    if (!card._skill && !card._skipHandMove) { const handIndex = actor.hand.indexOf(card); if (handIndex >= 0) actor.hand.splice(handIndex, 1); const pile = card.type === "consume" || card.copiedByEdis || card.void ? "consumed" : "discard"; putCard(state, actor, card, pile, { skipAnim: pile === "discard" && !!card._playedFlightDone }); }
    card._playedByName = actor.name; card._playedAction = window.CardUtils && window.CardUtils.playVerb ? window.CardUtils.playVerb(card) : "使用了";
    // 出牌阶段限一次的技能：守卫命中时连「使用」日志一起拦掉，避免出现
    // 日志里用了多次、实际只生效一次的误导。
    if (window.RuinsEnemySkills?.isSkillBlocked?.(actor, card, state.battle)) return false;
    card._countAsPlayed = true; if (!card.virtual && !window.MieryulaTimeStop?.isSkillDisabled?.(actor)) specials.queueDirectCourage(state, actor, target, card);
    window.BattleLog.add(state,`${actor.name} 使用${card.suit || ""}${card.name}。`);
    window.BattleLines?.skill(state, actor, card.name, target);
    window.NoaCharmSkills?.playKillLine?.(state, actor, card);
    // 战术牌被【看破】抵消只作废这一次结算，克罗研究记录的额外结算另算一次使用（652 前曾被 return 吞掉）。
    // 652：必须排在所有专用结算之前 —— 零头小利 / 远古记忆走 handleSkillCard 提前 return 会绕过看破，
    // 判据仍由 CardUtils.isCounterableTactic 单一真相源把守。
    if (specials.counterTactic(state, actor, target, card)) {
      specials.repeatTactic(state, actor, target, card);
      return;
    }
    if (window.BattleCombatSkillHooks?.handleSkillCard?.(state, actor, target, card,
      { ...deps, specials, damage, directDamage, useCard, selectedHand, moveHand,
        draw: deps.draw, intentMax: deps.intentMax, hasNoIntentCost,
        repeatTactic: (st, a, t, c) => specials.repeatTactic(st, a, t, c) })) {
      card._countAsPlayed = true; return true;
    }
    resolver.continueAfterCounter(state, actor, target, card);
  }
  if (!window.BattleCombatDefeat) throw new Error("[battle-combat-defeat] 模块未装配：battle-combat-defeat.js 必须先于 battle-combat.js 加载");
  const { checkDefeat } = window.BattleCombatDefeat({ deps, allUnits, pendingFatalAnim, clearSelection });
  function checkEnd(state) { const b = state.battle; if (!b || checkDefeat(state) || b.locked || b.enemies.some(e => e.hp > 0 || window.SakuraRisaSkills?.pendingRevival?.(e)) || pendingFatalAnim(b)) return; deps.finishBattle(state, true); }
  const damageApi = window.BattleDamage({ ...deps, nextAnim: deps.nextAnim }, { allUnits, hasSkill, statOf, holdVisual, visualOf, pushFloat, queueSlashText, queueSlashPlay, checkDefeat, checkEnd, clearSelection });
  const { damage, directDamage, triggerWhiteLolita, resolveThunderHammer: resolveDamageThunderHammer, cancelThunderHammer: cancelDamageThunderHammer, resolveManualDodge, confirmDeflectResult } = damageApi;
  damage.useCard = useCard;
  damage.damageHandlesPreTargetHooks = true;
  specialCtx.damage = damage;
  cardResume = window.BattleCardResume({ deps, specials, damage, checkDefeat, allUnits, pushFloat });
  specialCtx.recordDeferredHit = cardResume.recordHit;
  resolver = window.BattleCombatResolver({ deps, specials, useCard, damage, selectedHand, moveHand, statOf, pushFloat, checkDefeat, checkEnd, cardPower, isSingleSlash, repeatIfDone, hasNoIntentCost, triggerWhiteLolita, deferDamageTail: cardResume.deferDamageTail });
  const { continueAfterCounter, attackValues } = resolver;
  function resolveThunderHammer(state, cardIndex) { const ok = resolveDamageThunderHammer(state, cardIndex), p = state.battle?.greenGatlingResume; if (!ok || !p || state.battle?.locked) return ok; state.battle.greenGatlingResume = null; const actor = allUnits(state.battle).find(u => u.uid === p.actorUid), target = allUnits(state.battle).find(u => u.uid === p.targetUid); if (actor && target) resumeGreenGatling(state, actor, target, p.card); return ok; }
  function cancelThunderHammer(state) { const ok = cancelDamageThunderHammer(state), p = state.battle?.greenGatlingResume; if (!ok || !p || state.battle?.locked) return ok; state.battle.greenGatlingResume = null; const actor = allUnits(state.battle).find(u => u.uid === p.actorUid), target = allUnits(state.battle).find(u => u.uid === p.targetUid); if (actor && target) resumeGreenGatling(state, actor, target, p.card); return ok; }
  // 记忆泡泡：挂起后的「放入 / 放弃」，以及出牌阶段选中泡泡区的一张牌直接使用。
  function storeKarunaBubble(state) { return !!window.AbeKarunaBubbleSkills?.store?.(state); }
  function skipKarunaBubble(state) { return !!window.AbeKarunaBubbleSkills?.skip?.(state); }
  function selectKarunaBubble(state, index) { return !!window.AbeKarunaBubbleSkills?.select?.(state, index); }
  function resolveDimensionTransfer(state, targetUid) { const ok = window.MannySkills?.resolveDimensionTransfer?.(state, targetUid, damage); if (ok) { checkDefeat(state); checkEnd(state); } return ok; }
  function resolveCounterTrigger(state, use) {
    return window.BattleCounterTriggers?.resolve(state, use, {
      damage, directDamage, useCard, draw: deps.draw,
      finalizeDamage: damageApi.finalizeDamage, checkDefeat, checkEnd,
    });
  }
  function resumeGreenGatling(state, actor, target, card) { const b = state.battle; if (b) b._resumingCardTail = true; try { specials.resumeGreenGatling(state, actor, target, card); checkDefeat(state); checkEnd(state); } finally { if (b) delete b._resumingCardTail; } }
  function resumeComboAttack(state) { const b = state.battle; if (b) b._resumingCardTail = true; try { const ok = specials.resumeComboAttack?.(state); checkDefeat(state); checkEnd(state); return ok; } finally { if (b) delete b._resumingCardTail; } }
  const responses = window.BattleCombatResponses({ allUnits, putCard, afterHandLost, damage, statOf, specials, checkDefeat, checkEnd, continueAfterCounter, deps, attackValues, deferDamageTail: cardResume.deferDamageTail });
  const { resolveHandReveal, continueAfterCadicisResponsibility, resolveManualCounter } = responses;
  function resolveOpheliaGuard(state, uid) { const ok = window.GuestCharacterSkills?.resolveOpheliaGuard?.(state, uid, { canDodge: damageApi.canDodge, draw: deps.draw, hitWithoutDodge: damageApi.hitWithoutDodge, finalizeDamage: damageApi.finalizeDamage, afterDodged: damageApi.afterDodged }); checkDefeat(state); checkEnd(state); return ok; }
  function resumeCardTail(state) { return cardResume.resume(state); }
  function recordDeferredHit(state, actor, target, card, result) { cardResume.recordHit(state, actor, target, card, result); }
  function resumeGroupHeal(state) { const b = state.battle; if (b) b._resumingCardTail = true; try { return specials.resumeTeamHeal?.(state); } finally { if (b) delete b._resumingCardTail; } }
  if (!window.BattleKrowRepeatResume) throw new Error("[battle-krow-repeat-resume] 模块未装配：battle-krow-repeat-resume.js 必须先于 battle-combat.js 加载");
  const { resumeKrowRepeat } = window.BattleKrowRepeatResume({ specials, allUnits, checkDefeat, checkEnd });
  return { startSupportHandoff, selectCard, selectSkill, selectExtract, selectMimic, selectPrepareSkill, chooseTarget, cancelSelection, playSelectedCard, playActiveCard, canSelectHandCost, canPlay, checkDefeat, checkEnd, useCard, useVirtualKill, damage, directDamage, resolveThunderHammer, cancelThunderHammer, resolveManualDodge, storeKarunaBubble, skipKarunaBubble, selectKarunaBubble, confirmDeflectResult, resolveManualCounter, resolveCounterTrigger, resolveDimensionTransfer, resolveHandReveal, resumeGreenGatling, resumeComboAttack, resumeCardTail, recordDeferredHit, resumeGroupHeal, resumeKrowRepeat, continueAfterCadicisResponsibility, resolveOpheliaGuard, holdVisual, pushFloat, triggerBattleCourage: specials.triggerBattleCourage };
};
