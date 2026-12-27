window.MachineFactorySkills = deps => {
  const { alive, stat, black, hpPct, markStatus, drawJudge } = deps;
  function prepare(state, unit, damage, nextAnim) {
    if (unit.ai !== "mechanical_bull_king" || !unit.annihilationMode) return false;
    const targets = alive(state.battle.allies);
    const amount = stat(unit, "attack");
    const card = CardUtils.fromEntity("机枪扫杀", {
      allTargets: targets.map(target => target.uid),
      aoeLineShown: true,
    });
    state.battle.animQueue?.push({
      type: "virtualPlay",
      id: `frenzy${nextAnim?.() || Date.now()}`,
      uid: unit.uid,
      targetUids: card.allTargets,
      card,
      enemyLine: unit.side === "enemy",
      show: true,
    });
    window.EnemySkills?.beforeKillUsed?.(state, unit, card);
    const actions = targets.map(target => ({
      kind: "damage", actorUid: unit.uid, targetUid: target.uid, amount,
      source: "歼灭模式·狂热机枪", card: { ...card }, prepareGroupKill: true,
    }));
    if (window.BattleReactionQueue?.enqueue?.(state, actions)) window.BattleReactionQueue.flush(state, damage);
    else targets.forEach(target => damage(state, target, amount, "歼灭模式·狂热机枪", unit, window.EnemySkills?.prepareGroupKillTarget?.(state, unit, target, card) || card));
    window.BattleLines?.skill(state, unit, "狂热机枪");
    window.BattleTargetLine?.mark?.(state, unit, targets, "狂热机枪");
    window.BattleLog.add(state, `${unit.name} 发动狂热机枪，我方全体遭到扫射。`);
    return true;
  }
  function hammerMove(actor) {
    if (actor.ai !== "mechanical_bull_king" || !actor.annihilationMode || actor.hammerUsed || hpPct(actor) >= .8) return null;
    return { card: { name: "恐怖巨锤", _skill: true, bullHammer: true, targetless: true }, target: actor };
  }
  function useHammer(state, actor, damage) {
    actor.hammerUsed = true;
    window.BattleLines?.skill(state, actor, "恐怖巨锤");
    window.BattleLog.add(state, `${actor.name} 发动恐怖巨锤，我方全体进行拼花。`);
    const targets = alive(state.battle.allies);
    window.BattleTargetLine?.mark?.(state, actor, targets, "恐怖巨锤");
    const actions = targets.map(target => ({ kind: "machineHammer", actorUid: actor.uid, targetUid: target.uid }));
    if (window.BattleReactionQueue?.enqueue?.(state, actions)) window.BattleReactionQueue.flush(state, damage);
    else targets.forEach(target => resolveHammerTarget(state, actor, target, damage));
    return true;
  }
  function resolveHammerTarget(state, actor, target, damage) {
    const { actorCard, targetCard, success: hit } = window.BattlePileStats.clash(actor, target);
    const event = { type: "clash", ...window.BattlePileStats.clashSnapshot({ actorCard, targetCard }), a: actorCard?.suit || "无", t: targetCard?.suit || "无", result: hit ? "成功" : "抵抗", targetUid: hit ? target.uid : null, id: window.GameRandom.id("cl"), uid: target.uid };
    state.battle.lastClash = event; state.battle.animQueue?.push(event);
    if (hit) damage(state, target, stat(actor, "attack"), "歼灭模式·恐怖巨锤", actor, { name: "恐怖巨锤", type: "skill", ignoreResponse: true });
    return true;
  }
  function absorbDefense(state, target, amount, effectMeta = null) {
    if (target.ai !== "mechanical_bull_king" || !target.defenseSystem) return { absorbed: 0, rest: amount };
    // 时停：防御系统是机械牛王的锁定技，且是在它自己回合之外（我方攻击时）触发的，
    // 跳过回合挡不住。被时停期间不再吸收伤害，也不会进入湮灭模式。
    if (window.MieryulaTimeStop?.isSkillDisabled?.(target)) return { absorbed: 0, rest: amount };
    const absorbed = Math.min(target.defenseSystem, amount);
    const rest = amount - absorbed;
    target.defenseSystem -= absorbed;
    const annihilationCommit = !target.defenseSystem && !target.annihilationMode
      ? activateAnnihilation(state, target) : null;
    window.BattleSystem?.pushFloat?.(
      state.battle,
      target.uid,
      target.defenseSystem ? "defense" : "defense-break",
      absorbed,
      false,
      0,
      null,
      null,
      { ...(rest ? null : effectMeta), ...(annihilationCommit ? { commit: annihilationCommit } : null) },
    );
    if (!target.defenseSystem) state.battle.lastArmorBreakUid = target.uid;
    if (annihilationCommit && !state.battle.animQueue) annihilationCommit();
    return { absorbed, rest };
  }
  function activateAnnihilation(state, target) {
    target.annihilationMode = true;
    return () => {
      if (!state.battle || target._annihilationPresented) return;
      target._annihilationPresented = true;
      markStatus(target, "歼灭");
      state.battle.bgmOverride = target.annihilationBgm;
      window.BattleLines?.skill(state, target, "歼灭模式");
      window.BattleLog.add(state, `${target.name} 防御系统崩溃，歼灭模式启动！`);
    };
  }
  // 参数名用 damageCard：函数体内已有 const { card } = drawJudge(...)，重名会解析报错。
  function afterDamage(state, actor, target, hpLoss, damage, damageCard = null) {
    // 407 口径：电磁反制装置由【实体牌或虚拟牌造成的伤害】触发，不再限制为【杀】牌
    // （与【心血之咒】同口径，回技能文本「受到伤害后」的本意）。
    // 判定集中走 CardUtils.isEntityOrVirtualCard：实体牌（含战术牌、转换牌）与
    // 虚拟牌都算；type:"skill" 的纯技能伤害载荷、燃烧/毒/感电等状态 DOT 一律不反制。
    // 不接 306 的杀牌统一判据——那会把实体战术牌挡掉，与本次需求不符。
    // 反击自身生成的虚拟杀仍算虚拟牌伤害，但反制执行体打的是 type:"skill" 载荷，
    // 不会二次触发本装置，不存在 A→B→A 自激。
    if (!hpLoss || target.ai !== "mechanical_bull_king" || !target.annihilationMode
      || hpPct(target) >= .6 || actor?.hp <= 0 || actor.uid === target.uid
      // 637：受击判定类技能，判定者（本装置拥有者）被击杀后不再触发判定。
      // hpPct=0 满足「低于 60%」的旧条件，死者仍会 drawJudge 反制（毒花击杀实测）。
      || !window.BattleCounterattackRules?.canJudgeOnHit?.(target, target)
      || !window.CardUtils?.isEntityOrVirtualCard?.(damageCard)) return;
    window.BattleLines?.skill(state, target, "电磁反制装置");
    // 478 全库漏网复查：与 473 以牙还牙同款的「受实体/虚拟牌伤害后」独立发动，
    // 台词名不是技能本体 / 饰品 / 技能卡定义，cast 的 hasSkill 守卫会拒绝，
    // 也没有技能卡 / 虚拟牌可走 record；按 373 同款 mark 补指向伤害来源的线。
    window.BattleTargetLine?.mark?.(state, target, actor, "电磁反制装置");
    // 698：台词 / 目标线前置只跑一次，改判挂起后 step 从本张判定重入。
    const step = () => {
    const judged = drawJudge(state.battle, target, "电磁反制装置", black, step);
    if (!judged) return;  // 命运邪眼挂起中，等 pick 续跑
    const { card, success } = judged;
    window.BattleLog.add(state, `${target.name} 电磁反制判定：${card.suit}${card.name}，${success ? "反制成功" : "未触发"}。`);
    if (success) {
      damage?.(state, actor, 3 + stat(target, "attack"), "电磁反制装置", target, {
        name: "电磁反制装置",
        type: "skill",
        ignoreResponse: true,
        skipDamageModify: true,
        shock: true,
      });
    }
    };
    step();
  }
  function endTurn(unit) {
    if (unit.ai === "mechanical_bull_king") unit.hammerUsed = false;
  }
  return { prepare, hammerMove, useHammer, resolveHammerTarget, absorbDefense, afterDamage, endTurn };
};
