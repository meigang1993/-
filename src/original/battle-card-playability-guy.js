// 642 四大将盖伊 · 出牌置灰子模块（316 安全拆分，用户「创建几个文件防行数」口径）
// battle-card-playability.js 已逼近 189 行硬约束：盖伊两张主动饰品卡与
// 【狂野杀】的置灰判据整体搬到这里，主文件 canPlay 只加一处可选链转发。
// 判据与结算 / 专属 AI 共用 DemonCastleGuySkills 单一真相源；模块缺失时不置灰，
// 避免 VM 夹具误拦（同 BattleCardPlayabilityKasim 口径）。
window.BattleCardPlayabilityGuy = (() => {
  function blocked(actor, card, battle) {
    const S = window.DemonCastleGuySkills;
    if (!S) return false;
    const state = window.state?.battle === battle ? window.state : { battle };
    // ⚔️【龙眼双刃斧】：装备 + 限一次 + 手中有【杀】牌，三者共用 canDragonEyeAxe。
    if (card?.dragonEyeAxe && !S.canDragonEyeAxe?.(state, actor)) return true;
    // ⚔️【霸龙女王母乳】：装备 + 限一次 + 手中无【杀】牌，共用 canDragonQueenMilk。
    if (card?.dragonQueenMilk && !S.canDragonQueenMilk?.(state, actor)) return true;
    return false;
  }
  return { blocked };
})();
