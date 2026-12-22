// 633 四大将凯西姆 · 专用结算：水牢术 / 人鱼肉 / 人鱼圣水
// 主模块 demon-castle-kasim-skills.js 必须先加载；实现挂到同一对象的
// handleCardEffect，供 BattleCombatSkillHooks.handleSkillCard 单一转发。
// 610 纪律：时停守卫不能只挂自己回合入口，专用结算直调入口同样要判。
if (!window.DemonCastleKasimSkills)
  throw new Error("[demon-castle-kasim-card-effects] 主模块未装配：demon-castle-kasim-skills.js 必须先加载");
(() => {
  const S = window.DemonCastleKasimSkills, C = window.DemonCastleKasimCommon;
  const { log, line, stopped, visible, H } = C;

  // 633 二轮复查：统一治疗链归到公共模块，人鱼肉与【人鱼悲歌】♥共用一份，
  // 直调路径也不再绕过 beforeHeal / 圣痕 / onHeal / afterHeal。
  const unifiedHeal = (state, actor, unit, amount, api) =>
    C.unifiedHeal(state, actor, unit, amount, api, "人鱼肉");

  // 【人鱼肉】：本场战斗提升 20% 生命最大值并恢复 20% 生命值。
  // 只写战斗单位副本（maxHp / stats.maxHp），不回写 state.chars —— 632 复查结论：
  // 削减或提升上限都只存在于本场战斗，回大厅由存档原值重建。
  function mermaidFlesh(state, actor, api) {
    if (stopped(actor)) return false;
    const h = H(), before = h.maxHp(actor);
    const gain = h.pctStacks(before, 20, 1);
    actor.maxHp = h.clean(before + gain);
    if (actor.stats) actor.stats.maxHp = actor.maxHp;
    line(state, actor, "人鱼肉");
    log(state, `${actor.name} 使用人鱼肉，本场战斗生命最大值提升20%（${before}→${actor.maxHp}）。`);
    const amount = h.pctStacks(actor.maxHp, 20, 1);
    // 633 复查：日志按「实际恢复量」写；二轮复查再修两处——真实 useCard 链的
    // specials.healUnit 已写「恢复N点生命」日志，不能重复再写一条；且未触及上限时
    // 不该挂「受可恢复量限制」（残血吃 240 点全额恢复时旧文案是假的）。
    // 传 healCap 收口后的请求量，让 healUnit 自己的战报也不会写超出缺口的目标值。
    const healed = unifiedHeal(state, actor, actor, h.healCap(actor, amount), api);
    if (!api?.specials?.healUnit) {
      log(state, `${actor.name} 恢复${healed}点生命值（提升后上限的20%为${amount}`
        + `${healed < amount ? "，受可恢复量限制" : ""}）。`);
    }
    return true;
  }

  // 【人鱼圣水】：消耗目标手中所有状态牌 + 清除其负面标记。
  // 状态牌走 BattleStatusCards.consumeRemoved（内含 registry.sync），
  // 之后 clearNegativeMarks 才不会被 sync 重建的状态牌标签覆盖。
  function mermaidHolyWater(state, actor, target) {
    if (stopped(actor) || !target || target.hp <= 0
      || target.side !== actor.side) return false;
    const statuses = visible(target)
      .filter(c => window.BattleStatusCardRegistry?.isStatus?.(c));
    statuses.forEach(c =>
      window.BattleStatusCards?.consumeRemoved?.(state, target, c, true));
    const removed = C.clearNegativeMarks(state, target);
    line(state, actor, "人鱼圣水", target);
    log(state, `${actor.name} 对${target.name}使用人鱼圣水，消耗${statuses.length}张状态牌，清除${removed.length}个负面标记${removed.length ? `（${removed.join("、")}）` : ""}。`);
    return true;
  }

  // 「翻面状态」复用凯丽【坚守阵地】同一入口（用户稿明确参考该技能）；
  // 模块缺失时按同口径自行落地，避免 VM 夹具里翻面静默失效。
  function markFaceDown(state, unit) {
    if (window.GuardKellySkills?.markFaceDown)
      return window.GuardKellySkills.markFaceDown(state, unit);
    unit.faceDown = true;
    unit.faceDownAnimationUntil = Date.now() + 350;
    unit.statuses ||= [];
    if (!unit.statuses.includes("翻面")) unit.statuses.push("翻面");
    log(state, `${unit.name}翻面，将跳过下一个完整回合。`);
    return true;
  }

  // ⚔️【水牢术】：弃 2 张牌，目标必须弃 2 张与花色对应的牌；
  // 凑不齐则目标摸 2 张并翻面。先判「能否凑齐」再动目标手牌，
  // 杜绝「弃了一张又摸两张还翻面」的半截结算。
  function waterPrison(state, actor, target) {
    if (!S.canWaterPrison(state, actor) || !target || target.hp <= 0
      || target.side === actor.side) return false;
    const pair = S.waterPrisonPair(actor);
    pair.forEach(c => actor.hand.splice(actor.hand.indexOf(c), 1));
    window.BattleCards?.putMany?.(state.battle, actor, pair, "discard",
      { showDiscard: true });
    actor.usedWaterPrison = true;
    line(state, actor, "水牢术", target);
    log(state, `${actor.name} 发动水牢术，弃置${pair.map(c => `${c.suit || ""}${c.name}`).join("、")}，要求${target.name}弃置对应花色牌。`);
    const need = pair.map(c => c.suit);
    const hand = visible(target);
    const matched = [];
    const canMatch = need.every(suit => {
      const c = hand.find(x => x.suit === suit && !matched.includes(x));
      if (c) matched.push(c);
      return !!c;
    });
    if (canMatch) {
      const removed = new Set(matched);
      target.hand = (target.hand || []).filter(c => !removed.has(c));
      window.BattleCards?.putMany?.(state.battle, target, matched, "discard",
        { showDiscard: true });
      log(state, `${target.name} 弃置${matched.map(c => `${c.suit || ""}${c.name}`).join("、")}，对应水牢术花色，免于翻面。`);
      return true;
    }
    const drawn = window.BattleSystem?.draw?.(target, 2, state.battle);
    log(state, `${target.name} 没有凑齐对应花色牌，${window.BattleDrawFeedback?.action?.(target, 2, drawn) || "摸2张牌"}。`);
    markFaceDown(state, target);
    return true;
  }

  function handleCardEffect(state, actor, target, card, api = {}) {
    if (card.waterPrison) return waterPrison(state, actor, target);
    if (card.mermaidFlesh) return mermaidFlesh(state, actor, api);
    if (card.mermaidHolyWater) return mermaidHolyWater(state, actor, target);
    return false;
  }
  Object.assign(S, { handleCardEffect, waterPrison, mermaidFlesh,
    mermaidHolyWater, unifiedHeal, markFaceDown });
})();
