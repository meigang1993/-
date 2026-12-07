window.AngelicaLukaSkills = (() => {
  const alive = u => u && u.hp > 0;
  const RAGE_MAX = 10;
  const isKill = c => c?.type === "slash" || /杀(?:（[^）]*）)?$/.test(c?.name || "");
  const hasSkill = (unit, name) => (unit?.skills || []).some(s => s && s.name === name);
  const isEntitySlash = card => window.CardUtils.isKillCard(card)
    && !card.virtual && !card.convertedFrom && !card.withererBerserkKill;
  const line = (state, unit, name, target) => window.BattleLines?.skill(state, unit, name, target);
  const wolfCard = () => ({ name: "狼牙杀", type: "slash", suit: "", power: 0, scale: "attack", noIntentCost: true, lukaWolfFang: true, text: "指定一名敌方角色为目标，对其造成等同于攻击力的伤害；此牌不消耗淫气。" });
  function ensureMightTurn(state, actor) {
    const turn = state?.battle?.turn;
    if (actor.angelicaMightTurn !== turn) {
      actor.angelicaMightTurn = turn;
      actor.angelicaSlashCount = 0;
      actor.angelicaMightBonus = 0;
    }
  }
  function beforeCardPlayed(state, actor, card) {
    // 力量爆发改为「实体【杀】结算完成后累积」，出牌前只做回合边界重置。
    if (actor?.ref === "angelica") ensureMightTurn(state, actor);
  }
  // 实体【杀】结算完成后 +50% 伤害增益（可叠加），回合结束清空；
  // 伤害出口四舍五入，避免 9×1.5=13.5 这类小数伤害漏进结算与飘字。
  function grantMightBonus(state, actor, card) {
    if (actor?.ref !== "angelica" || !isEntitySlash(card)) return;
    ensureMightTurn(state, actor);
    actor.angelicaSlashCount = (actor.angelicaSlashCount || 0) + 1;
    actor.angelicaMightBonus = (actor.angelicaMightBonus || 0) + 0.5;
    line(state, actor, "力量爆发");
    window.AngelicaBerserkerSkinFX?.might?.(state, actor, card);
    window.BattleLog.add(state, `${actor.name} 力量爆发：本回合已使用${actor.angelicaSlashCount}张实体【杀】，之后造成的伤害+${Math.round(actor.angelicaMightBonus * 100)}%（回合结束清空）。`);
  }
  // 挂在统一伤害结算链的 outgoing 段：覆盖杀、战术牌、技能等所有伤害来源。
  function modifyOutgoingDamage(state, actor, amount) {
    if (!amount || actor?.ref !== "angelica") return amount;
    const bonus = actor.angelicaMightBonus || 0;
    return bonus ? Math.round(amount * (1 + bonus)) : amount;
  }
  function canPayIntentWithRage(actor, card) {
    return actor?.ref === "angelica" && isEntitySlash(card)
      && (actor.rageMarks || 0) > 0;
  }
  function beforeIntentCost(state, actor, card) {
    if (!canPayIntentWithRage(actor, card)) return false;
    actor.rageMarks = Math.max(0, (actor.rageMarks || 0) - 1);
    // 「游戏结束了，看我全力进攻。」是【狂战意志】主动发动台词；被动用 1 枚
    // 标记抵淫气时不再播，避免每次出杀都喊发动语。
    window.AngelicaBerserkerSkinFX?.rageSpend?.(state, actor, 1);
    window.BattleLog.add(state, `${actor.name} 消耗1枚狂战标记代替淫气消耗（剩余${actor.rageMarks}枚）。`);
    return true;
  }
  function canUseBerserkWill(actor) {
    // 旧档兼容：合并前的 usedCrimsonRampage 仍代表本回合已发动过，读档后不得再发动一次。
    return actor?.ref === "angelica" && !actor.usedBerserkWill
      && !actor.usedCrimsonRampage && (actor.rageMarks || 0) > 0;
  }
  // 【狂战意志】主动发动：原独立主动技效果已并入本技能，出牌阶段限一次。
  function berserkWill(state, actor, deps, ctx) {
    // 执行块兜底：正常链路 useCard → CharacterSkillAccess.canResolve 已严格判
    // phase===4 + 本人行动；此处挡住绕过 useCard 的恢复/存档直接调用路径。
    // 守卫失败返回 true（已处理但不结算）：resolveCard 对 false 会继续走普通牌
    // 兜底，把技能卡移出手牌并写「使用了」，比不结算更糟。
    // 字段缺失视为模块级夹具（无完整 battle），按放行处理，不改既有单测口径。
    const b = state?.battle;
    if (b && ((b.phase != null && b.phase !== 4)
      || (b.activeUid != null && actor?.uid != null
        && b.activeUid !== actor.uid))) return true;
    if (!canUseBerserkWill(actor)) return true;
    actor.usedBerserkWill = true;
    const spent = actor.rageMarks;
    actor.rageMarks = 0;
    line(state, actor, "狂战意志");
    window.AngelicaBerserkerSkinFX?.berserkWill?.(state, actor, spent);
    window.BattleLog.add(state, `${actor.name} 发动狂战意志，弃置${spent}枚狂战标记。`);
    const drawn = deps?.draw?.(actor, spent, state.battle) ?? 0;
    const drawText = window.BattleDrawFeedback?.action?.(actor, spent, drawn)
      ?? `摸${drawn}张牌`;
    window.BattleLog.add(state, `${actor.name} ${drawText}。`);
    const heal = window.BattleHpValue.healPctStacks(actor, 10, spent);
    const healed = window.BattleHpValue.healCap(actor, heal);
    if (healed > 0) {
      window.BattleHpValue.applyHeal(actor, healed);
      window.BattleStats?.heal?.(state.battle, actor, healed);
      window.EnemySkills?.clearHolyScar?.(state, actor);
      ctx?.pushFloat?.(state.battle, actor.uid, "heal", healed);
      window.EnemySkills?.onHeal?.(state, deps?.draw);
      window.ElranaAceNanaliSkills?.afterHeal?.(state, actor, deps);
      window.BertisGerlotSkills?.refreshArrogance?.(state);
      window.BattleLog.add(state, `${actor.name} 恢复${healed}点生命（${spent}枚×当前生命上限${actor.maxHp}的10%）。`);
    } else {
      window.BattleLog.add(state, `${actor.name} 生命已满，未恢复生命。`);
    }
    return true;
  }
  function handleSpecialCard(state, actor, target, card, deps, ctx) {
    if (card?.berserkWill) return berserkWill(state, actor, deps, ctx);
    return false;
  }
  function afterDamage(state, actor, target, card, hpLoss, deps) {
    // 护甲全额吸收时 hpLoss 为 0，但 blockLoss > 0 仍算「造成伤害 / 受到伤害」，
    // 与疯狂刺刀（carlos-skills.js）同口径，避免打护甲时狂战标记一枚不得。
    if (!(hpLoss > 0 || (deps?.blockLoss || 0) > 0)) return;
    const schedule = deps?.damage?.scheduleAfterDamage;
    const award = () => {
      gainRage(state, actor, "狂战造成伤害", target);
      gainRage(state, target, "狂战受到伤害", actor);
    };
    if (!(deps?.damage?.delayUntilHitSettled?.(state, award)
      || window.BattleDamageLifecycle?.delayUntilHitSettled?.(state, award))) {
      if (typeof schedule === "function") schedule(award);
      else award();
    }
    // 400【罗曼·准备杀戮】觉醒后也获得【嗜血杀戮】：按技能本体判定，
    // 不再只认 luka，避免「有技能文本、无技能效果」。
    if ((actor?.ref === "luka" || hasSkill(actor, "嗜血杀戮")) && isKill(card))
      bloodSlaughter(state, actor, hpLoss, deps);
  }
  function gainRage(state, unit, lineName, target) {
    if (!alive(unit) || unit.ref !== "angelica") return;
    const before = unit.rageMarks || 0;
    unit.rageMarks = Math.min(RAGE_MAX, before + 1);
    line(state, unit, lineName, target);
    window.AngelicaBerserkerSkinFX?.rageGain?.(state, unit, lineName === "狂战受到伤害");
    window.BattleLog.add(state, unit.rageMarks === before
      ? `${unit.name} 狂战标记已达上限${RAGE_MAX}枚，不再获得。`
      : `${unit.name} 获得1枚狂战标记（${unit.rageMarks}）。`);
  }
  function bloodSlaughter(state, actor, hpLoss, deps) {
    line(state, actor, "嗜血杀戮");
    if (actor.hp >= actor.maxHp) { const drawn = deps.draw(actor, 1, state.battle), result = window.BattleDrawFeedback.action(actor, 1, drawn); window.BattleLog.add(state, `${actor.name} 生命已满，嗜血杀戮${actor.drawLockedThisTurn ? result : `改为${result}`}。`); return; }
    const healed = window.BattleHpValue.healCap(actor, hpLoss);
    window.BattleHpValue.applyHeal(actor, healed);
    window.BattleStats?.heal?.(state.battle, actor, healed);
    window.EnemySkills?.clearHolyScar?.(state, actor);
    deps.pushFloat?.(state.battle, actor.uid, "heal", healed);
    window.EnemySkills?.onHeal?.(state, deps.draw);
    window.ElranaAceNanaliSkills?.afterHeal?.(state, actor, deps);
    window.BertisGerlotSkills?.refreshArrogance?.(state);
    window.BattleLog.add(state, `${actor.name} 触发嗜血杀戮，恢复${healed}点生命。`);
  }
  function battleStart(state) {
    (state.battle?.allies || []).filter(u => u.ref === "luka").forEach(u => recoverWolf(state, u, false, "all"));
    (state.battle?.allies || []).filter(u => u.ref === "angelica")
      .forEach(u => window.AngelicaBerserkerSkinFX?.queueEntry?.(state, u));
  }
  function beginTurn(state, unit) {
    if (unit?.ref === "luka") recoverWolf(state, unit, true, "all");
    if (unit?.ref === "angelica") {
      unit.angelicaSlashCount = 0;
      unit.angelicaMightBonus = 0;
      unit.angelicaMightTurn = null;
    }
  }
  function endTurn(state, unit) {
    if (unit?.ref !== "angelica") return;
    if (!unit.angelicaMightBonus && !unit.angelicaSlashCount) return;
    unit.angelicaSlashCount = 0;
    unit.angelicaMightBonus = 0;
    unit.angelicaMightTurn = null;
  }
  function afterCardPlayed(state, actor, card) {
    if (actor?.ref === "luka" && card?.type === "tactic" && !card._lukaChecked) { card._lukaChecked = true; recoverWolf(state, actor, true, "discard"); }
    grantMightBonus(state, actor, card);
  }
  function recoverWolf(state, unit, speak, mode) {
    const inHand = unit.hand.filter(c => c.lukaWolfFang);
    const sources = mode === "discard" ? [unit.discard] : [unit.discard, unit.consumed, unit.deck];
    const found = sources.filter(Boolean).flatMap(p => p.filter(c => c.lukaWolfFang));
    found.forEach(c => sources.forEach(p => { const i = p?.indexOf(c) ?? -1; if (i >= 0) p.splice(i, 1); }));
    if (inHand.length > 1) inHand.slice(1).forEach(c => unit.hand.splice(unit.hand.indexOf(c), 1));
    if (!inHand.length && (found[0] || mode === "all")) {
      const card = found[0] || wolfCard();
      if (state.battle?.animQueue) card._pendingDraw = true;
      unit.hand.push(card); state.battle?.animQueue?.push({ type: "gainCards", uid: unit.uid, side: unit.side, fromUid: unit.uid, count: 1, cards: [card] });
      if (speak) line(state, unit, "狼牙回战");
    }
  }
  return { beforeCardPlayed, modifyOutgoingDamage, canPayIntentWithRage, beforeIntentCost, canUseBerserkWill, handleSpecialCard, afterDamage, battleStart, beginTurn, endTurn, afterCardPlayed };
})();
