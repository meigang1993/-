window.BattleSessionSettlement = ({
  cleanupBattlePrompts, clearBattleLog, getCombat,
}) => {
  function directMissionReward(state, battle) {
    if (!Array.isArray(state.log)) state.log = [];
    const missions = Array.isArray(GameData.missions) ? GameData.missions : [];
    const mission = missions.find(item => item.id === battle.missionId);
    const gold = mission?.reward?.gold;
    if (mission && mission.reward && Number.isSafeInteger(gold) && gold >= 0) {
      return { mission, gold };
    }
    const message = "任务奖励数据异常，奖励未写入。请重试结算。";
    battle.pendingVictory = false;
    battle.settlementError = message;
    window.BattleVictory?.open(state);
    if (state.log[0] !== message) state.log.unshift(message);
    window.dzmm?.toast?.error?.(message);
    return null;
  }

  // 395：直接改写 unit.hp 的自损代价（【增援部队】等）不走 damage 链，
  // 不会写 defeatedEnemyIds。副本结算 settleDungeon 要求击败名单与节点敌人
  // 完全一致，缺一个就 rejected —— 点「继续探索」会停在胜利界面回不了地图，
  // 首次击败该精英的卡牌解锁也会一起丢。胜利结算入口按最终血量统一补齐，
  // 与 lifecycle.markDefeated 同口径（敌方 / hp<=0 / 有 id / 非待复活 / 去重），
  // 覆盖所有同类直接扣血致死路径，不改战斗过程逻辑。
  function syncDefeatedEnemies(battle) {
    if (!battle || !Array.isArray(battle.enemies)) return;
    const ids = battle.defeatedEnemyIds ||= [];
    battle.enemies.forEach(enemy => {
      if (enemy?.side !== "enemy" || enemy.hp > 0 || !enemy.id
        || window.SakuraRisaSkills?.pendingRevival?.(enemy)
        || ids.includes(enemy.id)) return;
      ids.push(enemy.id);
    });
  }

  async function finishBattle(state, win, skipVictory = false) {
    // 时停标记若在战斗结束时仍未解除，GameBGM 的 suspend 令牌会永久残留，
    // 回到大厅后整局静音（suspends 非空就一直 pause）。这里无条件清理。
    window.MieryulaTimeStop?.clear?.(state);
    if (!win) {
      getCombat().checkDefeat(state);
      return;
    }
    const battle = state.battle;
    if (!battle) return false;
    syncDefeatedEnemies(battle);
    if (!battle.pendingVictory && !skipVictory) {
      cleanupBattlePrompts(battle);
      if (state.battle !== battle) return false;
      battle.pendingVictory = true;
      battle.locked = true;
      return;
    }
    cleanupBattlePrompts(battle);
    if (state.battle !== battle) return false;
    battle.pendingVictory = false;
    if (!skipVictory && !battle.victoryScreen) {
      window.BattleVictory?.open(state);
      return;
    }
    if (battle.test) {
      clearBattleLog(state);
      battle.locked = true;
      battle.testComplete = true;
      battle.selectedCardIndex = null;
      battle.selectedCostCardIndex = null;
      battle.selectedBagIndexes = null;
      battle.pendingTargetUid = null;
      state.log.unshift("测试完成。");
      return;
    }
    if (battle.exploration) {
      const settled = await window.DungeonSystem?.completeBattle(state, true);
      if (settled) return;
      if (state.battle !== battle) return false;
      battle.pendingVictory = false;
      window.BattleVictory?.open(state);
      state.log.unshift("副本结算失败，请在胜利界面重试。");
      return;
    }
    const reward = directMissionReward(state, battle);
    if (!reward) return false;
    const { mission, gold } = reward;
    delete battle.settlementError;
    state.resources.gold = window.GameStoreSaveLimits.addResource(
      state.resources.gold, gold
    );
    if (mission.kind === "limited") {
      if (!Array.isArray(state.completed)) state.completed = [];
      if (!state.completed.includes(mission.id)) state.completed.push(mission.id);
    }
    clearBattleLog(state);
    state.log.unshift(`胜利，获得莉莉丝元${gold}。`);
    window.BattleFX?.leave?.(state);
    state.view = "hall";
    state.battle = null;
    return true;
  }

  return finishBattle;
};
