// 697 安全拆分：无谋冲拳三个执行块从 battle-prepare-prompts.js 拆出，
// 让主文件回到 189 行硬约束内。依赖由装配时注入，行为逐行不变。
window.BattlePrepareRecklessCore = ({ record, tempAttack, combat }) => {
  function queueRecklessPrompt(state, unit) { state.battle.recklessPrompt = { uid: unit.uid, selectedIndex: 0 }; state.battle.locked = true; record(state, `${unit.name} 可以打出无谋冲拳。`); }
  function autoReckless(state, unit, b) {
    const card = unit.hand.find(c => c.reckless && !c._pendingDraw);
    unit.recklessPromptDone = true;
    if (card) triggerReckless(state, unit, card, b);
  }
  function triggerReckless(state, unit, card, b) {
    if (!b || !card?.reckless || !unit.hand.includes(card)) return false; const targets = (unit.side === "enemy" ? b.allies : b.enemies).filter(u => u.hp > 0); if (!targets.length) return false;
    const visualHandBefore = window.BattleCards.visibleHandCount(unit);
    unit.hand.splice(unit.hand.indexOf(card), 1); window.BattleCards.put(b, unit, card, "discard", { skipAnim: true }); const target = window.GameRandom.sample(targets, state), amount = tempAttack(unit);
    window.BattleCards.queueResponse(b, unit,
      { type: "response", id: window.GameRandom.id("reckless"), uid: unit.uid, side: unit.side, card },
      visualHandBefore);
    window.NonokaLokiSkills?.afterCardResponded?.(state, unit, target, card, window.BattleSystem);
    // 无谋冲拳按牌面是「打出」，属响应牌，打出后触发持有者手牌区的地雷。
    window.BattleStatusCards?.triggerLandmine?.(state, unit);
    if (unit.hp <= 0) { combat.checkEnd(state); return true; }
    record(state, `${unit.name} 打出无谋冲拳，冲向${target.name}。`); combat.damage(state, target, amount, "无谋冲拳", unit, { ...card, type: "skill", ignoreResponse: true }); combat.checkEnd(state); return true;
  }
  return { queueRecklessPrompt, autoReckless, triggerReckless };
};
