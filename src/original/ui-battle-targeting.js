window.GameUIBattleTargeting = (() => {
  const actorSide = battle => BattleSystem.active(battle)?.side || "ally";
  const hasVisibleHand = unit => (unit?.hand || []).some(card => !card._pendingDraw);
  const hasMagicBulletCard = unit => window.CardUtils.magicBulletCards(unit).length > 0;

  function targetAllowed(unitData, battle, actor, card) {
    // 无目标牌（疯狂射击、物资补给、机枪扫杀…共 42 处 targetless）不进入任何
    // 选目标分支：它们要么自动覆盖全体，要么只需再挑一张手牌。
    // 缺了这层短路，疯狂射击会落到末尾兜底 `side === "enemy"`，
    // 把敌方全员标成可选，误导玩家以为要手动点敌人。
    if (card?.targetless) return false;
    const handChoice = card?.bloodPact || card?.elranaBag
      || card?.elranaHeal || card?.idolKiss || card?.mariaHonorBlessing;
    const partnerCard = card?.comboAttack || card?.borrowSlash;
    const handInteraction = card?.discardTarget || card?.stealCard;
    const allyTarget = card?.ailengCharge || card?.kaiichiMilk
      ? unitData.side === actorSide(battle) && unitData.gender === "female"
      // 女王榨取只认我方男性：此前与其余 allyTarget 牌共用「同阵营即可」，
      // 女性队友、普雷希自己甚至敌方都会被标成可选，点了静默无反应
      // （与【狙击目标】空手牌目标同一类）。性别在此与【榨取精华】同口径。
        // 女王榨取只认我方男性：此前与其余 allyTarget 牌共用「同阵营即可」，
      // 女性队友、普雷希自己甚至敌方都会被标成可选，点了静默无反应
      // （与【狙击目标】空手牌目标同一类）。性别在此与【榨取精华】同口径。
      : card?.preshiDrain ? unitData.side === actorSide(battle)
        && unitData.gender === "male" && unitData.uid !== battle.activeUid
      : card?.allyTarget ? unitData.side === actorSide(battle) : false;
    const comboPartnerReady = !partnerCard
      || battle.allies.some(unit => unit.uid !== battle.activeUid && unit.hp > 0
        && (!card?.borrowSlash || hasVisibleHand(unit)));
    const comboTarget = card?.comboAttack
      ? battle.comboPartnerUid ? unitData.side === "enemy"
        : unitData.side === actorSide(battle) && unitData.uid !== battle.activeUid
      : null;
    const borrowTarget = card?.borrowSlash
      ? battle.comboPartnerUid ? unitData.side === "enemy"
        : unitData.side === "ally" && unitData.uid !== battle.activeUid
          && hasVisibleHand(unitData)
      : null;
    const share = battle.newMoonShare;
    const gerdaComfort = battle.gerdaComfort;
    const kaiichiShare = battle.kaiichiShare;
    const millerShare = battle.millerShare;
    const ailengDrill = battle.ailengDrillPicker;
    const catherineSteal = battle.catherineStealPicker;
    const tutorReady = !!battle.wendyTutorPicker?.cardName;
    const bloodthirstReady = !!battle.mieryulaBloodthirstPicker?.cardName;
    const millerOwner = millerShare
      && battle.allies.find(unit => unit.uid === millerShare.unitUid);
    const millerReady = !!millerShare?.cards?.length
      && millerShare.cards.every(selected => millerOwner?.hand.includes(selected));
    let allowed;
    if (kaiichiShare) allowed = (kaiichiShare.indexes || []).length > 0
      && unitData.side === "ally" && unitData.uid !== kaiichiShare.unitUid;
    else if (gerdaComfort) allowed = unitData.side === "ally"
      && unitData.uid !== gerdaComfort.unitUid;
    else if (millerShare) allowed = millerReady
      && unitData.side === "ally" && unitData.uid !== millerShare.unitUid;
    // 战斗演练：交牌类不再弹窗，改为直接点击队友交出，故队友须标成可选。
    else if (ailengDrill) allowed = unitData.side === "ally" && unitData.hp > 0
      && unitData.uid !== ailengDrill.actorUid;
    // 解答迷惑选定牌名后同样改为点击角色交出（点自己＝加入自己手牌）。
    else if (tutorReady) allowed = unitData.side === "ally" && unitData.hp > 0;
    // 窃取：已点过敌方角色后，接收者改为直接点击我方其他角色（弹窗已删除）。
    else if (catherineSteal) allowed = unitData.side === "ally" && unitData.hp > 0
      && unitData.uid !== catherineSteal.actorUid;
    // 渴血杀戮：选定牌名后点击敌方角色打出虚拟牌，故敌方须标成可选。
    else if (bloodthirstReady) allowed = unitData.side !== actorSide(battle)
      && unitData.hp > 0;
    else if (share) allowed = (share.indexes || []).length === share.count
      && unitData.side === "ally" && unitData.uid !== share.unitUid;
    else if (card?.mimicVoice) allowed = unitData.uid !== battle.activeUid;
    else if (card?.speedAssault) allowed = unitData.side === "enemy";
    else if (card?.demonPoker) allowed = unitData.side === "enemy";
    // 686【触手陷阱】：红牌当【束缚陷阱】，目标是有手牌空间、未持眩晕的敌方角色。
    else if (card?.emilTentacleTrap) allowed = unitData.side === "enemy"
      && unitData.hp > 0 && !window.BattleStatusCards?.has?.(unitData, "stun");
    else if (card?.idolKiss || card?.bertisWhip) {
      allowed = unitData.side === actorSide(battle) && unitData.uid !== battle.activeUid;
    } else if (card?.elranaHeal) allowed = unitData.side === actorSide(battle);
    else if (handChoice) allowed = unitData.uid === battle.activeUid;
    else if (card?.extract) allowed = unitData.side === "ally" && unitData.gender === "male";
    // 680 异次元搬运：目标是「我方其他一名角色」，自己 / 阵亡队友都不标可选，
    // 与逻辑层 chooseTarget 的守卫同源，避免「点得到但点了没反应」。
    else if (allyTarget) allowed = card?.dargalisCarry
      ? unitData.uid !== battle.activeUid && unitData.hp > 0
      : !card?.excludeSelf || unitData.uid !== battle.activeUid;
    else if (card?.comboAttack) allowed = comboTarget;
    else if (card?.borrowSlash) allowed = borrowTarget;
    else if (handInteraction) allowed = unitData.hp > 0
      && unitData.uid !== battle.activeUid && hasVisibleHand(unitData);
    else if (card?.statusKey) allowed = unitData.side !== actorSide(battle)
      && unitData.hp > 0
      && !window.BattleStatusCards?.has?.(unitData, card.statusKey);
    else if (card?.magicBullet) allowed = unitData.side === "enemy"
      && hasMagicBulletCard(unitData);
    // 狙击目标要「展示其一张手牌」，无牌目标点了只能静默失败（此前可点但无反应），
    // 故在选目标阶段就排除空手牌的敌方角色，与窃取(stealCard)同一口径。
    else if (card?.artinaSniper || card?.ruinsSnipe) allowed = unitData.side === "enemy"
      && unitData.hp > 0 && hasVisibleHand(unitData);
    // 【窃取】指定敌方角色时同样要求其持有手牌：无牌目标点了会静默失败
    // （handleSpecialCard 在 visible(victim).length 为 0 时直接 return false），
    // 与狙击目标、窃取(stealCard)同一口径。
    else if (card?.catherineSteal) allowed = unitData.side === "enemy"
      && unitData.hp > 0 && hasVisibleHand(unitData);
    else allowed = comboPartnerReady && unitData.side === "enemy";
    // 女王榨取收口：allyTarget 分支只覆盖同阵营，敌方单位会落到末尾兜底
    // （side === "enemy"）而仍被标成可选，故在此统一按「我方男性且非自己」收口。
    // 680 异次元搬运：目标只有「我方其他存活角色」。 allyTarget 分支对敌方为
    // false 后仍会落到末尾兜底把敌方标成可选，与女王榨取同族，这里统一收口。
    if (card?.dargalisCarry) allowed = unitData.side === actorSide(battle)
      && unitData.uid !== battle.activeUid && unitData.hp > 0;
    // 女王榨取收口：allyTarget 分支只覆盖同阵营，敌方单位会落到末尾兜底
    // （side === "enemy"）而仍被标成可选，故在此统一按「我方男性且非自己」收口。
    if (card?.preshiDrain) allowed = unitData.side === actorSide(battle)
      && unitData.gender === "male" && unitData.uid !== battle.activeUid;
    // 渴血杀戮同为「我方男性」目标：此前与其余 allyTarget 牌共用「同阵营即可」，
    // 女性队友会被标成可选，点了在 handleSpecialCard 里静默 return（无反应），
    // 与女王榨取、狙击目标同一类，故按同一口径收口。
    if (card?.mieryulaBloodthirst) allowed = unitData.side === actorSide(battle)
      && unitData.gender === "male" && unitData.uid !== battle.activeUid;
    // 隐身中的希尔德不可被实体单体【杀】指定：与逻辑层 chooseTarget 同一判定源，
    // 否则会出现「点得到但点了没反应」。虚拟杀不受此限。
    if (allowed && window.RuinsEnemySkills?.blocksKillTarget?.(unitData, card)) allowed = false;
    // 单体恢复牌（愈魔瓶 / 伤口处理）：满血角色被指定只会「恢复0点」白费一张牌，
    // 与逻辑层 chooseTarget 同一判定源，选目标阶段就不标成可选。
    // 末尾兜底 `side === "enemy"` 还会把敌方标成可选（allyTarget 变量对敌方为
    // false 时落到这里），逻辑层第 59 行本就拒绝，故一并按同阵营收口。
    if (allowed && window.BattleHealTargetRules?.isSingleHealCard?.(card)
      && (unitData.side !== actorSide(battle)
        || !window.BattleHealTargetRules.needsHeal(unitData))) allowed = false;
    // 主动恢复技能（回春之手 / 偶像之吻）与单体恢复牌同一判定源：满血目标
    // 点了只会白弃一张手牌并消耗本回合限一次，选目标阶段就不标成可选。
    if (allowed && window.BattleHealTargetRules?.isHealSkillCard?.(card)
      && !window.BattleHealTargetRules.healSkillValue(
        battle, actor, card, unitData)) allowed = false;
    // 渴血杀戮：选定牌名后没有选中手牌也没有技能牌（selectedSkillCard 已在
    // 出牌结算里清空），若不放行这里，敌方单位不会被标成 selectable-target，
    // 虽然没有高亮也能点，但玩家看不出该点谁——与窃取/狙击同一类问题。
    return (kaiichiShare || gerdaComfort || millerShare || share || ailengDrill
      || tutorReady || catherineSteal || bloodthirstReady
      || battle.selectedCardIndex != null || battle.selectedSkillCard) && allowed;
  }

  function prepareTargetReady(unitData, battle) {
    const extractReady = battle.phase === 1 && battle.awaitingExtractUid
      && unitData.side === "ally" && unitData.gender === "male";
    const mimicReady = battle.phase === 1 && battle.awaitingMimicUid
      && unitData.uid !== battle.awaitingMimicUid;
    const speedReady = [1, 6].includes(battle.phase) && battle.awaitingSpeedAssaultUid
      && unitData.side === "enemy";
    const swoopReady = battle.phase === 1 && battle.awaitingFusedGirlSwoopUid
      && unitData.side === "enemy" && unitData.hp > 0;
    const transferReady = battle.dimensionTransfer?.costIndex != null
      && window.MannySkills?.dimensionTransferVisible?.(battle) !== false
      && unitData.side === "enemy"
      && unitData.uid !== battle.dimensionTransfer?.actorUid;
    const opheliaGuardReady = battle.opheliaGuard
      && window.GuestCharacterSkills?.guardVisible?.(battle) !== false
      && unitData.side === "ally" && unitData.ref !== "ophelia";
    // 【兽女王之命】：准备阶段指定我方一名「其他存活」角色。
    // 708【怪盗神影手】：多选阶段有手牌的敌方单位可点（已选的可再点取消）。
    const chelseaPhantomReady = !!battle.chelseaPhantomHand
      && battle.chelseaPhantomHand.stage === "select"
      && battle.selectedCardIndex == null && !battle.selectedSkillCard
      && unitData.side === "enemy" && unitData.hp > 0 && hasVisibleHand(unitData);
    const queenDecreeReady = battle.phase === 1 && battle.awaitingQueenDecreeUid
      && unitData.side === "ally" && unitData.hp > 0
      && unitData.uid !== battle.awaitingQueenDecreeUid;
    return !!(extractReady || mimicReady || speedReady || swoopReady || transferReady
      || opheliaGuardReady || queenDecreeReady || chelseaPhantomReady);
  }

  return { prepareTargetReady, targetAllowed };
})();
