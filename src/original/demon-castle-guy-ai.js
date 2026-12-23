// 642 四大将盖伊专属 AI
// 挂点：BattleAI.choose 的专属决策位（与 606/620/633 同款），返回 null 即落回通用评分链。
// 598 契约：每条带 card 的返回必须带合法 target，否则 autoEnemy 视为停止出牌。
// 616 纪律：专属 AI 只做前置差异化决策，常规出牌一律交回通用评分链，不空转；
// 两张主动饰品卡由 DemonCastleGuyCommon.activeSkill 在通用饰品/技能位全屏蔽。
window.DemonCastleGuyAI = (() => {
  const S = () => window.DemonCastleGuySkills;
  const C = () => window.DemonCastleGuyCommon;
  const canPlay = (ctx, a, c) => !ctx?.canPlay || ctx.canPlay(a, c);
  const foesOf = (state, actor) => (state?.battle?.[actor.side === "enemy" ? "allies" : "enemies"] || [])
    .filter(u => u.hp > 0);

  function aiMove(state, actor, mates, foes, rawHand, canPlayFn, ctx) {
    if (!C()?.isGuy?.(actor) || C().stopped(actor) || !ctx) return null;
    const s = state?.battle === window.state?.battle ? state : window.state;
    const hand = (rawHand || []).filter(c => c && !c._pendingDraw && canPlay(ctx, actor, c));
    const foesAlive = (foes || foesOf(state, actor)).filter(u => u && u.hp > 0);
    // ① 【霸龙女王母乳】：手中无【杀】时先补牌，避免空手停摆。
    if (S()?.canDragonQueenMilk?.(s, actor))
      return { card: { name: "霸龙女王母乳", type: "tactic", _skill: true,
        dragonQueenMilk: true, targetless: true, noIntentCost: true,
        icon: "⚔️" }, target: actor };
    // ② 【远古记忆】：手上有能造成伤害的战术牌时先蓄一层，再交回通用链打出。
    const memory = hand.find(c => c.ancientMemory);
    const damageTactic = hand.find(c => c.type === "tactic" && !c.ancientMemory
      && (c.power > 0 || c.duel || c.magicDuel || c.magicBullet
        || c.demonInvasion || c.hybridAttack));
    if (memory && damageTactic) return { card: memory, target: actor };
    // ③ 【龙眼双刃斧】：每回合发动一次复制【杀】牌（限次在 canDragonEyeAxe）。
    if (S()?.canDragonEyeAxe?.(s, actor))
      return { card: { name: "龙眼双刃斧", type: "tactic", _skill: true,
        dragonEyeAxe: true, targetless: true, noIntentCost: true,
        icon: "⚔️" }, target: actor };
    // ④ 【狂野杀】：优先打残血目标，摸到的【杀】牌能续上下一轮出牌。
    const wild = hand.find(c => c.wildSlash);
    if (wild && foesAlive.length && (actor.intent || 0) > 0) {
      const target = foesAlive.reduce((best, u) => u.hp < best.hp ? u : best, foesAlive[0]);
      return { card: wild, target };
    }
    return null;
  }
  return { aiMove, canPlay };
})();
