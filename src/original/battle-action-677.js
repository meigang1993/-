// 708 新角色点击链：怪盗神影手点敌方多选 / 取消（同一敌人只取 1 张），
// 与 battle-action-share-selection.js 的挂起态点击同口径。
async function resolveChelseaPhantom(targetUid) {
  const actionState = state;
  const battle = actionState.battle;
  const prompt = battle?.chelseaPhantomHand;
  if (!prompt || !targetUid || battle.selectedCardIndex != null
    || battle.selectedSkillCard) return false;
  const ok = window.ChelseaSkills?.takeFrom?.(actionState, targetUid);
  // 点敌人后多选名单 / 统一发动的 openPick 只写状态，必须重绘一次，
  // 否则已选提示与手牌展示弹窗不出现（真实点击链复现）。
  if (ok) { render(); persist({ battleOperation: true }); }
  return !!ok;
}
