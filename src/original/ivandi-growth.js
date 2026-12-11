// 458 ⭐【文武双全】：使用实体或虚拟牌造成攻击力／魔力伤害后，
// 本场战斗对应基础值 +20%（复利取整、可叠加）。只改战斗单位 stats，
// state.chars 与 GameData 模板一字不动；战斗结束单位丢弃即自动恢复。
// 归属方时停守卫、状态 DOT / type:"skill" 纯技能载荷一律不触发。
window.IvandiGrowth = (() => {
  const C = () => window.IvandiCommon;
  function ownerOf(state, actor, card) {
    if (!card?._ivandiOwnerUid) return actor;
    const units = (state?.battle?.allies || []).concat(state?.battle?.enemies || []);
    return units.find(u => u.uid === card._ivandiOwnerUid) || actor;
  }
  function afterDamage(state, actor, target, card, hpLoss, blockLoss) {
    const c = C(); if (!c || !state?.battle) return false;
    const unit = ownerOf(state, actor, card);
    if (!c.isIvandi(unit) || !c.hasSkill(unit, "文武双全") || c.stopped(unit))
      return false;
    // 「造成伤害」按 450 同口径：护甲全额吸收时 hpLoss=0 但 blockLoss>0 也算。
    if (!(hpLoss > 0 || blockLoss > 0)) return false;
    if (!window.CardUtils?.isEntityOrVirtualCard?.(card)) return false;
    // 虚拟决斗牌经 damageCopy 后仍带 _ivandiOwnerUid，拼杀「失败」时那一下是
    // 敌方打在伊万迪自己身上：受击方同阵营、伤害来源 last 为敌方。这不是
    // 「你使用牌造成伤害」，必须与 resetOnDamage 同口径排除，否则挨打反涨属性。
    if (card?._ivandiOwnerUid) {
      if (target && unit.side && target.side === unit.side) return false;
      if (actor?.uid && actor.uid !== unit.uid) return false;
    }
    // 统一走 IvandiCommon.growthStatKey：实体牌按全库 damageStatKey，虚拟牌
    // 补齐「按魔力直伤 / 攻魔复合」那几类的盲区，虚拟决斗牌由 _ivandiStatKey
    // 显式覆盖。别再在这里直接调 damageStatKey —— 三张虚拟 magic 战术牌
    // 不走 attackAmount，damageStatKey 对它们仍返回 attack，会把「造成魔力
    // 伤害」的饰品牌全部误加攻击力；虚拟魔力杀牌则由真相源返回 magic。
    const key = c.growthStatKey?.(unit, card);
    if (key !== "attack" && key !== "magic") return false;
    const rate = c.D()?.GROWTH_RATE ?? 0.2;
    const before = unit.stats?.[key] || 0;
    // +20% 在低基础值向下取整会等于自身（4×1.2→4），技能会全程空转；
    // 故保底 +1 点，基数 ≥5 时严格按 20% 复利取整，层数不虚报。
    const after = Math.max(before + 1, Math.floor(before * (1 + rate)));
    if (after <= before) return false;
    unit.stats[key] = after;
    c.line(state, unit, "文武双全");
    unit.ivandiGrowthStacks ||= { attack: 0, magic: 0 };
    unit.ivandiGrowthStacks[key] += 1;
    c.log(state, `${unit.name} 发动文武双全：`
      + `${key === "attack" ? "攻击力" : "魔力"}基础值 ${before} → ${after}`
      + `（第${unit.ivandiGrowthStacks[key]}层，复利取整，仅本场战斗）。`);
    return true;
  }
  return { afterDamage };
})();
