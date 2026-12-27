window.BattleTurnStart = ({
  active, allUnits, combat, draw, intentMax, nextAnim, nextRoundUnit,
  tempAttack, turnDrawCount, record, waitEffects, getFinishTurn, advanceToInput,
}) => {
  function relicPrepare(state, unit) {
    window.BattleRelicTurns.prepare(state, unit, combat.useCard, record);
  }
  const prepareSequence = window.BattlePrepareSequence({
    combat, draw, intentMax, nextAnim, record, relicPrepare,
  });
  // 无谋冲拳属响应牌；麻痹（noResponse）禁止打出，准备阶段一并封堵。
  const shouldPromptReckless = (unit, battle) =>
    !unit.noResponse
    && !unit.recklessPromptDone
    && unit.hand.some(card => card.reckless && !card._pendingDraw)
    && (unit.side === "enemy" ? battle.allies : battle.enemies)
      .some(enemy => enemy.hp > 0);
  const shouldPromptSpeedAssault = (unit, battle) =>
    unit.side === "ally"
    && !unit.usedSpeedAssaultPrepare
    && UICommon.skillsOf(unit).some(skill => skill.name === "神速之袭")
    && battle.enemies.some(enemy => enemy.hp > 0);
  const shouldPromptMimic = unit =>
    unit.side === "ally"
    && UICommon.skillsOf(unit).some(skill => skill.name === "模仿之音");
  const shouldPromptExtract = (unit, battle) =>
    unit.side === "ally"
    && UICommon.skillsOf(unit).some(skill => skill.name === "榨取精华")
    && battle.allies.some(ally => ally.gender === "male" && ally.hp > 0);
  // 【兽女王之命】🔵：格尔达 / 另有存活队友 / 未时停 / 本回合未提示过。
  const shouldPromptQueenDecree = (unit, battle) => unit.side === "ally"
    && unit.ref === "gerda" && UICommon.skillsOf(unit).some(s => s.name === "兽女王之命")
    && !window.MieryulaTimeStop?.isSkillDisabled?.(unit) && !battle.queenDecreePrompted
    && battle.allies.some(ally => ally.uid !== unit.uid && ally.hp > 0);

  function continueStartPhase(state, unit) {
    const battle = state.battle;
    if (!battle || battle.locked) return;
    // 同回合重入（响应续跑 / 新月分享 / 无谋冲拳）只跳过一次性动作；
    // 狂暴的 skipPlayPhase 不能被 repeated 分支抹掉。
    const startToken = `${battle.turn}:${unit.uid}`;
    const repeated = battle._startPhaseToken === startToken;
    battle._startPhaseToken = startToken;
    battle.awaitingExtractUid = null;
    battle.awaitingMimicUid = null;
    battle.awaitingSpeedAssaultUid = null;
    battle.awaitingQueenDecreeUid = null;
    window.MuzanPrepareHooks?.reset?.(battle);
    window.FusedGirlPrepareHooks?.reset?.(battle);
    battle.phase = 2;
    const decreeSkip = battle.queenDecreeSkipUid === unit.uid;
    if (!repeated) {
      // 326 起准备阶段不再写 skipPlayPhase；眩晕/狂暴由后续阶段设置，repeated 不清。
      unit.skipPlayPhase = false;
      unit.noResponse = false;
      delete unit.skipPlayReason;
      delete unit.pakikiDreamSkipTurn;  // 314~325 旧档残留
    }
    // 【兽女王之命】重入也必须补回跳过标记，否则恢复链会把回合开成可出牌。
    if (decreeSkip) { unit.skipPlayPhase = true; unit.skipPlayReason = "兽女王之命"; }
    if (unit.usedSpeedAssaultPrepare) {
      record(state, `${unit.name} 跳过判定阶段和摸牌阶段。`);
      return;
    }
    // 620 飞叶快刀：敌方回合开始时判定（同回合重入不重复发动）。
    if (!repeated) { window.DemonCastleMavicaSkills?.onEnemyTurnStart?.(state, unit); resolveJudgement(unit, state); }
    battle.phase = 3; window.NewCharacter677Core?.beginTurn?.(state, unit, repeated);
    if (!repeated && window.ChelseaDrawPhase?.queue?.(state, unit)) return;  // 687 张辽突袭口径：先问发动/跳过，finishDrawPhase 收口。
    if (unit.skipDrawPhase) record(state, `${unit.name} 因封魔跳过摸牌阶段。`);
    else if (!repeated) draw(unit, turnDrawCount(unit), battle);
    window.CatherineSkills?.syncMagic?.(state, unit);
    // 【淫气改造】只在 phase 4 生效；出牌入口由 battle-turn-input.js 统一 balanceHand。
    if (!repeated) window.NoaSideEffectSkills?.beginPlayPhase?.(state, unit);
  }

  const finishTurn = (...args) => getFinishTurn()(...args);
  const preparePrompts = window.BattlePreparePrompts({
    active, waitEffects, continueStartPhase, shouldPromptReckless,
    shouldPromptSpeedAssault, shouldPromptMimic, shouldPromptExtract,
    shouldPromptQueenDecree, record, allUnits, tempAttack, combat,
    finishTurn, advanceToInput,
  });
  const skipExtract = preparePrompts.skipExtract;
  const resolveReckless = preparePrompts.resolveReckless;
  const resolveJudgement = (...args) => preparePrompts.resolveJudgement(...args);
  const queueRecklessPrompt = (...args) =>
    preparePrompts.queueRecklessPrompt(...args);
  const autoReckless = (...args) => preparePrompts.autoReckless(...args);

  const triggerReckless = (unit, card, battle) => preparePrompts.triggerReckless(window.state, unit, card, battle);

  function beginTurn(state) {
    const battle = state.battle;
    if (!battle || battle.locked) return null;
    const unit = nextRoundUnit(battle);
    if (!unit) return null;
    battle.activeUid = unit.uid;
    battle.phase = 1;
    battle.prepareUnitUid = unit.uid;
    battle.prepareStep = 0;
    window.BattleTurnState.resetBeginTurn(unit, battle, intentMax(unit));
    // 【快速复生】先清待复活标记，避免不死食尸鬼抢先结算。
    window.TenriInstituteSkills?.beginTurn?.(state, unit);
    // 时停：回合开始技归属该单位，跳回合判据在其后，故先在此拦掉。
    if (!window.MieryulaTimeStop?.isSkillDisabled?.(unit))
    window.SakuraRisaSkills?.beginTurn?.(state, unit);
    window.MieryulaSkills?.onTurnStart?.(state, unit);
    if (battle.locked || window.BattleCounterTriggers?.pending?.(battle)
      || window.BattleReactionQueue?.pending?.(battle)) return unit;
    if (window.GuardKellySkills?.consumeFaceDown?.(state, unit)) {
      window.BattleTurnState.resetBeginTurn(unit, battle, intentMax(unit));
      unit.faceDownTurnSkipped = true;
      battle.phase = 6;
      window.BattleTurnState.cleanupTurn(battle, unit, true, allUnits(battle));
      return unit;
    }
    if (window.MieryulaTimeStop?.shouldSkipTurn?.(unit)) {
      record(state, `${unit.name} 处于时停状态，跳过其回合。`);
      battle.phase = 6;
      window.BattleTurnState.cleanupTurn(battle, unit, true, allUnits(battle));
      window.MieryulaTimeStop?.consume?.(state, unit);  // 消耗自身时停标记
      return unit;
    }
    window.ElranaAceNanaliSkills?.beforeBeginTurn?.(state, unit);
    if (battle.locked || window.BattleCounterTriggers?.pending?.(battle)
      || window.BattleReactionQueue?.pending?.(battle)) return unit;
    window.BertisGerlotSkills?.refreshArrogance?.(state);
    window.BakarSkills?.beginTurn?.(state, unit);
    if (battle.locked || window.BattleCounterTriggers?.pending?.(battle)
      || window.BattleReactionQueue?.pending?.(battle)) return unit;
    window.HoshinoSkills?.beginTurn?.(state, unit);
    if (battle.locked || window.BattleCounterTriggers?.pending?.(battle)
      || window.BattleReactionQueue?.pending?.(battle)) return unit;
    return continuePreparedTurn(state, unit);
  }

  function continuePreparedTurn(state, unit) {
    const battle = state.battle;
    if (!prepareSequence.resolve(state, unit)) return unit;
    if (unit.hp <= 0) {
      record(state, `${unit.name} 已无法行动。`);
      battle.phase = 6;
      window.BattleTurnState.cleanupTurn(
        battle, active(battle), false, allUnits(battle));
      return unit;
    }
    if (shouldPromptReckless(unit, battle)) {
      if (unit.side === "ally" && state.settings?.manualResponse) {
        queueRecklessPrompt(state, unit);
        return unit;
      }
      autoReckless(state, unit, battle);
      if (!state.battle || state.battle.locked || unit.hp <= 0) return unit;
    }
    if (shouldPromptQueenDecree(unit, battle)) {
      battle.awaitingQueenDecreeUid = unit.uid;
      battle.queenDecreePrompted = true;
      record(state, `${unit.name} 可以发动兽女王之命。`);
      return unit;
    }
    if (shouldPromptSpeedAssault(unit, battle)) {
      battle.awaitingSpeedAssaultUid = unit.uid;
      record(state, `${unit.name} 可以发动神速之袭。`);
      return unit;
    }
    if (shouldPromptMimic(unit)) {
      battle.awaitingMimicUid = unit.uid;
      record(state, `${unit.name} 可以发动模仿之音。`);
      return unit;
    }
    // 新手保护：首战不让贝丝妲魔偶弹出榨取精华，避免打断第一场战斗教学。
    if (shouldPromptExtract(unit, battle)
      && !(window.Onboarding?.at?.(state, "battle") && unit.ref === "besta_doll")) {
      battle.awaitingExtractUid = unit.uid;
      battle.extractPrompted = true;
      record(state, `${unit.name} 可以发动榨取精华。`);
      return unit;
    }
    // 450 血墙排在准备阶段提示链最后：跳过即收口，不影响前序技能询问。
    if (window.MuzanPrepareHooks?.queue?.(state, unit, battle)) return unit;
    // 453 复查：真实准备阶段主入口此前漏挂飞袭，提示永不弹出（实机只调 queue 绕过了它）。
    if (window.FusedGirlPrepareHooks?.queue?.(state, unit, battle)) return unit;
    continueStartPhase(state, unit);
    return unit;
  }

  return { beginTurn, continuePreparedTurn, resolveReckless, skipExtract, finishDrawPhase: preparePrompts.finishPrepare, resolveQueenDecree: preparePrompts.resolveQueenDecree, triggerReckless };
};
