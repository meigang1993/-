// 642 二轮：出牌阶段三条 playPhaseStart 挂点收口，避免 battle-share-flow 与
// battle-turn-input 各抄一份（enterPlayPhase / 暗影奇袭两处关键挂点仍留原处）。
window.BattlePlayPhaseHooks = (() => {
  function hooks(state, unit) {
    window.SakuraRisaSkills?.playPhaseStart?.(state, unit);
    window.RuinsEnemySkills?.landmineRps?.playPhaseStart?.(state, unit);
  }
  return { hooks };
})();
