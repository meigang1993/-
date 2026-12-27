window.bindBattleActionButtons = function bindBattleActionButtons() {
  const runStagedAction = (label, task, control) => {
    const actionState = state;
    const actionBattle = state.battle;
    const runtimeCurrent = window.AppRuntimeErrors?.guard?.(actionState) || (() => true);
    BattleActionGuard.whenIdle().then(() => {
      if (!runtimeCurrent() || actionState.battle !== actionBattle) return;
      BattleActionGuard.run(label, task, {
        control: control.isConnected ? control : null,
        isCurrent: runtimeCurrent,
      });
    });
  };
  document.querySelector("[data-retry-battle-assets]")?.addEventListener("click", e => {
    const actionState = state, actionBattle = state.battle;
    AppActionGuard.run("战斗素材重试失败", async ({ isCurrent }) => {
      const result = await BattleSystem.retryAssets(actionState, render);
      if (!isCurrent() || actionState.battle !== actionBattle || result.stale) return false;
      if (result.ok) window.dzmm?.toast?.success?.("战斗素材已恢复");
      else window.dzmm?.toast?.warning?.(`仍有${result.failed.length}项素材加载失败`);
      render();
      return result.ok;
    }, { state: actionState, control: e.currentTarget, busyText: "重试中…", captureRun: false, key: actionBattle });
  });
  document.querySelector("[data-end-play]")?.addEventListener("click", e => BattleActionGuard.run("结束出牌阶段失败", async ({ state: actionState, isCurrent }) => { await BattleSystem.endPlay(actionState, render); if (!isCurrent()) return false; render(); persist({ battleOperation: true }); }, { control: e.currentTarget }));
  const updateHandScroll = hand => {
    const wrap = hand.closest(".hand-scroll-wrap"), max = hand.scrollWidth - hand.clientWidth;
    if (!wrap) return;
    wrap.classList.toggle("no-scroll", max <= 2);
    wrap.querySelector(".left")?.toggleAttribute("disabled", hand.scrollLeft <= 2);
    wrap.querySelector(".right")?.toggleAttribute("disabled", hand.scrollLeft >= max - 2);
  };
  // 读取 scrollWidth/clientWidth 会强制同步布局。setHTML 刚整块替换完 DOM 时调用，
  // 等于每次 bindBattleActionButtons 都补一次完整重排 —— 实测占 render 自身耗时约 66%，
  // 是战斗偶发掉帧（长帧 30~63ms）的主要来源。
  // 滚动事件一帧内可触发多次，同样会重复触发重排。
  // 故：初始化延到下一帧（布局已由浏览器自然算出，此时读取几乎免费），
  // 滚动用 rAF 合并到每帧一次。
  const handScrollFrames = new WeakMap();
  const scheduleHandScroll = hand => {
    if (handScrollFrames.has(hand)) return;
    handScrollFrames.set(hand, requestAnimationFrame(() => {
      handScrollFrames.delete(hand);
      updateHandScroll(hand);
    }));
  };
  document.querySelectorAll(".hand-scroll-wrap .hand").forEach(hand => { scheduleHandScroll(hand); hand.onscroll = () => scheduleHandScroll(hand); });
  document.querySelectorAll("[data-hand-scroll]").forEach(b => b.onpointerdown = e => { e.preventDefault(); e.stopPropagation(); const hand = b.closest(".hand-scroll-wrap")?.querySelector(".hand"); if (hand) { hand.scrollBy({ left: Number(b.dataset.handScroll) * Math.max(140, hand.clientWidth * .8), behavior: "smooth" }); requestAnimationFrame(() => updateHandScroll(hand)); } });
  document.querySelector("[data-cancel-hammer]")?.addEventListener("click", e => BattleActionGuard.run("取消雷神之锤失败", async ({ state: actionState, isCurrent }) => { await BattleSystem.cancelThunderHammer(actionState, render); if (!isCurrent()) return false; render(); persist({ battleOperation: true }); }, { control: e.currentTarget }));
  document.querySelector("[data-karuna-bubble-store]")?.addEventListener("click", e => BattleActionGuard.run("记忆泡泡存入失败", async ({ state: actionState, isCurrent }) => { BattleSystem.storeKarunaBubble(actionState, render); if (!isCurrent()) return false; render(); persist({ battleOperation: true }); }, { control: e.currentTarget }));
  document.querySelector("[data-karuna-bubble-skip]")?.addEventListener("click", e => BattleActionGuard.run("放弃记忆泡泡失败", async ({ state: actionState, isCurrent }) => { BattleSystem.skipKarunaBubble(actionState, render); if (!isCurrent()) return false; render(); persist({ battleOperation: true }); }, { control: e.currentTarget }));
  document.querySelectorAll("[data-bubble-index]").forEach(b => b.onclick = e => { e.stopPropagation(); BattleActionGuard.run("使用泡泡手牌失败", async ({ state: actionState, isCurrent }) => {
    const bubbleIndex = Number(b.dataset.bubbleIndex);
    // 已选中同一张且该牌无需指定目标 → 再次点击即直接打出，与手牌区一致
    // （此前必须再点「确定」按钮，操作多一步）。需要选目标的牌仍点敌人。
    if (window.AbeKarunaBubbleSkills?.isPicked?.(actionState, bubbleIndex)) {
      await window.BattleEffects?.play?.(actionState, () => {
        const played = window.BattleSystem.playSelectedCard(actionState);
        if (played) render();
        return played;
      });
    } else {
      BattleSystem.selectKarunaBubble(actionState, bubbleIndex, render);
    }
    if (!isCurrent()) return false; render(); persist({ battleOperation: true });
  }, { control: b }); });
  document.querySelectorAll("[data-manual-dodge-pick]").forEach(b => b.onclick = e => { e.stopPropagation(); if (state.battle?.manualDodge) state.battle.manualDodge.selectedIndex = Number(b.dataset.manualDodgePick); render(); });
  document.querySelector("[data-manual-dodge-use]")?.addEventListener("click", e => { e.stopPropagation(); BattleActionGuard.run("手动闪避处理失败", async ({ state: actionState, isCurrent }) => { await BattleSystem.resolveManualDodge(actionState, true, actionState.battle?.manualDodge?.selectedIndex || 0, render); if (!isCurrent()) return false; render(); persist({ battleOperation: true }); }, { control: e.currentTarget }); });
  document.querySelectorAll("[data-deflect-choice]").forEach(b => b.onclick = e => { e.stopPropagation(); runStagedAction("弹反处理失败", async ({ state: actionState, isCurrent }) => { await BattleSystem.resolveManualDodge(actionState, true, actionState.battle?.manualDodge?.selectedIndex || 0, render, b.dataset.deflectChoice); if (!isCurrent()) return false; persist({ battleOperation: true }); }, b); });
  document.querySelector("[data-deflect-result-confirm]")?.addEventListener("click", e => { e.stopPropagation(); runStagedAction("弹反结果确认失败", async ({ state: actionState, isCurrent }) => { await BattleSystem.confirmDeflectResult(actionState, render); if (!isCurrent()) return false; persist({ battleOperation: true }); }, e.currentTarget); });
  document.querySelectorAll("[data-risa-eye-choice]").forEach(b => b.onclick = e => { e.stopPropagation(); runStagedAction("吸魔邪眼猜拳处理失败", ({ state: actionState, isCurrent }) => { BattleSystem.resolveRisaEye(actionState, b.dataset.risaEyeChoice, render); if (!isCurrent()) return false; persist({ battleOperation: true }); }, b); });
  document.querySelector("[data-risa-eye-result-confirm]")?.addEventListener("click", e => { e.stopPropagation(); runStagedAction("吸魔邪眼结果确认失败", ({ state: actionState, isCurrent }) => { BattleSystem.confirmRisaEye(actionState, render); if (!isCurrent()) return false; persist({ battleOperation: true }); }, e.currentTarget); });
  // 686【命运邪眼】：判定牌生效前点手牌替换 / 跳过，挂起态由技能模块管理。
  document.querySelectorAll("[data-fate-eye-pick]").forEach(b => b.onclick = e => { e.stopPropagation(); BattleActionGuard.run("命运邪眼改判失败", ({ state: actionState, isCurrent }) => { window.EmilFateEye?.pick?.(actionState, Number(b.dataset.fateEyePick)); render(); if (!isCurrent()) return false; persist({ battleOperation: true }); }, { control: b }); });
  document.querySelector("[data-fate-eye-skip]")?.addEventListener("click", e => { e.stopPropagation(); BattleActionGuard.run("命运邪眼跳过失败", ({ state: actionState, isCurrent }) => { window.EmilFateEye?.pick?.(actionState, null); render(); if (!isCurrent()) return false; persist({ battleOperation: true }); }, { control: e.currentTarget }); });
  document.querySelectorAll("[data-landmine-rps-choice]").forEach(b => b.onclick = e => { e.stopPropagation(); runStagedAction("地雷猜拳处理失败", ({ state: actionState, isCurrent }) => { window.RuinsEnemySkills?.landmineRps?.resolveChoice?.(actionState, b.dataset.landmineRpsChoice); render(); if (!isCurrent()) return false; persist({ battleOperation: true }); }, b); });
  document.querySelector("[data-landmine-rps-result-confirm]")?.addEventListener("click", e => { e.stopPropagation(); runStagedAction("地雷猜拳结果确认失败", ({ state: actionState, isCurrent }) => { window.RuinsEnemySkills?.landmineRps?.confirm?.(actionState); render(); if (!isCurrent()) return false; persist({ battleOperation: true }); }, e.currentTarget); });
  document.querySelector("[data-landmine-rps-skip]")?.addEventListener("click", e => { e.stopPropagation(); runStagedAction("地雷猜拳跳过失败", ({ state: actionState, isCurrent }) => { window.RuinsEnemySkills?.landmineRps?.skip?.(actionState); render(); if (!isCurrent()) return false; persist({ battleOperation: true }); }, e.currentTarget); });
  document.querySelector("[data-manual-dodge-cancel]")?.addEventListener("click", e => { e.stopPropagation(); BattleActionGuard.run("取消手动闪避失败", async ({ state: actionState, isCurrent }) => { await BattleSystem.resolveManualDodge(actionState, false, 0, render); if (!isCurrent()) return false; render(); persist({ battleOperation: true }); }, { control: e.currentTarget }); });
  document.querySelectorAll("[data-manual-counter-pick]").forEach(b => b.onclick = e => { e.stopPropagation(); if (state.battle?.manualCounter) state.battle.manualCounter.selectedIndex = Number(b.dataset.manualCounterPick); render(); });
  document.querySelector("[data-manual-counter-use]")?.addEventListener("click", e => { e.stopPropagation(); BattleActionGuard.run("手动看破处理失败", async ({ state: actionState, isCurrent }) => { await BattleSystem.resolveManualCounter(actionState, true, actionState.battle?.manualCounter?.selectedIndex || 0, render); if (!isCurrent()) return false; render(); persist({ battleOperation: true }); }, { control: e.currentTarget }); });
  document.querySelector("[data-manual-counter-cancel]")?.addEventListener("click", e => { e.stopPropagation(); BattleActionGuard.run("取消手动看破失败", async ({ state: actionState, isCurrent }) => { await BattleSystem.resolveManualCounter(actionState, false, 0, render); if (!isCurrent()) return false; render(); persist({ battleOperation: true }); }, { control: e.currentTarget }); });
  const bindCounterTrigger = (selector, use, label) => {
    const control = document.querySelector(selector);
    if (!control) return;
    let fired = false;
    let pointerHandled = false;
    const run = e => {
      e.preventDefault(); e.stopPropagation();
      if (e.type === "click" && pointerHandled) {
        pointerHandled = false;
        return;
      }
      pointerHandled = e.type === "pointerdown";
      if (fired) return;
      fired = true;
      BattleActionGuard.run(label, async ({ state: actionState, isCurrent }) => {
        const resolved = await BattleSystem.resolveCounterTrigger(actionState, use, render);
        if (!resolved || !isCurrent()) return false;
        render(); persist({ battleOperation: true }); return true;
      }, { control }).finally(() => { fired = false; });
    };
    control.addEventListener("pointerdown", run);
    control.addEventListener("click", run);
  };
  bindCounterTrigger("[data-counter-trigger-use]", true, "非锁定技发动失败");
  bindCounterTrigger("[data-counter-trigger-skip]", false, "非锁定技跳过失败");
  // 【零头小利】/【贪食之梦】两个帕琦琦专用面板。
  document.querySelectorAll("[data-pakiki-profit]").forEach(b => b.onpointerdown = e => {
    e.preventDefault(); e.stopPropagation();
    BattleActionGuard.run("零头小利选牌失败", async ({ state: actionState, isCurrent }) => {
      const ok = await BattleSystem.resolvePakikiProfit(actionState, Number(b.dataset.pakikiProfit), render);
      if (!ok || !isCurrent()) return false;
      render(); persist({ battleOperation: true }); return true;
    }, { control: b });
  });
  document.querySelectorAll("[data-pakiki-gluttony]").forEach(b => b.onpointerdown = e => {
    e.preventDefault(); e.stopPropagation();
    BattleActionGuard.run("贪食之梦转移失败", async ({ state: actionState, isCurrent }) => {
      const ok = await BattleSystem.resolvePakikiGluttony(actionState, b.dataset.pakikiGluttony, render);
      if (!ok || !isCurrent()) return false;
      render(); persist({ battleOperation: true }); return true;
    }, { control: b });
  });
  document.querySelector("[data-pakiki-gluttony-skip]")?.addEventListener("pointerdown", e => {
    e.preventDefault(); e.stopPropagation();
    BattleActionGuard.run("贪食之梦跳过失败", async ({ state: actionState, isCurrent }) => {
      const ok = await BattleSystem.resolvePakikiGluttony(actionState, null, render);
      if (!ok || !isCurrent()) return false;
      render(); persist({ battleOperation: true }); return true;
    }, { control: e.currentTarget });
  });
  document.querySelectorAll("[data-hand-reveal-pick]").forEach(b => b.onpointerdown = e => { e.preventDefault(); e.stopPropagation(); BattleActionGuard.run("展示牌处理失败", async ({ state: actionState, isCurrent }) => { await BattleSystem.resolveHandReveal(actionState, Number(b.dataset.handRevealPick), render); if (!isCurrent()) return false; render(); await BattleEffects.whenIdle?.(); if (!isCurrent()) return false; render(); persist({ battleOperation: true }); }, { control: b }); });
  document.querySelector("[data-hand-reveal-close]")?.addEventListener("pointerdown", e => { e.preventDefault(); e.stopPropagation(); BattleActionGuard.run("关闭展示牌失败", async ({ state: actionState, isCurrent }) => { await BattleSystem.resolveHandReveal(actionState, null, render); if (!isCurrent()) return false; render(); persist({ battleOperation: true }); }, { control: e.currentTarget }); });
  document.querySelectorAll("[data-reckless-pick]").forEach(b => b.onclick = e => { e.stopPropagation(); if (state.battle?.recklessPrompt) state.battle.recklessPrompt.selectedIndex = Number(b.dataset.recklessPick); render(); });
  document.querySelector("[data-reckless-use]")?.addEventListener("click", e => { e.stopPropagation(); BattleActionGuard.run("无谋冲拳处理失败", async ({ state: actionState, isCurrent }) => { await BattleSystem.resolveReckless(actionState, true, actionState.battle?.recklessPrompt?.selectedIndex || 0, render); if (!isCurrent()) return false; render(); persist({ battleOperation: true }); }, { control: e.currentTarget }); });
  document.querySelector("[data-reckless-cancel]")?.addEventListener("click", e => { e.stopPropagation(); BattleActionGuard.run("取消无谋冲拳失败", async ({ state: actionState, isCurrent }) => { await BattleSystem.resolveReckless(actionState, false, 0, render); if (!isCurrent()) return false; render(); persist({ battleOperation: true }); }, { control: e.currentTarget }); });
  document.querySelector("[data-retreat]")?.addEventListener("click", () => { if (state.battle?.locked && !state.battle?.test && !state.battle?.testComplete) return; askGameConfirm({ title: state.battle?.test ? "结束测试" : "确认撤退", text: state.battle?.test ? "结束测试并返回配置？" : "已获资源将带回据点，全体恢复满血。", confirmText: state.battle?.test ? "结束测试" : "撤退", danger: true, persistAfter: true, onConfirm: () => BattleSystem.retreat(state) }); });
  document.querySelector("[data-return-hall]")?.addEventListener("click", e => BattleActionGuard.run("返回据点失败", async ({ state: actionState, isCurrent }) => { await BattleSystem.returnHall(actionState); if (!isCurrent()) return false; await persist({ flush: true }); if (isCurrent()) render(); }, { control: e.currentTarget, allowBattleExit: true }));
  document.querySelector("[data-return-test]")?.addEventListener("click", e => { if (!lockControl(e.currentTarget)) return; window.BattleSystem.backToTestConfig(state); render(); persist(); });
  document.querySelector("[data-victory-hall], [data-victory-continue], [data-victory-test]")?.addEventListener("click", e => { e.stopPropagation(); if (!e.currentTarget.closest(".victory-screen.ready")) return; BattleActionGuard.run("胜利结算失败", async ({ state: actionState, isCurrent }) => { await BattleSystem.continueVictory(actionState); if (!isCurrent()) return false; await persist({ flush: true }); if (isCurrent()) render(); }, { control: e.currentTarget, allowBattleExit: true }); });
  document.querySelector(".victory-screen.ready[data-victory-screen]")?.addEventListener("click", e => BattleActionGuard.run("胜利结算失败", async ({ state: actionState, isCurrent }) => { await BattleSystem.continueVictory(actionState); if (!isCurrent()) return false; await persist({ flush: true }); if (isCurrent()) render(); }, { control: e.currentTarget, allowBattleExit: true }));
  window.bindGerdaComfortActions?.();
};
