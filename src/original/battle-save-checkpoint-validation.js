window.BattleSaveCheckpointValidation = (() => {
  const blockingKeys = [
    "selectedCardIndex", "selectedCostCardIndex", "selectedSkillCard",
    "selectedBagIndexes", "pendingTargetUid", "pendingTargetUids",
    "comboPartnerUid", "discardPick", "noaCharmDiscard", "handReveal", "chelseaPhantomHand", "chelseaPhantomChoice",
    "fateEyePrompt", "mannyArmoryPicker", "guyAxePicker",
    "wendyTutorPicker", "ailengDrillPicker", "catherineStealPicker", "cadicisResponsibility",
    "mieryulaBloodthirstPicker", "romanRagePicker",
    "cadicisResponsibilityResume", "manualDodge", "manualDodgeResume",
    "manualCounter", "counterTrigger", "counterTriggerQueue",
    "recklessPrompt", "risaEyePrompt", "landmineRpsPrompt", "thunderHammer",
    "greenGatlingResume", "crazySlaughterResume", "ghoulSwarmResume", "hundredEyesResume", "demonInvasionResume", "groupHealResume",
    "comboAttackResume", "dimensionTransfer", "newMoonShare", "gerdaComfort",
    "millerShare", "kaiichiShare", "kaiichiShareQueue", "supportHandoff", "reactionQueue",
    "cardResumeQueue", "awaitingExtractUid", "awaitingMimicUid",
    "awaitingSpeedAssaultUid", "awaitingQueenDecreeUid", "queenDecree",
    "awaitingBloodWallUid", "bloodWallPromptedUid", "bloodWallActivatedUid",
    "awaitingFusedGirlSwoopUid", "fusedGirlSwoopPromptedUid", "fusedGirlSwoopActivatedUid",
    "queenDecreeSkipUid", "queenDecreeExtraUid",
    "prepareUnitUid", "endPhaseUnitUid",
    "pendingVictory", "pendingDefeat", "victoryScreen",
    "chiyoChain",
    "noaUltimateChain",
  ];
  const record = value => !!value && typeof value === "object"
    && !Array.isArray(value);

  function activeUnit(battle) {
    return battle?.allies?.concat(battle.enemies || [])
      .find(unit => unit?.uid === battle.activeUid);
  }

  function validUnits(units, side) {
    return Array.isArray(units) && units.length > 0 && units.length <= 8
      && units.every(unit => record(unit) && unit.side === side
        && typeof unit.uid === "string" && unit.uid.length > 0
        && Number.isFinite(unit.hp) && Array.isArray(unit.hand));
  }

  function validOrder(battle) {
    if (!Array.isArray(battle.roundOrder)
      || !Number.isSafeInteger(battle.roundIndex)
      || battle.roundIndex < 0 || battle.roundIndex > battle.roundOrder.length) {
      return false;
    }
    const units = battle.allies.concat(battle.enemies);
    const known = new Set(units.map(unit => unit.uid));
    if (known.size !== units.length) return false;
    // 389：插入式额外回合（【斯安威斯坦】/ 1124 号镰刀）会把同一 uid 连续
    // 插进 roundOrder，属于合法设计；旧判据一律要求无重复，导致夏娃发动
    // 额外回合后的整轮内 stable() 恒 false，战斗存档检查点被全部拒绝。
    // 放宽为「同一 uid 的所有出现必须连续成一段」：交错重复、未知 uid、
    // 数组膨胀仍判非法，不会让被污染的 order 骗过检查点。
    const spans = new Map();
    for (let i = 0; i < battle.roundOrder.length; i += 1) {
      const uid = battle.roundOrder[i];
      if (!known.has(uid)) return false;
      const span = spans.get(uid);
      if (!span) spans.set(uid, { last: i, count: 1 });
      else {
        if (i !== span.last + 1) return false;
        span.last = i;
        span.count += 1;
      }
    }
    return battle.roundOrder.length <= units.length + 8
      && battle.roundOrder.includes(battle.activeUid);
  }

  function hasPendingCards(battle) {
    return battle.allies.concat(battle.enemies)
      .some(unit => (unit.hand || []).some(card => card?._pendingDraw));
  }

  function hasBlockingValue(value) {
    if (Array.isArray(value)) return value.length > 0;
    return value != null && value !== false;
  }

  function stable(state) {
    const battle = state?.battle;
    const active = battle && activeUnit(battle);
    return state?.view === "battle"
      && !!battle && !battle.test && battle.phase === 4
      && Number.isSafeInteger(battle.turn) && battle.turn >= 0
      && active?.side === "ally" && active.hp > 0
      && !battle.locked && !battle.defeat && !battle.testComplete
      && !battle.thinkingUid && !battle.kaiichiShareScheduled
      && validUnits(battle.allies, "ally") && validUnits(battle.enemies, "enemy")
      && validOrder(battle)
      && Array.isArray(battle.played) && Array.isArray(battle.shownPlayed)
      && Array.isArray(battle.animQueue) && battle.animQueue.length === 0
      && !blockingKeys.some(key => hasBlockingValue(battle[key]))
      && !hasPendingCards(battle);
  }

  function validPile(pile) {
    return record(pile)
      && ["deck", "discard", "consumed"].every(key => Array.isArray(pile[key]))
      && (pile.shuffleCount == null
        || Number.isSafeInteger(pile.shuffleCount) && pile.shuffleCount >= 0);
  }

  function sidePile(units) {
    const pile = units[0]?.pileStats;
    return validPile(pile) && units.every(unit => validPile(unit.pileStats))
      ? pile : null;
  }

  return { record, sidePile, stable, validPile, validUnits };
})();
