// 591 魔后艾恩专属 AI（用户稿三条 aiLogic）
// 挂点：BattleAI.choose 的专属决策位（597 提到通用饰品技能之前，与 596 帕琦琦同款）。
// 不新开出牌入口：返回的牌仍走 BattleAI 既有 canPlay / useCard / autoEnemy 链。
// 598 契约（真实 autoEnemy 实机查出）：autoEnemy 以 !move.target 作为「停止出牌」
// 信号，故本模块每条带 card 的返回都必须带合法 target；无明确目标一律给 actor
// （与 BattleAISkillEvaluation.skillTarget 的 targetless / charge / drawCards 口径、
// 以及全库 571/488/490 专属 AI 惯例一致），群体杀给存活敌方目标供群体扩散与指向线。
// 596 实机只直调 aiMove 取 card.name、canPlay 恒 true，从未过 autoEnemy 循环，
// 才让「回归魔眼 / 魔天剑制 / 魔后刺剑」三条分支漏了 target、真实战斗一开眼就整段不出牌。
window.DemonCastleBossAI = (() => {
  const U = () => window.CardUtils;
  const stopped = u => !!window.MieryulaTimeStop?.isSkillDisabled?.(u);
  const has = (u, n) => !!u?.skills?.some(k => k.name === n);
  const units = s => (s?.battle?.allies || []).concat(s?.battle?.enemies || []);
  const isEin = u => window.DemonCastleBossSkills?.isEin?.(u);
  const marks = (u, owner) => window.DemonCastleBossSkills?.marks?.(u, owner) || 0;
  const drawCard = c => (c?.drawCards || 0) > 0 || (c?.drawTeam || 0) > 0;
  const entity = c => U()?.isEntityCard?.(c);

  // 英雄级【魔后刺剑】：没有淫气后发动（饰品主动技卡，按 582 置灰口径同款）。
  function rapierMove(state, actor, ctx) {
    if (actor?.intent > 0 || !ctx) return null;
    if (!window.RelicSystem?.hasEquipped?.(state, actor, "魔后刺剑")) return null;
    const consumables = window.DemonCastleBossCardEffects?.consumablesOf?.(actor)
      || (actor.hand || []).filter(c => c && !c._pendingDraw && c.type === "consume");
    if (!consumables.length || actor.usedQueenRapier) return null;
    return { card: { name: "魔后刺剑", type: "tactic", _skill: true,
      queenRapier: true, targetless: true, noIntentCost: true, icon: "⚔️" },
      target: actor };
  }

  function aiMove(state, actor, mates, foes, rawHand, canPlay, ctx) {
    if (!isEin(actor) || stopped(actor) || !ctx) return null;
    const u = U();
    const hand = (rawHand || []).filter(c => c && !c._pendingDraw && canPlay(actor, c));
    const charge = hand.find(c => c.charge);
    const entitySingle = c => entity(c) && u?.isSingleKill?.(c);
    const kills = hand.filter(entitySingle);
    const groups = hand.filter(c => entity(c) && u?.isGroupKillCard?.(c));
    const draws = hand.filter(drawCard);
    const alive = units(state).filter(x => x.hp > 0);
    // 【拉米亚暴虐】优先蓄力，再用单体【杀】打持有暴虐标记的目标。
    const marked = alive.find(x => x.side !== actor.side && marks(x, actor) > 0);
    if (has(actor, "拉米亚暴虐")) {
      if (charge) return { card: charge, target: actor };
      if (marked && kills.length) return { card: kills[0], target: marked };
    }
    // 【魔天剑制】优先摸牌类手牌，之后再使用群体【杀】牌。
    if (has(actor, "魔天剑制") && groups.length) {
      if (draws.length) return { card: draws[0], target: actor };
      const spades = (actor.hand || []).filter(c => c && !c._pendingDraw && c.suit === "♠").length;
      if (spades > 0) return { card: groups[0],
        target: foes?.find(x => x.hp > 0) || actor };
    }
    // 英雄级【魔后刺剑】由饰品掉落挂载，淫气耗尽后发动。
    const rapier = rapierMove(state, actor, ctx);
    if (rapier) return rapier;
    // ⚔️【回归魔眼】出牌阶段限一次：未记录花色时先开眼。
    if (has(actor, "回归魔眼") && !actor.usedMagicEye && !actor.magicEyeSuit)
      return { card: { name: "回归魔眼", type: "skill", _skill: true,
        magicEye: true, targetless: true, noIntentCost: true, icon: "⚔️" },
        target: actor };
    if (!has(actor, "拉米亚暴虐") && !marked) return null;
    if (kills.length && foes?.length)
      return { card: kills[0], target: foes.find(x => x.hp > 0) || null };
    return null;
  }
  return { aiMove, rapierMove, isEin };
})();
