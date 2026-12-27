// 677【虚龙剑】⭐虚龙连斩 / ⭐虚龙闪 / ⭐迅猛龙姬。
// 挂点：battle-card-playability.hasNoIntentCost、battle-damage-triggers.afterDamage、
// battle-combat-attack-flow（不可响应）、battle-turn-start.beginTurn（每轮先手）、
// battle-end-phase steps（结束阶段清场）。
window.VirtualDragonSwordSkills = (() => {
  const C = () => window.NewCharacter677Core;
  const isSword = unit => unit?.ref === "virtual_dragon_sword"
    || unit?.id === "virtual_dragon_sword";
  const has = (unit, name) => !!C()?.hasSkill(unit, name);
  // 【虚龙连斩】：本回合第一张实体【杀】的同名牌不再消耗淫气。
  function noIntentCost(actor, card) {
    return isSword(actor) && has(actor, "虚龙连斩")
      && C().entitySlash(card) && !!actor?.virtualDragonChainName
      && actor.virtualDragonChainName === card.name;
  }
  function afterCardPlayed(state, actor, card) {
    const core = C();
    if (!core || !isSword(actor) || !has(actor, "虚龙连斩")
      || !core.entitySlash(card)) return;
    if (actor.virtualDragonChainTurn !== state.battle?.roundNo
      && !actor.virtualDragonChainName) {
      actor.virtualDragonChainName = card.name;
      actor.virtualDragonChainTurn = state.battle?.roundNo;
      core.record(state, `${actor.name}的虚龙连斩锁定「${card.name}」，本回合同名实体杀不再消耗淫气。`);
    }
  }
  // 689：按 594「造成伤害按真实命中口径含护甲值伤害」，护甲全额吸收时
  // hpLoss=0 / blockLoss>0 也要累计；X 是「造成的伤害总量」，故两项相加。
  function afterDamage(state, actor, target, card, hpLoss, blockLoss) {
    const core = C();
    if (!core || !isSword(actor) || !has(actor, "虚龙闪")
      || !core.entitySlash(card) || !(hpLoss > 0 || blockLoss > 0)) return;
    actor.virtualDragonSlashDamage = (actor.virtualDragonSlashDamage || 0)
      + (Number(hpLoss) || 0) + (Number(blockLoss) || 0);
  }
  // 【迅猛龙姬】：每轮回合开始时，若是我方队伍中最先行动的角色。
  function beginTurn(state, unit) {
    const b = state?.battle;
    if (!b || !isSword(unit) || !has(unit, "迅猛龙姬")) return;
    if (unit.raptorPrincessRound === b.roundNo) return;
    unit.raptorPrincessRound = b.roundNo;
    const order = b.roundOrder || C()?.units(b).map(u => u.uid) || [];
    const firstAlly = order.find(uid => {
      const u = C().byUid(b, uid);
      return u && u.side === "ally";
    });
    unit.raptorPrincessActive = firstAlly === unit.uid;
    if (unit.raptorPrincessActive) {
      C().record(state, `${unit.name}本轮最先行动，迅猛龙姬令本回合【杀】牌不可响应。`);
      C().line(state, unit, "迅猛龙姬");
    }
  }
  function noResponse(actor, card) {
    return isSword(actor) && !!actor?.raptorPrincessActive
      && has(actor, "迅猛龙姬") && card?.type === "slash";
  }
  function endTurn(state, unit, api) {
    const core = C();
    if (!core || !isSword(unit) || !has(unit, "虚龙闪")) return true;
    const amount = Math.max(0, Number(unit.virtualDragonSlashDamage) || 0);
    unit.virtualDragonSlashDamage = 0;
    if (!amount || typeof api?.damage !== "function") return true;
    const targets = core.opposing(state.battle, unit).filter(core.alive);
    if (!targets.length) return true;
    core.record(state, `${unit.name}的虚龙闪结算，本回合实体杀共造成${amount}点伤害，对所有敌方各造成${amount}点伤害。`);
    core.line(state, unit, "虚龙闪");
    const payload = { name: "虚龙闪", type: "skill", ignoreResponse: true,
      skipDamageModify: true, skipCriticalFx: true };
    targets.forEach(target => api.damage(state, target, amount, "虚龙闪", unit, { ...payload }));
    return true;
  }
  return { noIntentCost, afterCardPlayed, afterDamage, beginTurn, noResponse,
    endTurn, isSword };
})();
