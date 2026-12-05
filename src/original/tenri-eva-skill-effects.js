// 【夏娃重刃】三技能结算：撕裂伤口 / 斯安威斯坦 / 魔王千影杀。
// 全部通过聚合层 TenriEvaSkills 转发；不直接改战斗主文件，只留可选链挂点。
window.TenriEvaSkillEffects = (() => {
  if (!window.TenriEvaCore)
    throw new Error("[tenri-eva-skill-effects] 子模块未装配：tenri-eva-core.js 必须先加载");
  const C = window.TenriEvaCore;
  const { isEva, alive, aliveFoes, stat, maxHp, log, line, hasSkill, isKill } = C;

  // ⭐ 撕裂伤口：使用单体【杀】牌对「生命值不满」的目标造成伤害时翻倍。
  // 挂在统一伤害数值修正链（battle-damage-resolution-modifiers.js），覆盖所有
  // 走 attack 流程与直连 damage 的单体杀；技能牌/虚拟技能载荷不算「使用杀牌」。
  // 341 修复：CardUtils.isKillCard 按「名字以杀结尾」判定，魔王千影杀的技能
  // 伤害载荷（type:"skill" / skipDamageModify / _evaShadowSlash）会被误判成单体
  // 【杀】牌，导致千影杀第一段把目标打成残血、后面每段都被翻倍（2 段 120→180）。
  // 技能牌载体已有 _skill，这里补齐「技能伤害载荷」口径：只认玩家/AI 打出的
  // 真实牌（type 为 slash 等实体类型），不认 type:"skill" 的纯结算载荷。
  function modifyOutgoingDamage(state, actor, target, amount, card) {
    if (!isEva(actor) || !hasSkill(actor, "撕裂伤口") || !card || card._skill
      || card.type === "skill" || card._evaShadowSlash
      || !window.CardUtils?.isSingleKillCard?.(card)) return amount;
    if (!target || target.hp >= maxHp(target)) return amount;
    if (!card._evaTearLogged) {
      card._evaTearLogged = true;
      line(state, actor, "撕裂伤口", target);
      log(state, `${actor.name} 的撕裂伤口触发，对生命值不满的${target.name}造成的杀牌伤害翻倍。`);
    }
    return amount * 2;
  }

  // 本回合使用的【杀】牌数（魔王千影杀用）。afterCardPlayed 由续跑钩子转发。
  function afterCardPlayed(state, actor, target, card) {
    if (!isEva(actor) || !card || card._evaCounted) return;
    // 391：isKill 按「牌名以杀结尾」判定，会把 type:"skill" 的技能伤害载荷
    // （【魔王千影杀】自己 / 其它技能直伤）误计成用杀数；341 已在撕裂伤口
    // 补过同款排除，这里补齐。技能载荷不是「使用的牌」，绝不计入。
    if (card.type === "skill" || card._evaShadowSlash) return;
    card._evaCounted = true;
    if (!isKill(card) || card._skipUseKillTriggers) return;
    actor.evaSlashThisTurn = (actor.evaSlashThisTurn || 0) + 1;
  }

  // 结束阶段：斯安威斯坦（每轮限一次额外行动回合）+ 魔王千影杀（按本回合用杀数）。
  // 额外回合由 roundOrder 插入实现（与 1124 号镰刀同口径）；额外回合结束时
  // 不再追加新回合，避免无限连锁，并按 roundNo 保证下一轮可再发动。
  function endTurn(state, unit, api = {}) {
    if (!isEva(unit) || !alive(unit)) return true;
    const b = state?.battle;
    if (!b) return true;
    const roundNo = b.roundNo || 1;
    // 390：本次结束阶段是否属于「同轮的额外回合」。必须在 389 守卫清理
    // tenriEvaExtraTurnUid 之前取，否则读不到。
    const isExtraTurn = b.tenriEvaExtraTurnUid === unit.uid
      && b.tenriEvaExtraRoundNo === roundNo;
    // 🔵 魔王千影杀：按本回合使用过的【杀】牌数，对全体敌方造成等量次攻击力伤害。
    // 390 用户拍板：每轮只在【主回合】结束阶段发动一次。额外回合是独立回合、
    // 也有自己的结束阶段，旧口径会一轮发动两次（主 + 额外），等于一轮两次全体攻击。
    // 额外回合的用杀数照常清零（不计入下一轮），但不在这里发动。
    // 391：清零仍保留在结束阶段，但真正的跨回合防线在回合开始
    // BattleTurnState.resetBeginTurn（与全库 ...ThisTurn 同口径）。结束阶段被
    // 时停整段跳过 / 单位阵亡提前 return / 弹窗挂起后丢失时，只有回合开始清零
    // 才能保证下一轮不读到残留，不在本模块另造轮次判据（会与夹具直接赋值冲突）。
    const count = unit.evaSlashThisTurn || 0;
    unit.evaSlashThisTurn = 0;
    if (count > 0 && !isExtraTurn && unit.evaShadowRoundNo !== roundNo) {
      unit.evaShadowRoundNo = roundNo;
      const foes = aliveFoes(state, unit);
      if (foes.length) {
        // 384：按【机枪扫杀】口径「一次性指定所有敌方角色」——发动瞬间把全体
        // 存活敌方 uid 写进载荷，一段伤害就是全体各挨一次，共 count 段；
        // 不再是「按目标分组把同一名敌人连打 count 次」。目标线由 mark 一次画全。
        const targetUids = foes.map(u => u.uid);
        line(state, unit, "魔王千影杀");
        window.BattleTargetLine?.mark?.(state, unit, foes, "魔王千影杀");
        log(state, `${unit.name} 发动魔王千影杀：本回合使用过${count}张【杀】，一次性指定${foes.length}名敌方角色，各造成${count}次攻击力伤害。`);
        const dmg = api.damage || window.BattleSystem?.damage;
        const payload = { type: "skill", name: "魔王千影杀", magicDamage: false,
          skipDamageModify: true, ignoreResponse: true, _evaShadowSlash: true,
          allTargets: targetUids, targetUids, aoeLineShown: true };
        const amount = stat(unit, "attack");
        // 385：count 段 × 全体目标的伤害动作整体入反应队列。裸双重循环在
        // 受击方弹窗置 locked 后，后续段/目标会被 damage 的 locked 分支吞成 0；
        // 入队后解锁由 resumeInterruptedActions 补跑，段数与目标数都不丢。
        const actions = [];
        for (let i = 0; i < count; i++) {
          const living = foes.filter(alive);
          if (!living.length) break;
          living.forEach((foe, ti) => {
            actions.push(window.BattleReactionQueue?.damageAction?.(unit, foe,
              amount, "魔王千影杀", { ...payload, nextTargetIndex: ti + 1 }));
          });
        }
        const queued = actions.length && actions.every(Boolean)
          && window.BattleReactionQueue?.enqueue?.(state, actions);
        if (queued) window.BattleReactionQueue.flush?.(state, dmg);
        else for (let i = 0; i < count; i++) {
          const living = foes.filter(alive);
          if (!living.length) break;
          living.forEach(foe => dmg?.(state, foe, amount,
            "魔王千影杀", unit, { ...payload }));
        }
      }
    }
    // ⭐ 斯安威斯坦：额外行动回合。
    // 389：标记按轮次绑定。额外回合若因时停跳过 / 阵亡 / 读档等原因没走到
    // 自己的结束阶段，tenriEvaExtraTurnUid 会残留到下一轮；旧逻辑无条件
    // return，会把下一轮本该有的额外回合吞掉，且 suppressesResponse 会
    // 拿残留标记误压主回合的实体杀牌。同轮才是「额外回合正常收尾」。
    // roundNo 已在函数开头统一取（390 千影杀判据与这里共用同一轮次口径）。
    if (b.tenriEvaExtraTurnUid === unit.uid) {
      delete b.tenriEvaExtraTurnUid;
      const sameRound = b.tenriEvaExtraRoundNo === roundNo;
      delete b.tenriEvaExtraRoundNo;
      if (sameRound) return true;
      // 跨轮残留：只清理，继续本轮的额外回合判定，不吞掉本轮。
    }
    if (unit.evaExtraRoundNo === roundNo || !Array.isArray(b.roundOrder)) return true;
    unit.evaExtraRoundNo = roundNo;
    const index = Number.isInteger(b.roundIndex) ? b.roundIndex : b.roundOrder.length;
    b.roundOrder.splice(index, 0, unit.uid);
    b.tenriEvaExtraTurnUid = unit.uid;
    b.tenriEvaExtraRoundNo = roundNo;
    line(state, unit, "斯安威斯坦");
    log(state, `${unit.name} 发动斯安威斯坦，结束阶段后额外获得一个行动回合。`);
    return true;
  }

  // ⭐ 斯安威斯坦：额外回合里使用实体杀牌时，敌方角色不可响应。
  // 与「女王威压」同并入点（battle-damage-resolution.js 的 no-response 判据）。
  function suppressesResponse(state, actor, card) {
    const b = state?.battle;
    if (!b || b.tenriEvaExtraTurnUid !== actor?.uid || !isEva(actor)) return false;
    // 389：额外回合标记必须属于当前轮，跨轮残留不能误压主回合的实体杀牌。
    if (b.tenriEvaExtraRoundNo !== (b.roundNo || 1)) return false;
    if (!card || !window.CardUtils?.isEntityCard?.(card) || !isKill(card)) return false;
    if (!card._evaNoResponseLogged) {
      card._evaNoResponseLogged = true;
      line(state, actor, "斯安威斯坦·不可响应");
    }
    return true;
  }
  return { modifyOutgoingDamage, afterCardPlayed, endTurn, suppressesResponse };
})();
