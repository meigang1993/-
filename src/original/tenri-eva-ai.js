// 【夏娃重刃】AI：撕裂伤口优先打残血 / 魔王名器淫气耗尽时发动 / 常规杀牌输出。
// 斯安威斯坦、魔王千影杀、迅捷螳螂刀均为结束阶段或伤害出口的自动结算，无需 AI 选牌。
window.TenriEvaAI = (() => {
  if (!window.TenriEvaCore)
    throw new Error("[tenri-eva-ai] 子模块未装配：tenri-eva-core.js 必须先加载");
  const C = window.TenriEvaCore;
  const H = () => window.BattleAIHelpers;
  const U = () => window.CardUtils;
  function aiMove(state, actor, team, foes, rawHand, canPlay, ctx) {
    if (!C.isEva(actor) || !ctx || !H() || !U()) return null;
    const h = H(), u = U();
    const hand = (rawHand || []).filter(c => c && !c._pendingDraw && canPlay(actor, c));
    const aliveFoes = h.alive(foes || []);
    if (!aliveFoes.length) return null;
    // 魔王名器：手牌有消耗牌即可由通用 skillMove 放行（338 起不再要求淫气耗尽）。
    // 这里不抢决策，避免出现「有消耗牌就优先点饰品、把杀牌全挤掉」。
    const kills = hand.filter(c => u.isKillCard(c) && !c.virtual);
    if (!kills.length) return null;
    // 撕裂伤口：优先攻击生命值不满的敌方角色（被动伤害翻倍）。
    const wounded = aliveFoes.filter(f => f.hp < C.maxHp(f));
    const target = wounded.length
      ? h.topBy(wounded, f => -f.hp / 1e6)
      : (ctx.slashTarget?.(actor, foes, kills) || h.targetByPolicy(foes));
    if (!target) return null;
    const card = h.topBy(kills, c => ctx.slashScore(actor, c, target));
    return card ? { card, target } : null;
  }
  return { aiMove };
})();
