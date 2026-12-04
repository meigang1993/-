// 【被合体的食尸鬼少女们】AI 决策（2026-12-03）。
// 六体女尸 / 尸鬼飞袭为自动结算，无需 AI；本文件负责出牌阶段
// 「优先蓄力与【杀】牌触发群尸齐攻」与【尸女乳房】缺血时发动。
window.TenriGhoulAI = (() => {
  const ID = "tenri_merged_ghouls";
  const isBoss = unit => unit?.ai === ID || unit?.id === ID || unit?.ref === ID;
  function aiMove(state, actor, team, foes, rawHand, canPlay, ctx) {
    if (!isBoss(actor) || !ctx) return null;
    const H = window.BattleAIHelpers, U = window.CardUtils;
    if (!H || !U) return null;
    const hand = (rawHand || []).filter(c => c && !c._pendingDraw
      && canPlay(actor, c));
    const aliveFoes = H.alive(foes || []);
    if (!aliveFoes.length) return null;
    const turn = state?.battle?.turn ?? 0;
    // 1) 【尸女乳房】：生命值受损、本出牌阶段未用、手里有可弃牌时发动。
    const maxHp = window.BattleHpValue?.maxHp?.(actor)
      ?? actor.maxHp ?? actor.stats?.maxHp ?? 0;
    // 348：只看 hand.length 会把「手里全是技能牌」误判为可弃，AI 返回乳房决策后
    // useBreast 找不到可弃牌，整动空转。与 useBreast 的 cost 判据保持一致。
    const discardable = hand.some(c => !c._skill && !c._pakikiHappyToy);
    if (window.RelicSystem?.hasEquipped?.(state, actor, "尸女乳房")
      && actor.hp < maxHp && actor.ghoulBreastTurn !== turn && discardable) {
      return { card: { name: "尸女乳房", type: "tactic", targetless: true,
        ghoulBreast: true, _skill: true, _relicSkill: true }, target: actor };
    }
    // 2) 优先蓄力，随后集中打实体【杀】触发群尸齐攻（与研究所普通怪同口径）。
    const charge = hand.find(c => c.charge && !c.virtual && !c._skill);
    if (charge) return { card: charge, target: actor };
    const kills = hand.filter(c => !c.virtual && !c._skill
      && U.isKillCard?.(c));
    if (!kills.length) return null;
    const target = ctx.slashTarget?.(actor, foes, kills)
      || H.targetByPolicy(foes);
    if (!target) return null;
    const card = H.topBy(kills, c => ctx.slashScore?.(actor, c, target)
      ?? (c.power || 0));
    return card ? { card, target } : null;
  }
  return { ID, isBoss, aiMove };
})();
