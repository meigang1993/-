window.BattleTurnState = (() => {
  function cleanupPrompts(b) {
    if (!b) return;
    // 地雷猜拳弹窗是唯一靠自身 skip/confirm 解锁的弹窗：
    // 若它开着时被回合流转强制清空，locked 会残留 → .battle-locked 让全界面变灰且点击失效（卡死）。
    // 这里兜底解锁，避免弹窗消失但战斗仍锁死。
    const hadLandminePrompt = !!b.landmineRpsPrompt;
    const hadStealPicker = !!b.catherineStealPicker;
    const hadBloodthirstPicker = !!b.mieryulaBloodthirstPicker;
    // 400 复查：血之狂暴挂起面板同样要随回合流转清空，否则读档或异常残留会
    // 让 playPhaseStart 的 `if (b.romanRagePicker) return` 永久吞掉后续弹窗。
    const hadRomanRage = !!b.romanRagePicker;
    // 450 血墙准备阶段挂起：回合流转强制清空三键，避免读档 / 异常残留。
    const hadBloodWall = !!b.awaitingBloodWallUid;
    const hadFusedGirlSwoop = !!b.awaitingFusedGirlSwoopUid;
    // 687 摸牌阶段选择 / 选敌挂起：回合流转强制清空，locked 必须兜底解锁。
    const hadChelseaDraw = !!b.chelseaPhantomChoice || !!b.chelseaPhantomHand;
    // 700【命运邪眼】手牌区选牌挂起：回合流转强清时也要释放 b.locked，
    // 否则弹窗（提示条）消失但界面仍灰，与 693 落盘清理同口径。
    const hadFateEye = !!b.fateEyePrompt;
    b.selectedCardIndex = null; b.selectedCostCardIndex = null; b.selectedSkillCard = null; b.selectedBagIndexes = null; b.pendingTargetUid = null; b.pendingTargetUids = null; b.comboPartnerUid = null;
    b.mannyArmoryPicker = null; b.wendyTutorPicker = null; b.ailengDrillPicker = null; b.cadicisResponsibility = null; b.cadicisResponsibilityResume = null; b.millerSlot = null; b.guyAxePicker = null;
    // 【窃取】接收者选择已改为点击我方角色（弹窗删除），picker 必须随回合流转清空：
    // 否则残留的 picker 会在下一回合劫持玩家对我方角色的点击（误触发转移），
    // 且 battle.locked 也会残留导致界面变灰。与其它 picker 同一口径。
    b.catherineStealPicker = null;
    // 【渴血杀戮】同理：选牌名/点敌方阶段会锁界面，picker 必须随回合流转清空，
    // 否则残留的 picker 会在下一回合劫持玩家对敌方角色的点击，locked 也会残留。
    b.mieryulaBloodthirstPicker = null;
    b.romanRagePicker = null;
    b.awaitingBloodWallUid = null; b.bloodWallPromptedUid = null;
    b.bloodWallActivatedUid = null;
    b.awaitingFusedGirlSwoopUid = null; b.fusedGirlSwoopPromptedUid = null;
    b.fusedGirlSwoopActivatedUid = null;
    // 595：艾恩链本次出牌断续锚点随回合流转兜底清理（主清理在 spendIntent）。
    delete b.einPlayFlags;
    b.manualDodge = null; b.manualDodgeResume = null; b.manualCounter = null; b.counterTrigger = null; b.counterTriggerQueue = null; delete b._counterTriggerResolving; b.recklessPrompt = null; b.risaEyePrompt = null; b.landmineRpsPrompt = null; b.thunderHammer = null; b.greenGatlingResume = null; b.crazySlaughterResume = null; b.ghoulSwarmResume = null; b.hundredEyesResume = null; b.krowRepeatResume = null; b.demonInvasionResume = null; b.bakarInvasionCapture = null; b.comboAttackResume = null; b.opheliaGuard = null; b.opheliaGuardUid = null; b.opheliaGuardRedirectUid = null; b.opheliaGuardRepeats = 0; b.dimensionTransfer = null; delete b.targetLineHold; b.newMoonShare = null; b.gerdaComfort = null; b.millerShare = null; b.kaiichiShare = null; b.kaiichiShareQueue = null; b.kaiichiShareScheduled = false; b.reactionQueue = null; delete b._reactionFlushing; delete b._reactionNested; b.discardPick = null; b.noaCharmDiscard = null; b.chelseaPhantomHand = null; b.chelseaPhantomChoice = null;
    delete b._chelseaDrawPhaseToken; delete b._chelseaPhantomAdvanceToken; b.fateEyePrompt = null; delete b._fateEyePhaseResume; delete b._fateEyePrepareResume; delete b._fateEyeTurnResume; delete b._fateEyeAdvanceResume; delete b._fateEyeJudgeDeferred; delete b._fateEyeJudgeDeferToken; delete b._fateEyeNextJudge; delete b._fateEyeAttackResumes; delete b._fateEyeCardFinalizes; delete b._fateEyeEnemyPlayResume; delete b._fateEyeEnemyPlayCapture; delete b._fateEyeEndPhaseResume; if (b.judgement?.fateEyeSettled) b.judgement = null; delete b.endPhaseStep; delete b.endPhaseUnitUid; delete b.prepareUnitUid; delete b.prepareStep; delete b.enemyPrepareUnitUid; delete b.enemyPrepareStep; delete b.enemyPrepareHandled;
    if ((hadLandminePrompt || hadStealPicker || hadBloodthirstPicker || hadRomanRage || hadBloodWall || hadFusedGirlSwoop || hadChelseaDraw || hadFateEye) && !b.pendingVictory && !b.pendingDefeat
      && !b.victoryScreen && !b.defeat) b.locked = false;
  }
  function resetBeginTurn(unit, b, intent) {
    // 400：血之狂暴的本回合淫气上限加成在回合开始也清一次，
    // 防时停/阵亡跳过结束阶段时残留到下一回合（391 同款口径）。
    if (unit?.ref === "roman") unit.intentMaxBonus = 0;
    // 400 复查：intent 由调用方按「清理前」的上限算好（battle-turn-start.js 的
    // intentMax(unit) 在 resetBeginTurn 之前求值）。结束阶段被时停 / 复活链跳过时，
    // 上回合 +8 加成会让 intent=9 而清理后的新上限只有 1 → 显示 9/1、白送 8 点淫气。
    // 清完加成后按基础上限重新钳制，任何跳过结束阶段的路径都不残留超额淫气。
    if (unit?.ref === "roman") {
      intent = Math.min(intent, Math.min(99, Math.max(1, unit.stats?.bloodlust || 1)));
    }
    unit.intent = intent; unit.charge = 0; unit.tempMagic = 0; unit.tempAttack = 0; unit.skipDrawPhase = false; unit.drawLockedThisTurn = false; unit.usedExtract = false; unit.usedFusedGirlSwoop = false; unit.extractMagicAttack = false; unit.usedBloodPact = false; unit.usedSpeedAssault = false; unit.usedSpeedAssaultPrepare = false; unit.usedSpeedAssaultEnd = false; unit.usedCrazyShooting = false; unit.usedKrowRecord = false; unit.usedMannyArmory = false; unit.usedBarrett = false; unit.usedMillerSlot = false; unit.usedBertisWhip = false; unit.usedWendyTutor = false; unit.usedElranaHeal = false; unit.usedAceContribution = false; unit.usedFlashbang = false; unit.usedPreshiDrain = false; unit.usedQueenMilk = false; unit.wendyTutorResetDone = false; unit.wendyDiscardSuits = {}; unit.usedNewMoon = false; unit.usedMimic = false; unit.usedIdolKiss = false; unit.usedBerserkWill = false; unit.usedCrimsonRampage = false; unit.usedArtinaSniper = false; unit.usedMariaHonorBlessing = false; unit.usedControlEye = false; unit.usedDemonPoker = false; unit.usedDragonSlash = false; unit.usedGreenGatling = false; unit.usedAilengBet = false; unit.usedAilengCharge = false; unit.usedBestaEndSlash = false; unit.usedCatherineSteal = false; unit.usedDroneExtract = false; unit.usedMagicMissile = false; unit.usedSuccubusFork = false; unit.usedAssassinLatex = false; unit.usedArsenal = false; unit.usedWithererPeek = false; unit.usedWithererShift = false; unit.usedWithererTongue = false; unit.pursueFreeThisTurn = false; unit.withererMode = null; unit.withererModeMajority = null; unit.magicMissileStopped = false; unit.ailengDamageHits = 0; unit.monaPiercingUsed = false; unit.monaPiercingReady = false; unit.entitySlashThisTurn = 0; unit.samuraiArmorUsed = false; unit.kellyCardsUsed = 0; // 391【魔王千影杀】：本回合用杀数与其它 ...ThisTurn 计数同口径，回合开始无条件清零。结束阶段可能被时停整段跳过 / 单位阵亡提前 return / 弹窗挂起后丢失，只在 endTurn 清零会残留到下一轮，导致「没使用杀也发动」。额外回合也走这里，清零符合 390「额外回合用杀不计入下一轮」。
    // 677 三角色本回合态随回合开始清零；dargalisBackpackBonus 是整场成长，不清。
    unit.virtualDragonChainName = null; unit.virtualDragonChainTurn = null;
    b.chelseaPhantomSlashUids = [];  // 689 神影手免淫气名单随回合开始清零
    b.newMoonFreeSlash = [];  // 746 新月之歌交出的杀牌免淫气名单随回合开始清零
    unit.virtualDragonSlashDamage = 0; unit.raptorPrincessActive = false;
    unit.chelseaPhantomActive = false; unit.usedEmilTentacleTrap = false;
    unit.usedDargalisCarry = false;  // 687 出牌阶段限一次，随回合开始清零。
    unit.usedIvandiDuel = false;  // 458 ⚔️【文武决斗】：限一次标记随回合开始清零（造成伤害重置后仍能再发动）
    // 489 BUG-1：488 两张主动技能卡的限一次标记与剑心展示颜色必须随回合开始清零。
    // 此前漏登三处，usedSwordHeart / usedInjection 整场战斗只清一次（变成「整场限一次」），
    // swordHeartColor 残留更让「本回合」同色不可响应变成「本场」永久生效。
    unit.usedSwordHeart = false; unit.usedInjection = false; unit.swordHeartColor = null;
    // 591 魔后艾恩：限一次标记与【魔后刺剑】本回合淫气上限加成随回合开始清零。
    unit.usedMagicEye = false; unit.usedQueenRapier = false;
    // 606 贝丝妲：限一次 / 限 X 次 / 冰哈酒本回合态与诅咒到期同批清零。
    unit.usedMotherMilk = false; unit.shadowRaidUses = 0; unit.shadowRaidLimit = 0;
    unit.iceHaNoIntent = false;
    // 623【阿娜温女王母乳】：出牌阶段限一次标记随回合开始清零（489 同款）。
    // 620 漏登本表，发动一次后整场战斗都置灰、AI 也不再返回，等同整场限一次。
    unit.usedAlwenQueenMilk = false;
    // 633 凯西姆两张主动技能卡：限一次标记随回合开始清零（489/623 同款）。
    unit.usedWaterPrison = false; unit.usedSeaGodFork = false;
    // 642 盖伊两张主动饰品：限一次标记随回合开始清零（489/623/633 同款）。
    unit.usedDragonEyeAxe = false; unit.usedDragonQueenMilk = false;
    window.DemonCastleBestaSkills?.expireCurse?.(unit, b);
    if (unit?.ref !== "roman") unit.intentMaxBonus = 0;
    unit.evaSlashThisTurn = 0; if (unit.shockHandCannonReady) unit.shockHandCannonExpiresThisTurn = true;
    unit.newMoonActive = false; unit.newMoonSuits = []; unit.mimicUid = null; unit.mimicName = null; unit.mannyBarrettSuit = null; unit.playedSlashThisTurn = false; unit.recklessPromptDone = false; unit.angelicaSlashCount = 0; unit.angelicaMightBonus = 0; unit.angelicaMightTurn = null; unit.usedUltimateBlade = false; unit.noaSlashCount = 0; unit.noaSlashTurn = null; delete unit.noaUltimateBladePending; delete unit.noaUltimateBladeTurn;
    unit.statuses = (unit.statuses || []).filter(s => s !== "暴走" && s !== "极速");
    (unit.hand || []).forEach(c => { delete c.withererSpeedResponse; if (c.mikeDragonSlash) { delete c.noIntentCost; delete c.mikeDragonSlash; } else if (!c.lukaWolfFang && !c.virtual && !c.temporary) delete c.noIntentCost; });
    b.awaitingExtractUid = null; b.extractPrompted = false; b.mimicLinks = (b.mimicLinks || []).filter(x => x.ownerUid !== unit.uid); b.lastClash = null; b.lastHitUid = null; b.lastArmorBreakUid = null; b.played = []; b.shownPlayed = [];
    b.selectedCardIndex = null; b.selectedCostCardIndex = null; b.selectedSkillCard = null; b.selectedBagIndexes = null; b.pendingTargetUid = null; b.pendingTargetUids = null; b.comboPartnerUid = null; b.discardPick = null; b.noaCharmDiscard = null;
    // 准备阶段幂等 token 随回合开始重置，避免上一回合（或上一场战斗）残留。
    delete b._startPhaseToken;
    // 【兽女王之命】一次性回合标记：新回合开始一律清残留，避免跨回合重复跳过。
    b.awaitingQueenDecreeUid = null;
    delete b.queenDecreeSkipUid;
    delete b.queenDecree;
    delete b.queenDecreePrompted;
  }
  function cleanupTurn(b, unit, counted, units) {
    // 【兽女王之命】收口兜底：时停 / 翻面 / 阵亡等绕过结束阶段的路径
    // 不留「待授予额外回合」或「跳过出牌」的跨回合残留。
    // 注意不能清 queenDecreeExtraUid：它刚由结束阶段登记，下一步就要被
    // nextRoundUnit 取走，清掉等于把额外回合吞掉。
    if (b) {
      delete b.queenDecree;
      delete b.queenDecreeSkipUid;
      delete b.queenDecreePrompted;
    }
    // 【兽女王之命】发动者回合结束后清掉 unit 上的一次性跳过标记：
    // 否则别的角色行动时若手牌面板切到格尔达，会挂出过期的
    // 「本回合跳过出牌阶段」标签（眩晕 / 麻痹 / 狂暴的标记不在此清）。
    if (unit?.skipPlayReason === "兽女王之命") {
      unit.skipPlayPhase = false;
      delete unit.skipPlayReason;
    }
    if (unit) { if (counted) unit.actionCount = (unit.actionCount || 0) + 1; if (unit.ai === "shark_captain_mordio" && unit.rageExpireTurn != null && (unit.actionCount || 0) >= unit.rageExpireTurn) { unit.intentMaxBonus = 0; unit.rageExpireTurn = null; } else if (unit.ai !== "shark_captain_mordio") unit.intentMaxBonus = unit.opheliaIntentBonus || 0; unit.intent = 0; unit.tempMagic = 0; unit.tempAttack = 0; unit.extractMagicAttack = false; unit.skipDrawPhase = false; unit.drawLockedThisTurn = false; delete unit.usedTakeFood; }
    // 730：677 三角色「本回合」态在【回合结束】就清，不再拖到该角色下个回合开始。
    // 此前只在 resetBeginTurn（仅作用于新的行动单位）清零：虚龙剑回合结束后，
    // 其它角色的回合里 S 身上仍留着 virtualDragonChainName（虚龙连斩免淫气）
    // 与 raptorPrincessActive（迅猛龙姬不可响应）。实测：装备【螺旋桨】的虚龙剑
    // 在别人回合受击摸牌「视为使用虚拟杀」时，noResponse 把这张杀置成
    // ignoreResponse，目标连【闪】都打不出 —— 上回合的迅猛龙姬越回合生效。
    // cleanupTurn 是时停 / 翻面 / 阵亡 / 结束阶段正常收口共用的唯一收口点，
    // 挂起（endPhase.run 返回 false）不会走到这里，回合内的效果照常保留。
    if (unit?.ref === "virtual_dragon_sword" || unit?.id === "virtual_dragon_sword") {
      unit.virtualDragonChainName = null; unit.virtualDragonChainTurn = null;
      unit.virtualDragonSlashDamage = 0; unit.raptorPrincessActive = false;
      delete unit.raptorPrincessRound; delete unit.raptorPrincessTurn;
    }
    // 687【异次元搬运】出牌阶段限一次标记同批清：额外回合是新的出牌阶段，
    // 与 resetBeginTurn 的回合开始清零同口径，不留跨回合残留。
    if (unit?.ref === "dargalis" || unit?.id === "dargalis") unit.usedDargalisCarry = false;
    window.BattleCardAnimationEvents?.queueTurnTrailExit?.(b, units);
    b.thinkingUid = null; b.millerSlot = null; b.played = []; b.shownPlayed = []; delete b.endPhaseStep; delete b.endPhaseUnitUid; delete b._fateEyeAdvanceResume; delete b._fateEyeJudgeDeferred; delete b._fateEyeNextJudge; b.mimicLinks = (b.mimicLinks || []).filter(x => units.some(u => u.uid === x.ownerUid && u.hp > 0)); b.turn += 1; b.combo = 0;
  }
  return { cleanupPrompts, resetBeginTurn, cleanupTurn };
})();
