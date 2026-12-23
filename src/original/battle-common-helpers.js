// 642 二轮：jscpd 16 组克隆真实去重 —— 战斗侧共用判据与结算 helper 的单一真相源。
// 纯声明式、加载期零依赖、重复执行幂等；battle-rules 与 battle-skills 两个 bundle
// 都装配，且都排在所有消费方之前（publish-bundle-shared.js 的 SHARED_SOURCES 把关）。
window.BattleCommonHelpers = (() => {
  const visible = unit => (unit?.hand || []).filter(card => card && !card._pendingDraw);
  const teamOf = (battle, unit) => {
    if (battle?.allies?.includes(unit)) return battle.allies;
    if (battle?.enemies?.includes(unit)) return battle.enemies;
    return null;
  };
  const validRelicActor = (state, actor, relic) => actor?.hp > 0
    && !!teamOf(state?.battle, actor)
    && !!window.RelicSystem?.hasEquipped?.(state, actor, relic);
  const livingOpponent = (battle, actor, target) => {
    const team = teamOf(battle, actor), targetTeam = teamOf(battle, target);
    return target?.hp > 0 && !!team && !!targetTeam && team !== targetTeam;
  };
  function discardRandom(state, unit) {
    const cards = visible(unit);
    if (!cards.length) return null;
    const card = window.GameRandom.sample(cards, state);
    unit.hand.splice(unit.hand.indexOf(card), 1);
    window.BattleCards?.put(state.battle, unit, card, "discard", { forcedDiscard: true });
    return card;
  }
  function dispatchDamageActions(state, unit, actions, damage) {
    if (actions.length && window.BattleReactionQueue?.enqueue?.(state, actions)) {
      window.BattleReactionQueue.flush(state, damage);
    } else {
      actions.forEach(action => damage(state,
        state.battle.allies.find(target => target.uid === action.targetUid),
        action.amount, action.source, unit, action.card));
    }
  }
  function takeUsedCard(actor, card) {
    if (card.virtual || card._skipHandMove || card.void
      || card.copiedByEdis || card.temporary) return null;
    const entity = card._entitySourceCard || card;
    const zone = actor.pileStats || actor;
    for (const pile of ["discard", "consumed"]) {
      const index = zone?.[pile]?.indexOf(entity) ?? -1;
      if (index >= 0) return zone[pile].splice(index, 1)[0];
    }
    return null;
  }
  function applyHealAmount(state, actor, unit, healed, api, h) {
    if (healed > 0) {
      h.applyHeal(unit, healed);
      window.BattleStats?.heal?.(state.battle, actor, healed);
    }
    const pushFloat = window.BattleSystem?.pushFloat;
    window.BattleSystem?.pushFloat?.(state.battle, unit.uid, "heal", healed);
    if (healed > 0) {
      window.EnemySkills?.clearHolyScar?.(state, unit);
      window.EnemySkills?.onHeal?.(state, window.BattleSystem?.draw);
      window.ElranaAceNanaliSkills?.afterHeal?.(state, unit, api || {}, actor);
      window.HitwellSkills?.afterHeal?.(state, unit, healed, { pushFloat });
      window.BertisGerlotSkills?.refreshArrogance?.(state);
    }
    return healed;
  }
  function discardOne(state, actor, target) {
    const index = target.hand.findIndex(card => !card._pendingDraw);
    if (index < 0) return;
    const discarded = target.hand.splice(index, 1)[0];
    window.BattleCards?.put(state.battle, target, discarded, "discard",
      { forcedDiscard: true });
    window.BattleLog.add(state,
      `${actor.name} 的刺杀弃置${target.name}一张${discarded.name}。`);
  }
  function uniqueCardPool(state, type) {
    const byName = new Map();
    const codex = window.GameData?.cardCodex || [];
    const sources = codex.length ? codex
      : [...(state?.deck || []), ...(state?.explore?.earned?.cards || [])];
    sources.filter(card => card.type === type && !card._skill
      && !card.virtual && !card.temporary).forEach(card => {
      if (!byName.has(card.name)) byName.set(card.name, card);
    });
    return [...byName.values()]
      .sort((a, b) => a.name.localeCompare(b.name, "zh-Hans-CN"));
  }
  const visibleHand = unit => (unit?.hand || [])
    .filter(card => card && !card._pendingDraw);
  const intentMax = unit => Math.min(99, Math.max(1,
    (unit?.stats?.bloodlust || 1) + (unit?.intentMaxBonus || 0)));
  const isRoman = unit => !!unit && unit.ref === "roman" && unit.hp > 0;
  function scheduleDeferredShares(state, battle) {
    if (!battle?.kaiichiShareQueue?.length) return;
    const deps = {
      alive: unit => !!unit && unit.hp > 0,
      allUnits: field => (field?.allies || []).concat(field?.enemies || []),
    };
    window.HoshinoKaiichiShareQueue?.(deps)?.scheduleShare?.(state);
  }
  // 杰明战斗侧 / 核心侧共用的一整套局部判据（原两文件前 20 行逐字重复）。
  const jamin = {
    MAX_CHARGE: 4,
    alive: unit => !!unit && unit.hp > 0,
    U: () => window.CardUtils,
    isJamin: unit => unit?.ai === "tenri_jamin" || unit?.id === "tenri_jamin",
    hasSkill: (unit, name) => (unit?.skills || []).some(skill => skill.name === name),
    equipped: (state, unit, name) => !!window.RelicSystem?.hasEquipped?.(state, unit, name),
    stat: (unit, key) => (unit?.stats?.[key] || 0)
      + (key === "attack" ? (unit?.tempAttack || 0) : key === "magic" ? (unit?.tempMagic || 0) : 0),
    log: (state, text) => window.BattleLog?.add?.(state, text),
    line: (state, unit, key, target) => window.BattleLines?.skill?.(state, unit, key, target),
    foesOf: (state, unit) => unit?.side === "ally"
      ? (state?.battle?.enemies || []) : (state?.battle?.allies || []),
    visibleHand: unit => (unit?.hand || []).filter(card => card && !card._pendingDraw && !card.virtual),
    killCards: unit => (unit?.hand || []).filter(card => card && !card._pendingDraw && !card.virtual)
      .filter(card => window.CardUtils?.isKillCard?.(card)),
    topHp: units => (units || []).filter(u => !!u && u.hp > 0).sort((a, b) => b.hp - a.hp)[0] || null,
    intentMax,
    markStatus: (unit, name) => { unit.statuses ||= []; if (!unit.statuses.includes(name)) unit.statuses.push(name); },
    unmarkStatus: (unit, name) => { if (Array.isArray(unit?.statuses)) unit.statuses = unit.statuses.filter(x => x !== name); },
    stopped: unit => !!window.MieryulaTimeStop?.isSkillDisabled?.(unit),
  };
  return {
    visible, teamOf, validRelicActor, livingOpponent,
    discardRandom, dispatchDamageActions, takeUsedCard,
    applyHealAmount, discardOne, uniqueCardPool,
    visibleHand, intentMax, isRoman, scheduleDeferredShares, jamin,
  };
})();
