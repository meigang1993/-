// 【魔王军枪炮师杰明】战斗侧：卫星射线每回合雷伤与死亡转移、战地功勋乘区、
// 火龙火箭筒准备阶段齐射、嘲讽 / 支援两张掉落牌。由 tenri-jamin-skills.js 聚合。
window.TenriJaminCombat = (() => {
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
  // 时停：射线每回合雷伤 / 火箭筒齐射都在「被标记者的准备阶段」结算，而技能
  // 归属方是施加者（杰明 / 存储牌持有者）。通用中枢按当前行动单位判时停拦不到，
  // 须在此按归属方显式守卫；施加者已离场的安全代理不带时停标记，不受影响。
  const stopped = unit => !!window.MieryulaTimeStop?.isSkillDisabled?.(unit);
  // 显示雷/火属性：牌名「卫星射线」「火龙火箭筒」不在属性判定的兜底正则里，
  // 不显式给 damageTypes 会被判成物理，火伤翻倍 / 雷伤克制等全都不生效。
  const rayCard = () => ({ name: "卫星射线", type: "skill", magicDamage: true,
    damageTypes: ["thunder"], skipDamageModify: true, skipCriticalFx: true });
  const rocketCard = () => ({ name: "火龙火箭筒", type: "skill", magicDamage: true,
    damageTypes: ["fire"], skipDamageModify: true, skipCriticalFx: true });
  function rayTick(state, unit, damage) {
    const ray = unit.jaminRay;
    if (!ray || unit.hp <= 0) return;
    const units = (state.battle.allies || []).concat(state.battle.enemies || []);
    // 施加者即使已阵亡也仍是「施加者」（stats 在本场战斗内仍有效），不能要求
    // hp>0；只有真的从阵营数组移除才退回发动时快照，并用安全代理保留来源名 /
    // 阵营 / 攻击力，避免伤害变成无名无主、战报缺「杰明的卫星射线」、统计丢归属，
    // 同时也不把来源伪造成被标记者自己（那会记成「自己打自己」）。
    const source = units.find(item => item?.uid === ray.sourceUid) || null;
    const caster = source || {
      uid: ray.sourceUid, name: ray.sourceName || "卫星射线", ref: ray.sourceUid,
      side: ray.sourceSide || (unit.side === "ally" ? "enemy" : "ally"),
      hp: 1, stats: { attack: ray.attack, magic: 0 },
      tempAttack: 0, tempMagic: 0, statuses: [], skills: [],
      hand: [], battleRelics: [],
    };
    if (stopped(caster)) return;
    // 「每回合受到等同于你攻击力的雷属性伤害」取实时值：战地功勋等本场加成后
    // 施加者攻击力翻倍，射线伤害必须同步放大，不能锁死在发动时的快照。
    const amount = Math.max(0, stat(caster, "attack"));
    log(state, `${unit.name} 身上的“射线”标记生效，受到${amount}点雷属性伤害。`);
    window.BattleTargetLine?.mark?.(state, caster, unit, "卫星射线");
    damage?.directDamage?.(state, unit, amount, "卫星射线", caster, 0, rayCard());
  }
  function rocketPrepare(state, unit, damage) {
    if (stopped(unit)) return;
    const entries = window.BattleCharacterCardStorage?.take?.(unit,
      entry => entry.source === "火龙火箭筒") || [];
    if (!entries.length) return;
    const cards = entries.map(entry => entry.card);
    window.BattleCards?.putMany?.(state.battle, unit, cards, "discard", { showDiscard: true });
    const amount = stat(unit, "attack");
    const targets = foesOf(state, unit).filter(alive);
    log(state, `${unit.name} 弃置角色牌上的${cards.length}张存储【杀】，火龙火箭筒齐射：对${targets.length}名敌方各造成${amount}点火属性伤害。`);
    window.BattleTargetLine?.mark?.(state, unit, targets, "火龙火箭筒");
    // 385：与【离子导弹】同口径，全体伤害动作入反应队列；受击方弹窗挂起时
    // 剩余目标保留在队列里，解锁后补跑，避免裸 forEach 把后续目标整段吞掉。
    const directDamage = damage?.directDamage;
    const actions = targets.map((enemy, i) =>
      window.BattleReactionQueue?.directDamageAction?.(unit, enemy, amount,
        "火龙火箭筒", { ...rocketCard(), nextTargetIndex: i + 1 }, 0));
    const queued = actions.length === targets.length && actions.every(Boolean)
      && window.BattleReactionQueue?.enqueue?.(state, actions);
    if (queued) window.BattleReactionQueue.flush?.(state, { directDamage });
    else targets.forEach((enemy, i) => directDamage?.(state, enemy, amount,
      "火龙火箭筒", unit, 0, { ...rocketCard(), nextTargetIndex: i + 1 }));
  }
  function prepare(state, unit, damage) {
    if (!unit || unit.hp <= 0) return;
    rayTick(state, unit, damage);
    rocketPrepare(state, unit, damage);
  }
  function transferRay(state, dead) {
    if (!dead?.jaminRay) return;
    const ray = dead.jaminRay;
    delete dead.jaminRay;
    unmarkStatus(dead, "射线");
    // 「另一名存活的敌方角色」是相对施加者而言：射线挂在施加者的敌方身上，
    // 死者恰是敌方之一，不能用 foesOf(state, dead)（那会取到施加者自己阵营）。
    // 施加者仍在场时按施加者取敌方；已离场则退化为取死者同阵营的其他存活者。
    const units = (state.battle.allies || []).concat(state.battle.enemies || []);
    const source = units.find(item => item?.uid === ray.sourceUid);
    const pool = source ? foesOf(state, source)
      : units.filter(item => item?.side === dead.side);
    const next = topHp(pool.filter(item => item?.uid !== dead.uid));
    if (!next) { log(state, `${dead.name} 死亡，“射线”标记因无存活敌方目标而消失。`); return; }
    next.jaminRay = ray;
    markStatus(next, "射线");
    log(state, `${dead.name} 死亡，“射线”标记自动转移至${next.name}。`);
  }
  function afterDamage(state, actor, target, card, hpLoss) {
    if (!equipped(state, actor, "战地功勋")) return;
    // 「杀死」= 本次实体牌伤害把目标从存活打到 hp<=0；不能写 alive(target)，
    // 死亡后 hp 已 <=0，那样整段恒不触发。hp+hpLoss>0 同时防多段伤害对尸体重复叠加。
    if (!(hpLoss > 0) || target?.hp > 0 || target.hp + hpLoss <= 0) return;
    if (!U()?.isEntityCard?.(card)) return;
    // 「本场战斗 +100%（可叠加）」必须落在基础数值 stats 上。tempAttack /
    // tempMagic 会在 resetBeginTurn 与 cleanupTurn 每回合清零，写那里加成只活
    // 一回合；首次记录原始基础值，之后按层数线性叠加（不是复利）。
    actor.stats ||= { attack: 0, magic: 0 };
    const base = actor.jaminMeritBase ||= {
      attack: actor.stats.attack || 0, magic: actor.stats.magic || 0,
    };
    actor.jaminMeritStacks = (actor.jaminMeritStacks || 0) + 1;
    const times = 1 + actor.jaminMeritStacks;
    actor.stats.attack = base.attack * times;
    actor.stats.magic = base.magic * times;
    log(state, `${actor.name} 的战地功勋生效：击倒${target.name}，本场战斗基础攻击力+${base.attack}、基础魔力+${base.magic}（可叠加，当前×${times}）。`);
  }
  function useTaunt(state, actor, target, api) {
    // 硬约束：只有「有手牌」的敌方角色才能当嘲讽目标，且与 canPlay /
    // chooseTarget 的 hasVisibleHand 完全同口径（只看 _pendingDraw）。
    // 传入空手目标时直接失败，不再悄悄改挑另一名有牌敌人——那样等于
    // 玩家点 A、实际结算到 B，战报与操作不一致。
    const handCards = unit => (unit?.hand || []).filter(card => card && !card._pendingDraw);
    const candidates = foesOf(state, actor).filter(unit => alive(unit) && handCards(unit).length);
    const victim = candidates.includes(target) ? target : (target ? null : topHp(candidates));
    if (!victim) {
      log(state, `${actor.name} 使用嘲讽失败：目标没有手牌，空手敌人不可指定。`);
      return true;
    }
    const slash = handCards(victim).find(card => U()?.isEntitySingleKill?.(card));
    if (slash) {
      // 「令其使用」是强制结算，不是该角色的主动出牌：被嘲讽者可能不是当前回合、
      // 淫气也可能为 0。免淫气标记让 canPlay 不再把这张杀拦在门外，
      // 否则日志写了「令其使用【杀】」而杀实际没打出，战报与结果不一致。
      slash.noIntentCost = true;
      log(state, `${actor.name} 使用嘲讽，令${victim.name}对其使用一张实体单体【杀】（${slash.name}）。`);
      api?.useCard?.(state, victim, actor, slash);
    } else {
      const discard = handCards(victim)[0];
      if (discard) {
        const i = victim.hand.indexOf(discard);
        if (i >= 0) victim.hand.splice(i, 1);
        window.BattleCards?.put?.(state.battle, victim, discard, "discard", { showDiscard: true });
        log(state, `${victim.name} 没有实体单体【杀】，${actor.name} 改为弃置其1张手牌。`);
      } else log(state, `${victim.name} 没有【杀】牌也没有手牌，嘲讽无效果。`);
    }
    return true;
  }
  function useSupport(state, actor, target, api) {
    const b = state.battle;
    const receiver = alive(target) && target.side === actor.side && target.uid !== actor.uid
      ? target : null;
    // excludeSelf 是硬约束：没有其他存活队友时不移动牌、不白消耗战术牌。
    if (!receiver) { log(state, `${actor.name} 使用支援失败：没有其他存活的友方角色。`); return true; }
    const chosen = api?.card?._supportCard;
    // 玩家链路必须先从手牌区选牌（playActiveCard 挂 _supportCard）；
    // 仅 AI 自动出牌与【克罗研究记录】额外结算允许按最弱牌兜底。
    const fallback = api?.card?._repeat || api?.card?._aiSupport ? visibleHand(actor)[0] : null;
    const card = chosen && visibleHand(actor).includes(chosen) ? chosen : fallback;
    if (!card) { log(state, `${actor.name} 使用支援失败：没有可交出的手牌。`); return true; }
    const i = actor.hand.indexOf(card);
    if (i >= 0) actor.hand.splice(i, 1);
    // 与米勒 / 艾斯 / 温蒂等 7 个既有交牌来源完全同口径：待定标记 + 归属 +
    // 获得牌被动 + 状态牌同步 + 失去手牌钩子 + 标准的 giveCards 字段。
    // 此前这里写的是 uid/side（动画处理器读 fromUid/fromSide），飞牌起点会
    // 静默退化到公共区、敌方接收样式也不生效。
    card._pendingDraw = true;
    if (!card.stolenFromUid && !card.originSide) card.stolenFromUid = actor.uid;
    (receiver.hand ||= []).push(card);
    window.NoaCharmSkills?.onHandGained?.(window.state, receiver);
    window.BattleCards?.syncStatusCards?.(receiver);
    window.BattleCards?.afterHandLost?.(b, actor);
    b?.animQueue?.push({ type: "giveCards", fromUid: actor.uid, fromSide: actor.side,
      toUid: receiver.uid, toSide: receiver.side, count: 1, cards: [card] });
    log(state, `支援：${actor.name} 将1张手牌交给${receiver.name}。`);
    return true;
  }
  return { prepare, transferRay, afterDamage, useTaunt, useSupport };
})();
