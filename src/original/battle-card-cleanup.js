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
    if (card._tempSpeedNoResponse) delete card.speedNoResponse;
    if (card._tempIgnoreBlock) delete card.ignoreBlock;
    if (card._tempHoly) delete card.holy;
    if (card._tempFire) delete card.fire;
    if (card._tempSweep) delete card.sweep;
    restoreWithererCard(card);
    ["_tempBiteKillBase", "_tempQueenTailBase", "_queenTailConverted", "_beastOriginal", "_withererOriginal", "withererBerserkUse", "withererBerserkKill", "_berserkGrowthApplied", "_beastSuppressionApplied", "_cerberusTripleApplied", "_tempIgnoreResponse", "_tempSpeedNoResponse", "_tempIgnoreBlock", "_tempHoly", "_tempFire", "_tempSweep", "_mannyFlamerFxShown", "twoDodgesRequired", "monaPiercingSweep", "krowFemaleTarget", "sharkTorpedo", "_torpedoSplash", "lockSuitApplied", "lockSuitResponse", "_minotaurPreventUids", "shockHandCannonDouble", "chargeMultiplier", "mannyDouble", "gatlingRepeats", "_drillExtraHit", "_opheliaGuardDone", "magicMissileVirtual", "_lukaChecked", "_armoredRamFlipped", "_skipUseKillTriggers", "_skipPlayedSlashFlag", "skipAfterCardPlayed", "skipMvpCardCount", "_soulBladeRepeated", "_soulBladeRepeat", "_soulBladeStatKey", "_whiteLolitaTargetUids", "_nanaliApolloTargetUids", "_bondiRoarApplied", "_feintTriggered", "_bondiClaimed", "bondiRevenge", "_bondiDoubleLogged", "_shadowAxeLogged", "_obsidianLogged", "_revengeKillLogged", "_bakarCommanderTriggered", "_bakarFireFistTriggered", "bakarTalentSkip", "forceAutoResponse", "edisChain", "_edisPrePlayHand", "_edisHit", "_edisResolving", "_edisRepeating", "_gerdaRunPaid", "_queenTailSpoken", "_chiyoExtra", "_chiyoChainDone", "_chiyoChainVirtual", "_noaUltimateVirtual", "_guyAncientMemoryLayers", "_guyMemoryConsumed", "_guyUnpaidSlash",
    // 研究所两个被动的结算标记：牌是共享牌堆里的原对象，不随结算清掉就会在
    // 洗牌重抽后跟着牌回到别的角色手上，造成「非技能持有者也照样翻倍」。
    // 【夏娃重刃】342：撕裂伤口战报 / 千影杀计数 / 斯安威斯坦台词 / 螳螂刀日志
    // 四个去重标记同理。牌库打空重洗（BattlePileStats.reshuffle 复用原对象）后，
    // 同一张杀牌第二次使用若还带着旧标记，千影杀会漏计一段伤害（2→1）、
    // 战报与台词整段不写。clearPlayFlags 是每次出牌收尾的统一时机，
    // 在这里清既保证「同一次出牌多段结算只写一条」，又保证跨回合重新计数。
    "_tenriAssaultBonus", "_tenriRailgun", "_evaCounted", "_evaTearLogged",
    // 594 严格复查：艾恩【拉米亚暴虐】/【魔天剑制】把本次出牌去重标记写在牌上，
    // 漏登这里会随洗牌重抽回到手里，第二张杀命中 onSlashResolve 直接 return，
    // 额外结算整段失效。与 400「写在牌上的 _ 标记必登记」纪律同口径。
    "_einRepeatApplied", "_tyrantApplied",
    "_evaNoResponseLogged", "_evaMantisLogged", "_chainTimes"].forEach(key => delete card[key]);
  // 348【被合体的食尸鬼少女们】两个同族残留：
  //  · 群尸齐攻的 _ghoulSwarmDone 只是「本次出牌防递归」标记，不清会让同一张实体杀
  //    洗回手牌后第二次使用整段不发动（虚拟杀 0 张）。
  //  · 尸女鬼淫手把 pleasure / damageTypes / noIntentCost 写在牌上，不清会让卸下
  //    饰品后或别的角色拿到这张牌时仍打出快乐属性、白嫖免淫气。
  if (card._ghoulRelicSnapshot) {
    const snap = card._ghoulRelicSnapshot;
    if (snap.pleasure === undefined) delete card.pleasure;
    else card.pleasure = snap.pleasure;
    if (snap.damageTypes === undefined) delete card.damageTypes;
    else card.damageTypes = snap.damageTypes;
    if (snap.noIntentCost === undefined) delete card.noIntentCost;
    else card.noIntentCost = snap.noIntentCost;
    delete card._ghoulRelicSnapshot;
  }
  delete card._ghoulSwarmDone;
  delete card._ghoulSwarmVirtual;
  // 400【罗曼·饮欲而战】：指定目标时写在牌上的一次性标记，出牌收尾必须清，
  // 否则牌洗回牌库后被别的角色使用仍会翻倍且不可响应。
  // _romanFlowDoubled 是「攻击流程已负责翻倍」的本次使用标记，同口径清理，
  // 否则洗牌重抽后直伤链补判定会误以为仍由攻击流程负责而漏翻倍。
  delete card._romanBloodDrink;
  delete card._romanFlowDoubled;
  // 400 复查四：【战斗之勇】的 battleCourageDone 是「本次出牌去重」标记，
  // 此前全库没有任何清理点。牌是共享牌堆里的原对象，洗牌重抽 / 重放后
  // 带着旧标记 → queueBattleCourage 直接 return，这张牌对持有者永久不再摸牌。
  // 与上面所有一次性标记同口径，在每次出牌收尾清掉。
  delete card.battleCourageDone;
  }
  return { clearPlayFlags };
})();
