// 【影眼组幻梦师帕琦琦】战斗侧：梦判定、敏感翻倍、牌无效化、梦穴突袭、转换牌生命周期。
window.TenriPakikiCombat = (() => {
  const C = window.TenriPakikiCore;
  const Cards = window.TenriPakikiCards;
  const { alive, stat, log, line, units, findPakiki, mark, unmark, pleasureCard } = C;
  const red = card => ["♥", "♦"].includes(card?.suit);
  // 时停（米尔尤拉【神奇怀表】）：梦判定 / 牌无效化 / 梦穴突袭都是在「别人
  // 的回合里由帕琦琦发动」，通用中枢按当前行动单位判时停拦不到，须在此按
  // 技能归属方显式守卫（与废墟凋零者 / 研究所普通怪同一口径）。
  const stopped = unit => !!window.MieryulaTimeStop?.isSkillDisabled?.(unit);

  // 「梦」判定：准备阶段按判定牌颜色结算，判定牌进弃牌堆并播判定动画。
  function prepare(state, unit, damage) {
    if (!alive(unit)) return;
    if ((unit.pakikiSensitive || 0) > 0) {
      unit.pakikiSensitive -= 1;
      if (unit.pakikiSensitive <= 0) { unit.pakikiSensitive = 0; unmark(unit, "敏感"); }
    }
    const dream = unit.pakikiDream;
    if (!dream) return;
    // 施加者阵亡 / 离场后「梦」不该继续挂在目标身上：此前红色分支只写一句
    // 「无人结算伤害」就 return，标记与 status 永久残留，每回合空转判定日志。
    const pakiki = units(state).find(u => u?.uid === dream.sourceUid);
    if (!alive(pakiki)) {
      delete unit.pakikiDream;
      unmark(unit, "梦");
      log(state, `${unit.name} 的“梦”标记因施加者${dream.sourceName || "帕琦琦"}离场而清除。`);
      return;
    }
    // 施加者被时停：本次判定不结算、不播台词、不画线，标记留到下回合再判。
    if (stopped(pakiki)) return;
    // 698：前置的敏感递减 / 梦标记检查只跑一次；改判挂起后 step 从本张
    // 判定重入，不重跑 prepare（否则 pakikiSensitive 会被多减一次）。
    const step = () => {
    const judge = window.BattleStatusCardTriggers?.drawJudge?.(state, unit, "梦", red, step);
    if (!judge) return;
    const isRed = red(judge.card);
    if (isRed) {
      // 326：用户要求取消「梦」红判的跳过出牌阶段效果，红判只保留快乐伤害。
      // 不再写 skipPlayPhase / skipPlayReason / pakikiDreamSkipTurn，
      // battle-turn-start.js 里为它保留的一次性回合戳分支也同步删掉。
      const amount = C.pleasureAmount(state, unit, stat(pakiki, "magic"));
      line(state, pakiki, "快乐梦境·红");
      window.BattleTargetLine?.mark?.(state, pakiki, unit, "快乐梦境");
      log(state, `${unit.name} 的“梦”判定为红色${judge.card.suit}${judge.card.name}：${pakiki.name}对其造成${amount}点快乐属性伤害。`);
      damage?.directDamage?.(state, unit, amount, "快乐梦境", pakiki, 0,
        pleasureCard("快乐梦境"));
    } else {
      const amount = C.pleasureAmount(state, pakiki, stat(unit, "attack"));
      line(state, pakiki, "快乐梦境·黑");
      window.BattleTargetLine?.mark?.(state, unit, pakiki, "快乐梦境");
      log(state, `${unit.name} 的“梦”判定为黑色${judge.card.suit}${judge.card.name}：其对${pakiki.name}造成${amount}点快乐属性伤害，并清除“梦”标记。`);
      damage?.directDamage?.(state, pakiki, amount, "快乐梦境", unit, 0,
        pleasureCard("快乐梦境"));
      delete unit.pakikiDream;
      unmark(unit, "梦");
    }
    };
    step();
  }

  // 326：把「这张牌是否会被梦无效化」抽成单一真相源。
  // 结算拦截 (interceptCard) 与帕琦琦 AI 响应决策 (TenriPakikiAIResponse)
  // 共用它，避免 AI 按一套宽松判据省牌、结算按另一套严格判据照常生效。
  function dreamVoidsCard(state, actor, target, card) {
    if (!actor?.pakikiDream || !card || card._skill || card.type === "skill") return false;
    const pakiki = findPakiki(state);
    if (!alive(pakiki) || stopped(pakiki) || actor?.side === pakiki.side) return false;
    // 【机枪扫杀】等群体 / 无目标攻击牌的 target 会是出牌者自己或 null，
    // 只判 target.uid === pakiki.uid 会让它们绕过「梦」无效化：字面是
    // 「对你使用的实体牌或虚拟牌无效」，全体攻击同样是对帕琦琦使用。
    const U = window.CardUtils;
    const groupHit = !!(card.sweep || card.allTargets || card.aoeLineShown
      || (card.targetless && (U?.isKillCard?.(card) || card.demonInvasion || card.hybridAttack)))
      && (!Array.isArray(card.targetUids) || card.targetUids.includes(pakiki.uid));
    return target?.uid === pakiki.uid || groupHit;
  }

  // 拥有「梦」标记的角色对帕琦琦使用的实体牌 / 虚拟牌无效。
  // 口径与米尔尤拉【无谋霸姬】一致：牌照常消耗，但效果一步都不结算。
  function interceptCard(state, actor, target, card) {
    if (!dreamVoidsCard(state, actor, target, card)) return false;
    const pakiki = findPakiki(state);
    if (stopped(pakiki)) return false;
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
  // 336：虚拟【淫杀】也是【杀】牌，目标可用【闪】抵消（不再 ignoreResponse）。
  // 但突袭必须在本次调用内同步知道「有没有造成伤害」，故带 forceAutoResponse：
  // 有闪当场自动抵消、无闪当场命中，绝不弹手动响应面板把 battle.locked 挂起，
  // 否则 hpBefore 比较会读到未落地的 hp，玩家后续选择不用闪时消耗牌已结算完。
  function interceptConsume(state, actor, target, card, api = {}) {
    const pakiki = findPakiki(state);
    if (!alive(pakiki) || stopped(pakiki) || !card
      || card._pakikiRaided || card._repeat) return null;
    if (actor?.side === pakiki.side || card.type !== "consume"
      || card.virtual || card._skill || !!card._entityConversion) return null;
    card._pakikiRaided = true;
    const hpBefore = actor.hp;
    line(state, pakiki, "梦穴突袭");
    log(state, `${pakiki.name} 的梦穴突袭触发，对${actor.name}使用1张虚拟【淫杀】。`);
    const virtual = { name: "淫杀", type: "slash", virtual: true, noIntentCost: true,
      pleasureKill: true, scale: "magic", damageTypes: ["pleasure"], magicDamage: true,
      forceAutoResponse: true, skipAfterCardPlayed: true, _pakikiRaid: true };
    (api.useVirtualKill || window.BattleSystem?.useVirtualKill)?.
      (state, pakiki, actor, virtual);
    if (actor.hp >= hpBefore) {
      log(state, `虚拟【淫杀】未对${actor.name}造成伤害，${card.name}照常结算。`);
      return null;
    }
    // 造成伤害：该消耗牌无效并直接消耗，不结算任何效果、不触发额外结算。
    card._pakikiVoided = true;
    const handIndex = (actor.hand || []).indexOf(card);
    if (handIndex >= 0) actor.hand.splice(handIndex, 1);
    // 723【消耗牌堆归属】：此前直接 push 到 actor.consumed（持有者阵营共享堆），
    // 绕过 BattleCards.put → CardOwnership.destination 的阵营守卫。若这张消耗牌
    // 是从敌方拿来的（originSide / stolenFromUid），会被永久扣在我方消耗堆，
    // 敌方牌库少一张、我方多一张。统一走 put 的 consumed 口径，按归属归堆；
    // skipAnim + skipAfterHandLost 保持「直接消耗、不结算效果」的原有行为。
    if (window.BattleCards?.put) window.BattleCards.put(state.battle, actor, card, "consumed",
      { skipAnim: true, skipAfterHandLost: true });
    else {
      // VM 夹具 / 未装配 BattleCards 时按同一归属守卫归堆，不让牌凭空消失。
      const dest = window.CardOwnership?.destination?.(state.battle, actor, card) || actor;
      const zone = dest?.pileStats || dest;
      (zone.consumed ||= []).push(card);
    }
    log(state, `${card.name} 被梦穴突袭无效化并直接消耗，不再结算效果。`);
    return true;
  }

  // 出牌前：食能持有者用【杀】不消耗淫气；快乐玩具把战术牌就地转为【淫杀】。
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

  // 角色阵亡时的「食能」归属清算（BattleCombatDefeat.discardDeadHands 每个死者调一次）。
  // 此前阵亡只清手牌/存储牌，pakikiFood 与徽章留在尸体上，而死者不会再有结束阶段 →
  // collectFood 永不触发，帕琦琦本场战斗再也发动不了贪食之梦；施术者阵亡则留僵尸标记。
  // · 持有者阵亡 + 帕琦琦存活 → 标记立即转移回帕琦琦
  // · 持有者阵亡 + 帕琦琦也阵亡 → 清除标记，技能失效
  // · 帕琦琦阵亡 → 清除全场「食能」，技能失效
  function onUnitDead(state, unit) {
    const pakiki = findPakiki(state);
    if (C.isPakiki(unit)) {
      const holders = units(state).filter(u => u?.pakikiFood);
      if (!holders.length) return;  // 幂等：重复调用 / 已清完不再写日志
      holders.forEach(u => { u.pakikiFood = false; unmark(u, "食能"); });
      log(state,
        `${unit.name} 阵亡，贪食之梦失效，${holders.length} 枚“食能”标记清除。`);
      return;
    }
    if (!unit?.pakikiFood) return;
    unit.pakikiFood = false;
    unmark(unit, "食能");
    if (alive(pakiki)) {
      pakiki.pakikiFood = true;
      mark(pakiki, "食能");
      log(state, `${unit.name} 阵亡，“食能”标记转移回${pakiki.name}。`);
    } else {
      log(state, `${unit.name} 阵亡，“食能”标记因施加者离场而清除。`);
    }
  }

  return { prepare, dreamVoidsCard, interceptCard, interceptConsume,
    beforeCardPlayed, revertCard, onUnitDead };
})();
