window.BattleEffectEventRunner = handlers => {
  const { wait } = window.BattleEffectUtils;
  const FLOAT_DAMAGE_WAIT_MS = 150;
  const FLOAT_FAST_WAIT_MS = 80;
  const FLOAT_SETTLE_MS = 16;

  function fatalHit(state, event) {
    if (event?.kind !== "damage") return false;
    const unit = state.battle?.allies?.concat(state.battle?.enemies || [])
      .find(item => item.uid === event.uid);
    return (event.visualHp ?? unit?.hp ?? 1) <= 0
      && !window.SakuraRisaSkills?.pendingRevival?.(unit);
  }

  function queueFollowingHitEffects(state, event) {
    let delay = window.BattleDamageFX?.sequenceDuration?.(event)
      || FLOAT_DAMAGE_WAIT_MS;
    let lastHitFxId = event.hitFxId;
    for (const next of state.battle?.animQueue || []) {
      if (next.type === "slashText") continue;
      if (next.type !== "float") break;
      const nextHit = /^(damage|armor|armor-break|defense|defense-break)$/
        .test(next.kind || "") && BattleFX.hasDamageEffect(next);
      if (!nextHit || next.hitFxId === lastHitFxId) continue;
      next.damageFxPrequeued = true;
      BattleFX.queueSlashHit(state, next, delay);
      delay += window.BattleDamageFX?.sequenceDuration?.(next)
        || FLOAT_DAMAGE_WAIT_MS;
      lastHitFxId = next.hitFxId;
    }
  }

  async function floatEvent(state, event, renderStep, active) {
    if (event.delay) {
      await wait(event.delay);
      if (!active()) return;
    }
    const hit = /^(damage|armor|armor-break|defense|defense-break)$/
      .test(event.kind || "") && BattleFX.hasDamageEffect(event);
    const deathHit = hit && fatalHit(state, event);
    let fatal = false;
    if (hit) {
      BattleFX.slashHit(state, event);
      if (!event.damageFxPrequeued) queueFollowingHitEffects(state, event);
      await wait(window.BattleDamageFX?.leadTime?.(event) || 70);
      if (!active()) return;
      if (!deathHit) fatal = handlers.applyVisual(state, event, renderStep);
    }
    BattleFX.popFloats(state, event.id, true);
    const settle = hit
      ? Math.max(0, FLOAT_DAMAGE_WAIT_MS - 70)
      : event.kind === "damage" || event.kind === "hp-loss"
        ? FLOAT_DAMAGE_WAIT_MS : FLOAT_FAST_WAIT_MS;
    await wait(settle);
    if (!active()) return;
    if (!hit || deathHit) fatal = handlers.applyVisual(state, event, renderStep);
    if (typeof event.onSettled === "function") {
      try { event.onSettled(); } catch (err) { console.error(err); }
      renderStep();
    }
    // 群体结算（AOE）打死人时不再整段停 760ms：死亡表现是 CSS 动画，
    // 由渲染独立驱动，与队列无关，停在这里只会把扫射切成 N 截。
    // 实测：只要致命一击属于群体结算就跳过停顿，否则「打光全部目标」
    // 时最后一个死亡事件（队列已空）仍会多耗约 700ms，玩家会看到明显卡顿。
    // 单体击杀不带 groupHit，死亡停顿照旧保留。
    await wait(fatal && !event.groupHit ? handlers.DEATH_ANIM_MS : FLOAT_SETTLE_MS);
  }

  async function initialDrawGroup(event, renderStep, active) {
    let failure = null;
    await Promise.all((event.batches || []).map(async batch => {
      try {
        await handlers.finishDraw(batch, renderStep, active);
      } catch (err) {
        if (!failure) failure = err;
      }
    }));
    if (failure) throw failure;
  }

  async function runEvent(state, event, renderStep, renderThrottled, active) {
    // drawGroup：全体摸牌（物资补给等）与开局摸牌共用同一套并行动画，
    // 各角色的 drawBatch 同时飞，而不是逐人串行播放。
    if (event.type === "initialDrawGroup" || event.type === "drawGroup") {
      await initialDrawGroup(event, renderThrottled, active);
    } else if (event.type === "drawBatch") {
      await handlers.finishDraw(event, renderThrottled, active);
    } else if (event.type === "giveCards") {
      await handlers.giveCards(event, renderThrottled, active);
    } else if (event.type === "stealCard") {
      await handlers.stealCard(event, renderThrottled, active);
    } else if (event.type === "gainCards") {
      await handlers.gainCards(event, renderThrottled, active);
    } else if (event.type === "discardBatch") {
      await handlers.discardBatch(event, renderThrottled, active);
    } else if (event.type === "discardGroup") {
      // 与 drawGroup 对称：多角色弃牌并行播放，而不是逐人串行连播 N 段。
      let packFailure = null;
      await Promise.all((event.batches || []).map(async batch => {
        try {
          await handlers.discardBatch(batch, renderThrottled, active);
        } catch (err) {
          if (!packFailure) packFailure = err;
        }
      }));
      if (packFailure) throw packFailure;
    } else if (event.type === "sealCards") {
      await handlers.sealCards(event, renderThrottled, active);
    } else if (event.type === "burnCard") {
      await handlers.burnCard(state, event, renderThrottled, active);
    } else if (event.type === "trailExit") {
      await handlers.trailExit(event, renderThrottled, active);
    } else if (event.type === "enemyPlay") {
      await handlers.enemyPlay(state, event,
        (card, current) =>
          window.BattleSystem.revealPlayed(state.battle, card, current),
        renderStep, active);
    } else if (event.type === "virtualPlay") {
      await handlers.virtualPlay(state, event, renderStep, active);
      // 决斗的杀等虚拟牌把入 played 的时机挂在 commit 上，动画播完才补进
      // 出牌区，避免同步循环导致整轮一次性显示。
      if (active()) { event.commit?.(); renderStep(); }
    } else if (event.type === "darkAttackFx") {
      await window.BattleDarkAttackFX?.play?.(event, active);
    } else if (event.type === "targetLine") {
      await handlers.targetLine(state, event, renderStep, active);
    } else if (event.type === "clash") {
      await handlers.clash(state, event, renderStep, active);
    } else if (event.type === "judgement") {
      await handlers.judgement(state, event, renderStep, active);
    } else if (event.type === "dice") {
      await handlers.dice(state, event, renderStep, active);
    } else if (event.type === "revealCards") {
      await handlers.revealCards(state, event, renderStep, active);
    } else if (event.type === "response") {
      await handlers.response(state, event, renderThrottled, active);
    } else if (event.type === "slashText" && active()) {
      await handlers.slashText(event, state, renderStep, active);
    } else if (event.type === "float") {
      await floatEvent(state, event, renderStep, active);
    } else if (event.type === "battleCommit" && active()) {
      const remaining = Math.max(0, (event.notBefore || 0) - Date.now());
      if (remaining) await new Promise(resolve => setTimeout(resolve, remaining));
      if (!active()) return;
      event.commit?.();
      renderStep();
    } else if (event.type === "battleCourage" && active()) {
      const owner = state.battle?.allies.concat(state.battle.enemies || [])
        .find(unit => unit.uid === event.uid);
      window.CharacterSkinFX?.battleCourageStart?.(state, owner);
      const result = window.BattleSystem.triggerBattleCourage(state, event);
      window.CharacterSkinFX?.battleCourageResult?.(
        state, result?.owner, result?.restored);
      renderStep();
      await wait(220);
    }
  }

  return { runEvent };
};
