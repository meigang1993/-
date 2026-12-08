window.BattleManualContinuationResume = deps => {
  const {
    allUnits, combat, waitEffects, actionGuard, hitResume, record,
  } = deps;
  async function resumeInterruptedActions(state, onStep, inherited) {
    const current = actionGuard(state, inherited);
    let guard = 0;
    while (current() && state.battle && !state.battle.locked
      && guard++ < 160) {
      const battle = state.battle;
      // 400 复查七【百眼魅魔】：解锁后先补跑被弹窗吞掉的剩余虚拟杀，
      // 再处理交牌队列；顺序反了会让交牌提示重新置锁、续算链永远轮不到。
      if (battle.hundredEyesResume) {
        window.RuinsWithererSkills?.resumeHundredEyes?.(state);
        onStep?.();
        await waitEffects();
        if (!current() || !state.battle || state.battle.locked) return false;
        continue;
      }
      if (battle.reactionQueue?.length
        || battle.kaiichiShareQueue?.length) {
        window.BattleReactionQueue?.flush?.(state, combat.damage);
        onStep?.();
        await waitEffects();
        if (!current() || !state.battle || state.battle.locked) return false;
        continue;
      }
      if (battle.manualDodgeResume) {
        await hitResume.resolveManualResume(state, onStep, current);
        continue;
      }
      if (battle.demonInvasionResume) {
        await hitResume.resumeDemonInvasion(state, onStep, current);
        continue;
      }
      if (battle.groupHealResume) {
        combat.resumeGroupHeal?.(state);
        onStep?.();
        await waitEffects();
        if (!current() || !state.battle || state.battle.locked) return false;
        continue;
      }
      const cardTail = battle.cardResumeQueue?.[0];
      if (cardTail && !(cardTail.waitingGreen
        && battle.greenGatlingResume)) {
        combat.resumeCardTail?.(state);
        onStep?.();
        await waitEffects();
        if (!current() || !state.battle || state.battle.locked) return false;
        continue;
      }
      // 【克罗研究记录】的额外结算若被弹窗挂起（典型：【半魅魔血】交牌窗），
      // 交牌解决后必须补跑，否则这张战术牌的第二次结算被整段吞掉。
      // 放在 cardTail 之后：先把这张牌自身被打断的剩余部分跑完，再跑额外结算。
      if (battle.krowRepeatResume) {
        combat.resumeKrowRepeat?.(state);
        onStep?.();
        await waitEffects();
        if (!current() || !state.battle || state.battle.locked) return false;
        continue;
      }
      window.BakarSkills?.completeInvasion?.(state);
      if (battle.comboAttackResume) {
        await resumeComboAttack(state, onStep, current);
        continue;
      }
      if (battle.greenGatlingResume) {
        await resumeGreenGatling(state, onStep, current);
        continue;
      }
      if (battle.crazySlaughterResume) {
        await resumeCrazySlaughter(state, onStep, current);
        continue;
      }
      // 385【群尸齐攻】：受击方弹窗挂起时剩余队友的虚拟杀补跑。
      if (battle.ghoulSwarmResume) {
        window.TenriGhoulSkills?.resumeGhoulSwarm?.(state);
        onStep?.();
        await waitEffects();
        if (!current() || !state.battle || state.battle.locked) return false;
        continue;
      }
      if (cardTail) continue;
      return true;
    }
    return false;
  }
  async function resumeComboAttack(state, onStep, inherited) {
    const current = actionGuard(state, inherited);
    if (!current() || !state.battle?.comboAttackResume
      || state.battle.locked) return;
    combat.resumeComboAttack(state);
    onStep?.();
    await waitEffects();
  }
  async function resumeGreenGatling(state, onStep, inherited) {
    const current = actionGuard(state, inherited);
    if (!current()) return;
    const pending = state.battle?.greenGatlingResume;
    if (!pending) return;
    state.battle.greenGatlingResume = null;
    const actor = allUnits(state.battle)
      .find(unit => unit.uid === pending.actorUid);
    const target = allUnits(state.battle)
      .find(unit => unit.uid === pending.targetUid);
    if (actor && target) {
      combat.resumeGreenGatling(state, actor, target, pending.card);
    }
    onStep?.();
    await waitEffects();
  }
  async function resumeCrazySlaughter(state, onStep, inherited) {
    const current = actionGuard(state, inherited);
    if (!current()) return;
    if (!state.battle?.crazySlaughterResume || state.battle.locked) return;
    window.BertisGerlotSkills?.resumeCrazySlaughter?.(state);
    onStep?.();
    await waitEffects();
  }
  return {
    resumeInterruptedActions, resumeComboAttack, resumeGreenGatling,
    resumeCrazySlaughter,
  };
};
