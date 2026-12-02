window.BattleDamage = (deps, ctx) => {
  const needsResponse = card => deps.isKillCard(card) || card?.responseKind;
  const responseRule = card => card?.evaRampage ? { slashAndDodge: true }
    : card?.responseKind === "slash"
    ? "slash"
    : {
      blackDodgeOnly: card?.blackDodgeOnly,
      singleKill:
        !(card?.sweep || card?.targetless || card?.allTargets || card?.aoeLineShown),
    };
  const canDodge = (card, candidate) =>
    window.CardUtils.canRespondTo(responseRule(card), candidate);
  const utils = window.BattleDamageUtils(deps, ctx);
  const logSource = (actor, source) =>
    actor?.name && !String(source).startsWith(`${actor.name}（`)
      ? `${actor.name}的${source}` : source;
  let triggers;
  let resolution;
  let responses;
  // 魔之连杀：连锁在「伤害出口」触发，而非「命中后」——主目标被闪/被守护/被锁定时
  // afterDamage 不跑，挂在里面会让额外目标整段不结算（详见 ruins-card-skills 注释）。
  const resolveDamageWithChain =
    (state, target, amount, source, actor, card) => {
      const out = resolution.resolveDamage(
        state, target, amount, source, actor, card);
      window.RuinsCardSkills?.chainAfterResolution?.(
        state, actor, target, card, lifecycle.damage, out);
      // 【夏娃重刃】迅捷螳螂刀：实体单体杀额外指定另一名存活敌方。
      window.TenriEvaSkills?.chainExtraTarget?.(
        state, actor, target, card, lifecycle.damage, out);
      return out;
    };
  const lifecycle = window.BattleDamageLifecycle({
    deps, ctx, utils,
    getTriggers: () => triggers,
    getResolveDamage: () => resolveDamageWithChain,
  });
  const hit = window.BattleDamageHit({
    deps, ctx, lifecycle, getTriggers: () => triggers, logSource,
  });
  const responseApi = () => {
    responses ||= window.BattleDamageResponses({
      deps, ctx, canDodge,
      damage: lifecycle.damage,
      hitWithoutDodge: hit.hitWithoutDodge,
      finalizeDamage: lifecycle.finalizeDamage,
      triggers,
    });
    return responses;
  };
  resolution = window.BattleDamageResolution({
    deps, ctx, utils, lifecycle, needsResponse, canDodge,
    getResponseApi: responseApi,
    getHitWithoutDodge: () => hit.hitWithoutDodge,
  });
  triggers = window.BattleDamageTriggers({
    deps, ctx, damage: lifecycle.damage, directDamage: lifecycle.directDamage,
  });
  lifecycle.damage.hitWithoutDodge = hit.hitWithoutDodge;
  lifecycle.damage.scheduleAfterDamage = lifecycle.scheduleAfterDamage;
  lifecycle.damage.delayUntilHitSettled = lifecycle.delayUntilHitSettled;
  lifecycle.damage.directDamage = lifecycle.directDamage;
  lifecycle.damage.finalizeDamage = lifecycle.finalizeDamage;
  return {
    damage: lifecycle.damage,
    directDamage: lifecycle.directDamage,
    resolveThunderHammer: (...args) =>
      responseApi().resolveThunderHammer(...args),
    cancelThunderHammer: (...args) =>
      responseApi().cancelThunderHammer(...args),
    resolveManualDodge: (...args) =>
      responseApi().resolveManualDodge(...args),
    confirmDeflectResult: (...args) =>
      responseApi().confirmDeflectResult(...args),
    canDodge,
    hitWithoutDodge: hit.hitWithoutDodge,
    finalizeDamage: lifecycle.finalizeDamage,
    triggerWhiteLolita: resolution.triggerWhiteLolita,
    afterDodged: (...args) => triggers.afterDodged(...args),
  };
};
