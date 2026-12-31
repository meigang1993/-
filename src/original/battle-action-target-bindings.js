window.BattleActionTargetBindings = (() => {
  function queuedPrompt(battle) {
    if (battle?.dimensionTransfer
      && (window.MannySkills?.dimensionTransferVisible?.(battle) ?? true)) {
      return ["dimensionTransfer", battle.dimensionTransfer];
    }
    // 708 怪盗神影手只在多选阶段接管敌方点击（选中/取消），逐敌选牌阶段
    // 由 handReveal 弹窗负责，避免劫持正常出牌选目标。
    if (battle?.chelseaPhantomHand && battle.chelseaPhantomHand.stage === "select"
      && battle.selectedCardIndex == null && !battle.selectedSkillCard)
      return ["chelseaPhantomHand", battle.chelseaPhantomHand];
    const key = ["millerShare", "newMoonShare", "kaiichiShare", "gerdaComfort",
      "ailengDrillPicker", "catherineStealPicker", "supportHandoff"]
      .find(name => battle?.[name]);
    if (key) return [key, battle[key]];
    // 解答迷惑：选牌名阶段仍需要弹窗（从牌库选，不在手牌区），
    // 选定后进入交牌环节，改为点击角色交出。
    if (battle?.wendyTutorPicker?.cardName) {
      return ["wendyTutorPicker", battle.wendyTutorPicker];
    }
    // 渴血杀戮：选定牌名后点击敌方角色打出虚拟牌（牌名阶段仍需弹窗，见
    // battle-prepare-actions.js 的 chooseMieryulaSlashCard）。
    if (battle?.mieryulaBloodthirstPicker?.cardName) {
      return ["mieryulaBloodthirstPicker", battle.mieryulaBloodthirstPicker];
    }
    return null;
  }

  // 379：不再绑定 pointerenter / pointerleave 的「悬停预览线」。
  // 指向线（三国杀口径）只在玩家真正点击 / 拖放指定了目标之后绘制，由
  // BattleEffects.choose → sync 负责；出牌时的飞牌线与技能发动目标线照旧。
  function bindTargetActions() {
    document.querySelectorAll("[data-target]").forEach(target => {
      target.onclick = event => {
        event.stopPropagation();
        const actionState = state;
        const battle = actionState.battle;
        const queued = queuedPrompt(battle);
        const targetUid = target.dataset.target;
        // 464：挂起态 / 直点角色发动的技能不走 chooseTarget，统一在此补
        // 「选目标时」持续线 + 「发动时」三国杀式指向线（内部自带豁免去重）。
        window.BattleTargetLinePicker?.aim?.(actionState, targetUid);
        if (queued) {
          const [key, prompt] = queued;
          // 728【渴血杀戮 / 解答迷惑点目标卡死】：挂起态锁界面时动画队列里
          // 常留着上一技能伤害的 float 事件，drain 被 locked 阻断，
          // BattleEffects.whenIdle() 永不 resolve —— 原 runWhenIdle 会一直挂着，
          // 点了角色毫无反应（牌名选了却选不了目标 / 全体牌发动不了）。
          // 这里只跳过动画链空闲等待，排队互斥、换局 generation 与
          // isCurrent 守卫照旧保留，避免放松其它挂起态的时序语义。
          BattleActionGuard.runWhenIdle(
            "目标选择处理失败",
            () => selectBattleTarget(targetUid),
            {
              control: target,
              skipBattleEffectsIdle: true,
              isCurrent: () => window.state === actionState
                && actionState.battle === battle && battle[key] === prompt,
            },
          );
          return;
        }
        if (!BattleEffects.animating) {
          BattleActionGuard.run(
            "目标选择处理失败",
            () => selectBattleTarget(targetUid),
            { control: target },
          );
        }
      };
    });
    document.querySelector("[data-confirm-target]")?.addEventListener(
      "click",
      event => {
        event.stopPropagation();
        confirmBattleCard();
      },
    );
    document.querySelector("[data-chelsea-phantom-done]")?.addEventListener("click", event => {
      event.stopPropagation();
      window.ChelseaSkills?.finish?.(state);
    });
    // 708 多选完毕统一发动：固化被选敌人名单，依次各弹手牌展示。
    document.querySelector("[data-chelsea-phantom-confirm]")?.addEventListener("click", event => {
      event.stopPropagation();
      BattleActionGuard.run("怪盗神影手统一发动失败", ({ state: actionState }) => {
        if (!window.ChelseaSkills?.activate?.(actionState)) return false;
        persist({ battleOperation: true });
        return true;
      }, { control: event.currentTarget });
    });
    // 687 摸牌阶段发动 / 跳过：决策写入挂起态后统一走 finishDrawPhase 收口。
    const bindDrawChoice = (selector, activate) => {
      document.querySelector(selector)?.addEventListener("click", event => {
        event.stopPropagation();
        BattleActionGuard.run("怪盗神影手摸牌阶段选择失败", async ({ state: actionState, isCurrent }) => {
          if (!window.ChelseaDrawPhase?.decide?.(actionState, activate)) return false;
          const unit = window.BattleSystem.active(actionState.battle);
          await window.BattleSystem.finishDrawPhase?.(actionState, unit, render);
          if (!isCurrent()) return false;
          render(); persist({ battleOperation: true });
          return true;
        }, { control: event.currentTarget });
      });
    };
    bindDrawChoice("[data-chelsea-phantom-use]", true);
    bindDrawChoice("[data-chelsea-phantom-skip]", false);
    document.querySelector("[data-cancel-target]")?.addEventListener(
      "click",
      event => {
        event.stopPropagation();
        cancelBattleSelect();
      },
    );
  }

  return { bindTargetActions };
})();
