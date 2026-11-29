// 【离子导弹】勾玉满点点击绑定：从 battle-action-hand-bindings.js 拆出，
// 避免主绑定文件越过 189 行硬约束。加载期零副作用，由 bindSkills 注入依赖调用。
// 敌方徽章是纯展示 span（不带 data-jamin-charge-fire），只有玩家侧满点会进这里。
window.BattleActionJaminCharge = (() => {
  function bindJaminCharge({ state, BattleSystem, BattleEffects, render, persist }) {
    document.querySelectorAll("[data-jamin-charge-fire]").forEach(btn => {
      btn.onclick = event => {
        event.stopPropagation();
        const b = state.battle;
        if (!b || b.locked || BattleEffects.animating) return;
        const actor = (b.allies || []).find(u => u.uid === b.activeUid && u.hp > 0);
        if (!actor || (Number(actor.jaminCharge) || 0) < 4) return;
        const card = { name: "离子导弹", type: "skill", _skill: true, jaminMissile: true,
          targetless: true, _jaminMissile: true, magicDamage: true,
          damageTypes: ["thunder"], skipDamageModify: true, skipCriticalFx: true };
        BattleSystem.useCard(state, actor, actor, card);
        render();
        setTimeout(() => persist({ battleOperation: true }), 0);
      };
    });
  }
  return { bindJaminCharge };
})();
