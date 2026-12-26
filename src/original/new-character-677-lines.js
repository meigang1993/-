// 677 三位新角色台词装配：与 new-character-line-data.js 同口径，
// 把角色数据文件里的 LINES 单一真相源并入 BattleLineData.skillLines / allyIntroLines。
window.NewCharacter677Lines = (() => {
  const data = [window.GameDataDargalis, window.GameDataVirtualDragonSword, window.GameDataChelsea];
  function install() {
    if (!window.BattleLineData) return false;
    data.forEach(D => {
      if (!D?.LINES) return;
      Object.entries(D.LINES).forEach(([ref, lines]) => {
        window.BattleLineData.skillLines[ref] = {
          ...(window.BattleLineData.skillLines[ref] || {}), ...lines };
      });
      const c = D.characters?.[0];
      if (c?.entrance) window.BattleLineData.allyIntroLines[c.id] = c.entrance;
    });
    return true;
  }
  install();
  return { install, data };
})();
