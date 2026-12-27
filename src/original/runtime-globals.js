(function installRuntimeGlobals() {
  if (typeof window === "undefined" || typeof globalThis === "undefined" || globalThis === window) return;

  const names = [
    "AbeMikeSkills", "AngelicaLukaSkills", "AppHallBindings", "AppRenderOverlays", "AppRenderPages", "BattleAI", "BattleAIConfig",
    "BattleAIHelpers", "BattleAISkillEvaluation", "BattleAISkillHelpers", "BattleAISkillMoves", "BattleAISkillPlanner", "BattleAISlashPlanner", "BattleAITactics", "BakarCoreSkills", "BakarFireSkills", "BattleCards", "BattleCharacterCardStorage", "BattleCounterattackRules", "BattleCardCounterInteractions", "BattleCardHandInteractions", "BattleCardInteractions", "BattleCardPlayability", "BattleCardSpecials", "BattleCardTactics", "BattleCombat",
    "BattleCombatAttack", "BattleCombatAttackFlow", "BattleCombatAttackValues", "BattleCombatCardEffects", "BattleCombatResponses", "BattleCombatTargeting", "BattleCombatVisuals", "BattleDamage", "BattleDamageHit", "BattleDamageLifecycle", "BattleDamageResolution", "BattleDamageResponses", "BattleDodgeCards", "BattleDodgeResponse", "BattleDodgeResume",
    "BattleDamageTriggers", "BattleDamageUtils", "BattleDrawPacker", "BattleDrawTransaction", "BattleReactionQueue", "BattleReactionQueueStore", "BattleReactionQueueRun", "BattleCardResume", "BattleCardResumeFlow", "BattleCardResumeHooks", "BattleCardResumeState", "BattleDiscardFlow", "BattleDiscardOverflow", "BattleEndPhase",
    "BattleEffectAnimation", "BattleEffectCards", "BattleEffectCardPlays", "BattleEffectCardTransfers", "BattleEffectCardTransfersExit", "BattleEffectDrain", "BattleEffectDrainRecovery", "BattleEffectEventRunner", "BattleEffectGeometry", "BattleEffectHandlers", "BattleEffectPlay", "BattleEffectPlayedCardFlight", "BattleSkillIcon", "BattleSkillIconFlight", "BattleEffectTargetLine", "BattleTargetLine", "BattleEffects", "BattleEffectUtils",
    "BattleActionHandBindings", "BattleActionPromptBindings", "BattleActionSpecialBindings", "BattleActionTargetBindings", "BattleTargetLinePicker", "CardDuelSlash", "BattleBumpFX", "BattleCaptionController", "BattleEnemyTurn", "BattleFloatFX", "BattleFloatNumbers", "BattleFX", "BattleHitFXFallback", "BattleLineData", "BattleLineIntro", "BattleLines", "BattleLog", "BattleManualActions", "BattleManualContinuation", "BattleManualFlow", "BattleManualHitResume",
    "BattleActionGuard", "BattleAutoEnemy", "BattleOutcomes", "BattlePileStats", "BattlePreparePrompts", "BattlePrepareSequence", "BattleResolutionActions", "BattleResponseUI", "BattleSession", "BattleSetup",
    "BattleSpeechController", "BattleStatus", "BattleStatusCards", "BattleSystem", "BattleThunderHammerResponse", "BattleTurnCompletion", "BattleTurnFlow", "BattleTurnInput", "BattleTurnPreparation", "BattleTurnStart", "BattleTurnState", "BattleVictory", "BertisGerlotSkills", "CharacterSkinFX",
    "BountyLedger", "BountyRender", "BountyRewards", "BountySystem", "BountyTaskGenerator", "BountyTaskRepair", "CardUtils", "DungeonEnemyGroups", "DungeonEvents",
    "DungeonMap", "DungeonNodeRewards", "DungeonRender", "DungeonRewardCore", "DungeonRewardPayload", "DungeonRewards", "DungeonRunRewards", "DungeonSettlementActions", "DungeonSystem", "EdisSkills",
    "CarlosSkills", "ElranaAceNanaliSkills", "EnemyCombatHooks", "EnemyDamageHooks", "EnemyKillHooks", "EnemySkills", "EnemyStatusEffects", "EnemyTacticalSkills", "ExtraUnlockEvents", "FloraCarlosSkills", "FloraSkills", "FloraSpeedAssault", "GameAssets",
    "TenriJaminCore", "TenriJaminCombat", "TenriJaminChargeIcon", "TenriJaminSkills", "GameDataTenriJaminContent",
    "TenriPakikiCore", "TenriPakikiCards", "TenriPakikiCombat", "TenriPakikiAIResponse", "TenriPakikiSkills", "GameDataTenriPakikiContent",
    "BattleCombatPakikiHooks",
    "AppActionGuard", "GameBGM", "BGMLoopMetadata", "BGMWebAudio", "GameBattleStyles", "GameConfirm", "GameData", "GameDataCards", "GameDataCharacters", "GameDataCharactersCore", "GameRandom", "GameSkinData",
    "GameDataBakarEnemy", "GameDataCharactersExtra", "GameDataFutureCharacters", "GameDataFutureDungeons", "GameDataFutureEnemies", "GameDataFutureOrcEnemies", "GameDataTenriInstitute", "GameDataTenriInstituteEnemies", "TenriInstituteUnlockEvents",
    "GameDataDemonCastleEnemies", "DemonCastleSkills",
    "GameDataDemonCastleElite", "GameDataDemonCastleEliteGroup", "DemonCastlePreshiLock", "DemonCastleEliteSkills", "GameDataDemonCastleCards", "DemonCastleCardEffects", "GameDataDemonCastleRelics",
    "GameDataDemonCastleBoss", "GameDataDemonCastleBossGroup", "GameDataDemonCastleBossCards", "GameDataDemonCastleBossRelics", "DemonCastleBossSkills", "DemonCastleBossAI", "DemonCastleBossCardEffects",
    "GameDataDemonCastleBesta", "GameDataDemonCastleBestaGroup", "GameDataDemonCastleBestaCards", "GameDataDemonCastleBestaRelics", "DemonCastleBestaSkills", "DemonCastleBestaAI",
    "TenriInstituteCommon", "TenriInstituteSkills", "TenriAssaultSkills", "TenriGuardSkills",
    "TenriRailgunSkills", "TenriGhoulRevival", "TenriGhoulLeaderDeath", "TenriInstituteAI",
    "GameDataFutureRelics", "GameDataRelics", "GameDataWorld", "GameEconomy", "GameStore", "GameStoreCompact", "GameStoreIO", "GameStoreIOMutations", "GameStoreIORecovery", "GameStoreIOSelection", "GameStorePauseQueue", "GameStoreSaveLimits", "GameStoreSaveSchema", "GameStoreSaveValidation",
    "GameStoreMigrations", "GameStoreStateFactory", "GameUI", "GameUIBattleScene", "GameUIBattleTargeting", "GameUIBattleUnits", "GameUIHand", "GameUIHandState", "GameUIHandView", "GameUIInfo", "GameUIInfoMarks", "GameUILivingRoom",
    "GuestCharacterSkills", "GuestOpheliaGuard", "HallUnlockEvents", "LocalCore", "LocalCoreUtils", "LokarSkills",
    "MachineFactorySkills", "MannyBarrettJudge", "MannyGunSkinActions", "MannySkills", "MillerSkills", "NanaliSealed", "NonokaLokiSkills", "OrcDungeonSkills", "OrcUnlockEvents", "RelicBindings", "RelicSystem", "RelicUI", "RelicUIBindings", "RelicUICodexInteractions", "RelicUIPicker",
    "ReceiptLedger", "SakuraRisaCombatSkills", "SakuraRisaEye", "SakuraRisaLifecycleSkills", "SakuraRisaSkills", "SaveSlots", "SaveSlotsActions", "SaveSlotsBindings", "SaveSlotsView", "ServerCore", "ServerCoreApply", "SettlementRecovery", "ShopSystem", "SkinSystem",
    "ButlerManual", "ButlerManualFeats", "ButlerManualProgress", "CharacterProgression", "HoshinoKaiichiShare", "HoshinoKaiichiShareQueue", "HoshinoKaiichiShareResolution", "LocalCoreBountyOps", "PreshiSkills", "StoreCharacterMigrations", "StoreMigrationNormalizers", "StoreRepairs", "StoreRunMigrations", "StoreUnlockMigrations", "GameStoreMainCopyInspection", "GameStoreMainLoad", "GameStoreMainRecovery", "GameStoreMainSave", "GameStoreMainSaveQueue", "GameStoreMainSaveScheduler", "GameStoreMainSaveSupport", "GameStoreMainSaveWriter", "GameStoreMainSnapshot", "GameStoreSlotsData", "SuccubusCodex", "UICommon", "UICommonArt", "UICommonCards", "UICommonRelics", "UICommonSkillModel", "UICommonSkillView", "UICommonSkills", "UnderwaterTrainAttackSkills", "UnderwaterTrainBiteSkills", "UnderwaterTrainCombatSkills", "UnderwaterTrainControlSkills",
    "UnderwaterTrainDamageSkills", "UnderwaterTrainPrepareSkills", "UnderwaterTrainSkills", "UnderwaterTrainTargetActions", "UnderwaterTrainTargetCounters", "UnderwaterTrainTargetSkills", "VillaCollectionUI", "VillaDefeatEvents", "VillaEventRenderer", "VillaEvents", "VillaFamilyEvents", "VillaStoryEvents", "VillaTeamUI", "VillaTestUI", "VillaUI", "WendyCadicisSkills", "bindBattleActionButtons",
    "bindDungeonActions", "completeAceUnlockEvent", "completeBestaNurseryUnlockEvent",
    "completeLittleElranaUnlockEvent", "completeOpheliaUnlockEvent", "completeOrcDungeonUnlockEvent", "completeUnderwaterTrainUnlockEvent",
    "completeNewGameIntroEvent", "completeFirstVictoryEvent", "triggerNewGameIntroEvent", "triggerFirstVictoryEvent",
    "preserveNextScroll", "releaseScrollLock", "render", "restoreScrollInstant", "startOpen", "state",
    "triggerAceUnlockEvent", "triggerOrcDungeonUnlockEvent", "triggerPostUnderwaterTrainClearEvents", "triggerUnderwaterTrainUnlockEvent",
    "triggerTenriInstituteUnlockEvent", "completeTenriInstituteUnlockEvent",
    "tryLittleElranaEncounter", "tryAbeKarunaEncounter", "WithererSkills",
    "RuinsWithererHundredEyes",
    "GameDataRoman", "RomanRage", "RomanSkills", "RomanUnlockEvents", "completeRomanNurseryUnlockEvent",
    "GameDataMuzan", "MuzanCommon", "MuzanBloodThorn", "MuzanBloodWall", "MuzanEvolution",
    "MuzanSkills", "MuzanPrepareHooks", "MuzanUnlockEvents", "completeMuzanGhoulUnlockEvent",
    "GameDataFusedGirl", "FusedGirlCore", "FusedGirlSkills", "FusedGirlPrepareHooks",
    "FusedGirlUnlock",
    "GameDataIvandi", "IvandiCommon", "IvandiDuel", "IvandiGrowth",
    "DemonCastleUnlockEvents",
    "IvandiSkills", "IvandiUnlockEvents", "completeIvandiUnlockEvent"
  ];

  names.forEach((name) => {
    if (Object.prototype.hasOwnProperty.call(globalThis, name)) return;
    Object.defineProperty(globalThis, name, {
      configurable: true,
      get() { return window[name]; },
      set(value) { window[name] = value; }
    });
  });
})();
