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
    // 🔵 魔王千影杀：按本回合使用过的【杀】牌数，对全体敌方造成等量次攻击力伤害。
    const count = unit.evaSlashThisTurn || 0;
    unit.evaSlashThisTurn = 0;
    if (count > 0) {
      const foes = aliveFoes(state, unit);
      if (foes.length) {
        line(state, unit, "魔王千影杀");
        window.BattleTargetLine?.mark?.(state, unit, foes, "魔王千影杀");
        log(state, `${unit.name} 发动魔王千影杀：本回合使用过${count}张【杀】，对${foes.length}名敌方各造成${count}次攻击力伤害。`);
        const dmg = api.damage || window.BattleSystem?.damage;
        const payload = { type: "skill", name: "魔王千影杀", magicDamage: false,
          skipDamageModify: true, ignoreResponse: true, _evaShadowSlash: true };
        const amount = stat(unit, "attack");
        foes.forEach(foe => {
          for (let i = 0; i < count && alive(foe); i++) {
            dmg?.(state, foe, amount, "魔王千影杀", unit, { ...payload });
          }
        });
      }
    }
    // ⭐ 斯安威斯坦：额外行动回合。
    if (b.tenriEvaExtraTurnUid === unit.uid) {
      delete b.tenriEvaExtraTurnUid;
      return true;
    }
    const roundNo = b.roundNo || 1;
    if (unit.evaExtraRoundNo === roundNo || !Array.isArray(b.roundOrder)) return true;
    unit.evaExtraRoundNo = roundNo;
    const index = Number.isInteger(b.roundIndex) ? b.roundIndex : b.roundOrder.length;
    b.roundOrder.splice(index, 0, unit.uid);
    b.tenriEvaExtraTurnUid = unit.uid;
    line(state, unit, "斯安威斯坦");
    log(state, `${unit.name} 发动斯安威斯坦，结束阶段后额外获得一个行动回合。`);
    return true;
  }

  // ⭐ 斯安威斯坦：额外回合里使用实体杀牌时，敌方角色不可响应。
  // 与「女王威压」同并入点（battle-damage-resolution.js 的 no-response 判据）。
  function suppressesResponse(state, actor, card) {
    const b = state?.battle;
    if (!b || b.tenriEvaExtraTurnUid !== actor?.uid || !isEva(actor)) return false;
    if (!card || !window.CardUtils?.isEntityCard?.(card) || !isKill(card)) return false;
    if (!card._evaNoResponseLogged) {
      card._evaNoResponseLogged = true;
      line(state, actor, "斯安威斯坦·不可响应");
    }
    return true;
  }
  return { modifyOutgoingDamage, afterCardPlayed, endTurn, suppressesResponse };
})();
