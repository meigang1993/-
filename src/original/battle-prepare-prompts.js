window.BattlePreparePrompts = (api) => {
  const {
    active, waitEffects, continueStartPhase, shouldPromptReckless,
    shouldPromptSpeedAssault, shouldPromptMimic, shouldPromptExtract,
    shouldPromptQueenDecree, record, allUnits, tempAttack, combat,
    finishTurn, advanceToInput,
  } = api;
  const actionGuard = state => window.BattleActionGuard?.guard?.(state)
    || window.AppRuntimeErrors?.guard?.(state)
    || (() => !window.state || window.state === state);

  // 准备阶段统一收口：判定 / 摸牌照常跑；本回合被标记跳过出牌时直接
  // finishTurn 进入弃牌 / 结束阶段，否则进正常出牌阶段。
  // 【兽女王之命】的发动与放弃、以及榨取 / 模仿 / 神速的跳过共用这一段，
  // 避免两三条恢复路径各自把 phase 改成 4 绕过 skipPlayPhase。
  async function finishPrepare(state, unit, onStep, current) {
    window.ChelseaDrawPhase?.settle?.(state, unit);  // 687：摸牌阶段决策统一落地后重入回合开始。
    continueStartPhase(state, unit);
    if (onStep) onStep();
    await waitEffects();
    if (!current() || !state.battle || state.battle.locked
      || state.battle.activeUid !== unit.uid) return true;
    if (unit.skipPlayPhase) {
      record(state, `${unit.name} 因${unit.skipPlayReason || "状态牌"}跳过出牌阶段。`);
      const done = finishTurn(state);
      if (onStep) onStep();
      if (!done) return true;
      await advanceToInput(state, onStep, current);
      return true;
    }
    if (!window.NoaCharmSkills?.enterPlayPhase?.(state, unit, undefined, onStep)) return true;
    window.SakuraRisaSkills?.playPhaseStart?.(state, unit);
    window.RomanSkills?.playPhaseStart?.(state, unit);
    // 606【暗影奇袭】X = 出牌阶段开始时黑色牌数（400 四条旁路纪律）。
    window.DemonCastleBestaSkills?.playPhaseStart?.(state, unit);
    window.RuinsEnemySkills?.landmineRps?.playPhaseStart?.(state, unit);
    record(state, `${unit.name} 可以出牌。`);
    if (onStep) onStep();
    return true;
  }

  // 【兽女王之命】响应后不能立刻收口准备阶段：continuePreparedTurn 把
  // 兽女王之命排在神速之袭 / 模仿之音 / 榨取精华之前，玩家一旦响应它，
  // 后面三个技能原本就再没机会被询问（日志只剩「可以出牌」）。
  // 这里按同一顺序补挂剩余提示；跳过它们时走 skipExtract 既有级联，
  // 最终仍回到 finishPrepare，单一技能场景行为完全不变。
  function queueRemainingPrompts(state, unit) {
    const b = state.battle;
    if (shouldPromptSpeedAssault(unit, b)) {
      b.awaitingSpeedAssaultUid = unit.uid;
      record(state, `${unit.name} 可以发动神速之袭。`);
      return true;
    }
    if (shouldPromptMimic(unit)) {
      b.awaitingMimicUid = unit.uid;
      record(state, `${unit.name} 可以发动模仿之音。`);
      return true;
    }
    // 与 continuePreparedTurn 同口径：首战贝丝妲魔偶不弹榨取精华。
    if (shouldPromptExtract(unit, b)
      && !(window.Onboarding?.at?.(state, "battle")
        && unit.ref === "besta_doll")) {
      b.awaitingExtractUid = unit.uid;
      b.extractPrompted = true;
      record(state, `${unit.name} 可以发动榨取精华。`);
      return true;
    }
    if (window.MuzanPrepareHooks?.queue?.(state, unit, b)) return true;
    if (window.FusedGirlPrepareHooks?.queue?.(state, unit, b)) return true;
    return false;
  }

  async function continueAfterQueenDecree(state, unit, onStep, current) {
    if (queueRemainingPrompts(state, unit)) {
      if (onStep) onStep();
      return true;
    }
    return finishPrepare(state, unit, onStep, current);
  }

  async function skipExtract(state, onStep) {
    const current = actionGuard(state), b = state.battle, unit = active(b);
    if (!b || b.locked || b.phase !== 1
      || (b.awaitingExtractUid !== unit?.uid
        && b.awaitingMimicUid !== unit?.uid
        && b.awaitingSpeedAssaultUid !== unit?.uid
        && b.awaitingQueenDecreeUid !== unit?.uid
        && b.awaitingBloodWallUid !== unit?.uid
        && b.awaitingFusedGirlSwoopUid !== unit?.uid)) return;
    // 450 血墙：发动 / 跳过统一由独立接线模块收口（防本文件超行数）。
    if (await window.MuzanPrepareHooks?.settle?.(state, unit, b, finishPrepare, onStep, current)) return;
    if (await window.FusedGirlPrepareHooks?.settle?.(state, unit, b, finishPrepare, onStep, current)) return;
    const queenDecree = b.awaitingQueenDecreeUid === unit?.uid;
    b.awaitingQueenDecreeUid = null;
    if (queenDecree) {
      // 非锁定技「跳过」= 放弃发动：不登记额外回合，但仍要依次询问
      // 同一准备阶段里排在它后面的其它非锁定技。
      record(state, `${unit.name} 放弃发动兽女王之命。`);
      return continueAfterQueenDecree(state, unit, onStep, current);
    }
    if (b.awaitingSpeedAssaultUid === unit.uid && shouldPromptMimic(unit)) {
      b.awaitingSpeedAssaultUid = null;
      b.awaitingMimicUid = unit.uid;
      record(state, `${unit.name} 可以发动模仿之音。`);
      if (onStep) onStep();
      return;
    }
    if ((b.awaitingSpeedAssaultUid === unit.uid || b.awaitingMimicUid === unit.uid)
      && shouldPromptExtract(unit, b)) {
      b.awaitingSpeedAssaultUid = null;
      b.awaitingMimicUid = null;
      b.awaitingExtractUid = unit.uid;
      b.extractPrompted = true;
      record(state, `${unit.name} 可以发动榨取精华。`);
      if (onStep) onStep();
      return;
    }
    return finishPrepare(state, unit, onStep, current);
  }

  // 【兽女王之命】确认发动：登记「本回合结束时给目标一个额外回合」并标记
  // 本回合跳过出牌阶段；阶段推进仍走 finishPrepare，判定/摸牌/弃牌/结束照常。
  async function resolveQueenDecree(state, targetUid, onStep) {
    const current = actionGuard(state), b = state.battle, unit = active(b);
    if (!b || b.locked || b.phase !== 1
      || b.awaitingQueenDecreeUid !== unit?.uid) return false;
    const target = targetUid == null ? null : b.allies.find(item =>
      item.uid === targetUid && item.uid !== unit.uid && item.hp > 0);
    if (targetUid != null && !target) return false;
    b.awaitingQueenDecreeUid = null;
    if (!target) {
      record(state, `${unit.name} 放弃发动兽女王之命。`);
      await continueAfterQueenDecree(state, unit, onStep, current);
      return true;
    }
    b.queenDecree = {
      unitUid: unit.uid, targetUid: target.uid, targetName: target.name,
      roundNo: b.roundNo || 1,
    };
    b.queenDecreeSkipUid = unit.uid;
    window.BattleLines?.skill(state, unit, "兽女王之命", target);
    record(state, `${unit.name} 发动兽女王之命，跳过本回合出牌阶段；本回合结束时令${target.name}获得一个额外回合。`);
    // 发动后 skipPlayPhase 已标记；剩余准备阶段技能仍逐个询问，
    // 全部跳过 / 发动后再由 finishPrepare 统一收口到结束阶段。
    await continueAfterQueenDecree(state, unit, onStep, current);
    return true;
  }

  function resolveJudgement(unit, state) { (unit.statuses || []).filter(s => /诅咒|延时|拼花失败/.test(s)).forEach(s => record(state, `${unit.name} 判定${s}。`)); if (window.BattleStatusCards?.judgement) window.BattleStatusCards.judgement(state, unit);
    else window.UnderwaterTrainSkills?.judgement?.(state, unit); }
  function queueRecklessPrompt(state, unit) { state.battle.recklessPrompt = { uid: unit.uid, selectedIndex: 0 }; state.battle.locked = true; record(state, `${unit.name} 可以打出无谋冲拳。`); }
  function autoReckless(state, unit, b) {
    const card = unit.hand.find(c => c.reckless && !c._pendingDraw);
    unit.recklessPromptDone = true;
    if (card) triggerReckless(state, unit, card, b);
  }
  function triggerReckless(state, unit, card, b) {
    if (!b || !card?.reckless || !unit.hand.includes(card)) return false; const targets = (unit.side === "enemy" ? b.allies : b.enemies).filter(u => u.hp > 0); if (!targets.length) return false;
    const visualHandBefore = window.BattleCards.visibleHandCount(unit);
    unit.hand.splice(unit.hand.indexOf(card), 1); window.BattleCards.put(b, unit, card, "discard", { skipAnim: true }); const target = window.GameRandom.sample(targets, state), amount = tempAttack(unit);
    window.BattleCards.queueResponse(b, unit,
      { type: "response", id: window.GameRandom.id("reckless"), uid: unit.uid, side: unit.side, card },
      visualHandBefore);
    window.NonokaLokiSkills?.afterCardResponded?.(state, unit, target, card, window.BattleSystem);
    // 无谋冲拳按牌面是「打出」，属响应牌，打出后触发持有者手牌区的地雷。
    window.BattleStatusCards?.triggerLandmine?.(state, unit);
    if (unit.hp <= 0) { combat.checkEnd(state); return true; }
    record(state, `${unit.name} 打出无谋冲拳，冲向${target.name}。`); combat.damage(state, target, amount, "无谋冲拳", unit, { ...card, type: "skill", ignoreResponse: true }); combat.checkEnd(state); return true;
  }
  async function resolveReckless(state, useCard, index = 0, onStep) {
    const current = actionGuard(state), b = state.battle, p = b?.recklessPrompt, unit = p && allUnits(b).find(u => u.uid === p.uid);
    if (!p || !unit) return false;
    const cards = unit.hand.filter(c => c.reckless && !c._pendingDraw), card = cards[Math.max(0, Math.min(index || 0, cards.length - 1))];
    b.recklessPrompt = null; b.locked = false; unit.recklessPromptDone = true;
    if (useCard && card) triggerReckless(state, unit, card, b); else record(state, `${unit.name} 保留无谋冲拳。`);
    if (onStep) onStep(); await waitEffects(); if (!current() || !state.battle || state.battle.locked || state.battle.activeUid !== unit.uid) return true;
    if (shouldPromptReckless(unit, state.battle)) { queueRecklessPrompt(state, unit); if (onStep) onStep(); return true; }
    if (shouldPromptQueenDecree(unit, state.battle)) { state.battle.awaitingQueenDecreeUid = unit.uid; state.battle.queenDecreePrompted = true; record(state, `${unit.name} 可以发动兽女王之命。`); if (onStep) onStep(); return true; }
    if (shouldPromptSpeedAssault(unit, state.battle)) { state.battle.awaitingSpeedAssaultUid = unit.uid; record(state, `${unit.name} 可以发动神速之袭。`); if (onStep) onStep(); return true; }
    if (shouldPromptMimic(unit)) { state.battle.awaitingMimicUid = unit.uid; record(state, `${unit.name} 可以发动模仿之音。`); if (onStep) onStep(); return true; }
    if (shouldPromptExtract(unit, state.battle)) { state.battle.awaitingExtractUid = unit.uid; state.battle.extractPrompted = true; record(state, `${unit.name} 可以发动榨取精华。`); if (onStep) onStep(); return true; }
    if (window.MuzanPrepareHooks?.queue?.(state, unit, state.battle, onStep)) return true;
    if (window.FusedGirlPrepareHooks?.queue?.(state, unit, state.battle, onStep)) return true;
    await finishPrepare(state, unit, onStep, current);
    return true;
  }
  return { skipExtract, resolveQueenDecree, resolveReckless, triggerReckless, resolveJudgement, queueRecklessPrompt, autoReckless };
};
