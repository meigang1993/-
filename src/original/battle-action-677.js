// 677 新角色点击链：怪盗神影手点敌方取牌（同一敌人可再点），
// 与 battle-action-share-selection.js 的挂起态点击同口径。
async function resolveChelseaPhantom(targetUid) {
  const actionState = state;
  const battle = actionState.battle;
  const prompt = battle?.chelseaPhantomHand;
  if (!prompt || !targetUid || battle.selectedCardIndex != null
    || battle.selectedSkillCard) return false;
  const ok = window.ChelseaSkills?.takeFrom?.(actionState, targetUid);
  if (ok) persist({ battleOperation: true });
  return !!ok;
}
