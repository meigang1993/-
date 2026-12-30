window.GameUIBattleOverlays = U => {
  function testComplete() {
    return `<div class="defeat-popup"><div class="defeat-card"><h2>测试完成</h2><p>敌方已全灭。测试战斗不结算任何资源。</p><button data-return-test="1">返回测试配置</button></div></div>`;
  }

  function defeatPopup() {
    return `<div class="defeat-popup"><div class="defeat-card"><h2>全军覆没</h2><p>本次探索获得的资源和卡牌全部丢失，出战角色返回据点后恢复满血，可立即再次出征。</p><button data-return-hall="1">返回据点</button></div></div>`;
  }

  function speech(data) {
    const dismiss = data.dismissible
      ? ` data-dismiss-speech="1" title="点击关闭"` : "";
    if (data.lines?.length) {
      const lines = data.lines.map(line =>
        `<div><b>${U.esc(line.name)}：</b>${U.esc(line.text)}</div>`).join("");
      return `<div class="battle-subtitle multi"${dismiss}>${lines}</div>`;
    }
    return `<div class="battle-subtitle"${dismiss}>${U.esc(data.text)}</div>`;
  }

  function judgement(battle) {
    if (!battle.judgement) return "";
    const result = battle.judgement;
    const card = result.card
      ? { ...result.card, suit: result.suit || result.card.suit,
        name: result.name || result.card.name }
      : { suit: result.suit, name: result.name, type: "tactic" };
    // 328：两种结果都生效的「技能效果判定」（鬼牌狂欢红/黑双模式、鬼王扑克）
    // 只展示技能名与判定牌，不显示「成功 / 失败」；状态牌等有成败语义的判定保持原样。
    const neutral = !!window.CardUtils?.isNeutralJudgement?.(result);
    // 702【命运邪眼】挂起期间判定牌先翻开给玩家确认：展示牌面但不结算，
    // 不显示「成功/失败」，标签提示等玩家选改判牌或「不发动」。
    const pending = !!result.fateEyePending;
    const outcome = pending ? "<span>待命运邪眼确认</span>"
      : neutral ? "" : `<span>${result.success ? "成功" : "失败"}</span>`;
    const tone = pending || neutral ? "neutral" : result.success ? "success" : "fail";
    // 329【爆头一击】：成败由「杀牌花色 × 判定牌花色」是否同色决定，
    // 弹窗把两张牌的花色并排显示，玩家才能核对成功/失败与杀牌颜色同步。
    const compare = result.killSuit !== undefined
      ? `<div class="judge-color-compare">杀牌 ${U.esc(result.killSuit || "无花色")} · 判定 ${U.esc(result.suit || "?")} · ${result.success ? "同色" : "异色"}</div>`
      : "";
    // 698【命运邪眼】替换演出：改判产生的判定事件带 fateEyeReplace，弹窗里
    // 先显示原判定牌牌背（::before），埃米尔打出的牌从手牌方向飞入把牌背
    // 换掉，再显现最终判定牌。纯视觉层，不改判定牌数据与结算时序。
    const replacing = !!result.fateEyeReplace;
    // 719：预览已翻开过判定牌 → 接管态不再播第二次牌背翻正面；替换演出首播后
    // 由判定动画 handler 标记 done，后续 render 重建也不重播飞入/推开动画。
    const revealed = !!result.fateEyeRevealed;
    const replaceDone = !!result.fateEyeReplaceDone;
    const fly = replacing && !replaceDone ? `<div class="judge-replace-fly">${U.card(card, false)}</div>` : "";
    // 710：明确写出「状态牌 / 技能」来源，玩家不用猜这是什么判定；
    // 命运邪眼挂起预览态（fateEyePending）与正常判定动画共用同一行。
    const src = window.BattleJudgeSource;
    const label = src?.labelOf?.(result.skill)
      || `${U.esc(result.skill || "判定")}判定`;
    const detail = src?.detailOf?.(result.skill)
      || { source: `判定来源：${U.esc(result.skill || "判定")}`, text: "" };
    const sourceLine = `<div class="judge-source"${detail.text ? ` title="${U.esc(detail.text)}"` : ""}>${U.esc(detail.source)}</div>`;
    return `<div class="judgement-popup ${tone}${pending ? " fate-eye-pending" : ""}${revealed ? " fate-eye-revealed" : ""}${replacing ? " fate-eye-replace" : ""}${replaceDone ? " fate-eye-replace-done" : ""}"><b>${U.esc(label)}${outcome}</b>${sourceLine}<div class="judge-card-wrap">${U.card(card, false)}${fly}</div>${compare}</div>`;
  }

  function dice(battle) {
    if (!battle.dice) return "";
    const roll = battle.dice;
    return `<div class="dice-popup"><b>${U.esc(roll.skill || "骰子")}</b><div class="dice-face">${roll.value}</div><span>点数 ${roll.value}</span></div>`;
  }
  function clash(battle) {
    if (!battle.lastClash) return "";
    const result = battle.lastClash;
    const actor = result.actorCard
      || { suit: result.a, name: "使用方", type: "tactic", text: "拼花对决" };
    const target = result.targetCard
      || { suit: result.t, name: "目标方", type: "response", text: "翻面判定" };
    return `<div class="clash-popup ${result.result === "成功" ? "success" : "resist"}"><b>拼花对决：<span>${U.esc(result.result)}</span></b><div class="clash-cards"><div class="clash-card-side"><span>使用方</span>${U.card(actor, false)}</div><div class="clash-card-side"><span>目标方</span>${U.card(target, false)}</div></div></div>`;
  }

  function revealCards(battle) {
    if (!battle.revealCards) return "";
    const reveal = battle.revealCards;
    const cards = (reveal.cards || [])
      .map(card => `<div class="reveal-card-wrap">${U.card(card, false)}</div>`)
      .join("");
    return `<div class="reveal-popup"><b>${U.esc(reveal.title || "展示牌")}</b><div class="reveal-cards">${cards}</div></div>`;
  }

  function render(state, battle, P) {
    return `${judgement(battle)}${dice(battle)}${clash(battle)}${revealCards(battle)}${P.armoryPicker(battle)}${P.wendyTutorPicker(battle)}${P.mieryulaBloodthirstPicker(battle)}${P.ailengDrillPicker(battle)}${P.catherineStealPicker(battle)}${P.cadicisResponsibilityPicker(battle)}${P.dimensionPicker(battle)}${P.opheliaGuardPicker(battle)}${P.newMoonPicker(battle)}${P.gerdaComfortPicker(battle)}${P.kaiichiSharePicker(battle)}${P.millerSlot(battle)}${P.pakikiProfitPicker(battle)}${P.pakikiGluttonyPicker(battle)}${P.guyAxePicker(battle)}${window.BattleResponseUI.handReveal(battle)}${window.BattleResponseUI.manualDodgePrompt(battle)}${window.BattleResponseUI.manualCounterPrompt(battle)}${window.BattleResponseUI.recklessPrompt(battle)}${window.BattleResponseUI.evilEyePrompt(battle)}${window.EmilFateEyeUI?.prompt?.(battle) || ""}${window.BattleResponseUI.landmineRpsPrompt(battle)}${battle.speech?.global ? speech(battle.speech) : ""}${battle.testRecovery ? `<div class="test-toast">测试模式·生命恢复</div>` : ""}${battle.testComplete ? testComplete() : ""}${battle.defeat ? defeatPopup() : ""}${state.explore?.rewardPopup?.battleOverlay ? DungeonSystem.rewardPopup(state.explore) : ""}`;
  }

  return { render };
};
