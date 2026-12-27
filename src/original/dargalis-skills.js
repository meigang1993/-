// 677【达尔格力斯】⚔️异次元搬运 / ⭐四次元背包。
// 挂点：battle-combat-skill-hooks.handleSkillCard（专用结算转发）、
// battle-end-phase steps（结束阶段）、battle-runtime-helpers.handLimit（上限加成）。
window.DargalisSkills = (() => {
  const D = () => window.GameDataDargalis;
  const C = () => window.NewCharacter677Core;
  const isDargalis = unit => unit?.ref === "dargalis" || unit?.id === "dargalis";
  const carry = (state, actor, target, card, api) => {
    const core = C();
    // 687：出牌阶段限一次，登记表 / 纵深拒绝 / 回合清零三处同源。
    if (!card?.dargalisCarry || !core?.hasSkill(actor, "异次元搬运")
      || actor.usedDargalisCarry) return false;
    const battle = state.battle;
    const receiver = target && core.byUid(battle, target.uid || target);
    if (!receiver || receiver.uid === actor.uid
      || receiver.side !== actor.side || !core.alive(receiver)) return false;
    // 680「任意张手牌」接回全库多选牌链：selectedBagIndexes（玩家点手牌）/
    // _bagIndexes（AI 决策）/ card.carryIndexes（工具夹具）同源。
    // 687：必须真的选了牌才能点队友发动，未选牌一律空转拒绝，
    // 绝不允许交 _pendingDraw 的待摸牌。
    const b = battle;
    const indexes = [...new Set(b?.selectedBagIndexes || card._bagIndexes
      || card.carryIndexes || [])];
    const hand = core.visibleHand(actor);
    if (!indexes.length) return false;
    const unique = [...new Set(indexes.map(i => actor.hand[i])
      .filter(c => hand.includes(c)))];
    if (!unique.length) return false;
    unique.forEach(c => {
      actor.hand.splice(actor.hand.indexOf(c), 1);
      if (b?.animQueue) c._pendingDraw = true;
      receiver.hand.push(c);
      window.ChelseaSkills?.afterGainCard?.(state, receiver, actor, c);
    });
    // 680 复查：同阵营交牌按全库口径一条 giveCards 整批飞牌（593 一次性纪律），
    // 并补 onHandGained / syncStatusCards / afterHandLost，不许「牌瞬移、零动画」。
    window.NoaCharmSkills?.onHandGained?.(state, receiver, actor, unique);
    window.BattleCards?.syncStatusCards?.(receiver);
    b?.animQueue?.push({ type: "giveCards", fromUid: actor.uid, fromSide: actor.side,
      toUid: receiver.uid, toSide: receiver.side, count: unique.length,
      cards: unique.slice(), stagger: 0 });
    window.BattleCards?.afterHandLost?.(b, actor);
    core.record(state, `${actor.name}发动异次元搬运，将${unique.length}张手牌交给${receiver.name}。`);
    core.line(state, actor, "异次元搬运");
    actor.usedDargalisCarry = true;
    if (b) { b.selectedBagIndexes = null; b.selectedCardIndex = null; b.selectedSkillCard = null; }
    return true;
  };
  function handleSkillCard(state, actor, target, card, api) {
    return carry(state, actor, target, card, api);
  }
  function endTurn(state, unit, api) {
    const core = C();
    if (!core || !isDargalis(unit) || !core.hasSkill(unit, "四次元背包")) return true;
    const limit = core.handLimit(unit);
    const count = core.visibleHand(unit).length;
    if (count >= limit) return true;
    const need = limit - count;
    core.draw(state, unit, need);
    const bonus = Math.min(D()?.BACKPACK_CAP ?? 5, (unit.dargalisBackpackBonus || 0) + 1);
    unit.dargalisBackpackBonus = bonus;
    core.record(state, `${unit.name}的四次元背包补充${need}张手牌，手牌上限+1（当前+${bonus}）。`);
    core.line(state, unit, "四次元背包");
    return true;
  }
  return { handleSkillCard, endTurn, carry, isDargalis };
})();
