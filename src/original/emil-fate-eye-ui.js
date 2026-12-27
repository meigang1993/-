// 686【命运邪眼】改判提示：判定牌生效前展示埃米尔可见手牌，点牌即替换，可跳过。
// 与 evilEyePrompt / chelseaPhantomHand 的挂起态同口径，b.locked 由技能模块管理。
window.EmilFateEyeUI = (() => {
  const esc = s => window.UICommon?.esc?.(s) || String(s ?? "");
  function prompt(b) {
    const p = b?.[window.GameDataEmil?.EYE_PROMPT];
    if (!p) return "";
    const emil = window.EmilCore?.byUid?.(b, p.emilUid);
    const cards = window.EmilCore?.visible?.(emil) || [];
    const buttons = cards.map((c, i) =>
      `<button data-fate-eye-pick="${i}">${esc(c.suit)}${esc(c.name)}</button>`).join("");
    return `<div class="manual-dodge-overlay"><div class="manual-dodge-box"><h2>命运邪眼：替换判定牌</h2>` +
      `<p>${esc(p.skill)}判定生效前，可打出一张手牌替换之。</p>` +
      `<div class="actions">${buttons || "<span class=\"muted\">没有可打出的手牌</span>"}</div>` +
      `<button class="ghost" data-fate-eye-skip="1">不发动</button></div></div>`;
  }
  return { prompt };
})();
