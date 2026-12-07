// 400【罗曼】解锁事件：首次击败夏娃重刃（tenri_eva）后回到大厅触发，
// 完成后只开放孕育殿堂兑换（120 精华宝珠），不直接把角色加入队伍。
// 与 gerda_nursery 同范式：AdvDialogue 对话 → ServerCore.unlockEvent → hallModal 清空。
window.RomanUnlockEvents = (() => {
  const TITLE = "纯血王子罗曼";
  const LINES = [
    ["普雷希", "罗卡尔，我有了身孕，借用了你的生命精华。"],
    ["罗卡尔", "什么，姨妈你没有吸收掉吗？"],
    ["普雷希", "我也想生个儿子。你也知道魅魔族男性出生率很低，我们国家10000个魅魔中只有1个男魅魔出生。"],
    ["普雷希", "所以我拜托了艾尔拉娜，利用从世界之智获得的生育技术，帮我怀上儿子。"],
    ["罗卡尔", "为什么选择我的？你是妈妈的妹妹，这样做不太合适吧，毕竟伦理上……"],
    ["普雷希", "那是人类的思想，我们魅魔可没有那种道德束缚，你把你母亲弄怀孕了还好意思说。"],
    ["普雷希", "我们魅魔族，血亲生子不会生出有病的孩子，你放心，但大概率是纯血。"],
    ["罗卡尔", "这样啊。如果是男孩子，姨妈该不会是像妈妈那样……爱上自己儿子吧？"],
    ["普雷希", "你说呢？不过你给我准备宝珠，生孩子可是很耗魔力的。"],
    ["罗卡尔", "我知道了，姨妈，我这就去准备。"],
  ];
  function romanUnlock(state) {
    return window.AdvDialogue.render({
      key: "romanNurseryUnlock", title: TITLE,
      cast: window.AdvDialogue.cast(state, ["preshi", "lokar"]),
      lines: LINES,
      note: "事件结束后，罗曼会在孕育殿堂开放兑换，价格120精华宝珠。",
      buttonAttribute: "data-roman-nursery-unlock-complete",
      buttonText: "开放罗曼兑换",
    });
  }
  function triggerPending(state) {
    const roman = (state.chars || []).find(c => c && c.id === "roman");
    if (!roman?.locked) return false;
    if (!(state.defeatedElites || []).includes("tenri_eva")) return false;
    if (state.flags?.romanNurseryUnlockSeen || state.flags?.romanNurseryUnlocked) return false;
    state.view = "hall";
    state.hallModal = "romanNurseryUnlock";
    return true;
  }
  async function complete() {
    const result = await window.ServerCore.call(
      "unlockEvent", { id: "roman_nursery" }, state);
    if (result.stale) return false;
    if (!result.ok) {
      state.log.unshift("剧情解锁失败，请重试。");
      render(); persist(); return false;
    }
    state.flags = state.flags || {};
    state.flags.romanNurseryUnlockSeen = true;
    state.codexFlashId = "roman";
    state.log.unshift("罗曼已在孕育殿堂开放兑换，价格120精华宝珠。");
    state.hallModal = null;
    const saved = await persist({ flush: true });
    render();
    return saved;
  }
  window.completeRomanNurseryUnlockEvent = complete;
  return { romanUnlock, triggerPending, complete, LINES, TITLE };
})();
