// 【技能图标】472：技能发动飞行动画的图标单一真相源。
// 与技能栏 UICommonSkillModel.skillIcon / UICommonSkillView 的勾玉 SVG 同源，
// 不新增图片资源（skill-art 已于历史轮次删除，见 check-skill-art-removed.js）。
window.BattleSkillIcon = (() => {
  const esc = value => String(value ?? "").replace(/[&<>"]/g, char => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;",
  }[char]));
  const model = () => window.UICommonSkillModel?.() || null;
  const skillOf = (actor, name) => {
    if (!actor || !name) return null;
    const list = model()?.skillsOf?.(actor) || [];
    return list.find(skill => skill?.name === name
      || skill?.card?.name === name) || null;
  };
  const magatama = skill => skill?.icon === "勾玉"
    || skill?.card?.icon === "勾玉"
    ? window.TenriJaminChargeIcon?.svg?.() || "" : "";
  // 兜底顺序与技能栏一致：主动技 ⚔️、触发技 🔵、被动 ⭐；
  // 技能生成的虚拟牌用 ✦，避免与实体牌飞牌视觉混淆。
  function fallback(card = {}) {
    if (card.virtual || card.convertedFrom || card._entityConversion
      || card._pakikiRaid) return "✦";
    if (card._relicSkill) return window.RelicSystem?.skillIcon?.(
      card.skillName || card.name) || "⚔️";
    if (card.type === "active") return "⚔️";
    if (card.type === "trigger") return "🔵";
    return "⭐";
  }
  function of(card = {}, actor = null) {
    const name = card?.skillName || card?.name || "技能";
    const skill = skillOf(actor, name);
    const svg = magatama(skill);
    const text = svg ? "勾玉"
      : skill ? model().skillIcon(skill)
        : (window.RelicSystem?.skillIcon?.(name) || fallback(card));
    return {
      name,
      text: text || "⭐",
      html: svg || esc(text || "⭐"),
      kind: svg ? "magatama" : /⚔️/.test(text) ? "active"
        : /🔵/.test(text) ? "trigger" : /✦/.test(text) ? "virtual" : "passive",
    };
  }
  return { of, esc, fallback, skillOf };
})();
