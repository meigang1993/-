// 【魔王军枪炮师杰明】核心：离子导弹蓄力、三技能卡执行、火龙火箭筒存储。
// 由 tenri-jamin-skills.js 聚合；装配点显式抛错，本文件必须先于主文件加载。
window.TenriJaminCore = (() => {
  const MAX_CHARGE = 4;
  const alive = unit => !!unit && unit.hp > 0;
  const U = () => window.CardUtils;
  const isJamin = unit => unit?.ai === "tenri_jamin" || unit?.id === "tenri_jamin";
  const hasSkill = (unit, name) => (unit?.skills || []).some(skill => skill.name === name);
  const equipped = (state, unit, name) => !!window.RelicSystem?.hasEquipped?.(state, unit, name);
  const stat = (unit, key) => (unit?.stats?.[key] || 0) + (key === "attack" ? (unit?.tempAttack || 0) : key === "magic" ? (unit?.tempMagic || 0) : 0);
  const log = (state, text) => window.BattleLog?.add?.(state, text);
  const line = (state, unit, key, target) => window.BattleLines?.skill?.(state, unit, key, target);
  const foesOf = (state, unit) => unit?.side === "ally" ? (state?.battle?.enemies || []) : (state?.battle?.allies || []);
  const visibleHand = unit => (unit?.hand || []).filter(card => card && !card._pendingDraw && !card.virtual);
  const killCards = unit => visibleHand(unit).filter(card => U()?.isKillCard?.(card));
  const topHp = units => (units || []).filter(alive).sort((a, b) => b.hp - a.hp)[0] || null;
  const intentMax = unit => Math.min(99, Math.max(1, (unit?.stats?.bloodlust || 1) + (unit?.intentMaxBonus || 0)));
  const markStatus = (unit, name) => { unit.statuses ||= []; if (!unit.statuses.includes(name)) unit.statuses.push(name); };
  const unmarkStatus = (unit, name) => { if (Array.isArray(unit?.statuses)) unit.statuses = unit.statuses.filter(x => x !== name); };
  // damageTypes 必须显式给：属性判定只认牌名字样 / 雷杀·感电等关键词，
  // 「离子导弹」不在兜底正则里，此前被判成物理属性，雷属性克制与特效全丢。
  const missileCard = () => ({ name: "离子导弹", type: "skill", magicDamage: true,
    damageTypes: ["thunder"], skipDamageModify: true, skipCriticalFx: true });
  function afterCardPlayed(state, actor, target, card) {
    if (!isJamin(actor) || !hasSkill(actor, "离子导弹")) return;
    if (!U()?.isKillCard?.(card) || card?._jaminMissile) return;
    const cur = Number(actor.jaminCharge) || 0;
    if (cur >= MAX_CHARGE) return;
    actor.jaminCharge = cur + 1;
    line(state, actor, "离子导弹蓄力");
    log(state, `${actor.name} 获得1点蓄力点（离子导弹 ${actor.jaminCharge}/${MAX_CHARGE}）。`);
  }
  function usePotential(state, actor, api) {
    const turn = state.battle?.turn;
    if (actor.usedPotentialTurn === turn) return true;
    const count = killCards(actor).length;
    if (!count) { log(state, `${actor.name} 发动潜能爆发失败：手中没有【杀】牌。`); return true; }
    actor.usedPotentialTurn = turn;
    line(state, actor, "潜能爆发");
    log(state, `${actor.name} 发动潜能爆发，摸${count}张牌并重置淫气。`);
    api?.deps?.draw?.(actor, count, state.battle);
    actor.intent = intentMax(actor);
    log(state, `${actor.name} 的淫气重置为${actor.intent}/${intentMax(actor)}。`);
    return true;
  }
  function useMissile(state, actor, api) {
    if ((Number(actor.jaminCharge) || 0) < MAX_CHARGE) return true;
    actor.jaminCharge = 0;
    line(state, actor, "离子导弹");
    log(state, `${actor.name} 发动离子导弹：坐标已锁定，托马斯发射离子导弹，歼灭敌军！`);
    const amount = stat(actor, "attack");
    const targets = foesOf(state, actor).filter(alive);
    // 373：技能卡【离子导弹】以自己为目标（record 拒绝自我目标），发射载荷
    // missileCard() 不带 skillLike 字段，directDamage 挂点判据直接挡掉，补一条全体线。
    window.BattleTargetLine?.mark?.(state, actor, targets, "离子导弹");
    // 385：一次性指定全体后逐目标结算；伤害动作排进反应队列，受击方弹窗
    // 置 battle.locked 时剩余目标不会像裸 forEach 那样被静默吞掉，解锁后由
    // resumeInterruptedActions / requestFlush 补跑（与机尾机枪、狂热机枪同口径）。
    const directDamage = api?.damage?.directDamage;
    const actions = targets.map((unit, i) =>
      window.BattleReactionQueue?.directDamageAction?.(actor, unit, amount,
        "离子导弹", { ...missileCard(), nextTargetIndex: i + 1 }, 0));
    const queued = actions.length === targets.length && actions.every(Boolean)
      && window.BattleReactionQueue?.enqueue?.(state, actions);
    if (queued) window.BattleReactionQueue.flush?.(state, { directDamage });
    else targets.forEach((unit, i) => directDamage?.(state, unit, amount,
      "离子导弹", actor, 0, { ...missileCard(), nextTargetIndex: i + 1 }));
    targets.forEach(unit => window.EnemySkills?.addShock?.(state, unit, 1, actor));
    log(state, `离子导弹对${targets.length}名敌方角色各造成${amount}点雷属性伤害，并各施加1枚感电标记。`);
    return true;
  }
  function useSatellite(state, actor, target) {
    if (actor.usedSatellite) return true;
    // 与【嘲讽】同口径：传了非法目标（友方 / 已阵亡 / 空目标）直接失败，
    // 且**不消耗限定技**——悄悄改挑最高血敌人会把「限定技」白用掉，
    // 玩家点 A 却结算到 B。只有完全没给目标时（无目标技能卡兼容）才自动选。
    const victim = target
      ? (alive(target) && target.side !== actor.side ? target : null)
      : topHp(foesOf(state, actor));
    if (!victim) {
      log(state, `${actor.name} 发动卫星射线失败：没有合法的敌方目标，限定技未消耗。`);
      return true;
    }
    actor.usedSatellite = true;
    // 存下施加者阵营与名字：施加者离场后射线每回合伤害仍需有主，
    // 不能变成无名伤害，也不能把来源伪造成被标记者自己。
    victim.jaminRay = { sourceUid: actor.uid, sourceSide: actor.side,
      sourceName: actor.name, attack: stat(actor, "attack") };
    markStatus(victim, "射线");
    line(state, actor, "卫星射线", victim);
    log(state, `${actor.name} 发动卫星射线，指定${victim.name}施加“射线”标记（每回合受到${victim.jaminRay.attack}点雷属性伤害）。`);
    return true;
  }
  function useSkillCard(state, actor, target, card, api = {}) {
    if (card.jaminPotential) return usePotential(state, actor, api);
    if (card.jaminMissile) return useMissile(state, actor, api);
    if (card.jaminSatellite) return useSatellite(state, actor, target);
    return false;
  }
  function storeRocket(state, unit, cards) {
    cards.forEach(card => { const i = unit.hand.indexOf(card); if (i >= 0) unit.hand.splice(i, 1); });
    window.BattleCharacterCardStorage?.store?.(state, unit, cards,
      { source: "火龙火箭筒", ownerUid: unit.uid, release: "manual" });
    log(state, `${unit.name} 发动火龙火箭筒，将${cards.length}张【杀】置于自己的角色牌上（存储牌）。`);
    window.BattleCards?.syncStatusCards?.(unit);
  }
  function endTurn(state, unit) {
    if (!equipped(state, unit, "火龙火箭筒") || unit.hp <= 0) return true;
    const cards = killCards(unit);
    if (!cards.length) return true;
    // 敌方 AI：手牌里【杀】≥3 张才自动存储（不足 3 张不发动，与 aiLogic 同口径）。
    if (unit.side !== "ally") { if (cards.length >= 3) storeRocket(state, unit, cards); return true; }
    // 玩家侧走「发动 / 跳过」面板。open 会把 battle.locked 置起并挂 counterTrigger，
    // 此时结束阶段必须**返回 false 挂起**：battle-end-phase 的 steps 约定返回 false
    // 就暂停后续步骤，等面板解决后由 finishTurnAndAdvance 重入 endPhase.run 从
    // endPhaseStep 续跑。此前这一层被包成 `return true`，导致玩家还没点选就先把
    // BattleCharacterCardStorage.endTurn 与 cleanupTurn 跑完（turn 提前 +1、
    // 临时数值清空、endPhaseUnitUid 删除），回合清理发生在决策之前，状态错乱。
    const opened = window.BattleCounterTriggers?.open?.(state,
      { skill: "火龙火箭筒", unitUid: unit.uid, sourceUid: unit.uid });
    return opened === true ? false : true;
  }
  function resolveRocket(state, unit) {
    const cards = killCards(unit);
    if (cards.length) storeRocket(state, unit, cards);
  }
  return { MAX_CHARGE, afterCardPlayed, useSkillCard, endTurn, resolveRocket,
    isJamin, killCards, stat, foesOf, alive, topHp, log, markStatus, unmarkStatus };
})();
