// 591 魔后艾恩专属 AI（用户稿三条 aiLogic）
// 挂点：BattleAI.choose 的 characterMoves 首位（与 571 精英 AI 同款，返回 null 交回默认 AI）。
// 不新开出牌入口：返回的牌仍走 BattleAI 既有 canPlay / useCard / autoEnemy 链。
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
    const consumables = (actor.hand || []).filter(c => c && !c._pendingDraw && c.type === "consume");
    if (!consumables.length || actor.usedQueenRapier) return null;
    return { card: { name: "魔后刺剑", type: "tactic", _skill: true,
      queenRapier: true, targetless: true, noIntentCost: true, icon: "⚔️" } };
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
      if (draws.length) return { card: draws[0], target: draws[0].allyTarget ? actor : null };
      const spades = (actor.hand || []).filter(c => c && !c._pendingDraw && c.suit === "♠").length;
      if (spades > 0) return { card: groups[0], target: null };
    }
    // 英雄级【魔后刺剑】由饰品掉落挂载，淫气耗尽后发动。
    const rapier = rapierMove(state, actor, ctx);
    if (rapier) return rapier;
    // ⚔️【回归魔眼】出牌阶段限一次：未记录花色时先开眼。
    if (has(actor, "回归魔眼") && !actor.usedMagicEye && !actor.magicEyeSuit)
      return { card: { name: "回归魔眼", type: "skill", _skill: true,
        magicEye: true, targetless: true, noIntentCost: true, icon: "⚔️" } };
    if (!has(actor, "拉米亚暴虐") && !marked) return null;
    if (kills.length && foes?.length)
      return { card: kills[0], target: foes.find(x => x.hp > 0) || null };
    return null;
  }
  return { aiMove, rapierMove };
})();
