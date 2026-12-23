window.BattleCounterTriggers = (() => {
  function entry(payload, unit) {
    return {
      skill: payload.skill, unitUid: unit.uid, unitName: unit.name,
      sourceUid: payload.sourceUid,
      targetUid: payload.targetUid || payload.sourceUid,
      targetUids: Array.isArray(payload.targetUids)
        ? [...payload.targetUids] : null,
      mode: payload.mode || "single",
      count: Math.max(1, payload.count || 1),
    };
  }
  function activateNext(battle) {
    if (!battle || battle.counterTrigger || battle.animQueue?.length) return false;
    const next = battle.counterTriggerQueue?.shift();
    if (!battle.counterTriggerQueue?.length) battle.counterTriggerQueue = null;
    if (!next) return false;
    battle.counterTrigger = next;
    battle.locked = true;
    return true;
  }
  function open(state, payload) {
    const battle = state?.battle;
    const unit = battle?.allies?.find(item => item.uid === payload?.unitUid);
    if (!battle || !unit || unit.hp <= 0
      || !payload?.skill || !payload?.sourceUid) return false;
    // 时停（米尔尤拉【神奇怀表】）：非锁定技（复仇反击/终焉回旋斩等）
    // 同样属于「技能」，被时停者一律不能发动。
    // 注：螺旋桨 290 起已改为锁定技，不再走本面板（自动触发）。
    if (window.MieryulaTimeStop?.isSkillDisabled?.(unit)) return false;
    const prompt = entry(payload, unit);
    if (battle.counterTrigger || battle._counterTriggerResolving
      || battle._damageDepth > 0) {
      (battle.counterTriggerQueue ||= []).push(prompt);
    } else {
      battle.counterTrigger = prompt;
      battle.locked = true;
    }
    window.BattleLog?.add?.(state, `${unit.name} 可以发动${payload.skill}。`);
    return true;
  }
  function resolve(state, use, api = {}) {
    const battle = state?.battle, prompt = battle?.counterTrigger;
    if (!prompt) return false;
    battle.counterTrigger = null;
    const wasLocked = battle.locked;
    battle.locked = false;
    battle._counterTriggerResolving = true;
    const units = battle.allies.concat(battle.enemies);
    const source = units.find(unit => unit.uid === prompt.unitUid);
    const target = units.find(unit => unit.uid === prompt.targetUid);
    const actor = units.find(unit => unit.uid === prompt.sourceUid);
    try {
      if (use && source?.hp > 0) {
        const resolvers = {
          "终焉回旋斩": () => window.GuestCharacterSkills?.resolveEndSpin?.(state, source, actor, api),
          "复仇反击": () => window.BertisGerlotSkills?.resolveRevengeTrigger?.(state, source, target, prompt.count, api, prompt.skill),
          "护母反击": () => window.BertisGerlotSkills?.resolveRevengeTrigger?.(state, source, target, prompt.count, api, prompt.skill),
          "贝尔蒂丝受伤反击": () => window.BertisGerlotSkills?.resolveRevengeTrigger?.(state, source, target, prompt.count, api, prompt.skill),
          "刺刀AK47": () => window.MannySkills?.resolveCounterTrigger?.(state, source, target, api),
          "血色刺伞": () => window.SakuraRisaSkills?.resolveUmbrellaTrigger?.(state, source, api),
          // 兼容 290 前旧存档残留的「螺旋桨」面板；锁定技下不再新建。
          "螺旋桨": () => window.RuinsRelicEffects?.resolvePropeller?.(state, source),
          // 🔵【火龙火箭筒】：结束阶段把所有【杀】置于角色牌上（存储牌）。
          "火龙火箭筒": () => window.TenriJaminSkills?.resolveRocket?.(state, source),
        };
        const resolver = resolvers[prompt.skill];
        if (!resolver) {
          window.BattleLog?.add?.(state, `${prompt.skill} 暂无可用执行器，已取消本次触发。`);
          return false;
        }
        resolver();
      } else {
        window.BattleLog?.add?.(state, `${source?.name || "角色"}跳过${prompt.skill}。`);
      }
    } catch (error) {
      delete battle._counterTriggerResolving;
      activateNext(battle);
      throw error;
    }
    delete battle._counterTriggerResolving;
    api.checkDefeat?.(state);
    api.checkEnd?.(state);
    const settling = battle.pendingVictory || battle.pendingDefeat
      || battle.victoryScreen || battle.defeat || battle.testComplete;
    if (settling) {
      battle.counterTrigger = null;
      battle.counterTriggerQueue = null;
    } else {
      battle.locked = hasPromptLock(battle)
        || (wasLocked && !!battle.counterTriggerQueue?.length);
      activateNext(battle);
    }
    return true;
  }
  function hasPromptLock(battle) {
    return !!(battle.manualDodge || battle.opheliaGuard
      || battle.thunderHammer || battle.dimensionTransfer
      || battle.recklessPrompt || battle.risaEyePrompt || battle.landmineRpsPrompt
      || battle.gerdaComfort || battle.kaiichiShare
      || battle.millerShare || battle.newMoonShare || battle.supportHandoff
      || battle.pakikiProfitPicker || battle.pakikiGluttonyPicker
      || battle.handReveal || battle.manualCounter
      || battle.mannyArmoryPicker || battle.guyAxePicker || battle.wendyTutorPicker
      || battle.ailengDrillPicker || battle.cadicisResponsibility
      || battle.catherineStealPicker
      // 400 复查三：血之狂暴挂起面板必须参与「是否仍有其它挂起」重算，
      // 否则并发弹窗解决时 locked 被误清，玩家能在弹窗期间点手牌出牌。
      || battle.romanRagePicker);
  }
  return {
    open, resolve, activatePending: activateNext, hasPromptLock,
    pending: battle => !!(battle?.counterTrigger
      || battle?.counterTriggerQueue?.length),
  };
})();
