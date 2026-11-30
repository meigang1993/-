// 【离子导弹】蓄力技图标：勾玉（magatama）造型。
// 323 起头像旁不再挂蓄力徽章，玩家只能点击技能栏里的【离子导弹】技能发动；
// 本模块只提供技能按钮复用的 SVG（UICommonSkillView.skillName 取 svg()）。
window.TenriJaminChargeIcon = (() => {
  const MAX = 4;
  // 勾玉：粗头带孔的逗号形玉，细尾内卷。viewBox 40×40。
  const PATH = "M20 3C11 3 4 10 4 19C4 26 9 32 16 33C12 30 10 26 10 21"
    + "C10 15 14 10 21 10C26 10 30 13 32 18C31 9 26 3 20 3Z";
  function svg() {
    return `<svg class="jamin-magatama" viewBox="0 0 40 40" aria-hidden="true" focusable="false">`
      + `<path d="${PATH}" fill="currentColor"/>`
      + `<circle class="jamin-magatama-hole" cx="15.5" cy="19.5" r="3.6"/></svg>`;
  }
  return { MAX, PATH, svg };
})();
