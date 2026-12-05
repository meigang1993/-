// 【被合体的食尸鬼少女们】统一聚合器：现有挂点只加一行转发，
// 全部逻辑留在 core / cards / ai 三个独立文件，避免已有文件行数增大。
window.TenriGhoulSkills = (() => {
  const C = () => window.TenriGhoulCore;
  const K = () => window.TenriGhoulCards;
  const A = () => window.TenriGhoulAI;
  return {
    battleStart: state => C()?.battleStart?.(state),
    beginTurn: (state, unit) => !!C()?.beginTurn?.(state, unit),
    preventDeath: (state, unit) => !!C()?.preventDeath?.(state, unit),
    beforeCardPlayed: (state, actor, card) =>
      K()?.beforeCardPlayed?.(state, actor, card),
    beforeKillTargeted: (state, actor, target, card) =>
      C()?.beforeKillTargeted?.(state, actor, target, card),
    handleSkillCard: (state, actor, target, card, api) =>
      !!K()?.handleSkillCard?.(state, actor, target, card, api),
    resumeGhoulSwarm: (state, ctx) => C()?.resumeGhoulSwarm?.(state, ctx),
    aiMove: (...args) => A()?.aiMove?.(...args) || null,
  };
})();
