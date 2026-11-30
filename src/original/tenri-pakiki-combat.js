// 【影眼组幻梦师帕琦琦】战斗侧：梦判定、敏感翻倍、牌无效化、梦穴突袭、转换牌生命周期。
window.TenriPakikiCombat = (() => {
  const C = window.TenriPakikiCore;
  const Cards = window.TenriPakikiCards;
  const { alive, stat, log, line, units, findPakiki, mark, unmark, pleasureCard } = C;
  const red = card => ["♥", "♦"].includes(card?.suit);

  // 「梦」判定：准备阶段按判定牌颜色结算，判定牌进弃牌堆并播判定动画。
  function prepare(state, unit, damage) {
    if (!alive(unit)) return;
    if ((unit.pakikiSensitive || 0) > 0) {
      unit.pakikiSensitive -= 1;
      if (unit.pakikiSensitive <= 0) { unit.pakikiSensitive = 0; unmark(unit, "敏感"); }
    }
    const dream = unit.pakikiDream;
    if (!dream) return;
    const pakiki = units(state).find(u => u?.uid === dream.sourceUid) || findPakiki(state);
    const judge = window.BattleStatusCardTriggers?.drawJudge?.(state, unit, "梦", red);
    if (!judge) return;
    const isRed = red(judge.card);
    if (isRed && alive(pakiki)) {
      const amount = Math.max(0, stat(pakiki, "magic"));
      line(state, pakiki, "快乐梦境·红");
      log(state, `${unit.name} 的“梦”判定为红色${judge.card.suit}${judge.card.name}：${pakiki.name}对其造成${amount}点快乐属性伤害，并跳过其出牌阶段。`);
      damage?.directDamage?.(state, unit, amount, "快乐梦境", pakiki, 0,
        pleasureCard("快乐梦境"));
      if (alive(unit)) { unit.skipPlayPhase = true; unit.skipPlayReason = "快乐梦境"; }
    } else if (isRed) {
      log(state, `${unit.name} 的“梦”判定为红色，但施加者已离场，无人结算伤害。`);
    } else {
      const amount = Math.max(0, stat(unit, "attack"));
      line(state, pakiki || unit, "快乐梦境·黑");
      log(state, `${unit.name} 的“梦”判定为黑色${judge.card.suit}${judge.card.name}：其对${pakiki?.name || "帕琦琦"}造成${amount}点快乐属性伤害，并清除“梦”标记。`);
      if (alive(pakiki)) damage?.directDamage?.(state, pakiki, amount, "快乐梦境", unit, 0,
        pleasureCard("快乐梦境"));
      delete unit.pakikiDream;
      unmark(unit, "梦");
    }
  }

  // 拥有「梦」标记的角色对帕琦琦使用的实体牌 / 虚拟牌无效。
  // 口径与米尔尤拉【无谋霸姬】一致：牌照常消耗，但效果一步都不结算。
  function interceptCard(state, actor, target, card) {
    if (!actor?.pakikiDream || !card || card._skill || card.type === "skill") return false;
    const pakiki = findPakiki(state);
    if (!alive(pakiki) || target?.uid !== pakiki.uid) return false;
    // 不要求牌仍在手牌：追魂之刃重放牌、转换牌、响应链里临时构造的实体牌
    // 都可能是「对帕琦琦使用」，按手牌包含关系拦截会漏掉这些场景。
    line(state, pakiki, "快乐梦境·无效");
    log(state, `${actor.name} 对${pakiki.name}使用的${card.name}因“梦”标记无效。`);
    return true;
  }

  // ⭐ 梦穴突袭：敌方使用实体消耗牌时，帕琦琦对其使用 1 张虚拟【淫杀】。
  // 用户 312 更正：稿面原写的那个牌名并不存在，正确牌是帕琦琦的掉落牌【淫杀】。
  // 虚拟牌带 pleasureKill，走 useVirtualKill → useCard → handleSkillCard →
  // usePleasureKill，按【淫杀】原义结算：魔力值快乐属性伤害 + 「敏感」2 回合。
  // 必须在消耗牌**效果结算之前**拦截：若放在 afterCardPlayed，治疗/摸牌已生效，
  // "使该消耗牌无效"就只能事后把牌从弃牌堆搬去消耗堆，效果是收不回来的。
  // 口径与米尔尤拉【无谋霸姬】一致：牌照常消耗（移出手牌、进消耗堆），
  // 但效果一步都不结算；若虚拟【淫杀】造成伤害才无效化，否则原牌照常结算。
  // 虚拟牌带 ignoreResponse 保证同步扣血判定，避免手动闪响应挂起造成状态错乱。
  function interceptConsume(state, actor, target, card, api = {}) {
    const pakiki = findPakiki(state);
    if (!alive(pakiki) || !card || card._pakikiRaided || card._repeat) return null;
    if (actor?.side === pakiki.side || card.type !== "consume"
      || card.virtual || card._skill || !!card._entityConversion) return null;
    card._pakikiRaided = true;
    const hpBefore = actor.hp;
    line(state, pakiki, "梦穴突袭");
    log(state, `${pakiki.name} 的梦穴突袭触发，对${actor.name}使用1张虚拟【淫杀】。`);
    const virtual = { name: "淫杀", type: "slash", virtual: true, noIntentCost: true,
      pleasureKill: true, scale: "magic", damageTypes: ["pleasure"], magicDamage: true,
      ignoreResponse: true, skipAfterCardPlayed: true, _pakikiRaid: true };
    (api.useVirtualKill || window.BattleSystem?.useVirtualKill)?.
      (state, pakiki, actor, virtual);
    if (actor.hp >= hpBefore) return null;
    // 造成伤害：该消耗牌无效并直接消耗，不结算任何效果、不触发额外结算。
    card._pakikiVoided = true;
    const handIndex = (actor.hand || []).indexOf(card);
    if (handIndex >= 0) actor.hand.splice(handIndex, 1);
    actor.consumed ||= [];
    if (!actor.consumed.includes(card)) actor.consumed.push(card);
    log(state, `${card.name} 被梦穴突袭无效化并直接消耗，不再结算效果。`);
    return true;
  }

  // 出牌前：食能持有者用【杀】不消耗杀意；快乐玩具把战术牌就地转为【淫杀】。
  function beforeCardPlayed(state, actor, card) {
    if (!card) return;
    if (actor?.pakikiFood && (window.CardUtils?.isKillCard?.(card) || card.type === "slash")) {
      card.noIntentCost = true;
    }
    Cards?.convertHappyToy?.(state, actor, card);
  }

  // 牌离手（已进弃牌堆）后还原快乐玩具的转换，避免牌库被【淫杀】污染。
  function revertCard(state, actor, target, card) {
    Cards?.revertHappyToy?.(card);
  }

  return { prepare, interceptCard, interceptConsume, beforeCardPlayed, revertCard };
})();
