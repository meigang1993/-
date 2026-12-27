function completeClosableEventModal() {
  if (!state.hallModal
    && AppActionGuard?.isActive?.("unlock-event-completion")) return true;
  const actions = {
    littleElranaUnlock: window.completeLittleElranaUnlockEvent,
    abeKarunaUnlock: window.completeAbeKarunaUnlockEvent,
    aceUnlock: window.completeAceUnlockEvent,
    underwaterTrainUnlock: window.completeUnderwaterTrainUnlockEvent,
    opheliaUnlock: window.completeOpheliaUnlockEvent,
    bestaNurseryUnlock: window.completeBestaNurseryUnlockEvent,
    orcDungeonUnlock: window.completeOrcDungeonUnlockEvent,
    soniaNurseryUnlock: window.completeSoniaNurseryUnlockEvent,
    chiyoRecruitUnlock: window.completeChiyoRecruitUnlockEvent,
    gerdaNurseryUnlock: window.completeGerdaNurseryUnlockEvent,
    hoshinoFamilyUnlock: window.completeHoshinoFamilyUnlockEvent,
    ruinsSandCityUnlock: window.completeRuinsSandCityUnlockEvent,
    hitwellUnlock: window.completeHitwellUnlockEvent,
    preshiUnlock: window.completePreshiUnlockEvent,
    // 463：罗曼剧情点 X 也等价完成事件（与 458 伊万迪同口径），不再由 triggerAll 重弹。
    romanNurseryUnlock: window.completeRomanNurseryUnlockEvent,
    // 464：无零剧情点 X 同样等价完成事件，与 400/458 统一口径（450 原为重弹）。
    muzanGhoulUnlock: window.completeMuzanGhoulUnlockEvent,
    ivandiUnlock: window.completeIvandiUnlockEvent,
    mieryulaUnlock: window.completeMieryulaUnlockEvent,
    tenriInstituteUnlock: window.completeTenriInstituteUnlockEvent,
    demonCastleUnlock: window.DemonCastleUnlockEvents?.complete,
    // 677 两个新角色解锁事件：点 X 与点完成按钮等价（656 四处登记纪律）。
    dargalisCaravanUnlock: window.completeDargalisCaravanUnlockEvent,
    chelseaArrivalUnlock: window.completeChelseaArrivalUnlockEvent,
    emilAwakeningUnlock: window.completeEmilAwakeningUnlockEvent,
    newGameIntro: window.completeNewGameIntroEvent,
    firstVictory: window.completeFirstVictoryEvent,
  };
  const action = actions[state.hallModal];
  if (action) {
    AppActionGuard.run("剧情完成失败", () => action(), {
      captureRun: false, key: "unlock-event-completion",
    });
    return true;
  }
  // 【解锁事件点击 X 规则】新增角色/解锁事件必须四处同步登记，缺一即 X 点了没用：
  //   ① villa.js 的 modal map 与 eventModals 集合；② 本文件 actions 映射或 hallEvents 集合；
  //   ③ app-hall-bindings.js 的完成按钮绑定；④ local-core-events.js 的 unlockEvent 分支
  //   与 UnlockEventProgress.ids。X 关闭必须等价于点完成按钮（真正写标记/角色/进度），
  //   否则 render 时 triggerAll 会重弹（656 thirdDefeat 实例，由 656 护栏 A2/A3 把关）。
  // 656：第三次全军覆没（怪面诺亚孕育殿堂）此前漏登记，X 只关弹窗不写完成标记，
  // render 时 triggerAll 又会重弹，X 点了没用且永不解锁。
  const hallEvents = new Set(["firstDefeat", "secondDefeat", "thirdDefeat", "millerUnlock", "gerlotUnlock", "cadicisUnlock", "lukaUnlock"]);
  if (!hallEvents.has(state.hallModal)) return false;
  AppActionGuard.run("剧情完成失败", () =>
    window.HallUnlockEvents?.complete?.(state.hallModal), {
    captureRun: false, key: "unlock-event-completion",
  });
  return true;
}
function openInfoUnit(id) {
  if (!id) return;
  state.infoUnit = id;
  state.infoTab = "stats"; render();
}
function closeInfoUnit() {
  state.infoUnit = null; state.infoTab = "stats"; render();
}
function closeHallModal() {
  if (completeClosableEventModal()) return;
  state.hallModal = null;
  state.relicEquipChar = null;
  state.pendingRelicSlot = null;
  state.skinFilterChar = null;
  render();
}
let infoActionsDelegated = false;
function bindGlobalInfoActions() {
  if (infoActionsDelegated) return;
  infoActionsDelegated = true;
  document.addEventListener("click", e => {
    const target = e.target?.closest ? e.target : e.target?.parentElement;
    if (!target) return;
    const modalClose = target.closest("[data-close-modal]");
    if (modalClose) { e.preventDefault(); e.stopPropagation(); closeHallModal(); return; }
    const activeOpener = target.closest("[data-active-info]");
    if (activeOpener) { e.preventDefault(); e.stopPropagation(); openInfoUnit(activeOpener.dataset.activeInfo); return; }
    const tab = target.closest("[data-info-tab]");
    if (tab) { e.preventDefault(); e.stopPropagation(); state.infoTab = tab.dataset.infoTab; render(); return; }
    const enhanceBtn = target.closest("[data-enhance-char]");
    if (enhanceBtn && !enhanceBtn.disabled) {
      e.preventDefault(); e.stopPropagation();
      const stat = enhanceBtn.dataset.enhanceStat;
      AppActionGuard.run("角色强化失败", async ({ state: s, isCurrent }) =>
        enhanceCharacter(enhanceBtn.dataset.enhanceChar, stat, s, isCurrent), {
        control: enhanceBtn, busyText: "强化中…", captureRun: false, key: "enhance-operation",
      });
      return;
    }
    const skinBtn = target.closest("[data-battle-equip-skin]");
    if (skinBtn) { e.preventDefault(); e.stopPropagation(); equipBattleSkin(skinBtn); return; }
    const close = target.closest("[data-close-info]");
    if (close && (!close.classList.contains("info-overlay") || e.target === close)) {
      e.preventDefault(); e.stopPropagation(); closeInfoUnit();
    }
  }, true);
}
