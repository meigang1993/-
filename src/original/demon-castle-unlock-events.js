// 481 魔国首都布兰迪克：魔王城 · 解锁事件与触发链（骨架期）
// 触发：首次通关天日国鹰7研究所·冒险级后回到大厅。
// 复用 tenri-institute-unlock-events.js 的 pending → hallModal → ServerCore.unlockEvent 范式。
// 573 正式开放：剧情完成写标记并暂时锁定普雷希；首次击败四大将普雷希自动重新解锁。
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
      note: "事件结束后开放魔王城；普雷希暂时锁定，首次击败四大将普雷希后自动重新解锁。",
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
    // 573 正式开放：普雷希暂时锁定（保留等级与强化），首次击败四大将普雷希自动重新解锁。
    const locked = !!window.DemonCastlePreshiLock?.syncOpenState?.(window.state);
    state.log.unshift(locked
      ? "魔王城已开放；普雷希暂时锁定（等级与强化保留），首次击败四大将普雷希后自动重新解锁。"
      : "魔王城已开放，出征魔国首都布兰迪克。");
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
