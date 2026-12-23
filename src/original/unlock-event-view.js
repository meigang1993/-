// 642 二轮：新角色 / 招募解锁事件的 defeated 与 AdvDialogue 视图共用实现。
window.UnlockEventView = (() => {
  const defeated = (state, id) => (state.defeatedElites || []).includes(id);
  function eventView(key, state, title, ids, lines, note, button, action) {
    return window.AdvDialogue.render({
      key, title, cast: window.AdvDialogue.cast(state, ids), lines, note,
      buttonAttribute: `data-${action}`, buttonText: button,
    });
  }
  return { defeated, eventView };
})();
