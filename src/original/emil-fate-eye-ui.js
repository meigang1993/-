// 686【命运邪眼】改判提示。700 用户口径更正：不弹独立遮罩弹窗，而是「手牌区
// 选择已有卡牌替换」——挂起时底部手牌区切到埃米尔的手牌，玩家直接点其中一张
// 打出（数据流经 UISelectionTip / GameUIHandControls 的提示条与「不发动」按钮）。
// 与 evilEyePrompt / chelseaPhantomHand 的挂起态同口径，b.locked 由技能模块管理。
// 本模块保留为 overlay 链的显式空实现（ui-battle-overlays 仍调用 prompt），
// 避免任何调用点靠可选链静默放行时误以为提示还挂在弹窗层。
window.EmilFateEyeUI = (() => {
  function prompt() { return ""; }
  return { prompt };
})();
