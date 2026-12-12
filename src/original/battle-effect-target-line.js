// 【发动目标线】动画事件处理器：播放 targetLine 事件时画线、停留、收线。
// 与 BattleEffectPlayedCardFlight.flyPlay 共用同一套 setLine / setLines / hideLine，
// 区别是这里不飞牌、不显示出牌区，只补「发动时」那一瞬的指向线。
// 由 battle-effect-handlers.js 组装进 handlers；缺模块时显式抛错，禁止静默兜底。
window.BattleEffectTargetLine = U => {
  const { center, unitArt, targetArt, setLine, setLines, hideLine, wait } = U;
  async function targetLine(state, event, renderStep, active = () => true) {
    const from = unitArt(event.uid);
    const uids = Array.isArray(event.targetUids) && event.targetUids.length
      ? event.targetUids : [event.targetUid].filter(Boolean);
    const arts = uids.map(uid => targetArt(uid)).filter(Boolean);
    if (!from || !arts.length) return;
    const enemy = !!event.enemyLine;
    if (arts.length > 1) setLines(center(from), arts.map(center), true, enemy);
    else setLine(center(from), center(arts[0]), true, enemy);
    renderStep?.();
    await wait(event.holdMs || 260);
    if (!active()) return;
    // 464：发动线播完即收掉挂起态的持续指向线，避免线一直挂在角色之间。
    const hold = state.battle?.targetLineHold;
    if (event.clearHold && hold && hold.actorUid === event.uid
      && hold.targetUid === uids[0]) delete state.battle.targetLineHold;
    hideLine();
    renderStep?.();
  }
  return { targetLine };
};
