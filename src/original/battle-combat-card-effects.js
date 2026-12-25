window.BattleCombatCardEffects = api => {
  const {
    deps, specials, useCard, damage, statOf, pushFloat,
    checkDefeat, checkEnd, repeatIfDone,
  } = api;
  function resolve(state, actor, target, card) {
    if (card.slime) {
      actor.intent = Math.max(0, (actor.intent || 0) - 1);
      window.BattleLog.add(state, `${actor.name} 消耗1点淫气使用粘液，将其移入消耗牌堆。`);
      // 489 BUG-5：除实体杀牌外，【粘液】也是「消耗淫气」的真实路径，补触发精华喷射。
      window.DemonCastleSkills?.afterIntentSpend?.(state, actor, 1, deps.intentMax);
      return true;
    }
    if (card.statusKey) {
      // 【盖亚妮丝护符】：障碍牌对持有者无效，且由其他角色使用时持有者摸一张牌。
      // 必须拦在生成状态牌之前，否则「无效」会被 add 阶段的消耗掩盖成另一种语义。
      if (card.type === "obstacle"
        && window.GaianisAmuletSkills?.resolveObstacle?.(
          state, actor, target, card, deps.draw)) return true;
      window.BattleStatusCards?.apply?.(state, actor, target, card);
      return true;
    }
    if (card.ruinsPlaceLandmine || card.ruinsSnipe || card.ruinsBackstab
      || card.ruinsTankShell || card.ruinsLandmineRps) {
      return run(() => window.RuinsEnemySkills?.useSkillCard?.(state, actor, target, card, damage),
        () => specials.repeatTactic?.(state, actor, target, card));
    }
    if (card.charge) {
      actor.charge = (actor.charge || 0) + card.charge;
      const multiplier = Math.pow(2, actor.charge).toFixed(3).replace(/\.0+$/, "").replace(/0+$/, "");
      window.BattleLog.add(state, `${actor.name} 蓄力${actor.charge}层，下一张杀牌伤害×${multiplier}。`);
      specials.repeatTactic(state, actor, target, card);
      return true;
    }
    // 【魔王军枪炮师杰明】：潜能爆发 / 离子导弹 / 卫星射线三张技能卡。
    if (card.jaminPotential || card.jaminMissile || card.jaminSatellite)
      return run(() => window.TenriJaminSkills?.useSkillCard?.(state, actor, target, card,
        { deps, damage, useCard }), () => specials.repeatTactic(state, actor, target, card));
    // 488 龙人剑士【剑心】/ 魅魔护士【打针】两张主动技能卡。
    if (card.demonCastleSwordHeart || card.demonCastleInjection)
      return run(() => window.DemonCastleSkills?.useSkillCard?.(state, actor, target, card,
        { deps, specials, statOf, pushFloat }), () => specials.repeatTactic?.(state, actor, target, card));
    // 掉落战术牌【嘲讽】【支援】。
    if (card.taunt) return run(() => window.TenriJaminSkills?.useTaunt?.(state, actor, target, { useCard }),
      () => specials.repeatTactic(state, actor, target, card));
    // 【支援】玩家链路：使用牌后进入「选牌 → 指定队友」挂起模式（仁德式分牌）。
    // 牌此时已由 resolveCard 离手、进弃牌堆、写使用战报并过看破响应，这里只拦住
    // 交牌结算，不弹「选中出牌源 + 确定」界面；额外结算 / AI / 敌方仍即时结算。
    if (card.support && card._supportHandoff && actor.side === "ally") {
      state.battle.supportHandoff = { unitUid: actor.uid };
      // 与 run(..., () => repeatTactic) 同口径：挂起态由 repeatTactic 自行暂存到
      // krowRepeatResume，解除挂起后补跑；否则【支援】会把克罗研究记录整段吞掉。
      specials.repeatTactic(state, actor, target, card);
      return true;
    }
    if (card.support) return run(() => window.TenriJaminSkills?.useSupport?.(state, actor, target, { card }),
      () => specials.repeatTactic(state, actor, target, card));
    if (card.radar) return run(() => window.EnemySkills?.useRadar(state, actor, target), () => specials.repeatTactic(state, actor, target, card));
    if (card.poisonGrenade) return run(() => window.EnemySkills?.useGrenade(state, actor), () => specials.repeatTactic(state, actor, target, card));
    if (card.flashbang) return run(() => window.UnderwaterTrainSkills?.useFlashbang(state, actor));
    if (card.bullHammer) return run(() => window.EnemySkills?.useHammer(state, actor, damage), () => specials.repeatTactic(state, actor, target, card));
    if (card.controlEye) return run(() => window.UnderwaterTrainSkills?.useControlEye(state, actor, damage, deps.draw));
    if (card.droneExtract) return run(() => window.OrcDungeonSkills?.useDroneExtract(state, actor, target));
    if (card.magicMissile) return run(() => window.OrcDungeonSkills?.useMagicMissile(state, actor, target, useCard));
    if (card.withererPeek) return run(() => window.WithererSkills?.usePeek(state, actor, target));
    if (card.withererShift) return run(() => window.WithererSkills?.useShift(state, actor));
    if (card.warHorn) return run(() => window.WithererSkills?.useWarHorn(state, actor, deps.draw, deps.intentMax), () => specials.repeatTactic(state, actor, target, card));
    if (card.withererTongueActive) {
      card.skipAfterCardPlayed = true;
      card.skipMvpCardCount = true;
      repeatIfDone(state, actor, target, card,
        window.WithererSkills?.useTongueActive(
          state, actor, target, card, useCard));
      return true;
    }
    if (card.armyOrder) return run(() => window.BakarSkills?.useArmyOrder?.(state, actor, card, useCard));
    if (card.dragonSlash) return run(() => window.AbeMikeSkills?.useDragonSlash(state, actor));
    if (card.mannyArmory) return run(() => window.MannySkills?.chooseArmory(state, actor));
    if (card.mannyBarrett) return run(() => window.MannySkills?.barrett(state, actor));
    if (card.elranaBag) return run(() => repeatIfDone(state, actor, target, card, specials.exchangeSelectedCards(state, actor, card)));
    if (card.extract) {
      specials.extractEssence(state, actor, target);
      checkDefeat(state);
      checkEnd(state);
      return true;
    }
    // 453 复查：尸鬼飞袭改为榨取精华式技能卡发动，结算仍复用 TenriGhoulCore。
    if (card.fusedGirlSwoop) {
      if (window.FusedGirlSkills?.resolveSwoop?.(state, actor, target) === false) return false;
      checkDefeat(state);
      checkEnd(state);
      return true;
    }
    // 458/666 ⚔️【文武决斗】：手牌数为全场最多时可发动，按红黑 → 虚拟【与我一战】／【魔法对决】；
    // 虚拟牌结算完毕后双方各摸 1 张；造成伤害（含决斗拼杀获胜）后由伤害钩子重置使用次数。
    if (card.ivandiDuel) {
      if (window.IvandiSkills?.resolveDuel?.(state, actor, target, card, deps.draw) === false) return false;
      checkDefeat(state);
      checkEnd(state);
      return true;
    }
    if (card.bloodPact) return run(() => specials.bloodPact(state, actor));
    if (card.bloodletting) {
      const intended = Math.max(1, Math.floor(actor.maxHp * .1));
      const before = actor.hp;
      actor.hp = Math.max(1, window.BattleHpValue.clean(actor.hp - intended));
      const loss = before - actor.hp;
      pushFloat(state.battle, actor.uid, "hp-loss", loss);
      const drawn = deps.draw(actor, 1, state.battle);
      actor.intent = Math.min(deps.intentMax(actor), (actor.intent || 0) + 1);
      const drawText = window.BattleDrawFeedback.action(actor, 1, drawn);
      window.BattleLog.add(state, `${actor.name} 使用放血，损失${loss}点生命，${drawText}并恢复1点淫气。`);
      specials.repeatTactic(state, actor, target, card);
      return true;
    }
    if (card.armSelf) {
      const armor = statOf(actor, "attack");
      actor.block += armor;
      pushFloat(state.battle, actor.uid, "armor-gain", armor);
      window.BattleLog.add(state, `${actor.name} 使用武装，获得${armor}点护甲。`);
      specials.repeatTactic(state, actor, target, card);
      return true;
    }
    if (card.drawCards) {
      let drawn;
      return run(() => { drawn = deps.draw(actor, card.drawCards, state.battle); }, () => {
        const drawText = window.BattleDrawFeedback.action(actor, card.drawCards, drawn);
        window.BattleLog.add(state, `${actor.name} 使用${card.name}，${drawText}。`);
        if (card.allyDrawCards && target && target !== actor && target.hp > 0) {
          const allyDrawn = deps.draw(target, card.allyDrawCards, state.battle);
          window.BattleLog.add(state,
            `${target.name} 也${window.BattleDrawFeedback.action(target, card.allyDrawCards, allyDrawn)}。`);
        }
        specials.repeatTactic(state, actor, target, card);
      });
    }
    if (card.drawTeam) return run(() => specials.drawTeam(state, actor, card), () => specials.repeatTactic(state, actor, target, card));
    if (card.demonInvasion) return run(() => specials.demonInvasion(state, actor, card), () => specials.repeatTactic(state, actor, target, card));
    if (card.queenTraining || card.pleasureDuel || card.pleasureParty || card.queenMilk || card.organizeBox || card.queenRapier || card.magicEye) return run(() => (card.organizeBox || card.queenRapier || card.magicEye ? window.DemonCastleBossCardEffects : window.DemonCastleCardEffects)?.resolve(state, actor, target, card, { deps, damage, statOf, useCard }), () => specials.repeatTactic(state, actor, target, card));
    if (card.teamHealPct) return run(() => specials.healTeam(state, actor, card, target));
    if (card.discardTarget) return repeatAfterUnlocked(state, actor, target, card, specials.discardTarget(state, actor, target, card));
    if (card.stealCard) {
      // 杀牌类（如吸魔杀）需先走完整伤害/响应流程，偷牌延后到受击结算后，
      // 不能在这里直接 return，否则 attack.resolve 不会执行、完全不造成伤害。
      window.BattleCardStealApi ||= (...args) => specials.stealCard(...args);
      if (deps.isKillCard(card)) return false;
      return repeatAfterUnlocked(state, actor, target, card, specials.stealCard(state, actor, target, card));
    }
    if (card.borrowSlash) {
      specials.borrowSlash(state, actor, target, card);
      specials.repeatTactic(state, actor, target, card);
      state.battle.comboPartnerUid = null;
      return true;
    }
    if (card.soulChain) return run(() => specials.soulChain(state, actor, target, card), () => specials.repeatTactic(state, actor, target, card));
    if (card.magicDuel) return run(() => specials.magicDuel(state, actor, target, card), () => specials.repeatTactic(state, actor, target, card));
    if (card.magicBullet) return repeatAfterUnlocked(state, actor, target, card, specials.magicBullet(state, actor, target, card));
    if (card.duel) return run(() => {
      specials.queueBattleCourage(state, actor, actor, card);
      specials.duel(state, actor, target, card);
    }, () => specials.repeatTactic(state, actor, target, card));
    if (card.comboAttack) return repeatAfterUnlocked(state, actor, target, card, specials.comboAttack(state, actor, target, card), true);
    if (card.heal || card.healPct) {
      if (target) {
        specials.healUnit(state, actor, target, card);
        specials.repeatTactic(state, actor, target, card);
      }
      return true;
    }
    return false;
  }

  // 交牌/选牌类弹窗（【半魅魔血】等）会置 battle.locked，此时不能再直接丢掉
  // 额外结算：改为照常调用，由 repeatTactic 自行暂存到 battle.krowRepeatResume，
  // 弹窗解决后由续跑链补跑。此前「locked 就跳过」会让这张牌的第二次结算整段消失。
  function repeatAfterUnlocked(state, actor, target, card, completed, always = false) {
    if (always || completed) specials.repeatTactic(state, actor, target, card);
    return true;
  }

  function run(action, after) {
    action();
    after?.();
    return true;
  }

  return { resolve };
};
