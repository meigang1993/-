// 677 新角色点击链：怪盗神影手点敌方取牌（同一敌人可再点），
// 与 battle-action-share-selection.js 的挂起态点击同口径。
async function resolveChelseaPhantom(targetUid) {
  const actionState = state;
  const battle = actionState.battle;
  const prompt = battle?.chelseaPhantomHand;
  if (!prompt || !targetUid || battle.selectedCardIndex != null
    || battle.selectedSkillCard) return false;
  const ok = window.ChelseaSkills?.takeFrom?.(actionState, targetUid);
  // 697：点敌人后 openPick 只写 b.handReveal / targetUid，必须重绘一次，
  // 否则手牌展示弹窗与「已指定目标」提示都不出现，玩家无法选牌（真实点击链复现）。
  if (ok) { render(); persist({ battleOperation: true }); }
  return !!ok;
}
