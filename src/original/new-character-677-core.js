// 677 三位新角色技能共用底座（316 安全拆分纪律：同 bundle 先于技能模块装配）。
// 只做「找出单位 / 可见手牌 / 实体牌 / 战报 / 摸牌 / 手牌上限」等口径，
// 不改任何既有技能链；三个技能模块统一从这里取判据，保证同源。
window.NewCharacter677Core = (() => {
  const skillsOf = unit => window.UICommon?.skillsOf?.(unit) || unit?.skills || [];
  const hasSkill = (unit, name) => skillsOf(unit).some(skill => skill?.name === name);
  const visibleHand = unit => (unit?.hand || []).filter(card => !card?._pendingDraw);
  const alive = unit => !!unit && unit.hp > 0;
  const entitySlash = card => !!card && card.type === "slash"
    && !card.virtual && !card.temporary;
  const units = battle => (battle?.allies || []).concat(battle?.enemies || []);
  const byUid = (battle, uid) => units(battle).find(unit => unit.uid === uid);
  const opposing = (battle, unit) => unit?.side === "enemy" ? battle.allies : battle.enemies;
  const sameSide = (battle, unit) => unit?.side === "enemy" ? battle.enemies : battle.allies;
  const handLimit = unit => (window.NoaSideEffectSkills?.handLimit?.(unit)
    ?? Math.max(0, unit?.stats?.handLimit || 0)) + (unit?.dargalisBackpackBonus || 0);
  const record = (state, text) => window.BattleLog?.add?.(state, text);
  const draw = (state, unit, count) => window.BattleSystem?.draw?.(unit, count, state.battle);
  const line = (state, unit, name) => window.BattleLines?.skill?.(state, unit, name);
  const gainCard = (state, from, to, card) => {
    if (!card || from?.hand?.indexOf(card) < 0 || !to?.hand) return false;
    from.hand.splice(from.hand.indexOf(card), 1);
    to.hand.push(card);
    window.ChelseaSkills?.afterGainCard?.(state, to, from, card);
    return true;
  };
  // 677 回合开始统一挂接：迅猛龙姬（每轮先手）+ 怪盗神影手（摸牌阶段）。
  const beginTurn = (state, unit, repeated) => {
    window.VirtualDragonSwordSkills?.beginTurn?.(state, unit);
    if (!repeated) window.ChelseaSkills?.beginDrawPhase?.(state, unit);
  };
  return { skillsOf, hasSkill, visibleHand, alive, entitySlash, units, byUid,
    opposing, sameSide, handLimit, record, draw, line, gainCard, beginTurn };
})();
