// 686 埃米尔台词装配：与 new-character-677-lines.js 同口径，
// 把 data-emil.js 的 LINES 单一真相源并入 BattleLineData.skillLines / allyIntroLines。
window.EmilLines = (() => {
  function install() {
    const D = window.GameDataEmil, L = window.BattleLineData;
    if (!D?.LINES || !L) return false;
    Object.entries(D.LINES).forEach(([ref, lines]) => {
      L.skillLines[ref] = { ...(L.skillLines[ref] || {}), ...lines };
    });
    const c = D.characters?.[0];
    if (c?.entrance) L.allyIntroLines[c.id] = c.entrance;
    return true;
  }
  install();
  return { install };
})();
