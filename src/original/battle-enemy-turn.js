window.BattleEnemyTurn = ({ wait, autoEnemy }) => {
  const thinkingTasks = new WeakMap();
  const actingBattles = new WeakSet();
  let thinkingSequence = 0;

  async function runEnemyPlayPhase(
    state, unit, onStep, think = false, actionCurrent = null,
  ) {
    const turnBattle = state.battle;
    const runtimeCurrent = actionCurrent
      || window.AppRuntimeErrors?.guard?.(state) || (() => true);
    const current = () => runtimeCurrent()
      && (!window.state || window.state === state);
    const ownsTurn = () => current() && state.battle === turnBattle
      && state.battle?.activeUid === unit.uid;
    const interrupted = () => window.BattleReactionQueue?.pending?.(state.battle)
      ?? !!(state.battle?.kaiichiShare || state.battle?.kaiichiShareQueue?.length
        || state.battle?.supportHandoff);
    const canAct = () => unit.hp > 0 || window.SakuraRisaSkills?.pendingRevival?.(unit);
    if (!ownsTurn() || interrupted() || actingBattles.has(turnBattle)) return false;
    const task = ++thinkingSequence;
    thinkingTasks.set(turnBattle, task);
    const ownsTask = () => thinkingTasks.get(turnBattle) === task;
    const releaseTask = () => {
      if (!ownsTask()) return false;
      thinkingTasks.delete(turnBattle);
      return true;
    };
    const clearThinking = () => {
      if (!ownsTask() || turnBattle?.thinkingUid !== unit.uid) return false;
      turnBattle.thinkingUid = null;
      if (current() && state.battle === turnBattle && onStep) onStep();
      return true;
    };
    if (think) {
      turnBattle.thinkingUid = unit.uid;
      if (onStep) onStep();
      await wait(2000);
      if (!ownsTask() || !ownsTurn() || state.battle.locked || interrupted() || !canAct()) {
        clearThinking();
        releaseTask();
        return false;
      }
    }
    if (!ownsTask()) return false;
    if (!clearThinking() && onStep) onStep();
    actingBattles.add(turnBattle);
    // 717【敌方出牌阶段判定挂起】：借刀杀人等战术牌在 enemyPlay 动画 commit 内
    // 令伙伴出【杀】、前置判定触发命运邪眼时，autoEnemy 会卡在 await waitEffects()
    // （b.locked 让动画链 drain 停住），最外层 advanceToInput 的同步 locked 检查
    // 点与 709/710 三闭包都看不到这次挂起；714 只补跑攻击/收尾，改判与不发动
    // 后没人恢复敌方出牌阶段 → 界面卡死。这里在出牌阶段开始就预置捕获闭包，
    // 由拦截层 shouldAsk 在挂起瞬间转存为续跑闭包，flushPhaseResume 收口后驱动。
    turnBattle._fateEyeEnemyPlayCapture = async () => {
      if (!current() || state.battle !== turnBattle || state.battle.locked) return;
      const ok = await runEnemyPlayPhase(state, unit, onStep, true, current);
      if (!ok || !current()) return;
      await window.BattleSystem?.endPlay?.(state, onStep);
    };
    try {
      await autoEnemy(state, unit, onStep, current);
      // A lethal reaction ends this play phase, but the dead enemy still needs turn cleanup.
      return !!(ownsTurn() && !state.battle.locked && !interrupted());
    } finally {
      actingBattles.delete(turnBattle);
      releaseTask();
      // 未发生命运邪眼挂起时撤掉捕获闭包；挂起时它已转存为
      // _fateEyeEnemyPlayResume，由 flushPhaseResume 消费并清理。
      if (turnBattle && turnBattle._fateEyeEnemyPlayCapture
        && !turnBattle._fateEyeEnemyPlayResume)
        delete turnBattle._fateEyeEnemyPlayCapture;
    }
  }
  return { runEnemyPlayPhase };
};
