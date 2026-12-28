window.GameUIBattleScene = (U, I) => {
  let battlePickers;
  let battleUnits;
  const trail = window.GameUIBattleTrail(U);
  const overlays = window.GameUIBattleOverlays(U);

  function battleModules() {
    battlePickers ||= window.GameUIBattlePickers?.(U);
    battleUnits ||= window.GameUIBattleUnits?.(U, I);
    if (!battlePickers || !battleUnits) throw new Error("Battle UI bundle unavailable");
    return { P: battlePickers, Units: battleUnits };
  }

  function battleTools() {
    return `<div class="battle-tools"><button data-open-battle-log="1" class="battle-tool-button" title="牌局记录" aria-label="牌局记录">☷</button><button data-open-settings="1" class="battle-tool-button" title="设置" aria-label="设置">⚙</button></div>`;
  }
  function battleAssetWarning(battle) {
    const count = battle.assetFailures?.length || 0;
    if (!count) return "";
    const progress = battle.assetRetryProgress;
    const text = battle.assetRetrying
      ? `正在重试战斗素材${progress ? ` ${progress.done}/${progress.total}` : ""}`
      : battle.assetCriticalFailures?.length
        ? `${battle.assetCriticalFailures.length}项关键立绘加载失败，已使用备用立绘`
        : `${count}项战斗插画加载失败，已使用备用图`;
    return `<div class="battle-asset-warning" role="status"><span>${U.esc(text)}</span><button data-retry-battle-assets="1" ${battle.assetRetrying ? "disabled" : ""}>${battle.assetRetrying ? "重试中…" : "重试素材"}</button></div>`;
  }
  function battleLogPanel(state) {
    if (!window.battleLogOpen) return "";
    const entries = state.battleLog || [];
    return `<aside class="battle-log-panel" aria-label="牌局记录"><header><div><b>牌局记录</b><small>${entries.length}条</small></div><button data-close-battle-log="1" title="关闭牌局记录" aria-label="关闭牌局记录">×</button></header><div class="battle-log-list" role="log">${entries.length ? entries.map((text, index) => `<div class="battle-log-entry"><i>${entries.length - index}</i><span>${U.esc(text)}</span></div>`).join("") : `<p class="muted">暂无行动记录</p>`}</div></aside>`;
  }
  const syncPlayedTrail = trail.sync;
  function render(state) {
    const { P, Units } = battleModules();
    const current = state.battle;
    const played = trail.cards(current);
    const mission = GameData.missions.find(item => item.id === current.missionId);
    const round = current.roundNo || 1;
    if (current.victoryScreen) return window.BattleVictory.render(state);
    const kaiichiVisible = !!current.kaiichiShare
      && (window.HoshinoSkills?.shareVisible?.(current) ?? true);
    const kaiichiPending = !!current.kaiichiShare && !kaiichiVisible;
    const dimensionVisible = !!current.dimensionTransfer
      && (window.MannySkills?.dimensionTransferVisible?.(current) ?? true);
    const guardVisible = !!current.opheliaGuard
      && (window.GuestCharacterSkills?.guardVisible?.(current) ?? true);
    const responsibilityVisible = !!current.cadicisResponsibility
      && (window.WendyCadicisSkills?.responsibilityVisible?.(current) ?? true);
    const reactionPending = kaiichiPending
      || !!current.dimensionTransfer && !dimensionVisible
      || !!current.opheliaGuard && !guardVisible
      || !!current.cadicisResponsibility && !responsibilityVisible;
    const lockedClass = battleClasses(current, {
      kaiichiVisible, dimensionVisible, guardVisible,
      responsibilityVisible, reactionPending,
    });
    const retreat = current.test || mission?.kind === "dungeon" && !current.defeat && !current.exploration
      ? `<button class="battle-retreat ${current.test ? "test-retreat" : ""}" data-retreat="1">撤退</button>`
      : "";
    const enemies = current.enemies.map(unit => Units.unit(unit, current)).join("");
    const allies = current.allies.map(unit => Units.unit(unit, current)).join("");
    const trailKey = U.esc(`${current.turn || 0}:${current.activeUid || ""}`);
    const overlayHtml = overlays.render(state, current, P);
    return `<div class="battle-screen ${lockedClass}">${retreat}${battleTools()}${battleAssetWarning(current)}<div class="unit-row enemy-row">${enemies}</div>${BattlePileStats.render("怪物", current.enemies, "enemy")}<div class="public-zone">${skillCaption(current)}${relicCaption(current)}<span class="public-round">第${round}回合</span><div class="public-cards stack" data-trail-key="${trailKey}" aria-label="本回合出牌">${played.map(U.trailCard).join("")}</div></div>${BattlePileStats.render("玩家", current.allies, "ally")}<div class="unit-row ally-row">${allies}</div>${Units.activeInfo(state)}${window.GameUIHand.render(state, U)}<div class="target-line"></div>${overlayHtml}${battleLogPanel(state)}</div>`;
  }
  function battleClasses(battle, visible) {
    const borrowChoice = ["borrowSlashChoice", "borrowGainChoice"]
      .includes(battle.handReveal?.mode);
    // 交牌类（艾伦格战斗演练、温蒂解答迷惑选定牌名后、凯瑟琳窃取指定敌方后）
    // 改为点击队友/我方角色交出，需要放开我方单位行与手牌区的点击，
    // 否则 .battle-locked 会让它们 pointer-events:none，点了完全没反应。
    // 萌虎慰劳同样是「点击一名其他队友」，必须一并纳入：
    // 它此前只靠 battle-overlays.css 里 .battle-locked.gerda-comforting 的
    // 专门放行规则，而那条规则特异性 (0,8) 低于 .unit-row 置灰规则的 (0,10)，
    // 会被静默覆盖 —— 实测友方行 pointer-events:none、连「放弃」都点不动，
    // 整个界面假死（即玩家反馈的「灰屏不能动」）。
    const allyPicking = !!battle.ailengDrillPicker || !!battle.wendyTutorPicker?.cardName
      || !!battle.catherineStealPicker || !!battle.gerdaComfort;
    // 渴血杀戮选定牌名后要点敌方角色：敌方单位行同样要放开点击。
    // 697：【怪盗神影手】选敌取牌态同样要点敌方角色；此前没纳入判据，
    // .battle-locked 把 .unit-row 置灰 + pointer-events:none，实测点敌人
    // 被 .battle-screen 拦截，整个选敌链在真实浏览器里不可用。
    const enemyPicking = !!battle.mieryulaBloodthirstPicker?.cardName
      || !!battle.chelseaPhantomHand;
    // 霹雳之锤挂起：发动锤子的唯一交互是点击一张手牌弃置，必须放开手牌区，
    // 否则 .battle-locked 会把手牌面板置灰且 pointer-events:none ——
    // 提示照常显示、点手牌毫无反应，即玩家反馈的「灰屏不能动」。
    const hammerPicking = !!battle.thunderHammer;
    // 记忆泡泡挂起同理：玩家需要点「放入泡泡区」按钮，手牌面板不能被置灰禁点。
    const karunaBubblePicking = !!battle.karunaBubble;
    // 为我护驾改为非锁定技后，底部提示条多了「跳过（不发动）」按钮：挂起时
    // 必须和次元转移一样纳入 hand-sharing，否则 battle-overlays.css 第 68/70 行
    // 的 :not(.hand-sharing) 仍会命中，把 .hand-panel 与按钮置灰 + pointer-events:none
    // （实测按钮 opacity .35、被 .battle-screen 拦截，玩家点不动）。
    // 400 血之狂暴四档按钮同在底部提示条：挂起时必须一并放开手牌面板，
    // 否则 .battle-locked 的 pointer-events:none 会让四个档位全点不动（实机复现）。
    // 697：【怪盗神影手】摸牌阶段「发动 / 跳过」按钮与选敌态「完成」按钮
    // 都在 .hand-panel 底部提示条里，挂起时必须放开手牌面板的点击；
    // 逻辑层 battle-action-selection 的 locked 守卫仍会挡住误出牌。
    const handSharing = visible.kaiichiVisible || visible.responsibilityVisible
      || visible.dimensionVisible || visible.guardVisible
      || borrowChoice || allyPicking || enemyPicking || !!battle.romanRagePicker
      || !!battle.chelseaPhantomChoice || !!battle.chelseaPhantomHand
      // 700【命运邪眼】：提示条与「不发动」都在手牌面板底部，挂起时必须放开点击。
      || !!battle.fateEyePrompt;
    const headshotPending = !battle.judgement?.fateEyePending
      && battle.judgement?.skill === "爆头一击"
      || battle.animQueue?.some(event => event.type === "judgement" && event.skill === "爆头一击");
    return `${battle.locked ? "battle-locked" : ""} ${headshotPending ? "headshot-pending" : ""} ${visible.dimensionVisible ? "dimension-transfering" : ""} ${visible.guardVisible ? "ophelia-guarding" : ""} ${battle.gerdaComfort ? "gerda-comforting" : ""} ${visible.kaiichiVisible ? "kaiichi-sharing" : ""} ${visible.reactionPending ? "reaction-prompt-pending" : ""} ${handSharing ? "hand-sharing" : ""} ${allyPicking ? "ally-picking" : ""} ${enemyPicking ? "enemy-picking" : ""} ${hammerPicking ? "hammer-picking" : ""} ${karunaBubblePicking ? "karuna-bubble-picking" : ""} ${battle.manualDodge || battle.manualCounter || battle.counterTrigger || battle.recklessPrompt || battle.risaEyePrompt || battle.landmineRpsPrompt || ["magicBullet", "magicBulletReveal"].includes(battle.handReveal?.mode) ? "manual-dodge-active" : ""}`;
  }
  function skillCaption(battle) {
    const captions = battle.skillCaptions || (battle.skillCaption ? [battle.skillCaption] : []);
    return captions.map((caption, index) =>
      `<div class="skill-caption ${caption.side === "enemy" ? "enemy" : "ally"}" style="--caption-index:${index}" data-caption-id="${U.esc(caption.id || "")}">${U.esc(caption.text)}</div>`
    ).join("");
  }
  function relicCaption(battle) {
    const captions = battle.relicCaptions || (battle.relicCaption ? [battle.relicCaption] : []);
    return captions.map((caption, index) =>
      `<div class="skill-caption relic-caption ${caption.side === "enemy" ? "enemy" : "ally"}" style="--caption-index:${index}" data-caption-id="${U.esc(caption.id || "")}">${U.esc(caption.text)}</div>`
    ).join("");
  }
  return { render, syncPlayedTrail };
};
