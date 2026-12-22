// 633 四大将凯西姆专属 AI
// 挂点：BattleAI.choose 的专属决策位（与 606/616/620 同款），返回 null 即落回通用评分链。
// 598 契约：每条带 card 的返回必须带合法 target，否则 autoEnemy 视为停止出牌。
// 616 纪律：专属 AI 只做前置差异化决策，常规出牌一律交回通用评分链，不空转。
window.DemonCastleKasimAI = (() => {
  const S = () => window.DemonCastleKasimSkills;
  const C = () => window.DemonCastleKasimCommon;
  const canPlay = (ctx, a, c) => !ctx?.canPlay || ctx.canPlay(a, c);

  function aiMove(state, actor, mates, foes, rawHand, canPlayFn, ctx) {
    if (!C()?.isKasim?.(actor) || C().stopped(actor) || !ctx) return null;
    const s = state?.battle === window.state?.battle ? state : window.state;
    const b = s?.battle;
    const hand = (rawHand || []).filter(c => c && !c._pendingDraw && canPlay(ctx, actor, c));
    const alive = (C().aliveFoes(actor, b) || []).filter(u => u && u.hp > 0);
    // ① 【人鱼圣水】：同阵营有负面标记 / 状态牌时优先净化。633 四轮复查：
    // 原本排在 ④，会被 ① 水牢术抢先，而水牢术的「弃置两张牌」按手牌顺序取，
    // 会把人鱼圣水当弃牌消耗掉 —— 真实 autoEnemy 链实测队友带毒/翻面却整场
    // 没被净化。判据走 hasNegativeMark 单一真相源（含字段型徽章），与置灰同源。
    const water = hand.find(c => c.mermaidHolyWater);
    if (water) {
      const ally = C().teamOf(actor, b)
        .find(u => u && u.hp > 0 && C().hasNegativeMark?.(u));
      if (ally) return { card: water, target: ally };
    }
    // ② 【人鱼肉】：残血（低于 60% 上限）时优先吃，恢复与上限提升同批生效。
    // 633 英雄级怪物池实机：原排 ④ 会被 ③ 水牢术抢先，而水牢术按手牌顺序
    // 弃 2 张，把人鱼肉当弃牌消耗掉 —— 残血凯西姆整场吃不到、上限也不提升。
    // 与 ① 人鱼圣水同族，消耗牌一律前置到水牢术之前。
    const flesh = hand.find(c => c.mermaidFlesh);
    if (flesh && C().H().hp(actor) < C().H().maxHp(actor) * 0.6)
      return { card: flesh, target: actor };
    // ③ ⚔️【水牢术】：优先对可见手牌最多的敌方发动，逼其弃对应花色或摸牌翻面。
    if (S()?.canWaterPrison?.(s, actor) && alive.length) {
      const target = alive.reduce((best, u) =>
        C().visible(u).length > C().visible(best).length ? u : best, alive[0]);
      return { card: { name: "水牢术", type: "skill", _skill: true,
        waterPrison: true, noIntentCost: true, icon: "⚔️" }, target };
    }
    // ④ ⚔️【海神之叉】：手中无【杀】时指定残血敌方打复合伤害。
    if (S()?.canSeaGodFork?.(s, actor) && alive.length) {
      const target = alive.reduce((best, u) => u.hp < best.hp ? u : best, alive[0]);
      return { card: { name: "海神之叉", type: "skill", _skill: true,
        seaGodFork: true, noIntentCost: true, icon: "⚔️" }, target };
    }
    return null;
  }
  return { aiMove, canPlay };
})();
