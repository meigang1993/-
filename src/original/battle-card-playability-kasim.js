// 633 四大将凯西姆 · 出牌置灰子模块（316 安全拆分，用户「创建几个文件防行数」口径）
// battle-card-playability.js 已逼近 189 行硬约束：凯西姆四张新牌的置灰判据
// 整体搬到这里，主文件 canPlay 只加一处可选链转发，不改既有判定顺序。
// 判据与结算 / 专属 AI 共用 DemonCastleKasimSkills / DemonCastleKasimCommon 单一真相源；
// 模块缺失时不置灰，避免 VM 夹具误拦（同 IvandiCommon / consumablesOf 口径）。
window.BattleCardPlayabilityKasim = (() => {
  const sameSide = (battle, actor) =>
    actor?.side === "enemy" ? (battle?.enemies || []) : (battle?.allies || []);
  const hasStatusCard = u => (u?.hand || []).some(c => !c._pendingDraw
    && window.BattleStatusCardRegistry?.isStatus?.(c));
  // 633 四轮复查：与专属 AI 共用 hasNegativeMark 单一真相源（含字段型徽章
  // 圣痕 / 脆弱），避免「AI 想净化、置灰却拦下」或漏掉非 statuses 标记。
  const hasNegative = u => !!window.DemonCastleKasimCommon?.hasNegativeMark?.(u);

  function blocked(actor, card, battle) {
    const S = window.DemonCastleKasimSkills;
    if (!S) return false;
    // 【水牢术】/【海神之叉】：共用结算与专属 AI 的发动条件。
    if (card.waterPrison || card.seaGodFork) {
      const state = window.state?.battle === battle ? window.state : { battle };
      const ready = card.waterPrison ? S.canWaterPrison?.(state, actor)
        : S.canSeaGodFork?.(state, actor);
      if (!ready) return true;
    }
    // 【人鱼圣水】：同阵营没有状态牌 / 负面标记可清时置灰（309 嘲讽同款）。
    if (card.mermaidHolyWater && !sameSide(battle, actor)
      .some(u => u && u.hp > 0 && (hasStatusCard(u) || hasNegative(u)))) return true;
    return false;
  }
  return { blocked, hasStatusCard, hasNegative };
})();
