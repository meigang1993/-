// 【夏娃重刃】战斗主链路挂点（从 battle-combat.js 拆出，避免主文件越过 189 行）。
// 只做转发与返回值约定；缺聚合层时惰性放行，不影响其它副本。
window.BattleCombatEvaHooks = (() => {
  const skills = () => window.TenriEvaSkills;
  // 专用结算：大乱杀 / 魔王名器。放在战报之后、看破响应之前。
  function handleSkillCard(state, actor, target, card, api = {}) {
    return !!skills()?.handleSkillCard?.(state, actor, target, card, api);
  }
  return { handleSkillCard };
})();
