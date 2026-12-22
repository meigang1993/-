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
    // ① 英雄级【阿娜温女王母乳】：630 用户口径「只有我方任意角色不满血才会使用」。
    // 必要条件走 S().hasHurtAlly 单一真相源（BattleHpValue clean/maxHp，同阵营存活角色）；
    // 充分侧仍是装备 + 限一次 + 2 张同花色牌，三者齐备才由专属 AI 返回母乳卡，
    // 其余情况全部交回通用评分链，且通用饰品/技能位对母乳卡保持全屏蔽（623 防空转）。
    if (!actor.usedAlwenQueenMilk && equipped(s, actor, "阿娜温女王母乳")
      && S()?.hasHurtAlly?.(s, actor)) {
      // 630：不满血是必要条件，2 张同花色牌是充分侧条件，二者齐备才返回母乳卡。
      const hasPair = !!S().milkPair(actor);
      if (hasPair) return { card: { name: "阿娜温女王母乳", type: "tactic",
        _skill: true, alwenQueenMilk: true, targetless: true,
        noIntentCost: true, icon: "⚔️" }, target: actor };
    }
    // ② 【花妖秘药】：我方有已死亡的其他角色时优先复活。
    const elixir = hand.find(c => c.flowerElixir);
    if (elixir) {
      const team = actor.side === "enemy" ? s.battle?.enemies : s.battle?.allies;
      // 629：628 归零即死后，0 上限死者不可复活；AI 不得反复点注定失败的秘药。
      const dead = (team || []).find(u => u && u.hp <= 0 && u.uid !== actor.uid
        && S()?.canReviveWithElixir?.(u));
      if (dead) return { card: elixir, target: dead };
    }
    // ③ 其余（风杀 / 单体杀 / 魔王城战术牌 / 消耗牌）全部交回通用评分链。
    return null;
  }
  return { aiMove, canPlay };
})();
