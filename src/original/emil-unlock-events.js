// 686【埃米尔】解锁事件：首次击败魔后艾恩后回大厅触发，完成后在孕育殿堂
// 开放 100 精华宝珠兑换（不直接入队）。与 458 / 677 同范式：AdvDialogue →
// ServerCore.unlockEvent → hallModal 清空；对话逐句与用户稿一致。
window.EmilUnlockEvents = (() => {
  const D = () => window.GameDataEmil;
  const TITLE = "恶魔觉醒者来访 · 埃米尔";
  const LINES = [
    ["艾尔拉娜", "罗卡尔，妈妈生了个奇怪的孩子。"],
    ["罗卡尔", "什么意思？"],
    ["艾尔拉娜", "恶魔觉醒者，你知道吗？"],
    ["罗卡尔", "不知道，你快说怎么回事？"],
    ["艾尔拉娜", "魅魔祖先其实是恶魔王“凯撒”，也就是初代魔王。妈妈生的孩子出现返祖现象了。"],
    ["罗卡尔", "怎么会这样，血亲生子不行吗？"],
    ["艾尔拉娜", "可能吧，概率问题，以后不要这么做了，你自己去看看妈妈吧。"],
    ["罗卡尔", "好，我这就去。"],
  ];
  function emilAwakeningUnlock(state) {
    return window.UnlockEventView.eventView("emilAwakeningUnlock", state, TITLE,
      ["elrana", "lokar"], LINES,
      "事件结束后，埃米尔在孕育殿堂开放兑换（100 精华宝珠）。",
      "去看看妈妈", "emil-awakening-unlock-complete");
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
    state.hallModal = "emilAwakeningUnlock";
    return true;
  }
  async function complete() {
    const d = D();
    const result = await window.ServerCore.call("unlockEvent", { id: d?.UNLOCK_EVENT }, state);
    if (result.stale) return false;
    if (!result.ok) { state.log.unshift("剧情解锁失败，请重试。"); render(); persist(); return false; }
    state.flags ||= {};
    state.flags[d.SEEN_FLAG] = true;
    state.flags[d.NURSERY_FLAG] = true;
    state.log.unshift("埃米尔已在孕育殿堂开放兑换（100 精华宝珠）。恶魔觉醒者来访事件已完成。");
    state.hallModal = null;
    const saved = await persist({ flush: true });
    render();
    return saved;
  }
  window.completeEmilAwakeningUnlockEvent = complete;
  return { emilAwakeningUnlock, triggerClear, triggerPending, complete, LINES, TITLE };
})();
