window.BattleStatusCardTriggers = (() => {
  const { isStatus, keyOf, sync } = window.BattleStatusCardRegistry;
  const { consumeRemoved } = window.BattleStatusCardStorage;
  const visible = unit => (unit?.hand || []).filter(card => !card._pendingDraw);
  const black = card => ["♠", "♣"].includes(card?.suit);
  const red = card => ["♥", "♦"].includes(card?.suit);

  // 695 全库判定单一真相源：状态牌 / 判定类技能 / 觉醒技内含判定 / 饰品判定牌
  // 都从这里揭牌。第 5 参 resume 是「挂起改判后重跑整条链」的闭包；返回 null
  // 表示命运邪眼已挂起，调用方必须立即 return（不结算、不写战报）。
  function drawJudge(state, unit, skill, successOf, resume) {
    const b = state?.battle, I = window.EmilFateEyeIntercept;
    const run = forced => {
      if (!forced) window.BattlePileStats?.reshuffle(unit);
      const card = forced || unit.deck.pop() || { suit: "♠", name: "判定" };
      const success = successOf(card);
      // 712【归属复查】：正常揭出的判定牌若带阵营归属（我方来源牌被敌方摸到
      // 判定），与 706 的「被替换原判定牌」同口径走归属守卫归堆，不落判定者堆。
      const owned = !!(card.originSide || card.stolenFromUid);
      if (!forced && !card._pendingDraw) {
        if (owned) window.BattleCards?.put?.(b, unit, card, "discard",
          { skipAnim: true, skipAfterHandLost: true });
        else unit.discard.push(card);
      }
      const event = {
        type: "judgement", id: window.GameRandom.id("sc"), skill,
        suit: card.suit, name: card.name, card, discardTo: unit.discard,
        success, color: black(card) ? "black" : "red", uid: unit.uid,
      };
      // 已由归属守卫归堆的判定牌不再交给动画 commit 兜底推入判定者弃牌堆。
      if (owned) delete event.discardTo;
      b?.animQueue?.push(event);
      return { card, success, event };
    };
    return I?.guardDraw ? I.guardDraw(state, unit, skill, resume, run) : run(null);
  }

  function judgeOfKey(key) {
    return key === "stun" ? black : key === "seal" ? red
      : key === "paralysis" ? card => card.suit === "♥" || card.suit === "♠"
        : key === "confusion" ? card => card.suit === "♠" || card.suit === "♥"
          : card => card.suit === "♦" || card.suit === "♣";
  }
  // 686：单次状态牌判定结算收在 settleJudge，供正常判定链与【命运邪眼】
  // 改判续跑共用；【触手爱抚】在状态牌生效（判定结算完毕）后触发。
  function settleJudge(state, unit, status, card, success) {
    const key = keyOf(status);
    if (success && key === "stun") { unit.skipPlayPhase = true; unit.skipPlayReason = "眩晕"; }
    if (success && key === "seal") { unit.skipDrawPhase = true; unit.drawLockedThisTurn = true; }
    if (success && key === "paralysis") { unit.skipPlayPhase = true; unit.skipPlayReason = "麻痹"; unit.noResponse = true; unit.noResponseReason = "麻痹"; }
    if (success && key === "freeze") unit.frozenSlash = true;
    if (success && key === "confusion") triggerConfusion(state, unit);
    const resultMap = {
      stun: "跳过出牌阶段", seal: "跳过摸牌阶段且本回合无法摸牌",
      paralysis: "跳过出牌阶段，且本回合无法使用或打出响应牌", freeze: "本回合无法使用【杀】牌",
      confusion: "随机对我方其他角色视为使用虚拟【杀】",
    };
    window.BattleLog.add(state,
      `${unit.name} 的${status.name}判定：${card.suit}${card.name}，${success ? resultMap[key] : "未触发"}，判定结算后消耗${status.name}。`);
    // 判定结算完毕即消耗「对应这一张」状态牌，不再等回合结束：
    // 时停 / 跳过出牌阶段等路径会绕过结束阶段钩子，状态牌否则会留到下回合重复判定。
    consumeRemoved(state, unit, status, false);
    window.EmilCaress?.onStatusEffect?.(state, unit, status, success);
  }

  function judgement(state, unit) {
    const b = state.battle;
    for (const status of visible(unit).filter(isStatus)) {
      if (b?.fateEyePrompt) return;  // 686 改判挂起中，等 EmilFateEye.pick 续跑
      // 【盖亚妮丝护符】：状态牌对持有者无效。正常链路在 add 阶段已消耗，
      // 这里兜住存档 / 手动注入的残留牌，避免任何判定效果生效。
      if (window.GaianisAmuletSkills?.suppressJudgement?.(state, unit, status)) continue;
      const key = keyOf(status);
      if (!["stun", "seal", "paralysis", "confusion", "freeze"].includes(key)) continue;
      // 686【命运邪眼】：判定牌生效前可打出一张手牌替换之（不含补充说明）。
      if (window.EmilFateEye?.offer?.(state, unit, status, key)) return;
      const judged = drawJudge(state, unit, status.name, judgeOfKey(key),
        () => judgement(state, unit));
      if (!judged) return;  // 命运邪眼挂起中，等 pick 续跑
      settleJudge(state, unit, status, judged.card, judged.success);
    }
  }

  function triggerConfusion(state, unit) {
    const allies = (unit.side === "ally" ? state.battle?.allies : state.battle?.enemies) || [];
    const others = allies.filter(target => target !== unit && target.hp > 0);
    if (!others.length) {
      const amount = (unit.stats?.attack || 0) + (unit.tempAttack || 0);
      unit.skipPlayPhase = true;
      unit.skipPlayReason = "混乱";
      if (amount > 0) {
        const before = unit.hp;
        window.BattleHpValue.applyDamage(unit, amount); window.SakuraRisaSkills?.preventDeath?.(state, unit);
        const loss = before - unit.hp;
        if (loss > 0) {
          window.BattleSystem?.pushFloat?.(state.battle, unit.uid, "hp-loss", loss);
          window.BattleLog.add(state,
            `${unit.name} 的混乱触发，没有其他存活同伴，对自己造成${amount}点伤害并跳过出牌阶段。`);
        }
      }
      window.BattleLines?.skill?.(state, unit, "混乱");
      return;
    }
    const target = window.GameRandom?.sample?.(others, state) || others[0];
    if (!target) return;
    const virtual = window.CardUtils?.copyPlayable?.(
      { name: "杀（普攻）", type: "slash", power: 0, scale: "attack", suit: "" },
      { temporary: true, void: true, noIntentCost: true, generatedBySkill: "混乱" });
    if (!virtual) return;
    window.BattleLines?.skill?.(state, unit, "混乱");
    window.BattleLog.add(state, `${unit.name} 的混乱触发，对${target.name}视为使用一张虚拟【杀】。`);
    window.BattleCombat?.useVirtualKill?.(state, unit, target, virtual);
  }

  function triggerLandmine(state, holder) {
    if (!holder) return false;
    const landmine = (holder.hand || []).find(card => keyOf(card) === "landmine");
    if (!landmine) return false;
    const amount = landmine.landmineAttack || 0;
    const index = holder.hand.indexOf(landmine);
    if (index >= 0) holder.hand.splice(index, 1);
    window.BattleCards?.put?.(state.battle, holder, landmine, "consumed");
    if (amount > 0) {
      const before = holder.hp;
      window.BattleHpValue.applyDamage(holder, amount); window.SakuraRisaSkills?.preventDeath?.(state, holder);
      const loss = before - holder.hp;
      if (loss > 0) {
        window.BattleSystem?.pushFloat?.(state.battle, holder.uid, "hp-loss", loss);
        window.BattleLog.add(state, `${holder.name} 的地雷触发，受到${amount}点伤害。`);
      }
    }
    sync(holder, state.battle);
    return true;
  }

  function resolveResistance(state, unit) {
    if (!["elite", "boss"].includes(unit?.type)) return false;
    const status = visible(unit).find(isStatus);
    if (!status) return false;
    const cost = visible(unit).filter(card => !isStatus(card)).slice(0, 2);
    if (cost.length < 2) return false;
    cost.forEach(card => {
      const index = unit.hand.indexOf(card);
      if (index >= 0) unit.hand.splice(index, 1);
    });
    window.BattleCards?.putMany(state.battle, unit, cost, "discard",
      { showDiscard: true });
    consumeRemoved(state, unit, status, false);
    window.BattleLines?.skill?.(state, unit, "霸王色抗性");
    window.BattleLog.add(state,
      `${unit.name} 触发霸王色抗性，弃置${cost.map(card => card.name).join("、")}，移除${status.name}状态牌。`);
    return true;
  }

  return {
    drawJudge, judgement, settleJudge, judgeOfKey, triggerConfusion, triggerLandmine, resolveResistance,
  };
})();
