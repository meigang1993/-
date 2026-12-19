// 481 魔国首都布兰迪克：魔王城 · 解锁事件与触发链（骨架期）
// 触发：首次通关天日国鹰7研究所·冒险级后回到大厅。
// 复用 tenri-institute-unlock-events.js 的 pending → hallModal → ServerCore.unlockEvent 范式。
// 594 入口回锁：剧情完成只写标记；devLocked 期间锁普雷希与自动重新解锁链休眠，
// 573 开放期已被锁的老档由 syncOpenState 恢复。将来成对去掉 devLocked 即恢复 573 链。
window.DemonCastleUnlockEvents = (() => {
  const EVENT_ID = "demon_castle";
  const FLAG = "demonCastleUnlocked";
  const PENDING = "demonCastleUnlockPending";
  const SEEN = "demonCastleUnlockSeen";
  const MODAL = "demonCastleUnlock";
  const TITLE = "魔王城 · 出征前";

  // 台词按 479 合规改写版逐句录入，5 句为唯一可落地版本。
  const LINES = [
    ["贝丝妲", "罗卡尔，是时候跟艾恩做个了解了，你准备我们攻打魔王城"],
    ["罗卡尔", "妈妈，你是认真吗？"],
    ["贝丝妲", "你因为我开玩笑，如果不主动出击，他们还会找我们麻烦，我只想问问艾恩"],
    ["罗卡尔", "好吧，妈妈我知道了。等事情结束，我想好好陪您吃顿饭。"],
    ["贝丝妲", "好，宝贝。打完这一仗，妈妈哪儿都不去，就在家等你。"],
  ];

  function clearedInstituteAdventure(state, run) {
    const byRun = run?.missionId === "tenri_institute"
      && run?.difficultyId === "adventure" && run?.complete === true;
    const byRecord = !!window.ButlerManualProgress?.has?.(state, "clear", "tenri_institute", "adventure");
    return byRun || byRecord;
  }

  function demonCastleUnlock(state) {
    return window.AdvDialogue.render({
      key: MODAL,
      title: TITLE,
      cast: window.AdvDialogue.cast(state, ["besta", "lokar"]),
      lines: LINES,
      note: "事件结束后开放魔王城剧情；副本尚未做完，入口暂不开放，普雷希不会被锁定。",
      buttonAttribute: "data-demon-castle-unlock-complete",
      buttonText: "各自准备，等待出征",
    });
  }

  // 通关结算挂点：条件满足只写 pending；已有别的剧情弹窗时不覆盖，交给 triggerPending 补弹。
  function triggerClear(state, run) {
    state.flags = state.flags || {};
    if (state.flags[FLAG] || state.flags[SEEN] || state.flags[PENDING]) return false;
    if (!clearedInstituteAdventure(state, run)) return false;
    state.flags[PENDING] = true;
    if (!state.hallModal) state.hallModal = MODAL;
    return true;
  }

  function triggerPending(state) {
    if (state.view !== "hall" || state.hallModal || state.battle || state.explore) return false;
    if (!state.flags?.[PENDING] || state.flags?.[FLAG] || state.flags?.[SEEN]) return false;
    state.hallModal = MODAL;
    return true;
  }

  async function complete() {
    const ok = await window.ServerCore.call("unlockEvent", { id: EVENT_ID }, state);
    if (ok.stale) return false;
    if (!ok.ok) { state.log.unshift("剧情解锁失败，请重试。"); render(); persist(); return false; }
    // 594 入口回锁：syncOpenState 只在「恢复了 573 开放期的误锁老档」时返回真值，
    // 回锁期间绝不新增锁定（否则玩家进不了副本、永远打不到四大将普雷希）。
    const restored = !!window.DemonCastlePreshiLock?.syncOpenState?.(window.state);
    state.log.unshift(restored
      ? "魔王城剧情已完成，副本尚未做完，入口暂不开放；此前暂时锁定的普雷希已重新解锁（等级与强化保留）。"
      : "魔王城剧情已完成，副本尚未做完，入口暂不开放，普雷希不会被锁定。");
    state.hallModal = null;
    const saved = await persist({ flush: true });
    render();
    return saved;
  }

  return {
    EVENT_ID, FLAG, PENDING, SEEN, MODAL, TITLE, LINES,
    demonCastleUnlock, triggerClear, triggerPending, complete,
  };
})();
