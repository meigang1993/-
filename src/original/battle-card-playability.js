// 出牌阶段可用性判定工厂。
// 「出牌阶段限一次」登记表已拆到同目录 skill-once-per-turn.js（零依赖，先于本文件装配）；
// 本文件只做消费：blockedByUsage 调用 window.SkillOncePerTurn.blocked。
window.BattleCardPlayability = deps => {
  if (!window.BattlePlayabilityRegistries) throw new Error("[battle-playability-registries] 模块未装配：battle-playability-registries.js 必须先于 battle-card-playability.js 加载");
  const { oncePerTurnRegistry, timeStopTable, mieryulaSkillsRegistry } = window.BattlePlayabilityRegistries();
  const sameSideUnits = (battle, actor) => actor?.side === "enemy" ? battle.enemies : battle.allies;
  const opposingUnits = (battle, actor) => actor?.side === "enemy" ? battle.allies : battle.enemies;
  const effectiveCard = (actor, card) =>
    window.CardUtils?.battleView?.(window.state, actor, card)
    || window.WithererSkills?.displayCard?.(actor, card) || card;
  const hasVisibleHand = unit => unit.hand.some(card => !card._pendingDraw);
  // 费用卡选牌条件已整体拆到 battle-card-playability-cost.js（378 安全拆分），
  // 这里只做严格转发，保持导出面与调用签名完全一致。缺模块时显式抛错，
  // 禁止静默兜底 —— 否则所有费用卡选牌判定会一起失效且毫无报错。
  if (!window.BattleCardPlayabilityCost?.canSelectHandCost)
    throw new Error("[battle-card-playability-cost] 模块未装配：battle-card-playability-cost.js 必须先于 battle-card-playability.js 加载");
  const { needsSingleHand, needsHandChoice, canSelectHandCost } = window.BattleCardPlayabilityCost;
  // 免淫气只认 noIntentCost 标记与专属技能判据：普通实体全体【杀】与单体杀一样消耗1点淫气；
  // 由技能/饰品转化而来的全体杀由转化方自行打上 noIntentCost（疯狂射击等），不误免也不误扣。
  const hasNoIntentCost = (actor, card) => !!(card?.noIntentCost
    || card?.rageKill && actor?.hp < actor?.maxHp
    // 兽人「火力压制」：单体杀转全体杀后免淫气（技能文本），由转化方预判。
    || window.OrcDungeonSkills?.suppressionFreeIntent?.(actor, card)
    || window.WithererSkills?.noIntentCost?.(actor, card)
    // 记忆泡泡：从泡泡手牌区直接使用的牌不消耗淫气。
    || window.AbeKarunaBubbleSkills?.isIntentFree?.(card)
    // 606 冰哈酒 / 677 虚龙连斩：本回合符合条件的【杀】牌不再消耗淫气。
    || card?.type === "slash" && !!actor?.iceHaNoIntent
    || !!window.VirtualDragonSwordSkills?.noIntentCost?.(actor, card)
    || !!window.ChelseaSkills?.noIntentCost?.(actor, card)
    || !!window.NonokaNewMoonSkills?.noIntentCost?.(actor, card));  // 687 神影手 / 746 新月之歌交出的杀牌
  const canComboAttack = (battle, actor, card) => !card?.comboAttack || !!(battle
    && sameSideUnits(battle, actor).some(unit => unit.uid !== actor?.uid && unit.hp > 0)
    && opposingUnits(battle, actor).some(unit => unit.hp > 0));
  const canBorrowSlash = (battle, actor, card) => !card?.borrowSlash || !!(battle
    && sameSideUnits(battle, actor).some(unit =>
      unit.uid !== actor?.uid && unit.hp > 0 && hasVisibleHand(unit))
    && opposingUnits(battle, actor).some(unit => unit.hp > 0));
  const canMagicBullet = (battle, actor, card) => !card?.magicBullet || !!(battle
    && opposingUnits(battle, actor).some(unit =>
      unit.hp > 0 && window.CardUtils.magicBulletCards(unit).length));
  // 【窃取】需要「有牌可偷的敌人」+「另一个存活的同阵营接收者」两个条件同时成立。
  // 缺任一条件时 handleSpecialCard 会直接 return false（点了没反应），
  // 故在置灰阶段就判掉，避免玩家点了毫无反馈。
  // 与 skill-once-per-turn.js 的 usedCatherineSteal 置灰互不冲突：那是「已用过」。
  const canCatherineSteal = (battle, actor, card) => !card?.catherineSteal || !!(battle
    && opposingUnits(battle, actor).some(unit => unit.hp > 0 && hasVisibleHand(unit))
    && sameSideUnits(battle, actor).some(unit => unit.uid !== actor?.uid && unit.hp > 0));
  // 【狙击目标】需要「有手牌可展示的存活敌人」。目标空手牌时 revealSnipe
  // 会在取不到牌时直接 return false（点了没反应），故同样在置灰阶段判掉。
  const canArtinaSniper = (battle, actor, card) => !card?.artinaSniper || !!(battle
    && opposingUnits(battle, actor).some(unit => unit.hp > 0 && hasVisibleHand(unit)));
  const activeRelicOf = card => card?.demonPoker ? "鬼王扑克"
    : card?.succubusFork ? "魅魔钢叉"
    : card?.assassinLatex ? "刺客胶衣"
    : card?.arsenal ? "武器库"
    : card?.withererTongueActive ? "1124号长舌头"
      : card?.pakikiGlove ? "淫技技师手套"
        : card?.evaMasterwork ? "魔王名器"
          : card?.armyOrder ? "军令状" : card?.queenMilk ? "魅魔女王母乳"
            : card?.ghoulBreast ? "尸女乳房"
              : card?.queenRapier ? "魔后刺剑" : card?.motherMilk ? "妈妈母乳"
            : card?.alwenQueenMilk ? "阿娜温女王母乳" : card?.seaGodFork ? "海神之叉" : card?.dragonEyeAxe ? "龙眼双刃斧" : card?.dragonQueenMilk ? "霸龙女王母乳" : null;
  function activeRelicUnavailable(actor, card, battle) {
    const relic = activeRelicOf(card);
    if (!relic) return false;
    const units = (battle?.allies || []).concat(battle?.enemies || []);
    const state = window.state?.battle === battle ? window.state : { battle };
    return actor?.hp <= 0 || !units.includes(actor)
      || !window.RelicSystem?.hasEquipped?.(state, actor, relic);
  }

  const blockedByUsage = (actor, card, battle) =>
    oncePerTurnRegistry().blocked(actor, card, battle);

  // 手牌条件判定已整体拆到 battle-card-playability-hand.js（189 行硬约束），
  // 这里只做转发，保持导出面与调用签名完全一致。缺模块时显式抛错，
  // 禁止静默兜底 —— 否则所有手牌条件会一起失效且毫无报错。
  if (!window.BattleCardPlayabilityHand?.blockedByHand)
    throw new Error("[battle-card-playability-hand] 模块未装配：battle-card-playability-hand.js 必须先于 battle-card-playability.js 加载");
  const { blockedByHand } = window.BattleCardPlayabilityHand;
  function blockedByBattle(actor, card, battle) {
    if (!battle) return false;
    // 时停：技能失效。无谋霸姬：无法使用战术牌（技能牌除外）。
    if (timeStopTable().isSkillDisabled(actor)) return true;
    if (mieryulaSkillsRegistry().blocksTactic(actor, card)) return true;
    const livingPartner = () => sameSideUnits(battle, actor).some(unit => unit.uid !== actor?.uid && unit.hp > 0);
    const livingFemale = () => sameSideUnits(battle, actor).some(unit => unit.gender === "female" && unit.hp > 0);
    const livingMale = () => sameSideUnits(battle, actor).some(unit => unit.gender === "male" && unit.hp > 0);
    const livingEnemy = () => opposingUnits(battle, actor).some(unit => unit.hp > 0);
    const handTarget = () => sameSideUnits(battle, actor).concat(opposingUnits(battle, actor))
      .some(unit => unit.uid !== actor?.uid && unit.hp > 0 && hasVisibleHand(unit));
    if (card.aceContribution && !livingPartner()) return true;
    if ((card.ailengCharge || card.kaiichiMilk) && !livingFemale()) return true;
    if (card.idolKiss && !livingPartner()) return true;
    if (card.bertisWhip && !livingPartner()) return true;
    if (card.extract && !livingMale()) return true;
    if (card.preshiDrain && !livingMale()) return true;
    if (card.mieryulaBloodthirst && !livingMale()) return true;
    // 【支援】：没有其他存活队友时整张牌置灰，避免选了牌却点谁都没反应。
    if (card.supportChoice && !livingPartner()) return true;
    // 【嘲讽】：目标必须「有手牌」——空手敌人既逼不出实体单体杀、也无牌可弃，
    // 指定他等于白消耗一张战术牌。没有合法目标时整张牌置灰。
    if (card.taunt && !opposingUnits(battle, actor)
      .some(unit => unit.hp > 0 && hasVisibleHand(unit))) return true;
    // 【狂战意志】合并后是 self 目标、效果不依赖敌方存活，敌人全灭也不该置灰；
    // 其余几项仍需「有存活敌方」才可发动。
    if ((card.speedAssault || card.withererPeek || card.crazySlaughter
      || card.bestaEndSlash || card.fusedGirlSwoop) && !livingEnemy()) return true;
    // 458/463 ⚔️【文武决斗】：弃置牌红黑相等（含空手）时整张技能卡置灰（不消耗次数）。
    // 模块缺失时不置灰，避免 VM 夹具误拦；装配由 check-458-ivandi.js A3 锁死。
    if (card.ivandiDuel && window.IvandiCommon && !window.IvandiCommon.canDuel(actor, battle)) return true;
    // 597 ⚔️【魔后刺剑】：effect 文本「若你的手牌中有消耗牌」。此前 canPlay 只查
    // usedQueenRapier，没有消耗牌时通用 AI 的 relicSkill 仍把这张卡判为可打出（60 分），
    // 结算却直接 return false 且不消耗限一次 → autoEnemy 反复点空卡打到上限、
    // 通用 AI 永远接不上。与结算 / 专属 AI 共用 consumablesOf 单一真相源；
    // 模块缺失时不置灰，避免 VM 夹具误拦（同 IvandiCommon 口径）。
    if (card.queenRapier && window.DemonCastleBossCardEffects?.consumablesOf
      && !window.DemonCastleBossCardEffects.consumablesOf(actor).length) return true;
    // 623【阿娜温女王母乳】：没有 2 张同花色可见牌时整张技能卡置灰，
    // 否则通用技能位返回发动不了的卡、结算失败又不消耗限一次（606 严格复查纪律）。
    // 与结算 / 专属 AI / 置灰共用 DemonCastleMavicaSkills.milkPair 单一真相源；
    // 模块缺失时不置灰，避免 VM 夹具误拦（同 consumablesOf 口径）。
    if (card.alwenQueenMilk && window.DemonCastleMavicaSkills?.milkPair
      && !window.DemonCastleMavicaSkills.milkPair(actor)) return true;
    // 623【花妖秘药】：没有可复活死者时整张牌置灰（309 嘲讽同款）；629 归零死者不可复活。
    // 664：改走 canReviveWithElixir 单一真相源；此前手搓判据在 maxHp 被写回时会空转。
    if (card.flowerElixir && !sameSideUnits(battle, actor).some(unit => unit.uid !== actor?.uid
      && window.DemonCastleMavicaSkills?.canReviveWithElixir?.(unit))) return true;
    if (card.arsenal && !sameSideUnits(battle, actor).some(unit => unit.uid !== actor.uid && unit.hp > 0)) return true;
    if (card.bertisTakeFood && !(battle.allies || []).some(unit => unit.ref === "bertis" && unit.hp > 0 && (unit.food || 0) > 0)) return true;
    if (card.comboAttack && !canComboAttack(battle, actor, card)) return true;
    if (card.borrowSlash && !canBorrowSlash(battle, actor, card)) return true;
    if ((card.discardTarget || card.stealCard) && !handTarget()) return true;
    if (card.catherineSteal && !canCatherineSteal(battle, actor, card)) return true;
    if (card.artinaSniper && !canArtinaSniper(battle, actor, card)) return true;
    if (card.statusKey && !opposingUnits(battle, actor)
      .some(unit => unit.hp > 0
        && !window.BattleStatusCards?.has?.(unit, card.statusKey))) return true;
    // 单体恢复牌：同阵营没有任何受伤角色时没有合法目标，
    // 置灰避免「选了牌却点谁都没反应、牌还被消耗」。
    if (window.BattleHealTargetRules?.isSingleHealCard?.(card)
      && !sameSideUnits(battle, actor)
        .some(unit => window.BattleHealTargetRules.needsHeal(unit))) return true;
    // 主动恢复技能：全队满血（且无绿帽收益）时没有合法目标，置灰避免
    // 「选了技能、弃了牌、点了谁都没反应，本回合限一次还被吃掉」。
    if (window.BattleHealTargetRules?.isHealSkillCard?.(card)
      && !window.BattleHealTargetRules.healSkillHasAnyTarget(
        battle, actor, card)) return true;
    return card.magicBullet && !canMagicBullet(battle, actor, card);
  }

  function canPlay(actor, source, battle = window.state?.battle) {
    if (!actor || !source) return false;
    const card = effectiveCard(actor, source);
    if (card.type === "response" || card.type === "status") return false;
    if (actor.ref === "loki" && card.type === "tactic" && !card._skill) return false;
    if (window.CharacterSkillAccess?.canActor
      && !window.CharacterSkillAccess.canActor(battle, actor, card)) return false;
    if (activeRelicUnavailable(actor, card, battle) || window.BattleCardPlayabilityKasim?.blocked?.(actor, card, battle) || window.BattleCardPlayabilityGuy?.blocked?.(actor, card, battle)) return false;
    // 323 杰明三技能的玩家侧唯一入口都是技能栏按钮，各自在这里置灰：
    // 离子导弹蓄力未满 4、潜能爆发手中无【杀】或本回合已用过、卫星射线
    // 限定技已用过。敌方 AI 走 TenriJaminSkills.aiMove 自己结算，不经过这里。
    if (card.jaminMissile && (Number(actor.jaminCharge) || 0)
      < (window.TenriJaminSkills?.MAX_CHARGE ?? 4)) return false;
    if (card.jaminPotential && !(actor.hand || [])
      .some(item => !item._pendingDraw && deps.isKillCard(item))) return false;
    if (card.jaminSatellite && actor.usedSatellite) return false;
    const hasHand = hasVisibleHand(actor);
    if (blockedByUsage(actor, card, battle) || blockedByHand(actor, card, hasHand)) return false;
    if (blockedByBattle(actor, card, battle)) return false;
    if (card.lokarWindSlash && !window.LokarSkills?.canWindSlash?.({ battle }, actor)) return false;
    if (card.withererShift && !window.WithererSkills?.canShift?.(actor)) return false;
    if (card.withererTongueActive && (actor.intent || 0) > 0) return false;
    if (card.slime && (actor.intent || 0) <= 0) return false;
    if (actor.frozenSlash && deps.isKillCard(card) && !card?._skill) return false;
    const intentFree = hasNoIntentCost(actor, card) || window.AngelicaLukaSkills?.canPayIntentWithRage?.(actor, card)
      || window.DemonCastleGuySkills?.freeIntentPossible?.(actor, card, battle); // 642 霸龙斩：目标未知只放行置灰，免淫气按指定目标判
    return !(deps.isKillCard(card) && !card.virtual && !intentFree && (actor.intent || 0) <= 0);
  }

  return {
    sameSideUnits, opposingUnits, effectiveCard, needsSingleHand, needsHandChoice,
    canSelectHandCost, hasNoIntentCost, canComboAttack, canBorrowSlash,
    canMagicBullet, canPlay,
  };
};
