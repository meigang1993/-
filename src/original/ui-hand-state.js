window.GameUIHandState = (() => {
  function create(state, U) {
    const battle = state.battle;
    const showKaiichiShare = !!battle.kaiichiShare
      && (window.HoshinoSkills?.shareVisible?.(battle) ?? true);
    const showDimensionTransfer = !!battle.dimensionTransfer
      && (window.MannySkills?.dimensionTransferVisible?.(battle) ?? true);
    const showCadicisResponsibility = !!battle.cadicisResponsibility
      && (window.WendyCadicisSkills?.responsibilityVisible?.(battle) ?? true);
    const borrowChoice = ["borrowSlashChoice", "borrowGainChoice"]
      .includes(battle.handReveal?.mode);
    const transferUid = (borrowChoice ? battle.handReveal.targetUid : null)
      || (showDimensionTransfer ? battle.dimensionTransfer.mannyUid : null)
      || (showKaiichiShare ? battle.kaiichiShare.unitUid : null)
      || (showCadicisResponsibility
        ? battle.cadicisResponsibility.cadicisUid : null)
      || battle.newMoonShare?.unitUid
      || battle.millerShare?.unitUid
      || battle.supportHandoff?.unitUid
      || battle.ailengDrillPicker?.actorUid
      || battle.catherineStealPicker?.actorUid
      || battle.wendyTutorPicker?.uid
      || battle.mieryulaBloodthirstPicker?.uid
      // 700【命运邪眼】挂起：底部手牌区切到埃米尔本人，玩家直接点她的已有手牌。
      || battle.fateEyePrompt?.emilUid;
    const actor = transferUid
      ? battle.allies.find(unit => unit.uid === transferUid)
      : BattleSystem.active(battle);
    if (!actor || actor.side !== "ally") return { battle, actor: null };

    const modes = {
      dimensionTransfer: showDimensionTransfer
        && battle.dimensionTransfer?.mannyUid === actor.uid,
      share: battle.newMoonShare?.unitUid === actor.uid,
      kaiichiShare: showKaiichiShare && battle.kaiichiShare?.unitUid === actor.uid,
      cadicisShare: showCadicisResponsibility
        && battle.cadicisResponsibility?.cadicisUid === actor.uid,
      millerShare: battle.millerShare?.unitUid === actor.uid,
      supportHandoff: battle.supportHandoff?.unitUid === actor.uid,
      ailengDrill: battle.ailengDrillPicker?.actorUid === actor.uid,
      catherineSteal: battle.catherineStealPicker?.actorUid === actor.uid,
      wendyTutor: !!battle.wendyTutorPicker?.cardName
        && battle.wendyTutorPicker?.uid === actor.uid,
      mieryulaBloodthirst: !!battle.mieryulaBloodthirstPicker?.cardName
        && battle.mieryulaBloodthirstPicker?.uid === actor.uid,
      romanRage: battle.romanRagePicker?.uid === actor.uid,
      borrowChoice,
      gerdaComfort: battle.gerdaComfort?.unitUid === actor.uid,
      hammer: battle.thunderHammer?.actorUid === actor.uid,
      karunaBubble: battle.karunaBubble?.actorUid === actor.uid,
      extractStart: battle.phase === 1 && battle.awaitingExtractUid === actor.uid,
      mimicStart: battle.phase === 1 && battle.awaitingMimicUid === actor.uid,
      queenDecreeStart: battle.phase === 1
        && battle.awaitingQueenDecreeUid === actor.uid,
      speedStart: [1, 6].includes(battle.phase)
        && battle.awaitingSpeedAssaultUid === actor.uid,
      bloodWallStart: battle.phase === 1
        && battle.awaitingBloodWallUid === actor.uid,
      fusedGirlSwoop: battle.phase === 1
        && battle.awaitingFusedGirlSwoopUid === actor.uid,
      fateEye: battle.fateEyePrompt?.emilUid === actor.uid,
    };
    // 402 收尾：血之狂暴弹窗挂起期间，把手牌区里「将被弃置的非【杀】牌」
    // 标出来给玩家预览代价（不改动任何选牌态，也不影响发动后从手牌区移除）。
    const rageDiscardSet = modes.romanRage
      ? new Set((actor.hand || []).map((card, idx) => [card, idx])
        .filter(([card]) => card && !card._pendingDraw
          && !window.CardUtils?.isKillCard?.(card))
        .map(([, idx]) => idx))
      : new Set();
    modes.transferLocked = modes.dimensionTransfer || modes.kaiichiShare
      || modes.cadicisShare || modes.borrowChoice || modes.fateEye
      || modes.ailengDrill || modes.catherineSteal || modes.wendyTutor || modes.mieryulaBloodthirst;
    // 【淫气改造】溢出弃牌：出牌阶段内复用弃牌阶段同一套手牌区选牌 + 确认弃置，
    // 不弹专用选牌窗。挂起期间出牌按钮禁用，选够后点确认才回到出牌。
    const charmDiscard = battle.noaCharmDiscard?.unitUid === actor.uid;
    modes.charmDiscard = charmDiscard;
    modes.discard = (battle.phase === 5 || charmDiscard)
      && !modes.share && !modes.cadicisShare || modes.hammer;
    modes.playable = battle.phase === 4 || modes.extractStart || modes.mimicStart
      || modes.queenDecreeStart || modes.speedStart || modes.fusedGirlSwoop
      || modes.dimensionTransfer || modes.share || modes.kaiichiShare
      || modes.cadicisShare || modes.millerShare || modes.borrowChoice
      || modes.supportHandoff || modes.fateEye;

    const canDiscardInPhase = card => !card._pendingDraw
      && (window.GuestCharacterSkills?.countsForLimit?.(actor, card) ?? true)
      && (window.UnderwaterTrainSkills?.canDiscard?.(actor, card) ?? true);
    const picks = selectionSets(battle, actor, modes, canDiscardInPhase);
    const visible = U.handCount(actor);
    const limit = U.handLimit(actor);
    const needDiscard = charmDiscard ? battle.noaCharmDiscard.need : Math.min(
      Math.max(0, visible - limit),
      actor.hand.filter(canDiscardInPhase).length
    );
    const rawPickedCard = battle.selectedSkillCard || actor.hand[battle.selectedCardIndex];
    const pickedCard = window.WithererSkills?.displayCard?.(actor, rawPickedCard) || rawPickedCard;
    const handChoice = needsHandChoice(pickedCard);
    const soulNeed = Math.min(2, battle.enemies.filter(unit => unit.hp > 0).length);
    const ready = selectionReady(battle, actor, pickedCard, handChoice, soulNeed);
    const hasDiscardSkill = (actor.skills || []).some(skill => (skill.text || "").includes("弃牌阶段"));
    const canMillerShare = actor.ref === "miller"
      && (actor.skills || []).some(skill => skill.name === "收获分享")
      && battle.allies.some(unit => unit.uid !== actor.uid && unit.hp > 0);
    const discardResult = hasDiscardSkill ? "一次性弃置并结算弃牌技能" : "一次性弃置";
    const discardTip = charmDiscard
      ? `淫气改造：手牌超出上限，选择${needDiscard}张手牌后点确认弃置（与弃牌阶段相同，当前 ${visible}/${limit}）`
      : canMillerShare
        ? `弃牌阶段：选择${needDiscard}张手牌，可用收获分享交给队友，或点确认一次性弃置（当前 ${visible}/${limit}）`
        : `弃牌阶段：选择${needDiscard}张手牌后点确认，${discardResult}（当前 ${visible}/${limit}）`;

    return {
      battle, actor, modes, picks, rageDiscardSet,
      visible, limit, needDiscard, pickedCard, handChoice,
      soulNeed, ready, discardTip, canDiscardInPhase,
      picked: battle.selectedCardIndex != null || battle.selectedSkillCard,
      disabled: (battle.locked && !modes.transferLocked) || modes.discard || !modes.playable ? "disabled" : "",
    };
  }

  function selectionSets(battle, actor, modes, canDiscardInPhase) {
    const rawDiscard = battle.discardPick?.unitUid === actor.uid
      ? battle.discardPick.indexes || []
      : [];
    const discard = rawDiscard.filter(index => canDiscardInPhase(actor.hand[index]));
    const share = modes.share
      ? (battle.newMoonShare.indexes || []).filter(index => actor.hand[index] && !actor.hand[index]._pendingDraw)
      : [];
    const kaiichi = modes.kaiichiShare
      ? (battle.kaiichiShare.indexes || []).filter(index => actor.hand[index] && !actor.hand[index]._pendingDraw)
      : [];
    const miller = modes.millerShare
      ? window.MillerSkills?.selectedIndexes?.(
        actor, battle.millerShare, canDiscardInPhase)
        || (battle.millerShare.indexes || [])
          .filter(index => canDiscardInPhase(actor.hand[index]))
      : [];
    // 【支援】第二步选中的「要交出的那张牌」也高亮，和交牌类模式同口径。
    const supportIdx = battle.supportCardIndex;
    const support = supportIdx != null && actor.hand[supportIdx]
      && !actor.hand[supportIdx]._pendingDraw ? [supportIdx] : [];
    return {
      discard, discardSet: new Set(discard),
      share, shareSet: new Set(share),
      kaiichi, kaiichiSet: new Set(kaiichi),
      miller, millerSet: new Set(miller),
      support, supportSet: new Set(support),
    };
  }

  function needsHandChoice(card) {
    return !!(card?.bloodPact || card?.elranaBag
      || card?.armyOrder || card?.elranaHeal || card?.idolKiss || card?.crazyShooting
      || card?.demonPoker || card?.mariaHonorBlessing || card?.ghoulBreast
      || card?.dargalisCarry || card?.emilTentacleTrap);  // 726 触手陷阱红牌代价：UI 置灰与逻辑层同源
  }

  function selectionReady(battle, actor, card, handChoice, soulNeed) {
    const costReady = battle.selectedCardIndex != null
      && BattleSystem.canSelectHandCost(
        actor, card, actor.hand[battle.selectedCardIndex], battle,
        battle.selectedCardIndex
      );
    if (card?.comboAttack) return battle.pendingTargetUid && battle.comboPartnerUid;
    if (card?.soulChain) return (battle.pendingTargetUids || []).length >= soulNeed;
    if (card?.armyOrder) return window.BakarSkills?.validArmyOrder?.(actor, battle.selectedBagIndexes);
    if (card?.demonPoker || card?.idolKiss) {
      return costReady && battle.pendingTargetUid;
    }
    if (card?.crazyShooting) return costReady;
    if (card?.elranaBag) return true;
    // 687：任意张手牌必须真的选过、并点了一名其他队友，确定键才亮。
    if (card?.dargalisCarry) return (battle.selectedBagIndexes || []).length > 0
      && !!battle.pendingTargetUid;
    if (card?.mariaHonorBlessing) {
      const list = [...new Set(battle?.selectedBagIndexes || [])]
        .filter(index => actor.hand?.[index] && !actor.hand[index]._pendingDraw);
      return list.length > 0 && list.length <= 4
        && new Set(list.map(index => actor.hand[index].suit)).size === list.length;
    }
    if (handChoice) return costReady;
    return card?.targetless || battle.pendingTargetUid
      || card?.allyTarget && !card?.dargalisCarry
        && battle.allies.filter(unit => unit.hp > 0).length === 1;
  }

  return { create };
})();
