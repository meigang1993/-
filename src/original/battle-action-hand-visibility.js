window.BattleActionHandVisibility = (() => {
  const kaiichiShareVisible = battle =>
    !!battle?.kaiichiShare && (window.HoshinoSkills?.shareVisible?.(battle) ?? true);
  const dimensionTransferVisible = battle =>
    !!battle?.dimensionTransfer
    && (window.MannySkills?.dimensionTransferVisible?.(battle) ?? true);
  const responsibilityVisible = battle =>
    !!battle?.cadicisResponsibility
    && (window.WendyCadicisSkills?.responsibilityVisible?.(battle) ?? true);

  function expectedHandOwner(battle) {
    const borrowChoice = ["borrowSlashChoice", "borrowGainChoice"]
      .includes(battle?.handReveal?.mode);
    return (borrowChoice ? battle.handReveal.targetUid : null)
      || (dimensionTransferVisible(battle) ? battle.dimensionTransfer.mannyUid : null)
      || (kaiichiShareVisible(battle) ? battle.kaiichiShare.unitUid : null)
      || (responsibilityVisible(battle) ? battle.cadicisResponsibility.cadicisUid : null)
      || battle?.newMoonShare?.unitUid
      || battle?.millerShare?.unitUid
      || battle?.supportHandoff?.unitUid
      // 700【命运邪眼】挂起：手牌区展示埃米尔本人，不是当前行动角色。
      || battle?.fateEyePrompt?.emilUid
      || BattleSystem.active(battle)?.uid
      || "";
  }

  function cardMatchesHandOwner(card, battle) {
    const renderedUid = card.closest(".active-hand")?.dataset.handOwner || "";
    return renderedUid && renderedUid === String(expectedHandOwner(battle));
  }

  function queuePromptCard(label, key, cardNode, task, idleOptions = {}) {
    const actionState = state;
    const battle = actionState.battle;
    const prompt = battle?.[key];
    if (!prompt) return false;
    return BattleActionGuard.runWhenIdle(label, task, {
      control: cardNode,
      isCurrent: () => window.state === actionState
        && actionState.battle === battle && battle[key] === prompt,
      // 737：与 728/735 同口径，挂起态排队入口默认不等动画链空闲。
      skipBattleEffectsIdle: true,
      ...idleOptions,
    });
  }

  return {
    kaiichiShareVisible, dimensionTransferVisible, responsibilityVisible,
    expectedHandOwner, cardMatchesHandOwner, queuePromptCard,
  };
})();
