window.BattleDamage = (deps, ctx) => {
  const needsResponse = card => deps.isKillCard(card) || card?.responseKind;
  // 625【风杀】：速度大于目标时「不可响应」仍需保留卡面的「可以被【闪】抵消」。
  // singleKill:false 让 CardUtils.canRespondTo 排除弹反等其它响应牌，只留【闪】；
  // 与伤害结算 statOf(actor,"speed") 同一真相源，绝不回退 ignoreResponse 全封。
  const responseRule = card => card?.speedNoResponse ? { singleKill: false }
    : card?.evaRampage ? { slashAndDodge: true }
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
    (state, target, amount, source, actor, card, baseAmount) => {
      const out = resolution.resolveDamage(
        state, target, amount, source, actor, card);
      window.RuinsCardSkills?.chainAfterResolution?.(
        state, actor, target, card, lifecycle.damage, out);
      // 【夏娃重刃】迅捷螳螂刀：实体单体杀额外指定另一名存活敌方。
      // 342：把主结算的伤害额传给连锁（魔力杀 / 快乐属性杀按魔力，普通杀按攻击力）。
      // 343：额外目标必须按「它自己」的血量/标记重算按目标判定的修正，故再透传
      // 未经 slashTargetAmount 修正的基数；否则名刀鬼切 / 圣鹰剑对主目标的翻倍
      // 会被整段搬到满血的额外目标上（主残血→额外也 120），或额外目标残血漏翻。
      window.TenriEvaSkills?.chainExtraTarget?.(
        state, actor, target, card, lifecycle.damage, out, amount,
        baseAmount);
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
