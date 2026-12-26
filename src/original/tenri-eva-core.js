// 【夏娃重刃】核心工具层：身份 / 存活 / 数值 / 阵营 / 日志 / 台词 / 弃牌。
// 只做无副作用纯工具，供 skills / cards / ai / hooks 复用；单独成文件以守住 189 行硬约束。
window.TenriEvaCore = (() => {
  const ID = "tenri_eva";
  const isEva = u => !!u && (u.id === ID || u.ai === ID || u.ref === ID);
  const alive = u => !!u && u.hp > 0;
  const units = state => (state?.battle?.allies || []).concat(state?.battle?.enemies || []);
  const foesOf = (state, actor) => {
    const b = state?.battle;
    if (!b) return [];
    return (actor?.side === "ally" ? b.enemies : b.allies) || [];
  };
  const aliveFoes = (state, actor) => foesOf(state, actor).filter(alive);
  const stat = (u, key) => {
    if (key === "attack") return (u?.stats?.attack || 0) + (u?.tempAttack || 0);
    if (key === "magic") return (u?.stats?.magic || 0) + (u?.tempMagic || 0);
    return u?.stats?.[key] || 0;
  };
  const maxHp = u => u?.maxHp || u?.stats?.hp || u?.hp || 0;
  const log = (state, text) => window.BattleLog?.add?.(state, text);
  const line = (state, actor, name, target) =>
    window.BattleLines?.skill?.(state, actor, name, target);
  const equipped = (state, actor, name) =>
    !!window.RelicSystem?.hasEquipped?.(state, actor, name);
  const hasSkill = (u, name) => (u?.skills || []).some(s => s?.name === name);
  const intentMax = u => Math.min(99, Math.max(1,
    (u?.stats?.bloodlust || 1) + (u?.intentMaxBonus || 0) + (window.NoaSideEffectSkills?.intentMaxBonus?.(u) || 0)));
  // 实体单体【杀】：复用 CardUtils 单一真相源，转换杀（convertAs）也算实体牌。
  const isEntitySingleKill = card => !!card && !card._skill
    && !!window.CardUtils?.isEntityCard?.(card)
    && !!window.CardUtils?.isSingleKillCard?.(card);
  const isKill = card => !!card
    && (!!window.CardUtils?.isKillCard?.(card) || card.type === "slash");
  // 327 口径：主动弃置的牌必须进出牌区（showDiscard），否则玩家看不到被弃的牌。
  function discard(state, actor, cards) {
    const list = (cards || []).filter(Boolean);
    const hand = actor.hand || [];
    list.forEach(card => {
      const i = hand.indexOf(card);
      if (i >= 0) hand.splice(i, 1);
    });
    if (window.BattleCards?.putMany) {
      window.BattleCards.putMany(state.battle, actor, list, "discard",
        { showDiscard: true });
    } else {
      (actor.discard ||= []).push(...list);
      list.forEach(card => window.BattleCards?.showDiscard?.(
        state.battle, actor, card, "discard"));
    }
    return list.length;
  }
  return { ID, isEva, alive, units, foesOf, aliveFoes, stat, maxHp, log, line,
    equipped, hasSkill, intentMax, isEntitySingleKill, isKill, discard };
})();
