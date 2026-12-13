// 【发动目标线 + 技能图标飞行】动画事件处理器（472）。
// 383 纪律继续成立：技能牌不飞牌面、不显示出牌区；这里只补「发动时」那一瞬的
// 指向线，以及 472 新增的技能图标徽章飞行（不是 .flying-card 牌面飞行）。
// 由 battle-effect-handlers.js 组装进 handlers；缺模块时显式抛错，禁止静默兜底。
window.BattleEffectTargetLine = U => {
  const { center, unitArt, targetArt, publicZone, setLine, setLines, hideLine, wait } = U;
  if (!window.BattleSkillIconFlight)
    throw new Error("[battle-effect-target-line] 子模块未装配：battle-skill-icon-flight.js 必须先加载");
  const iconFlight = window.BattleSkillIconFlight(U);
  async function targetLine(state, event, renderStep, active = () => true) {
    const from = unitArt(event.uid);
    const uids = Array.isArray(event.targetUids) && event.targetUids.length
      ? event.targetUids : [event.targetUid].filter(Boolean);
    const arts = uids.map(uid => targetArt(uid)).filter(Boolean);
    // 477：无目标技能的线画到公共区，与图标飞行同一落点；
    // 即使单位卡 / 公共区 DOM 暂未就绪，也不能整段 return 把图标飞行吞掉。
    const zone = event.zoneLine ? publicZone?.() : null;
    const enemy = !!event.enemyLine;
    if (from && arts.length > 1) setLines(center(from), arts.map(center), true, enemy);
    else if (from && (arts.length || zone))
      setLine(center(from), center(arts[0] || zone), true, enemy);
    renderStep?.();
    // 472：指向线停留期间图标沿同一起终点飞出，两者并行、共用 holdMs 节奏。
    await Promise.all([
      wait(event.holdMs || 260),
      iconFlight.fly(state, event, active),
    ]);
    if (!active()) return;
    // 464：发动线播完即收掉挂起态的持续指向线，避免线一直挂在角色之间。
    const hold = state.battle?.targetLineHold;
    if (event.clearHold && hold && hold.actorUid === event.uid
      && hold.targetUid === uids[0]) delete state.battle.targetLineHold;
    hideLine();
    renderStep?.();
  }
  return { targetLine, iconFlight };
};
