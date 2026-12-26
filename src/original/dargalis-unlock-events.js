// 677【达尔格力斯 + 虚龙剑】共用解锁事件。
// 触发：安洁莉卡在队伍里、首次击败四大将盖伊后回大厅强制触发；完成后
// 达尔格力斯直接入队，虚龙剑在孕育殿堂开放 160 精华宝珠兑换。
// 与 458 伊万迪同范式：AdvDialogue → ServerCore.unlockEvent → hallModal 清空。
window.DargalisUnlockEvents = (() => {
  const D = () => window.GameDataDargalis;
  const TITLE = "霸龙王子来访 · 达尔格力斯";
  const LINES = [
    ["达尔格力斯", "请问，安洁莉卡在吗？"],
    ["罗卡尔", "你是？"],
    ["达尔格力斯", "她朋友。虚龙剑带来了，不过需要精华宝珠唤醒。"],
    ["罗卡尔", "这哪是剑，明明是龙族少女。"],
    ["达尔格力斯", "这是炼金合成的活武器，能打还能拿来当伴侣。"],
    ["罗卡尔", "还有这种东西啊，那我收下了。"],
    ["达尔格力斯", "那我以后跟你们一起旅行吧，安洁莉卡叫我来的。"],
    ["罗卡尔", "好吧，看我妈妈同不同意。"],
  ];
  function dargalisCaravanUnlock(state) {
    return window.UnlockEventView.eventView("dargalisCaravanUnlock", state, TITLE,
      ["dargalis", "lokar"], LINES,
      "事件结束后，达尔格力斯加入角色栏；虚龙剑在孕育殿堂开放兑换（160 精华宝珠）。",
      "收下虚龙剑", "dargalis-caravan-unlock-complete");
  }
  function angelicaInParty(state, run = null) {
    return (state.explore?.activeParty || run?.activeParty || run?.party
      || state.party || []).includes("angelica");
  }
  function triggerClear(state, run) {
    if (!state || !run) return false;
    state.flags ||= {};
    const d = D();
    if (state.flags[d?.PENDING_FLAG] || state.flags[d?.SEEN_FLAG]) return false;
    if (!angelicaInParty(state, run)) return false;
    if (!window.UnlockEventView?.defeated?.(state, d?.DEFEAT_TARGET)) return false;
    const c = (state.chars || []).find(x => x.id === d?.ID);
    if (!c?.locked) return false;
    state.flags[d.PENDING_FLAG] = true;
    return true;
  }
  function triggerPending(state) {
    const d = D();
    if (state.view !== "hall" || state.hallModal || state.battle || state.explore) return false;
    if (state.flags?.[d?.SEEN_FLAG]) return false;
    if (!(state.chars || []).some(x => x.id === d?.ID && x.locked)) return false;
    // 回大厅时自行核对「安洁莉卡在队 + 首次击败盖伊」并排队，不依赖通关结算挂点。
    if (!state.flags?.[d?.PENDING_FLAG]) {
      if (!angelicaInParty(state)
        || !window.UnlockEventView?.defeated?.(state, d?.DEFEAT_TARGET)) return false;
      state.flags ||= {};
      state.flags[d.PENDING_FLAG] = true;
    }
    state.hallModal = "dargalisCaravanUnlock";
    return true;
  }
  async function complete() {
    const d = D();
    const result = await window.ServerCore.call("unlockEvent", { id: d?.UNLOCK_EVENT }, state);
    if (result.stale) return false;
    if (!result.ok) { state.log.unshift("剧情解锁失败，请重试。"); render(); persist(); return false; }
    state.flags ||= {};
    state.flags[d.SEEN_FLAG] = true;
    state.flags[d.SWORD_FLAG] = true;
    const c = (state.chars || []).find(x => x.id === d.ID);
    if (c?.locked) { c.locked = false; c.hp = c.stats?.maxHp || c.hp; }
    state.codexFlashId = d.ID;
    state.log.unshift("达尔格力斯加入角色栏；虚龙剑已在孕育殿堂开放兑换（160 精华宝珠）。");
    state.hallModal = null;
    const saved = await persist({ flush: true });
    render();
    return saved;
  }
  window.completeDargalisCaravanUnlockEvent = complete;
  return { dargalisCaravanUnlock, triggerClear, triggerPending, complete,
    LINES, TITLE, angelicaInParty };
})();
