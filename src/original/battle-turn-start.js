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
  // 无谋冲拳按牌面是「打出」，属响应牌；麻痹（noResponse）禁止使用或打出响应牌，
  // 故此处一并封堵，否则麻痹角色仍能在准备阶段打出它造成伤害。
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

  function continueStartPhase(state, unit) {
    const battle = state.battle;
    if (!battle || battle.locked) return;
    // 同一回合同一单位重复进入准备流程（手动响应续跑 / 新月分享 / 无谋冲拳恢复）
    // 时，只跳过「一次性」动作：重置 skipPlayPhase、摸牌、狂暴判定。
    // 不能直接 return —— 中断恢复路径仍需靠本函数推进 phase 并继续走到出牌阶段。
    // 尤其【淫气改造】狂暴设的 skipPlayPhase 不能被第二次进入抹掉。
    const startToken = `${battle.turn}:${unit.uid}`;
    const repeated = battle._startPhaseToken === startToken;
    battle._startPhaseToken = startToken;
    battle.awaitingExtractUid = null;
    battle.awaitingMimicUid = null;
    battle.awaitingSpeedAssaultUid = null;
    battle.phase = 2;
    if (!repeated) {
      // 326：「梦」红判的「跳过出牌阶段」效果已按用户要求取消，准备阶段
      // 不再写 skipPlayPhase，这里恢复无条件清 false。眩晕/麻痹/混乱是稍后
      // resolveJudgement 才设置的，【淫气改造】狂暴在 phase 4 设置，都不受
      // 影响；repeated（同回合重入）分支仍不清，避免抹掉狂暴的跳过。
      unit.skipPlayPhase = false;
      unit.noResponse = false;
      delete unit.skipPlayReason;
      // 兼容 314~325 旧存档里残留的一次性回合戳。
      delete unit.pakikiDreamSkipTurn;
    }
    if (unit.usedSpeedAssaultPrepare) {
      record(state, `${unit.name} 跳过判定阶段和摸牌阶段。`);
      return;
    }
    if (!repeated) resolveJudgement(unit, state);
    battle.phase = 3;
    if (unit.skipDrawPhase) record(state, `${unit.name} 因封魔跳过摸牌阶段。`);
    else if (!repeated) draw(unit, turnDrawCount(unit), battle);
    window.CatherineSkills?.syncMagic?.(state, unit);
    // 【淫气改造】只在出牌阶段（phase 4）生效，摸牌阶段不补牌/不弃牌；
    // 出牌阶段开始时由 battle-turn-input.js 统一调用 balanceHand。
    if (!repeated) window.NoaSideEffectSkills?.beginPlayPhase?.(state, unit);
  }

  const finishTurn = (...args) => getFinishTurn()(...args);
  const preparePrompts = window.BattlePreparePrompts({
    active, waitEffects, continueStartPhase, shouldPromptReckless,
    shouldPromptSpeedAssault, shouldPromptMimic, shouldPromptExtract,
    record, allUnits, tempAttack, combat, finishTurn, advanceToInput,
  });
  const skipExtract = preparePrompts.skipExtract;
  const resolveReckless = preparePrompts.resolveReckless;
  const resolveJudgement = (...args) => preparePrompts.resolveJudgement(...args);
  const queueRecklessPrompt = (...args) =>
    preparePrompts.queueRecklessPrompt(...args);
  const autoReckless = (...args) => preparePrompts.autoReckless(...args);

  function triggerReckless(unit, card, battle) {
    return preparePrompts.triggerReckless(window.state, unit, card, battle);
  }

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
    // 【快速复生】先于不死食尸鬼结算：复活后清掉待复活标记，
    // 后者看到 pendingRevival=false 便不会抢先执行丽莎的复活逻辑。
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
      // 跳过后消耗该单位自己的标记，保证「跳过其回合」真的发生一次。
      window.MieryulaTimeStop?.consume?.(state, unit);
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
    continueStartPhase(state, unit);
    return unit;
  }

  return {
    beginTurn, continuePreparedTurn, resolveReckless, skipExtract, triggerReckless,
  };
};
