// 591 魔后艾恩掉落牌与主动饰品结算：速杀 / 整理箱 / 魔后刺剑
// 速杀走既有攻击流程（淫气消耗、闪抵消、飞牌、指向线全部复用），
// 只在 BattleCombatAttackValues.modifyAttackAmount 内把伤害基数改写成速度值。
// 整理箱与魔后刺剑走 BattleCombatCardEffects.resolve 的专属分支（与 571 同款 run 链）。
window.DemonCastleBossCardEffects = (() => {
  const log = (s, t) => window.BattleLog.add(s, t);
  const line = (s, u, n, t) => window.BattleLines?.skill?.(s, u, n, t);
  const put = (b, u, c) => window.BattleCards?.put?.(b, u, c, "discard", { skipAnim: true });
  const speedOf = u => window.BattleHpValue?.currentStat?.(u, "speed") || 0;
  // 597：「有可见消耗牌」是全库单一真相源——结算、专属 AI、canPlay 置灰三处共用。
  // 排除 _pendingDraw（待播动画牌），与 490「可见手牌」纪律一致；
  // 否则 AI 或玩家点下一张还没落位的消耗牌会「点了没反应又不消耗限一次」。
  const consumablesOf = actor => (actor?.hand || [])
    .filter(c => c && !c._pendingDraw && c.type === "consume");

  // 【速杀】对敌方一名角色造成等同速度值的伤害；速度大于目标则翻倍。
  function speedKillAmount(state, actor, target, card, amount, statOf) {
    if (!card?.speedKill) return amount;
    const base = statOf ? statOf(actor, "speed") : speedOf(actor);
    const doubled = target && speedOf(actor) > speedOf(target);
    const value = doubled ? base * 2 : base;
    log(state, `${actor.name} 的速杀按速度值结算${doubled ? `（速度快于${target.name}，伤害翻倍）` : ""}：${value}点伤害。`);
    return value;
  }

  // 【整理箱】对自己使用，弃置所有手牌，然后摸等量的牌。
  // 593：弃牌与摸牌动画各一次性——弃牌整批走 putMany 的 discardBatch
  // （403 出牌区轨迹内建 stagger:0），摸牌整批走 draw 的 drawBatch；
  // 旧实现逐张 put(skipAnim) 连弃牌轨迹都没有，只剩摸牌一段，观感割裂。
  function organizeBox(state, actor, card, ctx) {
    if (!card?.organizeBox) return false;
    const b = state.battle;
    const hand = (actor.hand || []).slice();
    actor.hand.length = 0;
    // 虚无 / 伊迪斯拷贝牌按既有口径静默进消耗堆，不逐张播消耗动画；
    // 其余牌一条 discardBatch 整批同时飞入出牌区，一次落位。
    const silent = hand.filter(c => c?.void || c?.copiedByEdis);
    const shown = hand.filter(c => !c?.void && !c?.copiedByEdis);
    silent.forEach(c => put(b, actor, c));
    if (shown.length) {
      if (window.BattleCards?.putMany) window.BattleCards.putMany(b, actor, shown);
      else shown.forEach(c => put(b, actor, c));
    }
    window.BattleCards?.syncStatusCards?.(actor);
    line(state, actor, "整理箱");
    log(state, `${actor.name} 使用整理箱，弃置${hand.length}张手牌。`);
    if (hand.length) window.BattleSystem?.draw?.(actor, hand.length, b);
    window.BattleCards?.afterHandLost?.(b, actor);
    return true;
  }

  // ⚔️【魔后刺剑】出牌阶段限一次：弃置所有消耗牌，本回合增加等量淫气上限并重置淫气。
  // intentMaxBonus 是全库「本回合淫气上限加成」既有真相源（罗曼血之狂暴同款），
  // 回合结束由 BattleEndPhase 的 clearRageBonus 口径统一清理，不新开清理链。
  function queenRapier(state, actor, card, ctx) {
    // 657 用户口径校正：本效果是主动饰品效果，不是角色技能；时停只禁技能、不禁饰品。
    // 专用结算直调路径照常发动是设计内，不得再加时停守卫。
    if (!card?.queenRapier || actor.usedQueenRapier) return false;
    if (!window.RelicSystem?.hasEquipped?.(state, actor, "魔后刺剑")) return false;
    const b = state.battle;
    const consumables = consumablesOf(actor);
    if (!consumables.length) return false;
    // 594 严格复查：与 593 整理箱同口径——「弃置所有消耗牌」必须走一条
    // discardBatch（403 出牌区轨迹、stagger:0 整批同时起飞一次落位），
    // 旧实现逐张 put(skipAnim) 静默入堆，玩家看不到任何弃牌动画。
    consumables.forEach(c => {
      const i = actor.hand.indexOf(c);
      if (i >= 0) actor.hand.splice(i, 1);
    });
    if (window.BattleCards?.putMany) window.BattleCards.putMany(b, actor, consumables);
    else consumables.forEach(c => put(b, actor, c));
    actor.usedQueenRapier = true;
    actor.intentMaxBonus = (actor.intentMaxBonus || 0) + consumables.length;
    const cap = Math.min(99, Math.max(1,
      (actor.stats?.bloodlust || 1) + actor.intentMaxBonus));
    actor.intent = cap;
    line(state, actor, "魔后刺剑");
    log(state, `${actor.name} 发动魔后刺剑，弃置${consumables.length}张消耗牌，本回合淫气上限+${consumables.length}并重置淫气（${cap}点）。`);
    return true;
  }

  function resolve(state, actor, target, card, ctx) {
    if (card?.organizeBox) return organizeBox(state, actor, card, ctx);
    if (card?.queenRapier) return queenRapier(state, actor, card, ctx);
    if (card?.magicEye) return window.DemonCastleBossSkills?.useMagicEye?.(state, actor, card);
    return false;
  }
  return { speedKillAmount, organizeBox, queenRapier, resolve, consumablesOf };
})();
