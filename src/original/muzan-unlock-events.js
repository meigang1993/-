// 450【鬼舞辻无零】解锁事件：首次击败研究所领主【被合体的食尸鬼少女们】
// （tenri_merged_ghouls）后回到大厅触发，完成后只开放孕育殿堂兑换
// （120 精华宝珠），不直接把角色加入队伍。与 roman_nursery 同范式：
// AdvDialogue 对话 → ServerCore.unlockEvent → hallModal 清空。
window.MuzanUnlockEvents = (() => {
  const TITLE = "最初食尸鬼 · 鬼舞辻无零";
  const LINES = [
    ["罗卡尔", "全部打倒了吗？"],
    ["橘千樱", "不要大意，食尸鬼是不死怪物，她们醒来之前，我们撤，证据收集差不多了。"],
    ["罗卡尔", "不把她们带走吗？这么美的小姐姐，被改造成这样挺可怜的。"],
    ["橘千樱", "你是想馋她们身子吧，变态！"],
    ["罗卡尔", "随便你这么说。"],
    ["无零", "真是能干的孩子呀。"],
    ["罗卡尔", "糟糕，还有敌人吗？"],
    ["橘千樱", "我没猜错的话，你就是她们的秘密武器？"],
    ["无零", "你说的对。不过小哥哥，能带我和女儿们离开这里吗？"],
    ["橘千樱", "这食尸鬼很危险，不能带！"],
    ["无零", "我不会伤害任何人，我只想获得自由。作为条件让我做什么都可以，就算是贪图我身体也可以。"],
    ["罗卡尔", "……好吧，做什么都可以？这可是你说的，要是你敢伤害任何人，我必会杀了你。"],
    ["橘千樱", "这个变态！"],
    ["无零", "那就谢谢了，小哥哥，我会满足你的。"],
  ];
  function muzanUnlock(state) {
    return window.AdvDialogue.render({
      key: "muzanGhoulUnlock", title: TITLE,
      cast: window.AdvDialogue.cast(state, ["lokar", "chiyo", "muzan"]),
      lines: LINES,
      note: "事件结束后，鬼舞辻无零会在孕育殿堂开放兑换（120精华宝珠），并自动开放合成少女兑换（110精华宝珠）。",
      buttonAttribute: "data-muzan-ghoul-unlock-complete",
      buttonText: "开放无零兑换",
    });
  }
  function triggerPending(state) {
    const muzan = (state.chars || []).find(c => c && c.id === "muzan");
    if (!muzan?.locked) return false;
    if (!(state.defeatedElites || []).includes("tenri_merged_ghouls")) return false;
    if (state.flags?.muzanGhoulUnlockSeen || state.flags?.muzanGhoulUnlocked) return false;
    state.view = "hall";
    state.hallModal = "muzanGhoulUnlock";
    return true;
  }
  async function complete() {
    const result = await window.ServerCore.call(
      "unlockEvent", { id: "muzan_ghoul" }, state);
    if (result.stale) return false;
    if (!result.ok) {
      state.log.unshift("剧情解锁失败，请重试。");
      render(); persist(); return false;
    }
    state.flags = state.flags || {};
    state.flags.muzanGhoulUnlockSeen = true;
    state.codexFlashId = "muzan";
    state.log.unshift("鬼舞辻无零已在孕育殿堂开放兑换，价格120精华宝珠。");
    // 453：无零解锁即自动开放合成少女兑换资格（仍需在殿堂花 110 宝珠唤醒）。
    if (window.FusedGirlUnlock?.openShop?.(state))
      state.log.unshift("合成少女已在孕育殿堂自动开放兑换，价格110精华宝珠。");
    state.hallModal = null;
    const saved = await persist({ flush: true });
    render();
    return saved;
  }
  window.completeMuzanGhoulUnlockEvent = complete;
  return { muzanUnlock, triggerPending, complete, LINES, TITLE };
})();
