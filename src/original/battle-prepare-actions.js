// 【兽女王之命】准备阶段非锁定技：点击一名其他存活我方角色发动。
// 放弃走底部提示条的 data-skip-extract → BattleSystem.skipPrepareSkill。
async function tryDirectQueenDecree(targetUid) {
  try {
    const b = state.battle, actor = BattleSystem.active(b);
    const target = b?.allies.find(u => u.uid === targetUid
      && u.uid !== actor?.uid && u.hp > 0);
    if (!b || b.phase !== 1 || b.awaitingQueenDecreeUid !== actor?.uid
      || b.selectedCardIndex != null || b.selectedSkillCard || !target
      || BattleEffects.animating) return false;
    await BattleSystem.resolveQueenDecree(state, targetUid, render);
    return true;
  } catch (err) { battleActionError("兽女王之命处理失败", err); return false; }
}
async function tryDirectExtract(targetUid) {
  try {
    const b = state.battle, actor = BattleSystem.active(b), target = b?.allies.find(u => u.uid === targetUid);
    if (!b || b.phase !== 1 || b.awaitingExtractUid !== actor?.uid || b.selectedCardIndex != null || b.selectedSkillCard || target?.side !== "ally" || target.gender !== "male") return false;
    if (!BattleSystem.selectExtract(state) || !BattleSystem.chooseTarget(state, targetUid)) return false;
    await playSelectedCard(() => BattleSystem.skipExtract(state, render)); return true;
  } catch (err) { battleActionError("榨取精华处理失败", err); return false; }
}
// 453 复查：尸鬼飞袭按榨取精华发动方式——点敌人头像即选技能卡 + 指定目标，
// 走标准 useCard 链；底部提示条只留「跳过（不发动）」。
async function tryDirectSwoop(targetUid) {
  try {
    const b = state.battle, actor = BattleSystem.active(b), target = b?.enemies.find(u => u.uid === targetUid && u.hp > 0);
    if (!b || b.phase !== 1 || b.awaitingFusedGirlSwoopUid !== actor?.uid || b.selectedCardIndex != null || b.selectedSkillCard || !target || BattleEffects.animating) return false;
    if (!BattleSystem.selectPrepareSkill(state, "尸鬼飞袭") || !BattleSystem.chooseTarget(state, targetUid)) return false;
    await playSelectedCard(() => BattleSystem.skipPrepareSkill(state, render)); return true;
  } catch (err) { battleActionError("尸鬼飞袭处理失败", err); return false; }
}
async function tryDirectSpeedAssault(targetUid) {
  try {
    const b = state.battle, actor = BattleSystem.active(b), target = b?.enemies.find(u => u.uid === targetUid && u.hp > 0);
    if (!b || ![1, 6].includes(b.phase) || b.awaitingSpeedAssaultUid !== actor?.uid || b.selectedCardIndex != null || b.selectedSkillCard || !target) return false;
    if (!BattleSystem.selectPrepareSkill(state, "神速之袭") || !BattleSystem.chooseTarget(state, targetUid)) return false;
    await playSelectedCard(() => BattleSystem.skipPrepareSkill(state, render)); return true;
  } catch (err) { battleActionError("神速之袭处理失败", err); return false; }
}
async function tryDirectMimic(targetUid) {
  try {
    const b = state.battle, actor = BattleSystem.active(b), target = b?.allies.concat(b.enemies).find(u => u.uid === targetUid && u.hp > 0);
    if (!b || b.phase !== 1 || b.awaitingMimicUid !== actor?.uid || b.selectedCardIndex != null || b.selectedSkillCard || !target || target.uid === actor.uid) return false;
    if (!BattleSystem.selectMimic(state) || !BattleSystem.chooseTarget(state, targetUid)) return false;
    await playSelectedCard(() => BattleSystem.skipPrepareSkill(state, render)); return true;
  } catch (err) { battleActionError("模仿之音处理失败", err); return false; }
}
async function tryDimensionTransfer(targetUid) {
  try {
    const actionState = state, b = actionState.battle;
    if (!b?.dimensionTransfer
      || window.MannySkills?.dimensionTransferVisible?.(b) === false) return false;
    const target = targetUid == null ? null : b.enemies.find(u => u.uid === targetUid
      && u.hp > 0 && u.uid !== b.dimensionTransfer?.actorUid);
    if (targetUid != null && !target) return false;
    if (!await BattleSystem.resolveDimensionTransfer(actionState, targetUid, render)) return false;
    if (window.state !== actionState) return true;
    if (BattleEffects.settlementBlocked?.(actionState)) {
      render(); persist({ battleOperation: true }); return true;
    }
    render(); persist({ battleOperation: true }); return true;
  } catch (err) { battleActionError("次元转移处理失败", err); return true; }
}
async function confirmMannyArmory() {
  try {
    const b = state.battle, actor = BattleSystem.active(b), card = b?.selectedSkillCard;
    if (!b || !actor || !card || BattleEffects.animating) return;
    if (b.pendingTargetUid == null) b.pendingTargetUid = actor.uid;
    await playSelectedCard();
  } catch (err) { battleActionError("次元军火库确认失败", err); }
}
function chooseMannyWeapon(weaponId) {
  const b = state.battle, actor = b && BattleSystem.active(b);
  if (!b?.mannyArmoryPicker || !actor || actor.uid !== b.mannyArmoryPicker.uid || actor.usedMannyArmory) return;
  MannySkills.activateArmory(state, actor, weaponId); BattleSystem.checkEnd(state);
  render(); setTimeout(() => persist({ battleOperation: true }), 0);
}
// 642【龙眼双刃斧】：玩家侧选一张【杀】牌复制为临时牌 / 本回合不发动。
function chooseGuyAxeCard(index) {
  const b = state.battle, actor = b && BattleSystem.active(b);
  if (!b?.guyAxePicker || !actor || actor.uid !== b.guyAxePicker.uid) return;
  if (!window.DemonCastleGuySkills?.chooseAxe?.(state, actor, index)) return;
  BattleSystem.checkEnd(state);
  render(); setTimeout(() => persist({ battleOperation: true }), 0);
}
function chooseGuyAxeSkip() {
  const b = state.battle, actor = b && BattleSystem.active(b);
  if (!b?.guyAxePicker || !actor) return;
  b.guyAxePicker = null;
  actor.usedDragonEyeAxe = true;
  render(); setTimeout(() => persist({ battleOperation: true }), 0);
}
function chooseWendyTutorCard(name) {
  if (!state.battle?.wendyTutorPicker || state.battle.wendyTutorPicker.cardName) return;
  if (WendyCadicisSkills.chooseTutorCard(state, name)) render();
}
function chooseAilengDrillTarget(uid) {
  if (!state.battle?.ailengDrillPicker) return;
  if (!GuestCharacterSkills.resolveBattleDrill(state, uid)) return;
  BattleSystem.checkEnd(state); render(); setTimeout(() => persist({ battleOperation: true }), 0);
}
function chooseCatherineReceiver(uid) {
  if (!state.battle?.catherineStealPicker) return;
  if (!window.CatherineSkills?.chooseReceiver?.(state, uid)) return;
  BattleSystem.checkEnd(state); render(); setTimeout(() => persist({ battleOperation: true }), 0);
}
// 渴血杀戮（米尔尤拉）：牌名只能从牌库里挑，故这一步保留弹窗；
// 选定后进入「点击敌方角色」环节，与解答迷惑同口径，不再弹第二层窗口。
function chooseMieryulaSlashCard(name) {
  if (!state.battle?.mieryulaBloodthirstPicker
    || state.battle.mieryulaBloodthirstPicker.cardName) return;
  if (!window.MieryulaSkills?.chooseBloodthirstCard?.(state, name)) return;
  // 728：群体/无目标虚拟牌在选牌名这一步就直接打出（不再点敌方角色），
  // 与「点敌人」收口路径同口径补战斗结束判定与存档，避免最后一击后不结算。
  if (!state.battle?.mieryulaBloodthirstPicker) {
    BattleSystem.checkEnd(state);
    render();
    setTimeout(() => persist({ battleOperation: true }), 0);
    return;
  }
  render();
}
function chooseMieryulaSkip() {
  if (!state.battle?.mieryulaBloodthirstPicker) return;
  if (!window.MieryulaSkills?.cancelBloodthirst?.(state)) return;
  render(); setTimeout(() => persist({ battleOperation: true }), 0);
}
async function skipCadicisResponsibility() {
  const actionState = state;
  if (!actionState.battle?.cadicisResponsibility
    || window.WendyCadicisSkills?.responsibilityVisible?.(
      actionState.battle) === false) return;
  if (!window.WendyCadicisSkills?.skipResponsibility?.(actionState)) return;
  render(); await BattleActionGuard.whenIdleSafe?.();
  if (window.state !== actionState) return;
  await BattleSystem.continueAfterCadicisResponsibility(actionState, render);
  if (window.state !== actionState) return;
  BattleSystem.checkEnd(actionState); render();
  setTimeout(() => persist({ battleOperation: true }), 0);
}
async function chooseCadicisGive(index) {
  const actionState = state;
  if (!actionState.battle?.cadicisResponsibility
    || window.WendyCadicisSkills?.responsibilityVisible?.(
      actionState.battle) === false) return;
  if (!WendyCadicisSkills.resolveResponsibility(actionState, index)) return;
  render(); await BattleActionGuard.whenIdleSafe?.();
  if (window.state !== actionState) return;
  if (actionState.battle?.cadicisResponsibility) {
    render(); setTimeout(() => persist({ battleOperation: true }), 0); return;
  }
  await BattleSystem.continueAfterCadicisResponsibility(actionState, render);
  if (window.state !== actionState) return;
  BattleSystem.checkEnd(actionState); render();
  setTimeout(() => persist({ battleOperation: true }), 0);
}
