// 怪面诺亚【淫气改造】合并效果执行块（独立副作用技能已删除，效果并入本技能）：
//   1. 结束阶段，对我方其他所有存活男性角色各造成等同于攻击力的伤害
//   2. 队伍里每有一名存活男性角色，手牌上限 +1
//   3. 没有存活男性角色时，出牌阶段开始随机对一名角色（不分敌我）
//      视为使用一张虚拟【咬杀】，之后跳过本回合出牌阶段
// 说明：本模块仍沿用历史全局名，是【淫气改造】的效果执行块，不是独立技能。
window.NoaSideEffectSkills = (() => {
  const alive = unit => !!unit && unit.hp > 0;
  const isNoa = unit => alive(unit) && unit.ref === "noa";
  const hasSkill = (unit, name) => (unit?.skills || []).some(skill => skill?.name === name);
  const malesOf = battle => (battle?.allies || []).filter(unit => alive(unit) && unit.gender === "male");

  // 基础手牌上限取角色模板（4），不写回 unit.stats，避免加成随回合反复累加。
  function baseHandLimit(unit) {
    const tpl = (window.GameData?.characters || []).find(c => c?.id === (unit?.ref || unit?.id));
    return Math.max(0, tpl?.stats?.handLimit ?? 4);
  }

  // ui-common / battle-runtime-helpers / battle-ai-helpers 均消费此结果（非诺亚返回 null）。
  function handLimit(unit) {
    if (!isNoa(unit) || !hasSkill(unit, "淫气改造")) return null;
    const b = window.state?.battle;
    return baseHandLimit(unit) + (b ? malesOf(b).length : 0);
  }

  // 674 稿：「你淫气上限额外+X（X为你手牌上限）」。与 handLimit 同源的动态值，
  // 不写回 unit.intentMaxBonus（那是罗曼/媚药等永久加成的字段），避免回合反复累加；
  // 所有 intentMax 计算点统一叠加此值，回合重置淫气、UI 显示、AI 评分口径一致。
  function intentMaxBonus(unit) {
    return isNoa(unit) && hasSkill(unit, "淫气改造") ? (handLimit(unit) || 0) : 0;
  }

  // 674 稿「对男性角色造成伤害台词」：台词从「技能发动时」改到伤害真正落地后。
  // payload 带 noaMaleHit，由 battle-damage-triggers.js 的通用 afterDamage 钩子回调；
  // 护甲全额吸收（blockLoss>0）同样算造成伤害（450 同口径）。
  function afterDamage(state, actor, target, card, hpLoss, blockLoss) {
    if (!card?.noaMaleHit || !isNoa(actor) || !hasSkill(actor, "淫气改造")) return false;
    if (!(hpLoss > 0 || blockLoss > 0)) return false;
    if (target?.gender !== "male" || target?.side !== actor?.side) return false;
    window.BattleLines?.skill?.(state, actor, "淫气改造", target);
    return true;
  }

  function endTurn(state, unit, api) {
    const b = state?.battle;
    if (!b || !isNoa(unit) || !hasSkill(unit, "淫气改造")) return true;
    const males = malesOf(b).filter(target => target.uid !== unit.uid);
    if (!males.length) return true;
    // 攻击力不能为负：tempAttack 可能被减益压成负数，直接传给 damage 管线
    // 会经 Math.max(0, target.hp - hpLoss) 变成回血，故在此夹到 0。
    const amount = Math.max(0, (unit.stats?.attack || 0) + (unit.tempAttack || 0));
    // 675：改为「快乐属性伤害」，载荷复用帕琦琦 pleasureCard 口径
    // （magicDamage + damageTypes:["pleasure"] + skipDamageModify），并接入
    // 326「敏感」翻倍的单一真相源 pleasureAmount，逐目标算额。
    const pleasureAmount = (target, base) =>
      window.TenriPakikiCore?.pleasureAmount?.(state, target, base) ?? base;
    // 674：台词改由 afterDamage 在「对男性角色造成伤害」时播，这里只留指向线/战报。
    window.BattleTargetLine?.mark?.(state, unit, males, "淫气改造");
    window.BattleLog?.add?.(state,
      `${unit.name}的淫气改造发作，对我方其他存活男性角色各造成${amount}点快乐属性伤害。`);
    const damage = api?.damage;
    if (typeof damage !== "function") return true;
    // 385：全体伤害动作入反应队列；受击方弹窗挂起时剩余目标留队列，
    // 解锁后补跑，避免裸 forEach 把后续目标整段吞掉。
    const payload = { name: "淫气改造", type: "skill", noaMaleHit: true,
      magicDamage: true, damageTypes: ["pleasure"], skipCriticalFx: true,
      ignoreResponse: true, skipDamageModify: true };
    const actions = males.filter(alive).map(target =>
      window.BattleReactionQueue?.damageAction?.(unit, target,
        pleasureAmount(target, amount), "淫气改造", { ...payload }));
    if (actions.length && actions.every(Boolean)
      && window.BattleReactionQueue?.enqueue?.(state, actions))
      window.BattleReactionQueue.flush?.(state, damage);
    else males.forEach(target => {
      if (!alive(target)) return;
      damage(state, target, pleasureAmount(target, amount), "淫气改造", unit, { ...payload });
    });
    return true;
  }

  // 由 battle-turn-start.js 的 continueStartPhase 在摸牌之后、跳过出牌阶段判定之前调用。
  // 每回合只发动一次（_noaFrenzyTurn 以回合号隔离，避免多条准备阶段路径重复触发）。
  function beginPlayPhase(state, unit) {
    const b = state?.battle;
    if (!b || !isNoa(unit) || !hasSkill(unit, "淫气改造")) return false;
    // 幂等只按「本回合已咬过」的回合 token 判定：不能按首次调用锁死
    // （准备阶段首次有男性、随后同回合男性阵亡仍要判狂暴）；也不能比对
    // skipPlayReason 文案（旧存档仍是合并前的技能名，读档后会重复咬杀）。
    // _noaFrenzyTurn 只有本效果写入，其它跳过原因不会带它。
    if (unit.skipPlayPhase && unit._noaFrenzyTurn === b.turn) return true;
    // 眩晕 / 麻痹 / 混乱(无同伴) 等已在判定阶段让本回合跳过出牌阶段时，
    // 「出牌阶段开始」这个时点并不存在：不发动狂暴咬杀，也不覆盖
    // skipPlayReason（战报与手牌面板都要显示真实的跳过原因）。
    // 本技能自身的标记跨回合残留时同样按「没有出牌阶段」处理，不重复咬。
    if (unit.skipPlayPhase) return false;
    if (malesOf(b).length) return false;
    const pool = (b.allies || []).concat(b.enemies || [])
      .filter(u => alive(u) && u.uid !== unit.uid);
    const target = window.GameRandom?.sample?.(pool, state) || pool[0];
    if (!target) return false;
    const virtual = window.CardUtils?.fromEntity?.("咬杀", {
      temporary: true, void: true, noIntentCost: true,
      generatedBySkill: "淫气改造", ignoreResponse: true,
    });
    // 虚拟牌没造出来（数据缺失 / 接口未加载）就不该跳过出牌阶段，
    // 否则玩家白丢一个回合且什么都没发生。
    if (!virtual) return false;
    if (typeof window.BattleSystem?.useVirtualKill !== "function") return false;
    window.BattleLog?.add?.(state,
      `${unit.name}的淫气改造发作：队伍中没有存活的男性角色，随机对${target.name}`
      + "视为使用一张虚拟【咬杀】，并跳过本回合出牌阶段。");
    window.BattleSystem.useVirtualKill(state, unit, target, virtual);
    unit.skipPlayPhase = true;
    unit.skipPlayReason = "淫气改造";
    unit._noaFrenzyTurn = b.turn;
    return true;
  }

  return { handLimit, intentMaxBonus, afterDamage, endTurn, beginPlayPhase };
})();
