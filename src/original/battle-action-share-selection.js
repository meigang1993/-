function shareCurrent(actionState, battle, key, prompt, allowCleared = false) {
  return window.state === actionState && actionState.battle === battle
    && (battle?.[key] === prompt || allowCleared && battle?.[key] == null);
}

async function resolveGerdaComfort(targetUid) {
  const actionState = state;
  const battle = actionState.battle;
  const prompt = battle?.gerdaComfort;
  if (!prompt) return false;
  const valid = targetUid && battle.allies.some(unit =>
    unit.uid === targetUid && unit.uid !== prompt.unitUid && unit.hp > 0);
  if (targetUid && !valid) return false;
  if (!shareCurrent(actionState, battle, "gerdaComfort", prompt)) return false;
  await BattleSystem.resolveGerdaComfort(actionState, targetUid, render);
  if (!shareCurrent(actionState, battle, "gerdaComfort", prompt, true)) return false;
  render();
  persist({ battleOperation: true });
  return true;
}

async function resolveKaiichiShare(targetUid) {
  const actionState = state;
  const battle = actionState.battle;
  const prompt = battle?.kaiichiShare;
  if (!prompt) return false;
  const valid = targetUid && (prompt.indexes || []).length > 0
    && battle.allies.some(unit => unit.uid === targetUid && unit.uid !== prompt.unitUid && unit.hp > 0);
  if (targetUid && !valid) return false;
  if (!shareCurrent(actionState, battle, "kaiichiShare", prompt)) return false;
  await BattleSystem.resolveKaiichiShare(actionState, targetUid, render);
  if (!shareCurrent(actionState, battle, "kaiichiShare", prompt, true)) return false;
  render();
  persist({ battleOperation: true });
  return true;
}

async function resolveNewMoonShare(targetUid) {
  const actionState = state;
  const battle = actionState.battle;
  const prompt = battle?.newMoonShare;
  if (!prompt) return false;
  const valid = targetUid
    && battle.allies.some(unit => unit.uid === targetUid && unit.uid !== prompt.unitUid && unit.hp > 0);
  if (targetUid && !valid) return false;
  if (!shareCurrent(actionState, battle, "newMoonShare", prompt)) return false;
  await BattleSystem.resolveNewMoonShare(actionState, targetUid, render);
  if (!shareCurrent(actionState, battle, "newMoonShare", prompt, true)) return false;
  render();
  persist({ battleOperation: true });
  return true;
}

async function resolveMillerShare(targetUid) {
  const actionState = state;
  const battle = actionState.battle;
  const prompt = battle?.millerShare;
  if (!prompt) return false;
  const valid = targetUid
    && battle.allies.some(unit => unit.uid === targetUid && unit.uid !== prompt.unitUid && unit.hp > 0);
  if (targetUid && !valid) return false;
  if (!shareCurrent(actionState, battle, "millerShare", prompt)) return false;
  await BattleSystem.resolveMillerShare(actionState, targetUid, render);
  if (!shareCurrent(actionState, battle, "millerShare", prompt, true)) return false;
  render();
  persist({ battleOperation: true });
  return true;
}

// 战斗演练（艾伦格）交牌：与半魅魔血/新月之歌同口径，点击队友直接交出。
// 原先走居中弹窗选人，现统一为「提示条 + 点队友」，弹窗已删除。
async function resolveAilengDrill(targetUid) {
  const actionState = state;
  const battle = actionState.battle;
  const prompt = battle?.ailengDrillPicker;
  if (!prompt) return false;
  const valid = targetUid
    && battle.allies.some(unit => unit.uid === targetUid
      && unit.uid !== prompt.actorUid && unit.hp > 0);
  if (targetUid && !valid) return false;
  if (!shareCurrent(actionState, battle, "ailengDrillPicker", prompt)) return false;
  const ok = window.GuestAilengSkills?.resolveBattleDrill?.(actionState, targetUid);
  if (!ok) return false;
  if (!shareCurrent(actionState, battle, "ailengDrillPicker", prompt, true)) return false;
  // 战斗演练也可能是在支援 / 零头小利解锁后由收尾钩子弹出，解锁后必须继续
  // 跑余下的 afterCardPlayed 钩子与克罗研究记录，否则后面的链条会停住。
  await window.BattleSystem?.resumeInterruptedActions?.(actionState);
  render();
  persist({ battleOperation: true });
  return true;
}

// 窃取（凯瑟琳）：指定敌方角色后不再弹居中窗口，改为点击我方其他角色决定接收者，
// 与战斗演练、解答迷惑交牌保持同一口径（放弃按钮走 chooseCatherineReceiver(null)）。
async function resolveCatherineSteal(targetUid) {
  const actionState = state;
  const battle = actionState.battle;
  const prompt = battle?.catherineStealPicker;
  if (!prompt || !targetUid) return false;
  const valid = battle.allies.some(unit => unit.uid === targetUid
    && unit.uid !== prompt.actorUid && unit.hp > 0);
  if (!valid) return false;
  if (!shareCurrent(actionState, battle, "catherineStealPicker", prompt)) return false;
  if (!window.CatherineSkills?.chooseReceiver?.(actionState, targetUid)) return false;
  if (!shareCurrent(actionState, battle, "catherineStealPicker", prompt, true)) return false;
  render();
  persist({ battleOperation: true });
  return true;
}

// 渴血杀戮（米尔尤拉）：选定牌名后不再弹第二层窗口，改为点击敌方角色
// 打出该牌名的虚拟牌（不消耗淫气）。牌名只能从牌库挑，故牌名阶段仍保留弹窗。
async function resolveMieryulaBloodthirst(targetUid) {
  const actionState = state;
  const battle = actionState.battle;
  const prompt = battle?.mieryulaBloodthirstPicker;
  if (!prompt?.cardName || !targetUid) return false;
  const ctx = { useCard: window.BattleSystem?.useCard };
  if (!window.MieryulaSkills?.useBloodthirstVirtual?.(actionState, targetUid, ctx)) {
    return false;
  }
  if (window.state !== actionState || actionState.battle !== battle) return false;
  BattleSystem.checkEnd(actionState);
  render();
  persist({ battleOperation: true });
  return true;
}

// 【支援】仁德式：使用后选牌 → 点队友直接交出（无确认界面）；点自己/敌人/未选牌保持挂起，「不交」只结束挂起。
async function resolveSupportHandoff(targetUid) {
  const actionState = state;
  const battle = actionState.battle;
  const prompt = battle?.supportHandoff;
  if (!prompt) return false;
  const actor = battle.allies.find(unit => unit.uid === prompt.unitUid && unit.hp > 0);
  const chosen = battle.supportCardIndex != null
    ? actor?.hand?.[battle.supportCardIndex] : null;
  const valid = !!targetUid && !!actor && !!chosen && !chosen._pendingDraw
    && battle.allies.some(unit => unit.uid === targetUid
      && unit.uid !== prompt.unitUid && unit.hp > 0);
  if (targetUid && !valid) return false;
  if (!shareCurrent(actionState, battle, "supportHandoff", prompt)) return false;
  // 挂起解除：交牌成功才补跑【克罗研究记录】，补跑目标须改成其他队友（否则 excludeSelf 失败）。
  const finish = async (completed, receiverUid = null) => {
    battle.supportHandoff = null;
    battle.supportCardIndex = null;
    const pending = actionState.battle?.krowRepeatResume;
    if (pending) {
      if (completed) {
        const mate = battle.allies.find(unit => unit.uid === receiverUid && unit.hp > 0)
          || battle.allies.find(unit => unit.uid !== prompt.unitUid && unit.hp > 0);
        if (mate) pending.targetUid = mate.uid;
      } else actionState.battle.krowRepeatResume = null;
    }
    // 统一续跑卡牌收尾钩子与研究记录，不推进回合，玩家仍在自己的出牌阶段。
    await window.BattleSystem?.resumeInterruptedActions?.(actionState);
    BattleSystem.checkEnd(actionState);
    render(); persist({ battleOperation: true });
  };
  if (!targetUid) {
    window.BattleLog?.add?.(actionState, `${actor?.name || "角色"} 未交出手牌，【支援】已使用。`);
    await finish(false);
    return true;
  }
  const receiver = battle.allies.find(unit => unit.uid === targetUid);
  const ok = window.TenriJaminSkills?.useSupport?.(actionState, actor, receiver,
    { card: { _supportCard: chosen } });
  if (!ok || window.state !== actionState || actionState.battle !== battle) return false;
  await finish(true, receiver.uid);
  return true;
}

async function resolveWendyTutor(targetUid) {
  const actionState = state;
  const battle = actionState.battle;
  const prompt = battle?.wendyTutorPicker;
  if (!prompt?.cardName || !targetUid) return false;
  if (!window.WendyCadicisSkills?.chooseTutorCard?.(actionState, null, targetUid)) {
    return false;
  }
  if (window.state !== actionState || actionState.battle !== battle) return false;
  BattleSystem.checkEnd(actionState);
  render();
  persist({ battleOperation: true });
  return true;
}
