window.BattleCombatTargeting = (deps, hooks) => {
  const {
    sameSideUnits, opposingUnits, effectiveCard, needsSingleHand, needsHandChoice,
    canSelectHandCost, hasNoIntentCost, canPlay,
  } = window.BattleCardPlayability(deps);
  const targetOf = (b, actor, source, targetUid) => { const card = effectiveCard(actor, source), uid = Array.isArray(targetUid) ? targetUid[0] : targetUid; return card?.mimicVoice || card?.discardTarget || card?.stealCard ? b.allies.concat(b.enemies).find(u => u.uid === uid && u.uid !== actor?.uid && u.hp > 0) : card?.allyTarget ? sameSideUnits(b, actor).find(u => u.uid === uid && (!card.excludeSelf || u.uid !== actor?.uid)) : card?.targetless ? actor : opposingUnits(b, actor).find(u => u.uid === uid); };
  const onlySelfAlive = (b, actor) => sameSideUnits(b, actor).filter(u => u.hp > 0).length === 1;
  const comboPartner = (b, actor) => sameSideUnits(b, actor).find(u => u.uid === b?.comboPartnerUid && u.uid !== actor?.uid && u.hp > 0);
  const soulChainNeed = (b, actor) => Math.min(2, opposingUnits(b, actor).filter(u => u.hp > 0).length);
  const hasVisibleHand = unit => (unit?.hand || []).some(card => !card._pendingDraw);
  const hasMagicBulletCard = unit => window.CardUtils.magicBulletCards(unit).length > 0;
  const clearSelection = (b) => { b.selectedCardIndex = null; b.selectedCostCardIndex = null; b.selectedSkillCard = null; b.selectedBagIndexes = null; b.pendingTargetUid = null; b.pendingTargetUids = null; b.mantisExtraPickable = false; b.comboPartnerUid = null; b.supportCardIndex = null; };
  const skillCard = skill => skill?.card && { ...skill.card, _skill: true, _relicSkill: skill.source === "relic", skillName: skill.name };
  const canUseSkillNow = (b, actor, card) => {
    const prepareKey = card?.speedAssault ? "awaitingSpeedAssaultUid"
      : card?.extract ? "awaitingExtractUid"
        : card?.fusedGirlSwoop ? "awaitingFusedGirlSwoopUid"
          : card?.mimicVoice ? "awaitingMimicUid" : null;
    return prepareKey
      ? (b.phase === 1 || card?.speedAssault && b.phase === 6)
        && b[prepareKey] === actor?.uid
      : b.phase === 4;
  };
  // 【支援】使用牌并挂起分牌：走标准 useCard（离手 / 进弃牌堆 / 使用战报 /
  // 看破响应 / 计数全按战术牌口径），resolve 里由 _supportHandoff 拦掉即时交牌。
  function startSupportHandoff(state, cardIndex) {
    const b = state.battle, actor = deps.active(b), source = actor?.hand[cardIndex];
    if (b.locked || b.phase !== 4 || !actor || actor.side !== "ally"
      || !source?.supportChoice || !canPlay(actor, source, b)) return false;
    source._supportHandoff = true;
    let ok;
    try { ok = hooks.useCard(state, actor, actor, source); }
    finally { delete source._supportHandoff; }
    // 战术牌被【看破】抵消时 resolve 不会走到挂起分支，不能误设挂起态。
    if (ok === false || state.battle !== b || !b.supportHandoff) return false;
    clearSelection(b);
    return true;
  }
  function selectCard(state, cardIndex) {
    const b = state.battle, actor = deps.active(b), source = actor?.hand[cardIndex]; if (b?.thunderHammer) return false; if (b.locked || b.phase !== 4 || !actor || actor.side !== "ally" || !source || source._pendingDraw) return false;
    // 【支援】按刘备【仁德】口径：点击即「使用」，牌离手进弃牌堆后进入挂起分牌态，
    // 之后只做两步（选 1 张手牌 → 点队友），不再把支援卡当选中出牌源挂「确定」。
    if (source?.supportChoice) return startSupportHandoff(state, cardIndex);
    if (b.selectedSkillCard?.elranaBag || b.selectedSkillCard?.armyOrder || b.selectedSkillCard?.ailengBet || b.selectedSkillCard?.mariaHonorBlessing || b.selectedSkillCard?.dargalisCarry) { const list = b.selectedBagIndexes || [], i = list.indexOf(cardIndex); if (i >= 0) list.splice(i, 1); else { if (!canSelectHandCost(actor, b.selectedSkillCard, source, b, cardIndex)) return false; b.selectedBagIndexes ||= list; list.push(cardIndex); } if (!b.selectedSkillCard?.dargalisCarry) b.pendingTargetUid = actor.uid; return true; }
    // 740：与其余转换类选牌态同口径，状态牌等不合法代价牌一律拒绝，
    // 否则置灰牌被点击后仍会改写 selectedCardIndex（elranaHeal 分支曾漏判）。
    if (b.selectedSkillCard?.elranaHeal) { const selected = b.selectedCardIndex === cardIndex; if (!selected && !canSelectHandCost(actor, b.selectedSkillCard, source, b, cardIndex)) return false; b.selectedCardIndex = selected ? null : cardIndex; return true; }
    // 386：淫技技师手套把红牌当【淫杀】打敌人，不能像其它费用卡那样默认指向自己；
    // 保留 pendingTargetUid 让玩家再点敌方目标，避免点「确定」时把淫杀打到自己身上。
    // 其它副本 needsHandChoice 刻意不含 pakikiGlove，正是为了不在点牌时自动发动。
    if (needsSingleHand(b.selectedSkillCard)) { const selected = b.selectedCardIndex === cardIndex; if (!selected && !canSelectHandCost(actor, b.selectedSkillCard, source, b, cardIndex)) return false; if (b.selectedSkillCard?.crazyShooting && selected) return canSelectHandCost(actor, b.selectedSkillCard, source, b, cardIndex) && playSelectedCard(state); b.selectedCardIndex = selected ? null : cardIndex; const keepTarget = b.selectedSkillCard?.demonPoker || b.selectedSkillCard?.idolKiss || b.selectedSkillCard?.pakikiGlove; b.pendingTargetUid = keepTarget ? b.pendingTargetUid : actor.uid; return true; }
    if (!canPlay(actor, source, b)) return false; const toggled = b.selectedCardIndex === cardIndex; clearSelection(b); b.selectedCardIndex = toggled ? null : cardIndex;
    // 340【迅捷螳螂刀】：玩家佩戴且场上≥2 名存活敌方时，进入「主目标 + 可选额外目标」多选态。
    b.mantisExtraPickable = !toggled && !!window.TenriEvaSkills?.mantisExtraPickable?.(state, actor, source);
    return true;
  }
  function selectSkill(state, skillIndex) {
    const b = state.battle, actor = deps.active(b), skill = actor && window.UICommon.skillsOf(actor)[skillIndex], card = skillCard(skill);
    if (skill?.type !== "active" || b.locked || !canUseSkillNow(b, actor, card) || !actor || actor.side !== "ally" || !card || !canPlay(actor, card, b)) return false; clearSelection(b); b.selectedSkillCard = card; if (card.crazyShooting || card.millerSlot) b.pendingTargetUid = actor.uid; return true;
  }
  function selectExtract(state) {
    const b = state.battle, actor = deps.active(b), skill = actor && window.UICommon.skillsOf(actor).find(s => s.name === "榨取精华"), card = skillCard(skill);
    if (b?.locked || !actor || actor.side !== "ally" || !card?.extract || !canUseSkillNow(b, actor, card) || !canPlay(actor, card, b)) return false;
    clearSelection(b); b.selectedSkillCard = card; return true;
  }
  function selectMimic(state) {
    const b = state.battle, actor = deps.active(b), skill = actor && window.UICommon.skillsOf(actor).find(s => s.name === "模仿之音"), card = skillCard(skill);
    if (b?.locked || !actor || actor.side !== "ally" || !card?.mimicVoice || !canUseSkillNow(b, actor, card) || !canPlay(actor, card, b)) return false;
    clearSelection(b); b.selectedSkillCard = card; return true;
  }
  function selectPrepareSkill(state, name) {
    const b = state.battle, actor = deps.active(b), skill = actor && window.UICommon.skillsOf(actor).find(s => s.name === name), card = skillCard(skill);
    if (b?.locked || !actor || actor.side !== "ally" || !card || !canUseSkillNow(b, actor, card) || !canPlay(actor, card, b)) return false;
    clearSelection(b); b.selectedSkillCard = card; return true;
  }
  function chooseTarget(state, targetUid) {
    const b = state.battle, actor = deps.active(b), units = b?.allies.concat(b.enemies) || [], source = b?.selectedSkillCard || actor?.hand[b?.selectedCardIndex], card = effectiveCard(actor, source);
    // 623【花妖秘药】：目标是「已死亡的我方其他角色」，不能套用 hp>0 的
    // 通用目标判据（否则玩家侧永远选不中死者、牌白拿在手里）。
    const target = units.find(u => u.uid === targetUid
      && (u.hp > 0 || (!!card?.flowerElixir
        // 629：0 上限死者不在可选目标内（628 归零即死口径同源）。
        && window.DemonCastleMavicaSkills?.canReviveWithElixir?.(u) !== false)));
    if (!b || b.locked || !actor || actor.side !== "ally" || !source || !canUseSkillNow(b, actor, card) || (b.selectedCardIndex == null && !b.selectedSkillCard) || !target || (card.targetless && !card.allyTarget && !card.extract && !card.mimicVoice && !card.speedAssault && !card.idolKiss && !card.crazyShooting) || !canPlay(actor, source, b)) return false;
    if (card.comboAttack) { if (!b.comboPartnerUid) { if (target.side !== actor.side || target.uid === actor.uid) return false; b.comboPartnerUid = targetUid; b.pendingTargetUid = null; return true; } if (target.side === actor.side) return false; b.pendingTargetUid = targetUid; return true; }
    if (card.borrowSlash) { if (!b.comboPartnerUid) { if (target.side !== actor.side || target.uid === actor.uid || !hasVisibleHand(target)) return false; b.comboPartnerUid = targetUid; b.pendingTargetUid = null; return true; } if (target.side === actor.side) return false; b.pendingTargetUid = targetUid; return true; }
    if (card.discardTarget || card.stealCard) { if (target.uid === actor.uid || !hasVisibleHand(target)) return false; b.pendingTargetUid = targetUid; return true; }
    if (card.statusKey) { if (target.side === actor.side || window.BattleStatusCards?.has?.(target, card.statusKey)) return false; b.pendingTargetUid = targetUid; return true; }
    if (card.soulChain) { if (target.side !== "enemy") return false; const list = b.pendingTargetUids ||= []; const i = list.indexOf(targetUid); i >= 0 ? list.splice(i, 1) : list.length < soulChainNeed(b, actor) && list.push(targetUid); b.pendingTargetUid = list[0] || null; return true; }
    // 340/387【迅捷螳螂刀】：玩家手动多选——第 1 个是主目标，第 2 个是额外目标（可不选）。
    // 点第 3 名敌人只替换额外目标，不挤掉主目标；DOM 点击已选目标的「再次点击
    // 确认出牌」由 battle-action-selection.js 在调用本函数前截获（387 起不再
    // toggle 取消额外目标）。本函数仍保留 toggle 供拖放 / 直接 API 路径使用。
    if (b.mantisExtraPickable || window.TenriEvaSkills?.mantisExtraPickable?.(state, actor, source)) {
      if (target.side === actor.side || target.uid === actor.uid) return false;
      const list = b.pendingTargetUids ||= [];
      const i = list.indexOf(targetUid);
      if (i >= 0) list.splice(i, 1);
      else if (list.length < 2) list.push(targetUid);
      else list[1] = targetUid;
      b.pendingTargetUid = list[0] || null;
      return true;
    }
    if (card.mimicVoice) { if (target.uid === actor.uid) return false; b.pendingTargetUid = targetUid; return true; }
    if (card.speedAssault) { if (target.side !== "enemy") return false; b.pendingTargetUid = targetUid; return true; }
    // 【嘲讽】不能指定没有手牌的目标：既无实体单体杀可逼出，也无牌可弃。
    if (card.taunt && (target.side === actor.side || !hasVisibleHand(target))) return false;
    if (card.allyTarget && target.side !== actor.side) return false;
    // 680【异次元搬运】目标是「我方其他一名角色」：点自己直接拒绝，
    // 避免可点却执行时静默失败（【偷窃】同族目标守卫口径）。
    if (card.dargalisCarry && target.uid === actor.uid) return false;
    if (card.excludeSelf && target.uid === actor.uid) return false; if ((card.bertisWhip || card.aceContribution || card.dargalisCarry) && target.uid === actor.uid) return false; if ((card.extract || card.preshiDrain) && (target.side !== "ally" || target.gender !== "male")) return false; if ((card.ailengCharge || card.kaiichiMilk) && target.gender !== "female") return false; if (card.demonPoker && target.side !== "enemy") return false; if (card.idolKiss && target.uid === actor.uid) return false; if (card.magicBullet && !hasMagicBulletCard(target)) return false; if (card.crazyShooting && (target.uid !== actor.uid || !actor.hand[state.battle.selectedCardIndex] || !["♥", "♦"].includes(actor.hand[state.battle.selectedCardIndex].suit))) return false; // succubusFork/assassinLatex 与 demonPoker 同为「选一张手牌当另一张牌打出」，
    // 目标是敌方而非自己，此前漏在排除名单外，导致这两件饰品手动使用时点不上目标。
    // 【支援】虽走 needsHandChoice，但目标必须是「其他队友」，不能套用「目标=自己」的费用卡口径。
    // 680：异次元搬运虽属多选牌类，但目标必须是「其他队友」，不套「目标=自己」口径。
    if (needsHandChoice(card) && !card.dargalisCarry && !card.demonPoker && !card.succubusFork && !card.assassinLatex && !card.idolKiss && !card.crazyShooting && !card.elranaHeal && !card.pakikiGlove && !card.emilTentacleTrap && target.uid !== actor.uid) return false; if (card.bloodPact && !target.hand.some(c => !c._pendingDraw)) return false; if (!card.allyTarget && !card.extract && !needsHandChoice(card) && target.side !== "enemy") return false;
    if (window.RuinsEnemySkills?.blocksKillTarget?.(target, card)) return false;
    // 单体恢复牌不能指定满血角色：否则结算 healCap=0，牌照常消耗且写「恢复0点」。
    if (window.BattleHealTargetRules?.isSingleHealCard?.(card)
      && !window.BattleHealTargetRules.needsHeal(target)) return false;
    // 主动恢复技能同理：满血目标会白弃 1 张手牌并消耗本回合限一次。
    if (window.BattleHealTargetRules?.isHealSkillCard?.(card)
      && !window.BattleHealTargetRules.healSkillValue(b, actor, card, target)) return false;
    b.pendingTargetUid = targetUid; return true;
  }
  function cancelSelection(state) { if (state.battle) clearSelection(state.battle); }
  function playSelectedCard(state) {
    const b = state.battle;
    // 382：【淫气改造】溢出弃牌挂起期间禁止任何出牌（点击 / 双击 / 拖拽 /
    // 技能栏 / 确定按钮全部汇到这里）。挂起态唯一合法操作是点手牌选弃牌，
    // 否则牌被打出后 need 仍是旧值、UI 又只给「确认弃置」不给「结束出牌」，
    // 玩家既出不了牌也结束不了回合。
    if (b?.noaCharmDiscard) return false;
    const actor = deps.active(b), source = b.selectedSkillCard || actor?.hand[b.selectedCardIndex], card = effectiveCard(actor, source);
    if (b.selectedCardIndex == null && !b.selectedSkillCard) return false; if (needsSingleHand(b.selectedSkillCard) && b.selectedCardIndex == null) return false; if ((card?.elranaBag || card?.ailengBet || card?.dargalisCarry) && !(card._bagIndexes || b.selectedBagIndexes || []).length) return false; if (card?.armyOrder && !window.BakarSkills?.validArmyOrder?.(actor, card._bagIndexes || b.selectedBagIndexes)) return false; if (card?.allyTarget && !card.dargalisCarry && !card.flowerElixir && !card.supportChoice && !card.bertisWhip && !card.aceContribution && onlySelfAlive(b, actor)) b.pendingTargetUid = actor.uid; if (card?.comboAttack && (!b.pendingTargetUid || !comboPartner(b, actor))) return false; if (card?.borrowSlash && !hasVisibleHand(comboPartner(b, actor))) return false; if (card?.magicBullet && !hasMagicBulletCard(opposingUnits(b, actor).find(unit => unit.uid === b.pendingTargetUid))) return false; if (card?.soulChain && (b.pendingTargetUids || []).length < soulChainNeed(b, actor)) return false; if ((!card?.targetless || card?.allyTarget) && !b.pendingTargetUid) return false;
    const targetArg = (card?.soulChain || b.mantisExtraPickable)
      ? (b.pendingTargetUids || [b.pendingTargetUid]).filter(Boolean) : b.pendingTargetUid;
    const partnerUid = b.comboPartnerUid;
    const ok = b.selectedSkillCard ? playSkillCard(state, targetArg) : playActiveCard(state, b.selectedCardIndex, targetArg, partnerUid); if (state.battle) cancelSelection(state); return ok;
  }
  function playActiveCard(state, cardIndex, targetUid, partnerUid = null) { const b = state.battle, actor = deps.active(b), source = actor?.hand[cardIndex], card = effectiveCard(actor, source), target = targetOf(b, actor, source, targetUid), partner = sameSideUnits(b, actor).find(unit => unit.uid === partnerUid && unit.hp > 0); if (b.locked || !actor || actor.side !== "ally" || b.phase !== 4 || !target || !source || !canPlay(actor, source, b) || card.magicBullet && !hasMagicBulletCard(target) || (card.discardTarget || card.stealCard) && !hasVisibleHand(target) || card.statusKey && window.BattleStatusCards?.has?.(target, card.statusKey) || card.taunt && !hasVisibleHand(target) || card.borrowSlash && (!partner || !hasVisibleHand(partner))) return false; if (card.soulChain && Array.isArray(targetUid)) source._targetUids = targetUid;
    // 340：把玩家手动指定的额外目标带到结算层；只选主目标时 uid 为 null = 主动不追加。
    // 341：不满足多选态时（单敌人 / 未佩戴 / 快捷出牌等）清掉牌对象上可能残留的
    // 旧标记，避免重洗回来的牌带着上一局的 uid 进入非玩家路径。
    if ((b.mantisExtraPickable || window.TenriEvaSkills?.mantisExtraPickable?.(state, actor, source))
      && Array.isArray(targetUid)) {
      source._evaMantisPlayerChoice = true;
      source._evaMantisExtraUid = targetUid[1] || null;
    } else if (source._evaMantisPlayerChoice) {
      delete source._evaMantisPlayerChoice;
      delete source._evaMantisExtraUid;
    } if ((card.comboAttack || card.borrowSlash) && partnerUid) b.comboPartnerUid = partnerUid; const ok = hooks.useCard(state, actor, target, source); if (ok === false) return false; hooks.checkEnd(state); return true; }
  function playSkillCard(state, targetUid) {
    const b = state.battle, actor = deps.active(b), card = b.selectedSkillCard, units = b.allies.concat(b.enemies), uid = Array.isArray(targetUid) ? targetUid[0] : targetUid, target = card?.allyTarget ? sameSideUnits(b, actor).find(u => u.uid === uid) : card?.speedAssault ? opposingUnits(b, actor).find(u => u.uid === uid) : (card?.targetless && !card?.speedAssault) ? actor : units.find(u => u.uid === uid);
    if (b.locked || !actor || actor.side !== "ally" || !canUseSkillNow(b, actor, card) || !target || !card || !canPlay(actor, card, b)) return false; if (card.mimicVoice && target.uid === actor.uid) return false; if ((card.extract || card.preshiDrain) && (target.side !== "ally" || target.gender !== "male")) return false; if ((card.bertisWhip || card.aceContribution) && target.uid === actor.uid) return false; if ((card.ailengCharge || card.kaiichiMilk) && (target.side !== actor.side || target.gender !== "female")) return false; if (card.speedAssault && target.side !== "enemy") return false; if ((card.fusedGirlSwoop || card.ivandiDuel) && target.side !== "enemy") return false; if (card.magicBullet && !hasMagicBulletCard(target)) return false; if (needsSingleHand(card) && (b.selectedCardIndex == null || !canSelectHandCost(actor, card, actor.hand[b.selectedCardIndex], b, b.selectedCardIndex))) return false; if (card.idolKiss && (target.uid === actor.uid || target.side !== actor.side)) return false; if (card.demonPoker && target.side !== "enemy") return false; if (needsSingleHand(card) && !card.demonPoker && !card.succubusFork && !card.assassinLatex && !card.idolKiss && !card.crazyShooting && !card.elranaHeal && !card.pakikiGlove && !card.emilTentacleTrap && target.uid !== actor.uid) return false; if ((card.elranaBag || card.armyOrder || card.ailengBet) && target.uid !== actor.uid) return false; if (card.armyOrder && !window.BakarSkills?.validArmyOrder?.(actor, card._bagIndexes || b.selectedBagIndexes)) return false; if (card.soulChain && Array.isArray(targetUid)) card._targetUids = targetUid;
    const ok = hooks.useCard(state, actor, target, card); if (ok === false) return false; hooks.checkEnd(state); return true;
  }
  return { sameSideUnits, comboPartner, clearSelection, canSelectHandCost, hasNoIntentCost, canPlay, startSupportHandoff, selectCard, selectSkill, selectExtract, selectMimic, selectPrepareSkill, chooseTarget, cancelSelection, playSelectedCard, playActiveCard };
};
