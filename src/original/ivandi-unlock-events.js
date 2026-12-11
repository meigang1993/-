// 458【伊万迪】解锁事件：普雷希解锁后，第一次通关水下列车·勇士级触发，
// 事件完成后直接加入角色栏（不走孕育殿堂兑换）。与 450 同范式：
// AdvDialogue 对话 → ServerCore.unlockEvent → hallModal 清空。
// triggerClear 只置 pending，不抢已有剧情弹窗；triggerPending 由
// HallUnlockEvents.triggerAll / NewCharacterUnlockEvents.triggerPending 链式补弹。
window.IvandiUnlockEvents = (() => {
  const TITLE = "大臣来访 · 伊万迪";
  const LINES = [
    ["普雷希", "伊万迪！你来做什么，不是要你管理政务吗？"],
    ["伊万迪", "切尔西公主让我来的，因为她不放心。"],
    ["普雷希", "那孩子，果然还是瞧不起我！"],
    ["伊万迪", "女王殿下，你什么时候把背叛者贝丝妲公主带回去？那个女人十分危险。"],
    ["普雷希", "我打算利用艾恩把罗卡尔搞定，我诱惑不了他，他心里只有他母亲。"],
    ["伊万迪", "居然如此，那我也好好观察一下罗卡尔。"],
  ];
  const D = () => window.GameDataIvandi;
  function preshiReady(state) {
    const p = (state.chars || []).find(x => x.id === "preshi");
    return (!!p && !p.locked) || !!state.flags?.preshiUnlockSeen;
  }
  function ivandiLocked(state) {
    const c = (state.chars || []).find(x => x.id === "ivandi");
    return !!c && c.locked;
  }
  function ivandiUnlock(state) {
    const preshi = { name: "普雷希", art: "./assets/images/preshi-portrait.97741e33.webp" };
    const ivandi = { name: "伊万迪", art: D()?.ART };
    return window.AdvDialogue.render({
      key: "ivandiUnlock", title: TITLE,
      cast: [
        { name: preshi.name, art: preshi.art, className: "vn-loki" },
        { name: ivandi.name, art: ivandi.art, className: "vn-loki" },
      ],
      lines: LINES,
      note: "事件结束后，伊万迪加入角色栏。",
      buttonAttribute: "data-ivandi-unlock-complete",
      buttonText: "伊万迪加入队伍",
    });
  }
  function triggerClear(state, run) {
    if (!state || !run) return false;
    state.flags = state.flags || {};
    if (run.missionId !== D()?.MISSION || run.difficultyId !== D()?.DIFFICULTY)
      return false;
    if (state.flags[D()?.PENDING_FLAG] || state.flags[D()?.SEEN_FLAG]) return false;
    if (!preshiReady(state) || !ivandiLocked(state)) return false;
    state.flags[D()?.PENDING_FLAG] = true;
    return true;
  }
  function triggerPending(state) {
    if (state.view !== "hall" || state.hallModal || state.battle || state.explore)
      return false;
    if (!state.flags?.[D()?.PENDING_FLAG] || state.flags?.[D()?.SEEN_FLAG])
      return false;
    if (!preshiReady(state) || !ivandiLocked(state)) return false;
    state.hallModal = "ivandiUnlock";
    return true;
  }
  async function complete() {
    const result = await window.ServerCore.call(
      "unlockEvent", { id: D()?.UNLOCK_EVENT }, state);
    if (result.stale) return false;
    if (!result.ok) {
      state.log.unshift("剧情解锁失败，请重试。");
      render(); persist(); return false;
    }
    state.flags = state.flags || {};
    state.flags[D()?.SEEN_FLAG] = true;
    const c = (state.chars || []).find(x => x.id === "ivandi");
    if (c?.locked) { c.locked = false; c.hp = c.stats?.maxHp || c.hp; }
    state.codexFlashId = "ivandi";
    state.log.unshift("伊万迪加入角色栏。切尔西公主的使者事件已完成。");
    state.hallModal = null;
    const saved = await persist({ flush: true });
    render();
    return saved;
  }
  window.completeIvandiUnlockEvent = complete;
  return { ivandiUnlock, triggerClear, triggerPending, complete, LINES, TITLE };
})();
