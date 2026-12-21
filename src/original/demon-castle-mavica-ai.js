// 620 四大将玛薇卡专属 AI
// 挂点：BattleAI.choose 的专属决策位（与 606/616 同款），返回 null 即落回通用评分链。
// 598 契约：每条带 card 的返回必须带合法 target，否则 autoEnemy 视为停止出牌。
// 616 纪律：专属 AI 只做前置差异化决策，常规出牌一律交回通用评分链，不空转。
window.DemonCastleMavicaAI = (() => {
  const S = () => window.DemonCastleMavicaSkills;
  const stopped = u => !!window.MieryulaTimeStop?.isSkillDisabled?.(u);
  const equipped = (state, u, n) => !!window.RelicSystem?.hasEquipped?.(state, u, n);
  const canPlay = (ctx, a, c) => !ctx?.canPlay || ctx.canPlay(a, c);
  const foesOf = (state, actor) => (state?.battle?.[actor.side === "enemy" ? "allies" : "enemies"] || [])
    .filter(u => u.hp > 0);

  function aiMove(state, actor, mates, foes, rawHand, canPlayFn, ctx) {
    if (!S()?.isMavica?.(actor) || stopped(actor) || !ctx) return null;
    const s = state?.battle === window.state?.battle ? state : window.state;
    const hand = (rawHand || []).filter(c => c && !c._pendingDraw && canPlay(ctx, actor, c));
    const foesAlive = (foes || foesOf(state, actor)).filter(u => u && u.hp > 0);
    // ① 英雄级【阿娜温女王母乳】：有 2 张同花色牌且有不满血队友时优先发动。
    if (!actor.usedAlwenQueenMilk && equipped(s, actor, "阿娜温女王母乳")) {
      const team = actor.side === "enemy" ? s.battle?.enemies : s.battle?.allies;
      const hurt = (team || []).some(u => u && u.hp > 0 && u.hp < (u.maxHp || u.stats?.maxHp || 0));
      const hasPair = hand.some((a, i) => hand.slice(i + 1).some(b => S().sameSuit(a, b)));
      if (hurt && hasPair) return { card: { name: "阿娜温女王母乳", type: "tactic",
        _skill: true, alwenQueenMilk: true, targetless: true,
        noIntentCost: true, icon: "⚔️" }, target: actor };
    }
    // ② 【花妖秘药】：我方有已死亡的其他角色时优先复活。
    const elixir = hand.find(c => c.flowerElixir);
    if (elixir) {
      const team = actor.side === "enemy" ? s.battle?.enemies : s.battle?.allies;
      const dead = (team || []).find(u => u && u.hp <= 0 && u.uid !== actor.uid);
      if (dead) return { card: elixir, target: dead };
    }
    // ③ 其余（风杀 / 单体杀 / 魔王城战术牌 / 消耗牌）全部交回通用评分链。
    return null;
  }
  return { aiMove, canPlay };
})();
