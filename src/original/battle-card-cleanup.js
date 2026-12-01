window.BattleCardCleanup = (() => {
  function restoreWithererCard(card) {
    if (!card?._withererOriginal) return;
    Object.entries(card._withererOriginal).forEach(([key, value]) => {
      if (value === undefined) delete card[key];
      else card[key] = value;
    });
  }
  function restoreFields(card, snapshot) {
    if (Array.isArray(snapshot)) {
      snapshot.forEach(({ key, present, value }) => {
        if (present) card[key] = value;
        else delete card[key];
      });
      return;
    }
    Object.entries(snapshot || {}).forEach(([key, value]) => {
      if (value === undefined) delete card[key];
      else card[key] = value;
    });
  }
  function clearPlayFlags(card) {
    if (!card) return;
    // headshotDone/headshotMultiplier 必须在这里清掉，否则牌洗回牌库后会被别的
    // 角色（或格洛特下一张杀）读到旧的 ×2。329 起爆头一击判定动画的 commit
    // 会在 resume 前重挂一次 multiplier、resume 后即清，保证「成功」真加倍又不残留。
    delete card._countAsPlayed; delete card._playedFromHand; delete card._playedFlightDone; delete card._playedTargetUid; delete card._playedDamageSkipped; delete card._slashTextShown; delete card._attackAnimQueued; delete card._attackAnimDamagePending; delete card._extraSlashResolution; delete card._extraSlashTextQueued; delete card._targetUids; delete card._costCard; delete card.headshotDone; delete card.headshotMultiplier;
    if (!card.lukaWolfFang) delete card.noIntentCost;
    if (card._beastOriginal) { card.name = card._beastOriginal.name; card.power = card._beastOriginal.power; card.text = card._beastOriginal.text; }
    if (card._tempBiteKillBase) restoreFields(card, card._tempBiteKillBase);
    if (card._tempQueenTailBase) restoreFields(card, card._tempQueenTailBase);
    if (card._tempIgnoreResponse) delete card.ignoreResponse;
    if (card._tempIgnoreBlock) delete card.ignoreBlock;
    if (card._tempHoly) delete card.holy;
    if (card._tempFire) delete card.fire;
    if (card._tempSweep) delete card.sweep;
    restoreWithererCard(card);
    ["_tempBiteKillBase", "_tempQueenTailBase", "_queenTailConverted", "_beastOriginal", "_withererOriginal", "withererBerserkUse", "withererBerserkKill", "_berserkGrowthApplied", "_beastSuppressionApplied", "_cerberusTripleApplied", "_tempIgnoreResponse", "_tempIgnoreBlock", "_tempHoly", "_tempFire", "_tempSweep", "_mannyFlamerFxShown", "twoDodgesRequired", "monaPiercingSweep", "krowFemaleTarget", "sharkTorpedo", "_torpedoSplash", "lockSuitApplied", "lockSuitResponse", "_minotaurPreventUids", "shockHandCannonDouble", "chargeMultiplier", "mannyDouble", "gatlingRepeats", "_drillExtraHit", "_opheliaGuardDone", "magicMissileVirtual", "_lukaChecked", "_armoredRamFlipped", "_skipUseKillTriggers", "_skipPlayedSlashFlag", "skipAfterCardPlayed", "skipMvpCardCount", "_soulBladeRepeated", "_soulBladeRepeat", "_soulBladeStatKey", "_whiteLolitaTargetUids", "_nanaliApolloTargetUids", "_bondiRoarApplied", "_feintTriggered", "_bondiClaimed", "bondiRevenge", "_bondiDoubleLogged", "_shadowAxeLogged", "_obsidianLogged", "_revengeKillLogged", "_bakarCommanderTriggered", "_bakarFireFistTriggered", "bakarTalentSkip", "forceAutoResponse", "edisChain", "_edisPrePlayHand", "_edisHit", "_edisResolving", "_edisRepeating", "_gerdaRunPaid", "_queenTailSpoken", "_chiyoExtra", "_chiyoChainDone", "_chiyoChainVirtual", "_noaUltimateVirtual",
    // 研究所两个被动的结算标记：牌是共享牌堆里的原对象，不随结算清掉就会在
    // 洗牌重抽后跟着牌回到别的角色手上，造成「非技能持有者也照样翻倍」。
    "_tenriAssaultBonus", "_tenriRailgun"].forEach(key => delete card[key]);
  }
  return { clearPlayFlags };
})();
