window.GameStoreCompact = (() => {
  const transientHallViews = new Set(["livingRoom", "training", "nursery", "furnace"]);
  const transientUiKeys = [
    "hallModal", "infoUnit", "infoTab", "artZoom",
    "deckFilter", "cardCodex", "selectedCodexCard", "skinFilterChar", "skinFlash",
    "relicEquipChar", "pendingRelicSlot", "selectedRelic", "relicCodex",
    "selectedCodexRelic", "succubusCodex", "codexFlashId", "confirmDialog",
    "butlerManual", "butlerTab",
    "inventoryCleanupTab",
    "bountyPopup", "sortieStarting", "testBattleStarting",
    "loadingBattleName", "loadingBattleProgress",
  ];
  function safeNumber(value) {
    const n = Number(value || 0);
    return Number.isFinite(n) ? n : 0;
  }
  function stripTransientUiState(data) {
    transientUiKeys.forEach(key => delete data[key]);
    if (transientHallViews.has(data.view) || data.view === "dungeonInventory") {
      data.view = data.explore ? "dungeon" : "hall";
    }
    if (data.battle) delete data.battle.speech;
    return data;
  }
  function stripTemporaryCards(data) {
    const cleanList = list => Array.isArray(list) ? list.filter(c => !c?.temporary).map(c => ({ ...c, _pendingDraw: c._pendingDraw && !c.temporary ? c._pendingDraw : undefined })).map(c => { if (c._pendingDraw === undefined) delete c._pendingDraw; return c; }) : list;
    const units = data.battle ? [...(data.battle.allies || []), ...(data.battle.enemies || [])] : [];
    const piles = [...new Set(units.map(u => u.pileStats).filter(Boolean))];
    piles.forEach(p => { p.deck = cleanList(p.deck); p.discard = cleanList(p.discard); p.consumed = cleanList(p.consumed); });
    units.forEach(u => { u.hand = cleanList(u.hand); u.deck = cleanList(u.deck); u.discard = cleanList(u.discard); u.consumed = cleanList(u.consumed); });
    return data;
  }
  // 固化阵营只对「本场战斗的牌」有意义：局外牌（主卡组 / 商店 / 副本奖励 / 赏金）
  // 跨战斗必须回到中立。否则下一场开局我方原生牌会带着上一场固化的敌方阵营，
  // 被 CardOwnership.destination 归还到敌方共享堆 —— 我方永久失去这张牌。
  function compactCard(card, keepOrigin = true) {
    const identity = window.GameStoreSaveSchema.cardIdentity(card);
    if (!keepOrigin && identity) delete identity.originSide;
    return identity;
  }
  function compactCards(list, keepOrigin = true) {
    return Array.isArray(list) ? list.map(c => compactCard(c, keepOrigin)) : list;
  }
  // 战斗瞬时牌引用统一收口：动画事件里的 card/cards、展示快照、挂起/恢复对象里的
  // card 只在当前动画或响应窗口内有效。跨存档保留会把 stolenFromUid / originSide /
  // _pendingDraw / ignoreResponse 等运行时标记固化，读档后产生「永久 / 失去」类 BUG。
  // 口径与 BattleSaveCheckpointValidation.stable 完全一致：稳定存档点这些键必须为空。
  // mimicLinks（洛基/新月模仿链接）是跨回合持久状态，只存 uid 对、不含牌对象，
  // 不能随瞬时牌引用一起清空，否则读档会丢技能状态。
  const transientArrayKeys = [
    "animQueue", "shownPlayed", "cardResumeQueue", "counterTriggerQueue",
    "kaiichiShareQueue", "reactionQueue", "pendingTargetUids",
  ];
  const transientStateKeys = [
    "selectedCardIndex", "selectedCostCardIndex", "selectedSkillCard",
    "selectedBagIndexes", "pendingTargetUid", "comboPartnerUid", "discardPick",
    "noaCharmDiscard", "handReveal", "chelseaPhantomHand", "chelseaPhantomChoice",
    // 693【命运邪眼】改判挂起：落盘必须清掉，否则读档拿到 status 牌副本，
    // pick 的 unit.hand.includes(p.status) 会失效并 cancel，本次判定整段丢失。
    "fateEyePrompt", "mannyArmoryPicker", "guyAxePicker", "wendyTutorPicker",
    "ailengDrillPicker", "catherineStealPicker", "cadicisResponsibility",
    "mieryulaBloodthirstPicker", "romanRagePicker", "cadicisResponsibilityResume",
    "manualDodge", "manualDodgeResume", "manualCounter", "counterTrigger",
    "recklessPrompt", "risaEyePrompt", "landmineRpsPrompt", "thunderHammer",
    "greenGatlingResume", "crazySlaughterResume", "ghoulSwarmResume", "hundredEyesResume", "demonInvasionResume",
    "groupHealResume", "comboAttackResume", "krowRepeatResume",
    "dimensionTransfer", "newMoonShare", "gerdaComfort", "millerShare",
    "kaiichiShare", "kaiichiShareScheduled", "awaitingExtractUid",
    "awaitingMimicUid", "awaitingSpeedAssaultUid", "awaitingQueenDecreeUid",
    "queenDecree", "queenDecreeSkipUid", "queenDecreeExtraUid",
    "queenDecreePrompted", "prepareUnitUid",
    // 450 血墙准备阶段挂起三键：挂起中落盘 / 读档后必须清空，否则
    // awaitingBloodWallUid 会让 UI 误显示按钮、bloodWallPromptedUid 会
    // 让 shouldPrompt 永久返回 false（后续回合再也不弹血墙）。
    "awaitingBloodWallUid", "bloodWallPromptedUid", "bloodWallActivatedUid",
    "awaitingFusedGirlSwoopUid", "fusedGirlSwoopPromptedUid", "fusedGirlSwoopActivatedUid",
    // 451 开场台词队列：BattleLineIntro.start 消费后会 delete；若开场链被
    // 异常中断，落盘时也不能把战斗单位引用带进存档。
    "introLineQueue",
    "endPhaseUnitUid", "pendingVictory", "pendingDefeat", "victoryScreen",
    "lastClash", "karunaBubble", "karunaBubblePending", "opheliaGuard",
    // 【红缨连鬼斩】挂起的虚拟杀链：只在该回合内有效，跨存档补跑会凭空打出一串杀。
    "chiyoChain",
    // 【终极刀魔】挂起的虚拟杀链：同连鬼斩口径，只在该回合内有效。
    "noaUltimateChain",
    // 695【命运邪眼】改判挂起期的瞬态标记：闭包引用与改判牌不得落盘，
    // 与 fateEyePrompt 一起清掉（693 挂起态纪律）。
    "_fateEyeForced", "_fateEyePassAll",
    "_fateEyePendingResumes", "_fateEyeReplacementUids", // 696 挂起期排队补跑的判定链
    // 698 连续判定链挂起时的循环状态（函数/牌对象引用，绝不落盘）。
    "_chiyoJudgeCtx", "_shadowDanceCtx",
    // 709 状态牌判定挂起时暂停的回合开始链续跑闭包（函数引用，绝不落盘）。
    "_fateEyePhaseResume", "_fateEyePrepareResume", "_fateEyeTurnResume", "_fateEyeAttackResumes", "_fateEyeCardFinalizes", // 714 判定挂起期攻击/收尾闭包
    "_fateEyeEnemyPlayResume", "_fateEyeEnemyPlayCapture", "_chelseaPhantomAdvanceToken", "_fateEyeEndPhaseResume", "_fateEyeAdvanceResume", "_fateEyeJudgeDeferred", "_fateEyeJudgeDeferToken", "_fateEyeNextJudge", // 717~720 闭包 + 726 判定阶段回合推进/动画延迟窗口（绝不落盘）
  ];
  function stripBattleTransientCards(battle) {
    if (!battle || typeof battle !== "object") return battle;
    // 695：改判挂起态落盘时整键清掉，必须同步释放 b.locked，否则读档后
    // 界面被锁死、判定链也不会补跑（693 同类纪律的收口）。
    // 708：神影手多选/逐敌选牌挂起态同样在瞬态清单里，落盘清键后也须解锁；
    // 否则读档拿到「挂起键已清、b.locked 仍 true」的灰屏，cleanupPrompts 的
    // hadChelseaDraw 又因键已被清掉求值 false，无法兜底（真实落盘复现）。
    const eyePrompt = battle.fateEyePrompt, hadChelseaPrompt = !!battle.chelseaPhantomHand || !!battle.chelseaPhantomChoice;
    const hadJudgeDefer = !!battle._fateEyeJudgeDeferred;  // 726：判定动画延迟窗口内落盘也须解锁（695 同口径）
    transientArrayKeys.forEach(key => {
      if (Array.isArray(battle[key])) battle[key] = [];
    });
    transientStateKeys.forEach(key => {
      const value = battle[key];
      if (Array.isArray(value)) battle[key] = [];
      else if (value != null && value !== false) delete battle[key];
    });
    battle.animQueue = [];
    battle.shownPlayed = [];
    if (eyePrompt || hadChelseaPrompt) battle.locked = false; if (hadJudgeDefer) battle.locked = false;  // 726 动画延迟窗口内落盘也解锁
    // 702：挂起态清掉时预览判定弹窗一并撤掉，避免读档后残留「待确认」弹窗。
    if (eyePrompt && battle.judgement?.fateEyePending) battle.judgement = null;
    return battle;
  }
  function compactCharacter(c) {
    if (!c || typeof c !== "object") return c;
    // 强化按属性分别计数：四项都要落盘，缺一项读档都会少加成。
    // normalize 同时兼容旧档 enhanceLevel（按四项各 n 次还原），避免旧存档回退。
    const enhance = window.CharacterEnhance?.normalize?.(c)
      || { maxHp: safeNumber(c?.enhanceLevel), attack: safeNumber(c?.enhanceLevel),
           magic: safeNumber(c?.enhanceLevel), speed: safeNumber(c?.enhanceLevel) };
    return { id:c.id, locked:!!c.locked, level:safeNumber(c.level), exp:safeNumber(c.exp), hp:safeNumber(c.hp), enhance };
  }
  // 681 归属收口：compactCard 只留 name/suit/originSide，stolenFromUid 是运行时
  // uid、压缩存档必然剥除；而 CardOwnership.fix 原本只在 BattleCards.put（首次入堆
  // 结算）时固化 originSide。偷取/转交后还在手牌里、从未入堆的敌方来源牌一旦落盘，
  // 读档就变成无归属牌，打出时回落 holder 阵营 —— 敌方牌永久变成我方资源。
  // 压缩前统一固化一次，与 put 同源且幂等，覆盖怪盗神影手、异次元搬运等全库移牌链。
  function fixBattleOwnership(data) {
    const b = data?.battle;
    if (!b || !window.CardOwnership?.fix) return;
    const units = [...(b.allies || []), ...(b.enemies || [])];
    // checkpoint 落盘路径会 detachPiles，把两侧共享堆收进 battle.checkpointPiles；
    // 与压缩路径共用同一函数，覆盖后读档即使原主 uid 不在场也能按阵营归还。
    const piles = [...new Set([
      ...units.map(u => u.pileStats),
      b.checkpointPiles?.ally, b.checkpointPiles?.enemy,
    ].filter(Boolean))];
    const lists = [
      ...units.flatMap(u => [u.hand, u.deck, u.discard, u.consumed]),
      ...piles.flatMap(pile => [pile.deck, pile.discard, pile.consumed]),
      b.played,
    ];
    lists.forEach(list => (Array.isArray(list) ? list : []).forEach(card => {
      if (card) window.CardOwnership.fix(b, card);
    }));
  }
  function compactSaveData(data) {
    fixBattleOwnership(data);
    stripTransientUiState(data);
    data.chars = (data.chars || []).map(compactCharacter);
    data.deck = compactCards(data.deck, false);
    data.shopCards = (data.shopCards || []).map(slot => slot?.card
      ? { card:compactCard(slot.card, false), sold:slot.sold === true } : slot);
    const compactReward = item => {
      const r = item?.reward || item;
      if (r?.card) r.card = compactCard(r.card, false);
      if (r?.cards) r.cards = compactCards(r.cards, false);
      return item;
    };
    data.bounties = (data.bounties || []).map(compactReward);
    data.pendingBountyRewards = (data.pendingBountyRewards || []).map(compactReward);
    if (data.explore?.earned) data.explore.earned.cards = compactCards(data.explore.earned.cards, false);
    if (data.explore?.lastReward) data.explore.lastReward.cards = compactCards(data.explore.lastReward.cards, false);
    if (data.explore?.rewardPopup) data.explore.rewardPopup.cards = compactCards(data.explore.rewardPopup.cards, false);
    compactReward(data._localPendingRun);
    compactReward(data.pendingRun);
    Object.values(data._localRunState?.rewards || {}).forEach(compactReward);
    const units = data.battle ? [...(data.battle.allies || []), ...(data.battle.enemies || [])] : [];
    const piles = [...new Set(units.map(u => u.pileStats).filter(Boolean))];
    piles.forEach(p => { p.deck = compactCards(p.deck); p.discard = compactCards(p.discard); p.consumed = compactCards(p.consumed); });
    units.forEach(u => { u.hand = compactCards(u.hand); u.deck = compactCards(u.deck); u.discard = compactCards(u.discard); u.consumed = compactCards(u.consumed); });
    if (data.battle) {
      stripBattleTransientCards(data.battle);
      data.battle.played = compactCards(data.battle.played);
    }
    return data;
  }
  return {
    stripTemporaryCards, stripTransientUiState, stripBattleTransientCards,
    fixBattleOwnership, compactSaveData,
  };
})();
