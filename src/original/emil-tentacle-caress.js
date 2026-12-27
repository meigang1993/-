// 686【触手爱抚】：敌方角色手牌中的状态牌「判定成功后」，按攻击力+魔力值
// 造成快乐属性复合伤害并摸两张牌。挂点在 BattleStatusCardTriggers.settleJudge
// 的 consumeRemoved 之后（判定结算完毕即状态牌生效），失败不触发。
window.EmilCaress = (() => {
  const C = () => window.EmilCore;
  function onStatusEffect(state, holder, status, success) {
    const b = state?.battle, c = C(), emil = c.anyEmil(b);
    if (!success || !emil || holder?.side !== "enemy" || holder.hp <= 0
      || !c.has(emil, "触手爱抚")) return false;
    const amount = c.composite(emil);
    c.line(state, emil, "触手爱抚");
    c.record(state, `${emil.name} 的触手爱抚发作：${holder.name} 的${status?.name || "状态牌"}判定成功，造成${amount}点快乐属性复合伤害并摸两张牌。`);
    const pay = c.payload(), dealt = c.pleasureAmount(state, holder, amount);
    const dmg = window.BattleSystem?.damage;
    if (typeof dmg === "function") dmg(state, holder, dealt, "触手爱抚", emil, { ...pay });
    c.draw(state, emil, 2);
    return true;
  }
  return { onStatusEffect };
})();
