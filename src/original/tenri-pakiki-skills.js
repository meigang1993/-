// 【影眼组幻梦师帕琦琦】聚合层：把核心 / 卡牌 / 战斗三个子模块的挂点统一导出。
// 子模块必须先装配；缺文件时显式抛错，禁止静默兜底。
if (!window.TenriPakikiCore || !window.TenriPakikiCards || !window.TenriPakikiCombat)
  throw new Error("[tenri-pakiki-skills] 子模块未装配：core / cards / combat 必须先加载");
window.TenriPakikiSkills = (() => {
  const C = window.TenriPakikiCore, Cards = window.TenriPakikiCards,
    B = window.TenriPakikiCombat;
  return {
    isPakiki: C.isPakiki, alive: C.alive, stat: C.stat, units: C.units,
    findPakiki: C.findPakiki, foesOf: C.foesOf, log: C.log, line: C.line,
    mark: C.mark, unmark: C.unmark, pleasureCard: C.pleasureCard,
    dreamPick: C.dreamPick, discard: C.discard,
    useHappyDream: C.useHappyDream, transferFood: C.transferFood,
    collectFood: C.collectFood, battleStart: C.battleStart, endTurn: C.endTurn,
    onUnitDead: B.onUnitDead,
    aiMove: C.aiMove,
    useSkillCard: Cards.useSkillCard, usePleasureKill: Cards.usePleasureKill,
    useSmallProfit: Cards.useSmallProfit, useGlove: Cards.useGlove,
    resolvePakikiProfit: Cards.resolvePakikiProfit,
    resolvePakikiGluttony: Cards.resolvePakikiGluttony,
    convertHappyToy: Cards.convertHappyToy, revertHappyToy: Cards.revertHappyToy,
    pleasureAmount: C.pleasureAmount, dreamVoidsCard: B.dreamVoidsCard,
    allowResponse: (...args) => window.TenriPakikiAIResponse?.allowResponse?.(...args) ?? true,
    prepare: B.prepare, interceptCard: B.interceptCard,
    interceptConsume: B.interceptConsume, beforeCardPlayed: B.beforeCardPlayed,
    revertCard: B.revertCard,
  };
})();
