window.BattleActionHandBindings = (() => {
  const {
    kaiichiShareVisible, dimensionTransferVisible, responsibilityVisible,
    cardMatchesHandOwner, queuePromptCard,
  } = window.BattleActionHandVisibility;

  function bindCards() {
    document.querySelectorAll("[data-card-index]").forEach(card => {
      card.onclick = event => handleCardClick(event, card);
      card.ondblclick = event => handleCardDoubleClick(event, card);
      bindCardDrag(card);
    });
  }

  async function handleCardClick(event, cardNode) {
    event.stopPropagation();
    const index = Number(cardNode.dataset.cardIndex);
    const battle = state.battle;
    if (!cardMatchesHandOwner(cardNode, battle)) {
      render();
      return;
    }
    // 700 命运邪眼：挂起时在 locked 早退之前交给手牌区点牌分流模块。
    if (battle?.fateEyePrompt) {
      return window.BattleActionFateEyePick?.handle?.(state, index, cardNode, render, persist);
    }
    // 【支援】挂起分牌态：牌已使用离手，手牌区点任意 1 张 = 选要交出的牌，
    // 不落到猜拳 / 弃牌 / 选中出牌源等既有分支；再点一次取消选择。
    if (battle?.supportHandoff) {
      return queuePromptCard(
        "支援选牌失败", "supportHandoff", cardNode,
        () => {
          const actor = BattleSystem.active(state.battle);
          const card = actor?.hand[index];
          if (!card || card._pendingDraw) return;
          const b = state.battle;
          b.supportCardIndex = b.supportCardIndex === index ? null : index;
          render();
        },
      );
    }
    if (["borrowSlashChoice", "borrowGainChoice"].includes(battle?.handReveal?.mode)) {
      return BattleActionGuard.run("借刀杀人选牌失败", async ({ state: actionState, isCurrent }) => {
        await BattleSystem.resolveHandReveal(actionState, index, render);
        if (!isCurrent()) return false;
        render();
        await BattleEffects.whenIdle?.();
        if (!isCurrent()) return false;
        render();
        persist({ battleOperation: true });
      }, { control: cardNode });
    }
    if (dimensionTransferVisible(battle)) {
      return queuePromptCard(
        "次元转移选牌失败", "dimensionTransfer", cardNode,
        () => { if (MannySkills.selectDimensionTransferCard(state, index)) render(); },
      );
    }
    if (battle?.kaiichiShare) {
      return queuePromptCard(
        "半魅魔血选牌失败", "kaiichiShare", cardNode,
        () => {
          if (kaiichiShareVisible(state.battle)
            && BattleSystem.toggleKaiichiShareCard(state, index)) render();
        },
      );
    }
    if (responsibilityVisible(battle)) {
      const actionState = state;
      const prompt = battle.cadicisResponsibility;
      return BattleActionGuard.runWhenIdle(
        "责任担当处理失败",
        () => chooseCadicisGive(index),
        {
          control: cardNode,
          isCurrent: () => window.state === actionState
            && actionState.battle?.cadicisResponsibility === prompt,
        },
      );
    }
    if (battle?.millerShare) {
      const owner = battle.allies.find(unit => unit.uid === battle.millerShare.unitUid);
      const pickedCard = owner?.hand[index];
      return queuePromptCard(
        "米勒收获分享选牌失败", "millerShare", cardNode,
        () => {
          const currentIndex = owner?.hand.indexOf(pickedCard) ?? -1;
          if (BattleSystem.toggleMillerShareCard(
            state, currentIndex, pickedCard)) render();
        },
      );
    }
    // 霹雳之锤挂起时会置 battle.locked，而发动锤子唯一的交互就是点击一张手牌弃置。
    // 若沿用「locked 一律早退」，锤子永远发动不了：提示照常打印、点手牌毫无反应、
    // 界面既不报错也不推进——即玩家反馈的「灰屏不能动」。
    // 故锤子挂起时必须放行，其余 locked 场景（交牌/防御提示等）维持原样。
    const wasHammer = !!battle?.thunderHammer;
    if ((battle?.locked && !wasHammer) || cardNode.dataset.dragged === "1") return;
    if (battle?.newMoonShare) {
      return queuePromptCard(
        "新月之歌选牌失败", "newMoonShare", cardNode,
        () => { if (BattleSystem.toggleNewMoonCard(state, index)) render(); },
      );
    }
    const actor = BattleSystem.active(battle);
    const picked = battleCardView(actor, actor?.hand[index]);
    // 点击手牌区的【地雷】状态牌 → 发起猜拳（赢了拆除 / 输了掉血并消耗）
    if (battle?.phase === 4 && !battle.noaCharmDiscard
      && window.BattleStatusCards?.keyOf?.(actor?.hand?.[index]) === "landmine") {
      return BattleActionGuard.run("地雷猜拳发起失败", async ({ state: actionState, isCurrent }) => {
        const holder = BattleSystem.active(actionState.battle);
        const opened = window.RuinsEnemySkills?.landmineRps?.open?.(actionState, holder);
        if (!isCurrent()) return false;
        if (opened) render();
        return true;
      }, { control: cardNode });
    }
    if (battle?.phase === 5 || wasHammer || battle?.noaCharmDiscard?.unitUid === actor?.uid) {
      return BattleActionGuard.run("战斗弃牌失败", async ({ state: actionState, isCurrent }) => {
        const ok = await BattleSystem.discardCard(actionState, index, render);
        if (!isCurrent()) return false;
        if (ok && (wasHammer || actionState.battle?.phase !== 5)) {
          persist({ battleOperation: true });
        }
      }, { control: cardNode });
    }
    if (BattleEffects.animating) return;
    if (battle?.selectedCardIndex === index && !battle.selectedSkillCard
      && (picked?.targetless || picked?.allyTarget)) return quickPlayTargetless(index);
    const wasCrazyReady = battle?.selectedSkillCard?.crazyShooting && battle.selectedCardIndex === index;
    BattleSystem.selectCard(state, index);
    if (wasCrazyReady) {
      render();
      persist({ battleOperation: true });
      return;
    }
    const skillCard = state.battle.selectedSkillCard;
    const waitsForTarget = skillCard?.elranaBag || skillCard?.armyOrder || skillCard?.elranaHeal
      || skillCard?.idolKiss
      || skillCard?.crazyShooting || skillCard?.demonPoker
      || skillCard?.succubusFork || skillCard?.assassinLatex
      || skillCard?.mariaHonorBlessing;
    if (needsHandChoice(skillCard) && !waitsForTarget && state.battle.selectedCardIndex != null) {
      return playSelectedCard();
    }
    render();
  }

  function handleCardDoubleClick(event, cardNode) {
    event.stopPropagation();
    const battle = state.battle;
    if (!cardMatchesHandOwner(cardNode, battle) || battle?.dimensionTransfer || battle?.kaiichiShare
      || battle?.cadicisResponsibility || battle?.newMoonShare || battle?.millerShare
      || battle?.supportHandoff || battle?.noaCharmDiscard || battle?.fateEyePrompt
      || ["borrowSlashChoice", "borrowGainChoice"].includes(battle?.handReveal?.mode)) return;
    const index = Number(cardNode.dataset.cardIndex);
    const skillCard = battle?.selectedSkillCard;
    if (!skillCard?.elranaBag && !skillCard?.armyOrder && !skillCard?.elranaHeal
      && !skillCard?.crazyShooting
      && !skillCard?.demonPoker
      && !skillCard?.succubusFork && !skillCard?.assassinLatex
      // 680 异次元搬运与 elranaBag 同为多选牌类：双击只走 selectCard 多选，
      // 不能落进 quickPlayTargetless 把牌当普通牌快速打出。
      && !skillCard?.dargalisCarry
      && !skillCard?.mariaHonorBlessing) quickPlayTargetless(index);
  }

  function bindSkills() {
    document.querySelectorAll("[data-skill-index]").forEach(skill => {
      skill.onclick = event => {
        event.stopPropagation();
        if (state.battle?.locked || state.battle?.noaCharmDiscard
          || BattleEffects.animating) return;
        if (!BattleSystem.selectSkill(state, Number(skill.dataset.skillIndex))) {
          BattleSystem.cancelSelection(state);
          return render();
        }
        if (state.battle?.selectedSkillCard?.mannyArmory) return confirmMannyArmory();
        if (state.battle?.selectedSkillCard?.targetless && !needsHandChoice(state.battle.selectedSkillCard)) {
          return confirmBattleCard();
        }
        render();
      };
    });
  }

  return { bindCards, bindSkills, kaiichiShareVisible };
})();
