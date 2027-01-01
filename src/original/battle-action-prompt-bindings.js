window.BattleActionPromptBindings = (() => {
  function queuePrompt(event, label, key, task, idleOptions = {}) {
    event.preventDefault();
    event.stopPropagation();
    const actionState = state;
    const battle = actionState.battle;
    const prompt = battle?.[key];
    if (!prompt) return false;
    return BattleActionGuard.runWhenIdle(label, task, {
      control: event.currentTarget,
      isCurrent: () => window.state === actionState
        && actionState.battle === battle && battle[key] === prompt,
      // 737：挂起态放弃/发动入口默认不等动画链空闲（728/735 同口径）。
      skipBattleEffectsIdle: true,
      ...idleOptions,
    });
  }

  // 450：非锁定技「发动 / 不发动」按键与 402 血之狂暴同口径——动画 / 其它
  // action 在跑时排队等空闲，不静默吞掉点击。不能用 queuePrompt：它的
  // isCurrent 要求挂起键仍在，而血墙收口 settle 会清 awaitingBloodWallUid，
  // 会让 task 里的 render / persist 被误判为「状态已变」整段跳过。
  function queueWallPrompt(event, label, task) {
    event.preventDefault();
    event.stopPropagation();
    const actionState = state, battle = actionState.battle;
    if (!battle?.awaitingBloodWallUid) return false;
    return BattleActionGuard.runWhenIdle(label, task, {
      control: event.currentTarget,
      // 738：血墙挂起态与其余挂起排队入口同口径跳过动画链空闲等待。
      skipBattleEffectsIdle: true,
      isCurrent: () => window.state === actionState
        && actionState.battle === battle,
    });
  }

  function bindGerdaComfortActions() {
    const skip = document.querySelector("[data-gerda-comfort-skip]");
    if (skip) {
      skip.onpointerdown = event => queuePrompt(
        event, "萌虎慰劳处理失败", "gerdaComfort",
        () => resolveGerdaComfort(null),
      );
    }
    if (!state.battle?.gerdaComfort) return;
    document.querySelectorAll(".ally-row .selectable-target[data-target]")
      .forEach(target => {
        target.onpointerdown = event => queuePrompt(
          event, "目标选择处理失败", "gerdaComfort",
          () => selectBattleTarget(target.dataset.target),
        );
      });
  }

  function bindPromptActions() {
    document.querySelector("[data-dimension-transfer-skip]")?.addEventListener(
      "click",
      event => queuePrompt(
        event, "次元转移处理失败", "dimensionTransfer",
        () => tryDimensionTransfer(null),
      ),
    );
    document.querySelector("[data-ophelia-guard-skip]")?.addEventListener(
      "click",
      event => queuePrompt(
        event, "为我护驾跳过失败", "opheliaGuard",
        () => BattleSystem.resolveOpheliaGuard(state, null, render),
      ),
    );
    document.querySelector("[data-new-moon-skip]")?.addEventListener(
      "click",
      event => queuePrompt(
        event, "新月之力处理失败", "newMoonShare",
        () => resolveNewMoonShare(null),
      ),
    );
    document.querySelector("[data-support-handoff-skip]")?.addEventListener(
      "click",
      event => queuePrompt(
        event, "支援交牌失败", "supportHandoff",
        () => resolveSupportHandoff(null),
        // 735：挂起态点「不交」与选手牌/点队友同口径，不等动画链空闲。
        { skipBattleEffectsIdle: true },
      ),
    );
    // 402【罗曼·血之狂暴】：发动 + 不发动，统一走 queuePrompt 的空闲守卫。
    document.querySelectorAll("[data-roman-rage]").forEach(button => {
      button.addEventListener("click", event => queuePrompt(
        event, "血之狂暴处理失败", "romanRagePicker", () => {
          const ok = window.RomanSkills?.chooseRage?.(
            state, Number(button.dataset.romanRage));
          if (ok !== false) { render(); persist({ battleOperation: true }); }
          return ok;
        }));
    });
    document.querySelector("[data-roman-rage-skip]")?.addEventListener(
      "click", event => queuePrompt(
        event, "血之狂暴放弃失败", "romanRagePicker", () => {
          const ok = window.RomanSkills?.chooseRage?.(state, null);
          if (ok !== false) { render(); persist({ battleOperation: true }); }
          return ok;
        }));
    bindGerdaComfortActions();
    document.querySelector("[data-kaiichi-share-skip]")?.addEventListener(
      "click",
      event => queuePrompt(
        event, "半魅魔血分牌失败", "kaiichiShare",
        () => resolveKaiichiShare(null),
      ),
    );
    document.querySelector("[data-cadicis-responsibility-skip]")?.addEventListener(
      "click",
      event => queuePrompt(
        event, "指挥官责任处理失败", "cadicisResponsibility",
        () => skipCadicisResponsibility(),
      ),
    );
    document.querySelector("[data-miller-discard]")?.addEventListener(
      "click",
      event => queuePrompt(
        event, "米勒分牌处理失败", "millerShare",
        () => resolveMillerShare(null),
      ),
    );
    document.querySelector("[data-confirm-discard]")?.addEventListener(
      "click",
      event => {
        event.stopPropagation();
        if (BattleEffects.animating) return;
        BattleActionGuard.run("弃牌结算失败", async ({ state: actionState, isCurrent }) => {
          const confirmed = await BattleSystem.confirmDiscard(actionState, render);
          if (!isCurrent()) return false;
          if (confirmed !== false) persist({ battleOperation: true });
        }, { control: event.currentTarget });
      },
    );
    document.querySelector("[data-muzan-wall-use]")?.addEventListener(
      "click",
      event => queueWallPrompt(event, "尸鬼术血墙发动失败",
        async ({ state: actionState, isCurrent }) => {
          const ok = window.MuzanSkills?.activateBloodWall?.(actionState);
          // 发动判据失效（挂起期间血量下降等）也要走统一收口，否则挂起残留、
          // 准备阶段停在 phase 1。此路径未设 bloodWallActivatedUid，
          // settle 会按「放弃发动」记账，不会虚报发动成功。
          if (!ok) {
            await BattleSystem.skipPrepareSkill(actionState, render);
            if (!isCurrent()) return false;
            render();
            return false;
          }
          actionState.battle.bloodWallActivatedUid = actionState.battle.awaitingBloodWallUid;
          await BattleSystem.skipPrepareSkill(actionState, render);
          if (!isCurrent()) return false;
          render();
          persist({ battleOperation: true });
        }),
    );
    document.querySelector("[data-muzan-wall-skip]")?.addEventListener(
      "click",
      event => queueWallPrompt(event, "跳过尸鬼术血墙失败",
        async ({ state: actionState, isCurrent }) => {
          await BattleSystem.skipPrepareSkill(actionState, render);
          if (!isCurrent()) return false;
          render();
          persist({ battleOperation: true });
        }),
    );
    document.querySelector("[data-skip-extract]")?.addEventListener(
      "click",
      event => {
        event.stopPropagation();
        if (state.battle?.locked || BattleEffects.animating) return;
        BattleActionGuard.run("跳过阶段技能失败", async ({ state: actionState, isCurrent }) => {
          await BattleSystem.skipPrepareSkill(actionState, render);
          if (!isCurrent()) return false;
          render();
          persist({ battleOperation: true });
        }, { control: event.currentTarget });
      },
    );
  }

  return { bindGerdaComfortActions, bindPromptActions };
})();
