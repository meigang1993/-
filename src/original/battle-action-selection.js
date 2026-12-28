function battleCardView(actor, card) {
  return window.CardUtils?.battleView?.(window.state, actor, card)
    || window.WithererSkills?.displayCard?.(actor, card) || card;
}
async function selectBattleTarget(targetUid) {
  // 【支援】挂起分牌：点队友直接交出，点自己 / 敌人 / 未选牌都不推进挂起态。
  if (await resolveSupportHandoff(targetUid) || state.battle?.supportHandoff) return;
  // 708 怪盗神影手：多选阶段点敌方选中 / 取消，统一发动后逐敌各取一张。
  if (await resolveChelseaPhantom(targetUid)) return;
  if (await resolveAilengDrill(targetUid) || state.battle?.ailengDrillPicker) return;
  if (await resolveCatherineSteal(targetUid) || state.battle?.catherineStealPicker) return;
  if (await resolveMieryulaBloodthirst(targetUid) || state.battle?.mieryulaBloodthirstPicker?.cardName) return;
  if (await resolveWendyTutor(targetUid) || state.battle?.wendyTutorPicker?.cardName) return;
  if (await resolveKaiichiShare(targetUid) || state.battle?.kaiichiShare) return;
  if (await resolveGerdaComfort(targetUid) || state.battle?.gerdaComfort) return;
  if (await resolveNewMoonShare(targetUid) || state.battle?.newMoonShare) return;
  if (await resolveMillerShare(targetUid) || state.battle?.millerShare) return;
  if (await tryDimensionTransfer(targetUid)) return;
  if (state.battle?.opheliaGuard
    && (window.GuestCharacterSkills?.guardVisible?.(state.battle) ?? true)
    && await BattleSystem.resolveOpheliaGuard(state, targetUid, render)) {
    render();
    persist({ battleOperation: true });
    return;
  }
  if (state.battle?.locked) return;
  if (await tryDirectQueenDecree(targetUid) || await tryDirectSpeedAssault(targetUid) || await tryDirectMimic(targetUid) || await tryDirectExtract(targetUid) || await tryDirectSwoop(targetUid)) return;
  if (state.battle?.selectedCardIndex == null && !state.battle?.selectedSkillCard) {
    state.infoUnit = targetUid;
    state.infoTab = "stats";
    render();
    return;
  }
  const actor = BattleSystem.active(state.battle);
  const pickedCard = battleCardView(
    actor, state.battle?.selectedSkillCard || actor?.hand?.[state.battle?.selectedCardIndex]
  );
  const pickedTargets = state.battle?.pendingTargetUids || [];
  const soulNeed = Math.min(2, state.battle.enemies.filter(unit => unit.hp > 0).length);
  // 340/387【迅捷螳螂刀】：选满主+额外目标后，再点任意已选目标（含第二名敌人）
  // 即确认出牌（不再 toggle 取消）；只选主目标时再点主目标仍可出牌，或点【确定使用】。
  const mantisConfirm = state.battle?.mantisExtraPickable
    && (pickedTargets[0] === targetUid || pickedTargets.length >= 2);
  if (pickedTargets.includes(targetUid)
    && (pickedCard?.soulChain && pickedTargets.length >= soulNeed
      || mantisConfirm)) {
    await confirmBattleCard();
    return;
  }
  const beforePartner = !!state.battle?.comboPartnerUid;
  const beforeTarget = state.battle?.pendingTargetUid;
  BattleEffects.choose(state, targetUid);
  if (pickedCard?.comboAttack && state.battle?.comboPartnerUid) {
    if (!state.battle.pendingTargetUid || beforeTarget !== targetUid) return render();
  }
  if (pickedCard?.borrowSlash && !beforePartner && state.battle?.comboPartnerUid) return render();
  if (!beforePartner && state.battle?.comboPartnerUid && !pickedCard?.borrowSlash) return render();
  // 多选态点「新」目标只更新选中；已选目标的再次点击已在上面确认出牌。
  if (pickedCard?.soulChain || state.battle?.mantisExtraPickable) return render();
  if (state.battle?.pendingTargetUid === targetUid) await confirmBattleCard();
}

async function confirmBattleCard() {
  try {
    const battle = state.battle;
    const preparePhase = battle?.phase === 1 && (battle.awaitingExtractUid || battle.awaitingMimicUid || battle.awaitingSpeedAssaultUid || battle.awaitingQueenDecreeUid || battle.awaitingBloodWallUid
      || battle.awaitingFusedGirlSwoopUid);
    const endSpeedPhase = battle?.phase === 6 && battle.awaitingSpeedAssaultUid;
    if (battle?.locked || battle?.newMoonShare || battle?.millerShare
      || battle?.supportHandoff
      || (battle?.phase !== 4 && !preparePhase && !endSpeedPhase)
      || BattleEffects.animating) return;
    const actor = BattleSystem.active(battle);
    const card = battleCardView(actor, battle?.selectedSkillCard || actor?.hand[battle?.selectedCardIndex]);
    // 【支援】不能套用「费用卡默认目标=自己」：它必须指定另一名存活队友。
    if (needsHandChoice(card) && !battle.pendingTargetUid) {
      battle.pendingTargetUid = actor?.uid;
    }
    if (card?.allyTarget && !battle.pendingTargetUid) {
      const rules = window.BattleHealTargetRules;
      // 单体恢复牌：自己满血时默认转给受伤队友，不再无条件指向自己白费一张牌。
      // 统一走 choose() → chooseTarget() 校验，不直接写 pendingTargetUid，
      // 避免绕过目标合法性守卫（与「点了没反应」类护栏同口径）。
      const uid = rules?.isSingleHealCard?.(card)
        ? rules.defaultHealTarget(battle, actor)
        : (battle.allies.filter(unit => unit.hp > 0).length === 1 ? actor?.uid : null);
      if (uid) BattleEffects.choose(state, uid);
    }
    if (card?.allyTarget && battle.pendingTargetUid === actor?.uid) {
      BattleEffects.choose(state, actor.uid);
    }
    if (card?.soulChain && (battle.pendingTargetUids || []).length
      < Math.min(2, battle.enemies.filter(unit => unit.hp > 0).length)) return;
    if ((!card?.targetless || card?.allyTarget) && !battle?.pendingTargetUid) return;
    const timedSkill = battle.phase === 1
      && (card?.extract || card?.mimicVoice || card?.speedAssault)
      || battle.phase === 6 && card?.speedAssault;
    await playSelectedCard(timedSkill
      ? () => BattleSystem.skipPrepareSkill(state, render) : null);
  } catch (err) {
    battleActionError("确认出牌失败", err);
  }
}

function needsHandChoice(card) {
  return !!(card?.bloodPact || card?.elranaBag
    || card?.armyOrder || card?.elranaHeal || card?.idolKiss || card?.crazyShooting
    || card?.demonPoker || card?.ghoulBreast);
}

async function quickPlayTargetless(index) {
  try {
    const battle = state.battle;
    const actor = BattleSystem.active(battle);
    const source = actor?.hand[index];
    const card = battleCardView(actor, source);
    if (battle?.locked || battle?.noaCharmDiscard || BattleEffects.animating
      || battle?.phase !== 4
      || actor?.side !== "ally" || !BattleSystem.canPlay(actor, source)) return;
    // 【支援】点击即使用并挂起分牌态；双击 / 拖出手牌区的快速通道不适用。
    if (card.supportChoice) return render();
    if (battle.selectedCardIndex !== index || battle.selectedSkillCard) BattleSystem.selectCard(state, index);
    if (card.allyTarget) {
      const rules = window.BattleHealTargetRules;
      const uid = rules?.isSingleHealCard?.(card)
        ? rules.defaultHealTarget(battle, actor) : actor.uid;
      // 全员满血时规则返回 null：牌已置灰，这里不指定目标，出牌自然不结算。
      if (uid) BattleEffects.choose(state, uid);
    }
    if (!card.targetless && !card.allyTarget) return render();
    await playSelectedCard();
  } catch (err) {
    battleActionError("快速出牌失败", err);
  }
}

function cancelBattleSelect() {
  if (state.battle?.locked || BattleEffects.animating) return;
  BattleSystem.cancelSelection(state);
  render();
}

async function playSelectedCard(afterOk = null) {
  try {
    const ok = await BattleEffects.play(state, () => {
      const played = BattleSystem.playSelectedCard(state);
      if (played) render();
      return played;
    });
    if (!ok) return false;
    if (afterOk) await afterOk();
    render();
    persist({ battleOperation: true });
    return true;
  } catch (err) {
    battleActionError("战斗出牌处理失败", err);
    return false;
  }
}

function battleActionError(label, err) {
  console.error(`${label}:`, err?.message || err, err?.stack || "");
  const battle = state.battle;
  if (battle) {
    const blocking = window.AppRuntimeErrors?.hasBlockingBattlePrompt
      ? window.AppRuntimeErrors.hasBlockingBattlePrompt(battle)
      : !!battle.locked;
    if (!blocking) {
      battle.locked = false;
      try {
        BattleSystem.cancelSelection(state);
      } catch (cleanupErr) {
        console.warn("battle selection cleanup failed:", cleanupErr.message, cleanupErr.stack);
      }
    }
  }
  try {
    BattleEffects.recover?.(state);
  } catch (cleanupErr) {
    console.warn("battle effect cleanup failed:", cleanupErr.message, cleanupErr.stack);
  }
  const reason = err?.message && !/^Script error/i.test(err.message) ? `：${err.message}` : "";
  const message = `${label}${reason}。已恢复操作状态，请重试。`;
  if (window.BattleLog?.add) window.BattleLog.add(state, message);
  else state.log?.unshift?.(message);
  window.dzmm?.toast?.error?.(message);
  render();
}
