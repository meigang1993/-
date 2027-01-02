window.CardUtils = (() => {
  const cardTypes = Object.freeze(["slash", "response", "tactic", "consume", "obstacle"]);
  let entityIndex = null;
  const runtimeKeys = new Set(["_pendingDraw", "_countAsPlayed", "_playedFromHand", "_playedFlightDone", "_playedTargetUid", "_playedDamageSkipped", "_slashTextShown", "_attackAnimQueued", "_attackAnimDamagePending", "_extraSlashResolution", "_extraSlashTextQueued", "_targetUids", "_costCard", "_tempBiteKillBase", "_tempIgnoreResponse", "_tempIgnoreBlock", "_tempHoly", "_tempFire", "_tempSweep", "_edisSwordExtra", "_whiteLolitaTargetUids", "lastHpLoss", "totalHpLoss", "headshotDone", "headshotQueued", "headshotMultiplier", "chargeMultiplier", "gatlingRepeats", "targetUids", "nextTargetIndex", "mannyDouble", "greenGatlingQueue", "lockSuitApplied", "lockSuitResponse", "shockHandCannonDouble", "withererSpeedResponse", "withererBerserkUse", "withererBerserkKill", "bakarTalentSkip", "skipMvpCardCount", "_lukaChecked", "battleCourageDone", "_chainTimes"]);
  function clean(card, extra = {}) {
    const out = {};
    Object.keys(card || {}).forEach(k => { if (!runtimeKeys.has(k) && !k.startsWith("_")) out[k] = card[k]; });
    delete out.suitsText; delete out.source; delete out.suits;
    return { ...out, ...extra };
  }
  function index() {
    if (entityIndex) return entityIndex;
    entityIndex = new Map();
    [window.GameDataCards?.cardCodex, window.GameDataCards?.baseDeck, window.GameDataCards?.eliteCards].forEach(list => (list || []).forEach(c => { if (c?.name && !entityIndex.has(c.name)) entityIndex.set(c.name, clean(c)); }));
    return entityIndex;
  }
  function entity(name) {
    const card = index().get(name);
    if (!card) console.warn(`未找到实体牌模板：${name}`);
    return card || { name };
  }
  function cloneEntity(name, extra = {}) { return clean(entity(name), { name, ...extra }); }
  function fromEntity(name, extra = {}) { return cloneEntity(name, { virtual: true, ...extra }); }
  function convertAs(name, costCard, extra = {}) { return cloneEntity(name, { suit: costCard?.suit, convertedFrom: costCard?.name, ...(window.CardOwnership?.inheritOwnership?.(costCard) || {}), ...extra }); } // 634 续轮：产物归属继承由 CardOwnership.inheritOwnership 单一真相源提供。
  // 转换牌离开手牌区后还原为原牌。
  // 只有「获得即转换、长期留在手牌」的转化需要它：冰心双刺剑在原牌上就地改写，
  // 原牌字段被清空，若离手时不还原，弃牌堆里留下的就是转换产物（【刺杀】），
  // 洗牌堆重洗后牌库会凭空累积刺杀，原牌永久消失。
  // 打出时才转换的牌（魅魔钢叉/刺客胶衣/鬼王扑克/疯狂射击/终焉鬼影斩）不适用：
  // 它们把原牌直接送进弃牌堆、另建产物对象打出，原牌本就以原身份入堆。
  // 快照存于 _revertSnapshot（下划线字段，clean 会剥除，故不参与牌面显示与结算）。
  function revertConverted(card) {
    const snapshot = card?._revertSnapshot;
    if (!snapshot || !card) return card;
    Object.keys(card).forEach(key => { delete card[key]; });
    Object.assign(card, snapshot);
    return card;
  }
  // 入堆专用：返回还原后的副本，原对象保持转换态。
  // 打出牌在 put 入弃牌堆之后，动画阶段才由 battle-effect-handlers 把 card
  // 引用 unshift 进 b.played 出牌区；若就地还原，玩家会看到"打出【刺杀】、
  // 出牌区却显示【杀】"。入堆用副本即可两头正确：弃牌堆存原牌，出牌区显示刺杀。
  function revertConvertedCopy(card) {
    const snapshot = card?._revertSnapshot;
    if (!snapshot || !card) return card;
    return { ...snapshot };
  }
  const isKillCard = card => card?.type === "slash" || /杀(?:（[^）]*）)?$/.test(card?.name || "");
  const isRandomTargetCard = card => !!card?.randomTarget;  // 749：随机杀独立目标域，单体/全体专属技能由此整族避开
  const isGroupTargetCard = card => !isRandomTargetCard(card) && !!(card?.sweep || card?.allTargets || card?.aoeLineShown);
  const isSingleTargetCard = card => !!card && !card.targetless && !isRandomTargetCard(card) && !isGroupTargetCard(card);
  const targetScope = card => isRandomTargetCard(card) ? "random" : isGroupTargetCard(card) ? "group" : isSingleTargetCard(card) ? "single" : "none";
  const isGroupKillCard = card => isKillCard(card) && isGroupTargetCard(card);
  const isSingleKill = card => isKillCard(card) && isSingleTargetCard(card);
  const isPhysicalSingleKill = (actor, card) => isSingleKill(card)
    && card?.attackType !== "magic" && !card?.magicDamage
    && card?.scale !== "magic" && !card?.magicBullet
    && !card?.magicDuel && !card?.demonInvasion
    && !actor?.extractMagicAttack;
  const isEntityKillCard = card => isKillCard(card) && !card.virtual;
  const isEntitySingleKill = card => isEntityKillCard(card) && isSingleTargetCard(card);
  // 基础杀：仅【杀（普攻）】本身，不含火杀/雷杀/魔杀/毒杀等衍生单体杀。
  // 供「只有【杀（普攻）】才触发」的机制复用（兽人【火力压制】）。
  const isPlainSlash = card => !!card && card?.name === "杀（普攻）"
    && !card?.virtual && !card?._pendingDraw;
  // 实体牌：非技能伤害、非技能生成、非虚拟牌。
  // 判定集中在此，供所有「只有实体牌才触发」的机制复用（凋零者【外神之眼】/
  // 【魅魔吸精术】、普雷希【女王威压】伤害翻倍），此前凋零者侧各写一份，容易漂移。
  // 只要带 virtual 就不是实体牌：CardUtils.fromEntity 生成的虚拟牌即便额外挂了
  // _entitySourceCard（如芙萝娅【神速之袭】的虚拟【刺杀】），也仍是虚拟牌。
  // 转换杀走 convertAs：带 convertedFrom、不带 virtual，天然算实体牌。
  // 燃烧/毒/感电/勒脖/锁魂镰刀/机尾机枪等技能伤害传的是 type:"skill" 的伤害载荷，
  // 既不带 _skill 也不带 virtual，必须按 type 排除，否则会被误判成实体牌。
  // "skill" 不在卡牌类型（slash/response/tactic/consume/obstacle）之内，可安全排除。
  // 饰品主动技把「实体手牌」转换而成的牌额外标了 _entityConversion，此处视为实体牌。
  // 452：【克罗研究记录】的 _repeat 额外结算带 _skill 只为标记「生成牌」以避开
  // 再次触发额外结算，实质仍是一次真实战术牌使用（与 isCounterableTactic 的
  // 三例外注释逐字一致）。此前 isEntityCard 只豁免 _entityConversion，导致这
  // 一类实体战术牌伤害被【尸鬼术血刺】【电磁反制装置】【心血之咒】等按
  // isEntityOrVirtualCard 判定的受击类技能整段漏判。
  const isEntityCard = card => !!card && card?.type !== "skill"
    && !card.generatedBySkill && !card.virtual
    && (!card._skill || !!card._entityConversion || !!card._repeat);
  // 实体牌或虚拟牌：受击类技能只认这两类伤害来源（希特威【心血之咒】）。
  // 燃烧/毒/感电/勒脖/锁魂镰刀等技能伤害传的是 type:"skill" 的伤害载荷，
  // 既不是实体牌也不是虚拟牌，一律不触发。判定集中在此，避免各处各写一份漂移。
  const isEntityOrVirtualCard = card =>
    !!card && (!!card.virtual || isEntityCard(card));
  const isSingleKillCard = card => isSingleKill(card) && !card._pendingDraw;
  // _skill 豁免只针对「技能牌本身」：技能牌是技能的载体，不是玩家打出的战术牌，
  // 不该被【看破】抵消。三个例外都是「本质是真正的战术牌」：
  //   virtual       —— 技能生成的虚拟战术牌（军令状的虚拟【魔王军入侵】等）
  //   convertedFrom —— 由实体牌转换而来（鬼王扑克转换出的【魔弹特攻】等）
  //   _repeat       —— 【克罗研究记录】的额外结算。它带 _skill 只为标记为「生成牌」
  //                    以避开再次触发额外结算，实质仍是一次真实的战术牌使用，
  //                    必须照常可被【看破】/【后空翻】抵消，否则持有该饰品时对
  //                    响应牌近乎免疫 —— 抵消第一次后额外结算必定生效。
  const isCounterableTactic = card => !!(card?.type === "tactic" && !card.ignoreResponse && (!card._skill || card.virtual || card.convertedFrom || card._repeat));
  // 【锁魂镰刀】触发源判据（单一真相源）：实体单体【杀】（含 convertAs 转换杀）触发；
  // 技能生成的虚拟【杀】不触发。唯一例外是【追魂之刃】重放的杀——它**不是额外结算**，
  // 而是原实体【杀】的再次使用（内部带 virtual 只为跳过手牌移动、并避免触发
  // 「额外结算」类技能如伊迪斯电锯剑 / 终极刀魔 / 三头齐攻），造成伤害时按
  // 实体单体【杀】口径触发锁魂镰刀。判据集中在此，避免各调用点漂移。
  const isSoulScytheTriggerCard = card =>
    isEntitySingleKill(card)
    || (!!card?._soulBladeRepeat && isSingleKillCard(card));
  // 出牌文案口径：只有技能才是「发动」，战术牌与实体牌一律「使用」。
  // （响应 AOE/决斗打出的牌才记「打出」，由响应链显式标注，不在此处判定。）
  // 此前战术牌被误归入「发动」，且出牌区/战报两处各写一份导致口径分叉，
  // 现统一由本函数提供唯一判据。
  const isSkillPlay = card => !!(card?._skill || card?.type === "skill");
  const playVerb = card => (isSkillPlay(card) ? "发动了" : "使用了");
  // 328【判定结果口径】单一真相源：有些「技能效果判定」的两种结果都会生效，
  // 没有成功/失败之分——【鬼牌狂欢】红色进大鬼牌模式、黑色进小鬼牌模式，
  // 黑色不是失败；【鬼王扑克】随机转化出的两张战术牌也都是正常使用。
  // 这类判定弹窗只展示技能名与判定牌，不再显示「成功/失败」徽标、不播成败音效。
  // 事件可自带 neutral 显式标注；按技能名兜底，覆盖所有产生点（含未来新增），
  // 也让用户点名的「鬼王扑克」链路即使出现判定事件也不会误标成败。
  const NEUTRAL_JUDGEMENTS = new Set(["鬼牌狂欢", "鬼王扑克"]);
  const isNeutralJudgement = evt => !!evt?.neutral || NEUTRAL_JUDGEMENTS.has(evt?.skill);
  // 【大乱杀】slashAndDodge：允许「1 张单体【杀】」或「1 张【闪】」，
  // 由 BattleDodgeDeflect.autoDodge 强制凑齐两种不同类型才算抵消。
  const canRespondTo = (required, card) => required && required.slashAndDodge
    ? !card?._pendingDraw && (isSingleKillCard(card)
      || (card?.type === "response" && card.name === "闪"))
    : required === "slash" ? isSingleKillCard(card) : !card?._pendingDraw && ((card?.type === "response" && card.name === "闪" || (required?.singleKill !== false && card?.deflect) || card?.withererSpeedResponse) && (!required?.blackDodgeOnly || card.suit === "♠" || card.suit === "♣"));
  const standardSuits = new Set(["♥", "♦", "♠", "♣"]);
  const canMagicBulletDisplay = card => !!card && !card._pendingDraw
    && standardSuits.has(card.suit)
    && !window.BattleStatusCards?.isStatus?.(card);
  const magicBulletCards = unit => (unit?.hand || []).filter(canMagicBulletDisplay);
  function copyPlayable(card, extra = {}) { return card?.name && index().has(card.name) ? cloneEntity(card.name, { suit: card.suit, ...extra }) : clean(card, extra); }
  function generatedSource(card) {
    if (!card) return "";
    if (typeof card.generatedBySkill === "string") return card.generatedBySkill;
    if (card.wendyTutorGenerated) return "解答迷惑";
    if (card.withererPeekSlash) return "杀欲窥视";
    if (card.copiedByEdis) return "拷贝魔眼";
    return "";
  }
  function battleView(state, actor, card) {
    const shifted = window.WithererSkills?.displayCard?.(actor, card) || card;
    return window.UnderwaterTrainSkills?.displayBiteCard?.(state, actor, shifted) || shifted;
  }
  // 459/460/667 原牌攻击类型：模板优先，_entitySourceCard 的 scale 兜底；speed（【风杀】）与 magic/attack 同键，剥字段虚拟牌不再误判 attack。
  const originalStatKey = card => {
    const s = (index().get(card?.name) || index().get(card?._entitySourceCard?.name)
      || card?._entitySourceCard || card)?.scale;
    return s === "magic" || s === "attack" || s === "speed" ? s : null;
  };
  const virtualStatKey = card => originalStatKey(card) || (card.type === "slash" || isKillCard(card) ? "attack" : "magic");
  function damageStatKey(actor, card) {
    const slash = isKillCard(card);
    if (card?._soulBladeStatKey) return card._soulBladeStatKey;
    const convertedMagic = actor?.extractMagicAttack && (slash || card?.reckless || card?.duel)
      || actor?.ref === "ophelia" && !card?._skipUseKillTriggers
        && (card?._queenTailConverted || isPhysicalSingleKill(actor, card))
      || actor?.ref === "besta" && slash && ["♠", "♣"].includes(card?.suit);
    if (convertedMagic) return "magic";
    // 饰品主动技把「实体手牌」转换而成的牌走 convertAs：带 convertedFrom、不带 virtual，
    // 本质是实体牌（应按牌面结算），却仍保留 _skill 标记以兼容既有流程。
    // 若在此落到 _skill → null，攻击力/魔力加成会整段归零：魅魔钢叉的【魅杀】、
    // 刺客胶衣的【刺杀】基础值为 0，最终打出 0 伤害。
    // 不能靠删掉 _skill 实现：_skill 同时被神数计数、冻结杀、恐怖巨锤响应、
    // 出牌日志措辞等多处依赖，删除会连带改变这些行为。
    // 此处按牌面 scale 取键，分支与末尾默认分支同一口径，避免误改鬼王扑克等
    // 无 scale 的战术牌（默认走 magic）。
    if (card?._relicSkill && card?.convertedFrom && !card?.virtual) {
      return card?.scale === "magic" ? "magic"
        : card?.scale === "attack" || slash ? "attack" : "magic";
    }
    if (card?.scale === "speed") return "speed";
    if (card?.virtual) return virtualStatKey(card);
    // 【克罗研究记录】_repeat 复制牌按原牌牌面取键，避免 _skill 落到 null 清零加成；
    // hybridAttack 复合牌已在 attackAmount 最前按攻+魔结算，不依赖本返回值。
    if (card?._skill && !card?._repeat) return null;
    return card?.scale === "speed" ? "speed" : card?.scale === "magic" ? "magic" : card?.scale === "attack" || slash ? "attack" : "magic";
  }
  return {
    cardTypes, cloneEntity, fromEntity, convertAs, copyPlayable, clean, revertConverted, revertConvertedCopy,
    isKillCard, isEntityKillCard, isEntityCard, isEntityOrVirtualCard, isGroupTargetCard, isSingleTargetCard, isRandomTargetCard,
    targetScope, isGroupKillCard, isSingleKill, isPhysicalSingleKill,
    isEntitySingleKill, isPlainSlash, isSoulScytheTriggerCard,
    isSingleKillCard, isCounterableTactic, canRespondTo, generatedSource,
    isSkillPlay, playVerb, isNeutralJudgement, NEUTRAL_JUDGEMENTS,
    canMagicBulletDisplay, magicBulletCards, battleView, originalStatKey, damageStatKey,
  };
})();
