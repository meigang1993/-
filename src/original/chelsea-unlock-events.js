// 677【切尔西】解锁事件：首次击败破灭者贝丝妲后回大厅触发，完成后直接入队。
// 与 458 / 677 达尔格力斯同范式；对话逐句与用户稿一致。
window.ChelseaUnlockEvents = (() => {
  const D = () => window.GameDataChelsea;
  const TITLE = "月光公主来访 · 切尔西";
  const LINES = [
    ["米尔尤拉", "姐姐，你也来了，那就更有意思了。"],
    ["切尔西", "母亲在哪？"],
    ["米尔尤拉", "怎么？又发情了，想让母亲疼爱你吗？"],
    ["切尔西", "少废话，母亲在哪！"],
    ["米尔尤拉", "她正在被大姨妈折腾呀，再不去，母亲就要变成别人的玩物了。"],
    ["切尔西", "我这就去，我要跟大姨妈好好算账。"],
  ];
  function chelseaArrivalUnlock(state) {
    return window.UnlockEventView.eventView("chelseaArrivalUnlock", state, TITLE,
      ["mieryula", "chelsea"], LINES,
      "事件结束后，切尔西加入角色栏。", "邀请切尔西同行",
      "chelsea-arrival-unlock-complete");
  }
  function triggerClear(state, run) {
    if (!state || !run) return false;
    state.flags ||= {};
    const d = D();
    if (state.flags[d?.PENDING_FLAG] || state.flags[d?.SEEN_FLAG]) return false;
    if (!window.UnlockEventView?.defeated?.(state, d?.DEFEAT_TARGET)) return false;
    if (!(state.chars || []).some(x => x.id === d?.ID && x.locked)) return false;
    state.flags[d.PENDING_FLAG] = true;
    return true;
  }
  function triggerPending(state) {
    const d = D();
    if (state.view !== "hall" || state.hallModal || state.battle || state.explore) return false;
    if (state.flags?.[d?.SEEN_FLAG]) return false;
    if (!(state.chars || []).some(x => x.id === d?.ID && x.locked)) return false;
    if (!state.flags?.[d?.PENDING_FLAG]) {
      if (!window.UnlockEventView?.defeated?.(state, d?.DEFEAT_TARGET)) return false;
      state.flags ||= {};
      state.flags[d.PENDING_FLAG] = true;
    }
    state.hallModal = "chelseaArrivalUnlock";
    return true;
  }
  async function complete() {
    const d = D();
    const result = await window.ServerCore.call("unlockEvent", { id: d?.UNLOCK_EVENT }, state);
    if (result.stale) return false;
    if (!result.ok) { state.log.unshift("剧情解锁失败，请重试。"); render(); persist(); return false; }
    state.flags ||= {};
    state.flags[d.SEEN_FLAG] = true;
    const c = (state.chars || []).find(x => x.id === d.ID);
    if (c?.locked) { c.locked = false; c.hp = c.stats?.maxHp || c.hp; }
    state.codexFlashId = d.ID;
    state.log.unshift("切尔西加入角色栏。月光公主来访事件已完成。");
    state.hallModal = null;
    const saved = await persist({ flush: true });
    render();
    return saved;
  }
  window.completeChelseaArrivalUnlockEvent = complete;
  return { chelseaArrivalUnlock, triggerClear, triggerPending, complete, LINES, TITLE };
})();
