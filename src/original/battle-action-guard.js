window.BattleActionGuard = (() => {
  let running = false;
  let queued = 0;
  let generation = 0;
  let queueGeneration = 0;
  const lockedControls = new Set();
  let idleWaiters = [];
  let runningWaiters = [];
  let queueTail = Promise.resolve();
  function releaseIdleWaiters() {
    if (running || queued) return;
    const waiters = idleWaiters;
    idleWaiters = [];
    waiters.forEach(resolve => resolve());
  }
  function releaseRunningWaiters() {
    const waiters = runningWaiters;
    runningWaiters = [];
    waiters.forEach(resolve => resolve());
  }
  function unlockControl(control, lockGeneration) {
    if (!control || control.dataset.battleLockGeneration !== String(lockGeneration)) return;
    lockedControls.delete(control);
    if (!control.isConnected || control.dataset.locked !== "1") return;
    delete control.dataset.locked;
    delete control.dataset.battleLockGeneration;
    control.style.pointerEvents = "";
    if (control.tagName === "BUTTON") {
      control.disabled = false;
      delete control.dataset.busyText;
    }
  }

  function guard(expectedState = window.state, expectedBattle = expectedState?.battle) {
    const runGeneration = generation;
    return () => runGeneration === generation
      && (expectedState === null || window.state === expectedState)
      && (expectedBattle === null || expectedState?.battle === expectedBattle);
  }

  async function run(label, task, options = {}) {
    const control = options.control || null;
    const runGeneration = generation;
    const actionState = options.state || window.state;
    const actionBattle = options.captureBattle === false ? null : actionState?.battle;
    const isCurrent = () => runGeneration === generation
      && window.state === actionState
      && (options.captureBattle === false || actionState?.battle === actionBattle
        || options.allowBattleExit === true && !actionState?.battle)
      && (!options.isCurrent || options.isCurrent());
    if (running) return false;
    if (control && !lockControl(control, options.busyText)) return false;
    if (control) { control.dataset.battleLockGeneration = String(runGeneration); lockedControls.add(control); }
    running = true;
    try {
      return await task({ state: actionState, battle: actionBattle, isCurrent });
    } catch (err) {
      try { if (runGeneration === generation) battleActionError(label, err); }
      catch (recoveryErr) { console.error("battle action recovery failed:", recoveryErr.message, recoveryErr.stack); }
      return false;
    } finally {
      if (runGeneration === generation) {
        running = false;
        releaseRunningWaiters();
        releaseIdleWaiters();
      }
      unlockControl(control, runGeneration);
    }
  }

  function whenIdle() {
    return running || queued
      ? new Promise(resolve => idleWaiters.push(resolve))
      : Promise.resolve();
  }

  // 738：与 skipBattleEffectsIdle 同口径的动画链空闲等待。挂起态锁界面时
  // 动画队列可能卡住无人 drain（队列非空但既不 animating 也不 draining），
  // BattleEffects.whenIdle() 永不 resolve；收口任务内部的等待会让 running
  // 一直不释放，后续所有点击被互斥吞掉。正常动画播放时 animating/draining
  // 为真，照常等播完，不改变任何时序语义。
  async function whenIdleSafe() {
    const BE = window.BattleEffects, battle = window.state?.battle;
    if (!BE?.whenIdle) return;
    if (battle?.animQueue?.length && !BE.animating && !BE.draining) return;
    await BE.whenIdle();
  }

  function runWhenIdle(label, task, options = {}) {
    const control = options.control || null;
    const queuedGeneration = queueGeneration;
    queued += 1;
    const execute = async () => {
      if (running) await new Promise(resolve => runningWaiters.push(resolve));
      if (queuedGeneration !== queueGeneration
        || (options.isCurrent && !options.isCurrent())) {
        if (queuedGeneration === queueGeneration) queued = Math.max(0, queued - 1);
        releaseIdleWaiters();
        return false;
      }
      // 728：挂起态锁界面时动画链 drain 被 locked 阻断，whenIdle 永不 resolve。
      // 这类点目标处理允许跳过动画链空闲等待，但仍保留 running 互斥、
      // 换局 generation 与 isCurrent 守卫（见 battle-action-target-bindings.js）。
      if (!options.skipBattleEffectsIdle) await window.BattleEffects?.whenIdle?.();
      if (queuedGeneration !== queueGeneration
        || (options.isCurrent && !options.isCurrent())) {
        if (queuedGeneration === queueGeneration) queued = Math.max(0, queued - 1);
        releaseIdleWaiters();
        return false;
      }
      queued = Math.max(0, queued - 1);
      return run(label, task, {
        ...options,
        control: control?.isConnected ? control : null,
      });
    };
    const scheduled = queueTail.then(execute, execute);
    queueTail = scheduled.then(() => undefined, () => undefined);
    return scheduled;
  }

  function discardQueued() {
    queueGeneration += 1;
    queued = 0;
    queueTail = Promise.resolve();
    releaseIdleWaiters();
  }

  function reset() {
    const resetGeneration = generation;
    generation += 1;
    running = false;
    discardQueued();
    const controls = [...lockedControls];
    lockedControls.clear();
    controls.forEach(control => {
      try { unlockControl(control, resetGeneration); }
      catch (err) {
        console.warn("battle action control unlock failed:", err.message, err.stack);
      }
    });
    releaseRunningWaiters();
    releaseIdleWaiters();
  }

  return { discardQueued, guard, run, runWhenIdle, reset, whenIdle, whenIdleSafe };
})();
