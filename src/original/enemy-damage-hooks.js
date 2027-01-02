window.EnemyDamageHooks = ({ hasSkill, machine, discardOne, status }) => {
  function modifyDamage(state, target, amount, card) {
    const isKill = card?.type === "slash" || /杀(?:（[^）]*）)?$/.test(card?.name || "");
    let result = amount;
    if (card?.krowFemaleTarget) {
      result *= 2;
      window.BattleLog.add(state, "克罗博士的肉欲之欢触发，对女性目标伤害翻倍。");
    }
    if (card?.holy && target.holyScar) {
      result *= 2;
      window.BattleLog.add(state, `${target.name} 的圣痕触发，受到圣属性伤害翻倍。`);
    }
    if (isKill && (card?._minotaurPreventUids
      || card?._entitySourceCard?._minotaurPreventUids)?.includes(target.uid)) return 0;
    if (isKill && target.lockSuit && card?.suit && target.lockSuit === card.suit) {
      const root = card._entitySourceCard || card;
      if (!card.ignoreResponse) card._tempIgnoreResponse = true;
      card.ignoreResponse = true;
      card.lockSuitResponse = true;
      result *= 2;
      if (!root.lockSuitApplied) {
        root.lockSuitApplied = true;
        window.BattleLog.add(state,
          `${target.name} 的${target.lockSuit}锁定标记触发，伤害翻倍且不可响应。`);
      }
    }
    result = window.RuinsEnemySkills?.modifyDamage?.(state, target, result, card) ?? result;
    return result;
  }

  // 伤害后获得的状态标记会立刻显示在单位卡的状态图标上，但受击动画此时还没播。
  // 挂到本段受击浮字动画播完后再发放，多段/连击时每段各挂一次，
  // 状态才会一段一跳而不是提前跳满。仅用于不参与本次伤害链结算的标记(如毒)。
  function settleStatus(state, apply) {
    if (typeof apply !== "function") return;
    if (window.BattleDamageLifecycle?.delayUntilHitSettled?.(state, apply)) return;
    apply();
  }

  function afterDamage(state, actor, target, card, hpLoss, damage, cardUser = actor, directDamage = null, blockLoss = 0) {
    // 746：归属方单一真相源。实体牌 + 模仿之音生效时，「你使用实体牌造成伤害后，
    // 你……」类效果（女王调教 / 拉米亚暴虐 / 暗杀诅咒 / 女王鞭 / 魔后宝石）归被模仿者；
    // 其余情况仍是原出牌者，458 决斗拼杀与 744 饰品契约不漂移。
    const owner = window.NonokaLokiSkills?.effectOwner?.(state.battle, actor, cardUser, card) || cardUser || actor;
    // 571 女王调教 / 魅魔女王鞭：实体单体【杀】造成伤害后追加效果。
    window.DemonCastleEliteSkills?.afterTrainingDamage?.(state, actor, target, card, hpLoss, damage, owner);
    window.DemonCastleCardEffects?.whipAfterDamage?.(state, owner, target, card, hpLoss, damage);
    // 591 魔后艾恩：暴虐标记 / 回归魔眼受击夺牌 / 魔后宝石命中记录。
    window.DemonCastleBossSkills?.afterDamage?.(state, actor, target, card, hpLoss, damage, owner);
    // 606【暗杀】命中后施加诅咒标记。
    // 606 复查：暗杀护甲全额吸收段也按全库真实命中口径计（594 宝石 / 600 魔眼同款），
    // 否则「造成暗属性伤害并施加诅咒」会被护甲白吞、诅咒整段不生效。
    window.DemonCastleBestaSkills?.afterDamage?.(
      state, actor, target, card, hpLoss, damage, owner, null, blockLoss);
    // 600：回归魔眼按全库真实命中口径把护甲值伤害一并计入（594 宝石 /
    // 581 拳斗杀 / 狂战标记 / 596 血刺同款）；此前只传 hpLoss，实体牌伤害
    // 被护甲全额吸收时白吞一次「受到同花色实体牌伤害」的夺牌。
    window.DemonCastleBossSkills?.afterDamageTaken?.(
      state, actor, target, card, hpLoss, blockLoss);
    // 594 严格复查：【魔后宝石】「未使用实体牌对你造成伤害」按全库真实命中口径
    // 含护甲值伤害（581 的 hpLoss || blockLoss 同款），全额被护甲吸收时也要记命中，
    // 否则回合结束误判为「没造成伤害」白摸 1 张。
    if (hpLoss || blockLoss) window.DemonCastleBossSkills?.recordHit?.(state, owner, target, card);
    // 精灵守护属受击触发（其他友方受伤后给护甲），按设计逐段结算。
    window.GuardKellySkills?.afterDamage?.(state, actor, target, card, hpLoss, cardUser);
    // 感电是「主动攻击造成伤害时」的追加电击；毒/燃烧等状态 DOT 段属于持续
    // 状态结算，每次 tick 都引发电击会形成连锁放大（30% 口径后尤其明显），
    // 且燃烧按施加者分组结算时会按组重复触发。感电自身段仍由 shockBonus 防自激。
    if (hpLoss && target.shock && !card?.shockBonus
        && !card?.poisonTick && !card?.burningTick) {
      const shockAmount = status.shockDamage?.(state, target, actor) ?? target.shock;
      damage(state, target, shockAmount, "感电", actor, {
        name: "感电", type: "skill", shockBonus: true, ignoreResponse: true,
        ignoreBlock: true, skipDamageModify: true,
      });
      if (target.hp <= 0) return;
    }
    // 感电/圣痕会参与同一伤害链内后续段的结算(感电在下次受伤时立刻追加伤害、
    // 圣痕让后续圣属性伤害翻倍)，延后会改变伤害结果，故保持同步发放。
    if (hpLoss && card?.shock && !card?._soulChain) status.addShock(state, target, 1, actor);
    if (hpLoss && card?.holy && !card?._soulChain) status.addHolyScar(state, target);
    // 攻击型无人机【麻痹毒子弹】的毒由技能自身与【麻痹】同源发放
    // （可覆盖一击濒死又被救回的场景），这里不再重复发，避免同一段叠 2 层。
    // 双重判据：card 标记防 actor 被来源改写，actor.ai 防 card 被 clean 重建后丢标记。
    if (hpLoss && card?.poison && !card?.poisonTick && !card?._soulChain
        && !card?.dronePoisonSelf && actor?.ai !== "ruins_drone") {
      settleStatus(state, () => status.addPoison(state, target, 1, actor));
    }
    if (hpLoss && card?.type === "slash" && hasSkill(actor, "毒针") && !card?.poison) {
      settleStatus(state, () => {
        window.BattleLines?.skill(state, actor, "毒针");
        status.addPoison(state, target, 1, actor);
      });
    }
    // card 一并传入：电磁反制需据此识别多段追加段，否则会被逐段放大。
    machine.afterDamage(state, actor, target, hpLoss, damage, card);
    window.UnderwaterTrainSkills?.afterDamage?.(state, actor, target, card, hpLoss, damage);
    window.RuinsEnemySkills?.afterDamage?.(
      state, actor, target, card, hpLoss, damage, directDamage);
    if (!hpLoss || actor.ai !== "goblin" || !card || card.type !== "slash") return;
    const discarded = discardOne(target);
    if (!discarded) return;
    window.BattleCards?.put(state.battle, target, discarded, "consumed");
    window.BattleLines?.skill(state, actor, "激光射线");
    window.BattleLog.add(state, `${actor.name} 触发激光射线，消耗${target.name}一张手牌。`);
  }

  return { modifyDamage, afterDamage };
};
