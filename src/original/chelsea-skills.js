// 677【切尔西】🔵怪盗神影手 / ⭐盗贼灵巧。
// 挂点：battle-runtime-helpers.turnDrawCount（少摸一半）、battle-turn-start（摸牌阶段启动）、
// battle-action-677（点敌人取牌 / 完成）、battle-turn-state.cleanupPrompts（回合清理）。
window.ChelseaSkills = (() => {
  const D = () => window.GameDataChelsea;
  const C = () => window.NewCharacter677Core;
  const isChelsea = unit => unit?.ref === "chelsea" || unit?.id === "chelsea";
  const has = (unit, name) => !!C()?.hasSkill(unit, name);
  const maxTargets = () => D()?.MAX_TARGETS ?? 4;
  const picker = state => state?.battle?.[D()?.PICKER_KEY || "chelseaPhantomHand"];
  // 摸牌阶段：少摸一半（向下取整的是「少摸」量，实摸 N-floor(N/2)）。
  function drawHalf(unit) {
    return isChelsea(unit) && has(unit, "怪盗神影手") && !!unit?.chelseaPhantomActive;
  }
  function beginDrawPhase(state, unit) {
    const core = C(), b = state?.battle;
    if (!core || !b || !isChelsea(unit) || !has(unit, "怪盗神影手")) return;
    unit.chelseaPhantomActive = false;
    delete b.chelseaPhantomHand;
    const victims = core.opposing(b, unit).filter(u =>
      core.alive(u) && core.visibleHand(u).length);
    if (!victims.length) return;
    unit.chelseaPhantomActive = true;
    b.chelseaPhantomHand = { unitUid: unit.uid, picks: 0 };
    core.record(state, `${unit.name}发动怪盗神影手，本回合少摸一半牌，可指定1至4名敌方各获得其一张手牌。`);
    core.line(state, unit, "怪盗神影手");
    // 自动出牌链（AI / 测试）也保证「1至4名敌方各一张」落地，
    // 玩家侧同样可重复点击同一敌人追加取牌（不超过 4 次）。
    if (unit.side !== "ally" || state.settings?.autoEnemy) autoTake(state, unit);
  }
  function autoTake(state, unit) {
    const core = C(), b = state?.battle;
    const victims = core.opposing(b, unit).filter(u =>
      core.alive(u) && core.visibleHand(u).length);
    victims.slice(0, maxTargets()).forEach(v => takeFrom(state, v.uid, { quiet: true }));
  }
  // 680 用户「偷牌是不是选择手牌，参考偷窃」：我方侧点敌人后打开手牌展示，
  // 由 battle-combat-responses 的 "chelseaPhantom" 分发回 resolvePhantomPick；
  // 与【偷窃】一样「选择一张手牌」，敌方 / 自动出牌链直接取一张不弹面板。
  function openPick(state, unit, victim) {
    const b = state.battle;
    b.handReveal = { actorUid: unit.uid, targetUid: victim.uid,
      cardName: "怪盗神影手", card: { name: "怪盗神影手", type: "skill" },
      mode: "chelseaPhantom", repeatAfter: false };
    b.locked = true;
    return true;
  }
  // 「选择的敌人再次点击也可以发动」：同一敌人只要还有手牌就能再取一张。
  function takeFrom(state, targetUid, options = {}) {
    const core = C(), b = state?.battle;
    const prompt = picker(state);
    if (!core || !prompt || !b) return false;
    const unit = core.byUid(b, prompt.unitUid);
    const victim = core.byUid(b, targetUid);
    if (!unit || !victim || victim.side === unit.side || !core.alive(victim)
      || prompt.picks >= maxTargets() || !core.visibleHand(victim).length) return false;
    if (unit.side !== "ally" || state.settings?.autoEnemy || options.quiet)
      return resolvePhantomPick(state, unit, victim, core.visibleHand(victim)[0]);
    return openPick(state, unit, victim);
  }
  // 与【偷窃】"steal" 结算同口径：状态牌被偷走立即消耗，普通牌带归属守卫、
  // stealCard 飞牌 / afterHandLost / onHandGained；【盗贼灵巧】由 afterGainCard 单一挂点转发。
  function resolvePhantomPick(state, unit, victim, card) {
    const core = C(), b = state?.battle;
    const prompt = picker(state);
    if (!core || !b || !prompt || !unit || !victim || !card
      || victim.hand.indexOf(card) < 0) return false;
    victim.hand.splice(victim.hand.indexOf(card), 1);
    if (window.BattleStatusCards?.isStatus?.(card)) {
      window.BattleCards?.put?.(b, victim, card, "consumed", { forcedDiscard: true });
      core.record(state, `${unit.name}的怪盗神影手偷走并消耗${victim.name}的${card.name}状态牌。`);
    } else {
      if (!card.stolenFromUid && !card.originSide) card.stolenFromUid = victim.uid;
      if (b.animQueue) card._pendingDraw = true;
      unit.hand.push(card);
      window.NoaCharmSkills?.onHandGained?.(state, unit, victim, [card]);
      window.BattleCards?.syncStatusCards?.(unit);
      b.animQueue?.push({ type: "stealCard", fromUid: victim.uid, fromSide: victim.side,
        toUid: unit.uid, toSide: unit.side, count: 1, cards: [card] });
      window.BattleCards?.afterHandLost?.(b, victim);
      afterGainCard(state, unit, victim, card);
      core.record(state, `${unit.name}的怪盗神影手获得${victim.name}一张手牌（${card.name}）。`);
    }
    prompt.picks += 1;
    core.line(state, unit, "怪盗神影手");
    if (prompt.picks >= maxTargets()) finish(state);
    else if (typeof render === "function") render();
    return true;
  }
  // 683 全库统一挂点：NoaCharmSkills.onHandGained 是既有「从其他角色获得手牌」
  // 的唯一转发点，各转交链把来源与实体牌一并传入；逐张走 afterGainCard。
  // card._chelseaDexDone 保证与三条显式链（怪盗神影手 / 异次元搬运 / gainCard）
  // 天然去重，679 修过的「每次拿牌重复台词与图标飞行」不会回潮；入堆时由
  // BattleCards.put 剥除，重洗后再被交来仍能触发。
  function onHandGained(state, unit, from, cards) {
    if (!from || !cards) return;
    (Array.isArray(cards) ? cards : [cards])
      .forEach(c => afterGainCard(state, unit, from, c));
  }
  function afterGainCard(state, unit, from, card) {
    const core = C();
    if (!core || !isChelsea(unit) || !has(unit, "盗贼灵巧")
      || !from || from.uid === unit.uid) return;
    if (card) {
      if (!(unit.hand || []).includes(card) || card._chelseaDexDone) return;
      card._chelseaDexDone = true;
    }
    core.draw(state, unit, 1);
    core.record(state, `${unit.name}的盗贼灵巧发动，获得${from.name}的手牌后摸一张牌。`);
    core.line(state, unit, "盗贼灵巧");
  }
  function finish(state) {
    const b = state?.battle;
    if (!b) return false;
    delete b.chelseaPhantomHand;
    const unit = C()?.byUid(b, b.activeUid);
    if (unit) unit.chelseaPhantomActive = false;
    if (typeof render === "function") render();
    if (typeof persist === "function") persist({ battleOperation: true });
    return true;
  }
  return { drawHalf, beginDrawPhase, takeFrom, resolvePhantomPick, afterGainCard,
    onHandGained, finish, autoTake, openPick, picker, isChelsea };
})();
