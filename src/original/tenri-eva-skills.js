// 【夏娃重刃】聚合层：把核心 / 技能效果 / 卡牌 / AI 四个子模块的挂点统一导出。
// 子模块必须先装配；缺文件时显式抛错，禁止静默兜底（316 安全拆分纪律）。
if (!window.TenriEvaCore || !window.TenriEvaSkillEffects
  || !window.TenriEvaCards || !window.TenriEvaAI)
  throw new Error("[tenri-eva-skills] 子模块未装配：core / skill-effects / cards / ai 必须先加载");
window.TenriEvaSkills = (() => {
  const C = window.TenriEvaCore, S = window.TenriEvaSkillEffects,
    K = window.TenriEvaCards, A = window.TenriEvaAI;
  return {
    isEva: C.isEva, alive: C.alive, units: C.units, aliveFoes: C.aliveFoes,
    stat: C.stat, maxHp: C.maxHp, log: C.log, line: C.line,
    equipped: C.equipped, hasSkill: C.hasSkill, discard: C.discard,
    isEntitySingleKill: C.isEntitySingleKill, isKill: C.isKill,
    modifyOutgoingDamage: S.modifyOutgoingDamage,
    afterCardPlayed: S.afterCardPlayed, endTurn: S.endTurn,
    suppressesResponse: S.suppressesResponse,
    afterDamage: K.afterDamage, useRampageKill: K.useRampageKill,
    chainExtraTarget: K.chainExtraTarget, useMasterwork: K.useMasterwork,
    handleSkillCard: K.handleSkillCard,
    mantisExtraPickable: K.mantisExtraPickable,
    aiMove: A.aiMove,
  };
})();
