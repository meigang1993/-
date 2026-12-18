// 581 黑暗之力暗属性攻击特效挂点。
// 从 guest-characters-skills.js 拆出：该文件逼近 189 行硬约束，新增挂点必须独立成模块。
window.GuestDarkPowerFX = (() => {
  function cast(state, actor, target) {
    // 事件去重：不往牌对象写持久标记，牌堆重洗复用零污染；按行动者+目标判重。
    const q = state.battle?.animQueue, tid = target?.uid || null;
    if (q && !q.some(e => e?.type === "darkAttackFx" && e.uid === actor.uid
      && e.targetUid === tid))
      q.push({ type: "darkAttackFx", uid: actor.uid, side: actor.side,
        targetUid: tid });
    // 与 guest-characters-skills 的 line() 同源：BattleLines.skill 是全库技能发动单一挂点。
    window.BattleLines?.skill(state, actor, "黑暗之力", target);
  }
  return { cast };
})();
