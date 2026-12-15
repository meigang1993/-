// 【夏娃重刃】两张掉落牌与两件饰品：拳斗杀 / 大乱杀 / 迅捷螳螂刀 / 魔王名器。
window.TenriEvaCards = (() => {
  if (!window.TenriEvaCore)
    throw new Error("[tenri-eva-cards] 子模块未装配：tenri-eva-core.js 必须先加载");
  const C = window.TenriEvaCore;
  const { alive, aliveFoes, stat, log, line, equipped, discard, intentMax } = C;

  // 【拳斗杀】：标准攻击流程已按攻击力结算伤害；这里在受击结算后按
  // 「生命值伤害 + 护甲值伤害」给使用者补等量护甲（护甲全额吸收也算）。
  function afterDamage(state, actor, target, card, hpLoss, blockLoss) {
    if (!card?.fistKill || !actor || actor.hp <= 0) return;
    const gain = Math.max(0, (hpLoss || 0) + (blockLoss || 0));
    if (!gain) return;
    actor.block = (actor.block || 0) + gain;
    window.BattleSystem?.pushFloat?.(state.battle, actor.uid, "armor-gain", gain);
    log(state, `${actor.name} 使用拳斗杀造成${gain}点伤害，获得等量护甲值。`);
  }

  // 【大乱杀】专用结算分支不走标准攻击流程的 spendIntent —— 337 首版
  // 因此整张牌零淫气消耗，牌面「需要消耗1点淫气才能使用」形同虚设。
  // 这里按与 spendIntent 相同的口径补扣：免淫气判据由聚合层透传，
  // 狂战抵扣与战报文案保持一致；_evaRampagePay 是这段扣费的唯一开关。
  function payRampageIntent(state, actor, card, api) {
    const noCost = !!api?.hasNoIntentCost?.(actor, card);
    const ragePaid = !noCost
      && !!window.AngelicaLukaSkills?.beforeIntentCost?.(state, actor, card);
    const spent = noCost || ragePaid ? 0 : 1;
    actor.intent = Math.max(0, (actor.intent || 0) - spent);
    if (ragePaid) return;
    C.log(state, spent ? `淫气消耗${spent}点，剩余${actor.intent}。`
      : `${card.name}不消耗淫气。`);
    // 490 第三轮复查：全库第三条「消耗杀意」真实路径（337 大乱杀专用扣费，
    // 不走 spendIntent）。489 只补了【粘液】，此处漏挂让【精华喷射】整段不触发。
    if (spent) window.DemonCastleSkills?.afterIntentSpend?.(
      state, actor, spent, api?.intentMax);
  }

  // 【大乱杀】：全体复合伤害（攻击力 + 魔力），每名目标需 1 张单体【杀】+ 1 张【闪】。
  // 响应规则由 CardUtils.canRespondTo / BattleDamage.responseRule 的 slashAndDodge
  // 与 BattleDodgeDeflect.autoDodge 的「两张且类型不同」共同保证；forceAutoResponse
  // 让响应同步结算，避免手动面板挂起打断全体逐人结算。
  // 384：按【机枪扫杀】口径改为「一次性指定全体」——出牌瞬间取存活敌方 uid
  // 构造 allTargets/targetUids 数组、推一条群体 virtualPlay、逐目标带 nextTargetIndex
  // 并接 captureHitContinuation 群体续算（此前只逐人直伤，交牌弹窗会吞掉后续目标）。
  function useRampageKill(state, actor, target, card, api = {}) {
    const foes = aliveFoes(state, actor);
    const targetUids = foes.map(u => u.uid);
    const amount = stat(actor, "attack") + stat(actor, "magic");
    log(state, `${actor.name} 使用大乱杀，一次性指定${foes.length}名敌方角色为目标，各造成${amount}点攻击力与魔力复合伤害（需1张单体【杀】和1张【闪】抵消）。`);
    const payload = { ...card, name: "大乱杀", type: "slash", evaRampage: true,
      sweep: true, allTargets: targetUids, targetUids, aoeLineShown: true,
      targetless: true, hybridAttack: true, forceAutoResponse: true,
      ignoreResponse: false, skipDamageModify: false,
      _entitySourceCard: card, _evaRampagePay: true };
    if (payload._evaRampagePay) payRampageIntent(state, actor, card, api);
    // 与 BattleCardSpecials.sweepDamage 同款：一条群体事件画全体线，而非逐目标补线。
    if (!card._playedFlightDone && !state.battle?._manualGroupFlightShown) {
      state.battle?.animQueue?.push({ type: "virtualPlay",
        id: window.GameRandom?.id?.("aoe") || `aoe${Date.now()}`,
        uid: actor.uid, side: actor.side, targetUids, card: payload,
        enemyLine: actor.side === "enemy", show: false, slashText: true });
    }
    const dmg = api.damage || window.BattleSystem?.damage;
    for (let ti = 0; ti < foes.length; ti++) {
      const foe = foes[ti];
      const hitCard = { ...payload, nextTargetIndex: ti + 1 };
      dmg?.(state, foe, amount, "大乱杀", actor, hitCard);
      const group = { card: payload, targetUids, nextTargetIndex: ti + 1 };
      if (window.BattleReactionQueue?.captureHitContinuation?.(
        state.battle, actor, foe, amount, "大乱杀", hitCard, 0, group)) return true;
    }
    return true;
  }

  // 🔵【迅捷螳螂刀】：实体单体【杀】指定目标后，额外指定另一名存活敌方。
  // 挂在伤害出口（battle-damage.js resolveDamageWithChain），与「魔之连杀」
  // 同口径：被闪/被守护/被锁定也连锁，killInvalidated 才不连锁。
  // 340 起玩家侧改为手动指定：选目标阶段可再点另一名敌方（可不选）；
  // 敌方 AI / 虚拟杀 / 直接结算仍走自动采样，保持 337 落地口径。
  // 判据放在这里，让 chooseTarget / canConfirm / playSelectedCard / 结算共用一套条件。
  function mantisExtraPickable(state, actor, card) {
    if (!actor || actor.side !== "ally" || actor.ai) return false;
    if (!C.isEntitySingleKill(card) || !equipped(state, actor, "迅捷螳螂刀")) return false;
    return aliveFoes(state, actor).length >= 2;
  }
  function chainExtraTarget(state, actor, target, card, damage, result,
    hitAmount, baseAmount) {
    if (!card || !actor || result?.killInvalidated || card._evaMantisExtra) return;
    if (!equipped(state, actor, "迅捷螳螂刀") || !C.isEntitySingleKill(card)) return;
    const others = aliveFoes(state, actor).filter(u => u.uid !== target?.uid);
    if (!others.length) return;
    // 341 修复：玩家手动标记写在「手牌对象」上，牌进弃牌堆 / 重洗后可能带着
    // 旧标记被敌方 AI、虚拟杀或复制牌复用。原实现只看 card 标记不认 actor，
    // 旧 uid 已失效时整段连锁不发动，旧 uid 仍存活时按陈旧 uid 定向追加。
    // 复用与选目标层完全相同的 mantisExtraPickable 判据：只有「玩家侧、非 AI、
    // 佩戴、实体单体杀、≥2 存活敌方」的本次出牌才认手动指定；其余路径一律
    // 回到 GameRandom.sample 自动采样（337 口径），不再受残留标记污染。
    const playerPath = !!card._evaMantisPlayerChoice
      && mantisExtraPickable(state, actor, card);
    const extra = playerPath
      ? others.find(u => u.uid === card._evaMantisExtraUid)
      : (window.GameRandom?.sample?.(others, state) || others[0]);
    if (!alive(extra)) return;
    // 342：同一次出牌的多段结算（双重打杀 / 连杀链）只写一条触发战报。
    // 标记随 clearPlayFlags 在出牌收尾清除，重洗复用后能重新写。
    if (!card._evaMantisLogged) {
      card._evaMantisLogged = true;
      log(state, `${actor.name} 的迅捷螳螂刀触发，额外指定${extra.name}为${card.name}的目标。`);
    }
    const extraCard = { ...card, _evaMantisExtra: true, _skipUseKillTriggers: true,
      _evaMantisLinked: true };
    // 342：优先用主结算的伤害基数（battle-damage.js 透传），与主目标同口径；
    // 直接调用（护栏 / 实机 vm）没传时回退到攻击力，保持既有断言不变。
    const amount = Number.isFinite(hitAmount) ? hitAmount : stat(actor, "attack");
    // 343：额外目标是另一个人，按目标判定的饰品（名刀鬼切按血量、圣鹰剑按
    // 「本回合对该目标造成过伤害」的标记）必须按它自己的状态重算，不能沿用主
    // 目标已经修正过的 amount。取「未修正基数」→ 对 extra 重跑同一份规则函数；
    // 没传基数（直接调用 / 旧路径）时退回主目标额，保证既有断言不变。
    const base = Number.isFinite(baseAmount) ? baseAmount : amount;
    const extraAmount = window.BattleCombatAttackValues?.applyTargetRules?.(
      state, actor, extra, extraCard, base) ?? base;
    const source = card.name || "杀";
    // 387：主目标受击类弹窗（半魅魔血交牌、复仇反击 / 刺刀AK47 面板等）会在
    // 伤害出口前把 battle.locked 置起；伤害入口在 locked 时直接返回 hpLoss:0，
    // 此前裸调 damage 会把这唯一一名额外目标整段吞掉，且没有任何续算标记，
    // 解锁后也不会补跑（与【魔之连杀】修复前同源）。locked 时改为把这一击
    // 入反应队列，解锁后由 resumeInterruptedActions → flush 补跑；
    // 未挂起时保持原来的同步结算，双重打杀 / 连杀链的时序不受影响。
    if (state.battle?.locked && window.BattleReactionQueue?.damageAction
      && window.BattleReactionQueue?.enqueue) {
      window.BattleReactionQueue.enqueue(state, [
        window.BattleReactionQueue.damageAction(
          actor, extra, extraAmount, source, extraCard),
      ]);
    } else damage?.(state, extra, extraAmount, source, actor, extraCard);
  }

  // ⚔️【魔王名器】：弃置手牌里所有消耗牌 → 摸等量牌 → 重置淫气，出牌阶段限一次。
  function useMasterwork(state, actor, card, api = {}) {
    const b = state?.battle;
    if (actor.usedEvaMasterworkTurn === b?.turn) {
      log(state, `${actor.name} 的魔王名器本出牌阶段已发动过。`);
      return true;
    }
    const consumes = (actor.hand || []).filter(c => c && c.type === "consume" && !c._pendingDraw);
    if (!consumes.length) {
      log(state, `${actor.name} 发动魔王名器失败：手牌中没有消耗牌。`);
      return true;
    }
    const n = discard(state, actor, consumes);
    actor.usedEvaMasterworkTurn = b?.turn;
    const draw = api.draw || window.BattleSystem?.draw;
    const drawnCards = draw ? draw(actor, n, b) : null;
    // 341 修复：draw() 返回摸到的牌数组（带非枚举 drawSignal），牌库空 /
    // drawLockedThisTurn / 吸魔邪眼转交时实摸数可能小于 n；原实现把 drawn
    // 算出来却一次没用，战报固定写「摸 n 张牌」，与实摸不符。
    const drawnCount = drawnCards?.drawSignal?.drawn
      ?? (Array.isArray(drawnCards) ? drawnCards.length : n);
    actor.intent = intentMax(actor);
    log(state, `${actor.name} 发动魔王名器，弃置${n}张消耗牌，摸${drawnCount}张牌并将淫气重置至上限。`);
    return true;
  }

  function handleSkillCard(state, actor, target, card, api = {}) {
    if (card?.rampageKill) return useRampageKill(state, actor, target, card, api);
    if (card?.evaMasterwork) return useMasterwork(state, actor, card, api);
    return false;
  }
  return { afterDamage, useRampageKill, chainExtraTarget, useMasterwork,
    handleSkillCard, mantisExtraPickable };
})();
