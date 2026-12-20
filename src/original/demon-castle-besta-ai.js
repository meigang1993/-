// 606 破灭者贝丝妲专属 AI（用户稿「优先发动此技能」）
// 挂点：BattleAI.choose 的专属决策位，抢在通用饰品技能之前（597/598 同款）。
// 598 契约：autoEnemy 以 !move.target 为「停止出牌」信号，故每条带 card 的返回
// 都必须带合法 target；无明确目标给 actor，群体杀给存活敌方目标。
window.DemonCastleBestaAI = (() => {
  const S = () => window.DemonCastleBestaSkills;
  const stopped = u => !!window.MieryulaTimeStop?.isSkillDisabled?.(u);
  const units = s => (s?.battle?.allies || []).concat(s?.battle?.enemies || []);
  const drawn = c => (c?.drawCards || 0) > 0;

  function aiMove(state, actor, mates, foes, rawHand, canPlay, ctx) {
    if (!S()?.isBesta?.(actor) || stopped(actor) || !ctx) return null;
    const s = state?.battle === window.state?.battle ? state : window.state;
    const hand = (rawHand || []).filter(c => c && !c._pendingDraw && canPlay(actor, c));
    const alive = units(state).filter(u => u.hp > 0);
    // ① 优先发动【暗影奇袭】：选有手牌的敌方目标，次数按出牌阶段开始黑牌数。
    const raidTarget = (foes || alive.filter(u => u.side !== actor.side))
      .find(u => u && u.hp > 0 && S().canShadowRaid(s, actor, u));
    if (raidTarget) return { card: { name: "暗影奇袭", type: "skill", _skill: true,
      shadowRaid: true, noIntentCost: true, icon: "⚔️" }, target: raidTarget };
    // ② 英雄级【妈妈母乳】：先生成 2 张虚无【暗杀】再出杀。
    if (!actor.usedMotherMilk && S().equipped(s, actor, "妈妈母乳")
      && !hand.some(c => c.darkAssassination)) return { card: { name: "妈妈母乳",
        type: "tactic", _skill: true, motherMilk: true, targetless: true,
        noIntentCost: true, icon: "⚔️" }, target: actor };
    // ③ 暗杀 / 普通杀牌输出，优先带诅咒的暗杀；冰哈酒先手免淫气。
    const ice = hand.find(c => c.iceHaLiquor);
    if (ice && hand.some(c => c.type === "slash" && !c.noIntentCost))
      return { card: ice, target: actor };
    const kill = hand.find(c => c.darkAssassination && c.type === "slash")
      || hand.find(c => c.type === "slash");
    if (kill) {
      const target = (foes || alive.filter(u => u.side !== actor.side))
        .find(u => u.hp > 0) || actor;
      return { card: kill, target };
    }
    const draw = hand.find(drawn);
    if (draw) return { card: draw, target: actor };
    return null;
  }
  return { aiMove };
})();
