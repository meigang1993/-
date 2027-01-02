window.NonokaLokiSkills = (() => {
  const visibleHand = unit => (unit.hand || []).filter(card => !card._pendingDraw);
  const allUnits = battle => battle.allies.concat(battle.enemies);
  const isKillCard = card => card?.type === "slash" || /杀(?:（[^）]*）)?$/.test(card?.name || "");
  const alive = unit => unit && unit.hp > 0;
  const findUnit = (battle, uid) => allUnits(battle).find(unit => unit.uid === uid);
  const line = (state, unit, name, target) => window.BattleLines?.skill(state, unit, name, target);
  const leastAlly = battle => battle.allies.filter(alive).sort((a, z) => visibleHand(a).length - visibleHand(z).length || a.uid.localeCompare(z.uid))[0];
  // 744/745 用户口径：模仿之音只在「使用或打出 1 张实体牌」后补牌，且只有
  // 实体牌造成伤害时才把伤害来源视为被模仿者。两处同走 CardUtils.isEntityCard
  // （单一真相源，与新月之歌花色记录同口径）：技能牌 / 虚拟牌 / 技能生成牌不算。
  const isEntityCard = card => !!window.CardUtils?.isEntityCard?.(card);

  function afterCardPlayed(state, actor, target, card, deps) {
    if (!state.battle || !actor || !card) return;
    window.NonokaNewMoonSkills.trackCard(state, actor, card, deps);
    if (isEntityCard(card)) triggerMimic(state, actor, deps);
  }
  function afterCardResponded(state, actor, target, card, deps) {
    if (!state.battle || !actor || !card) return;
    window.BattleStats?.responded?.(state.battle, actor);
    window.SakuraRisaSkills?.afterResponse?.(state, actor, card, deps);
    if (isEntityCard(card)) triggerMimic(state, actor, deps);
  }
  function triggerMimic(state, actor, deps) {
    const battle = state.battle;
    mimicOwners(battle, actor).forEach(owner => {
      const receiver = leastAlly(battle);
      if (!receiver) return;
      const drawn = deps.draw(receiver, 1, battle);
      window.BattleLog.add(state, `${owner.name} 模仿的${actor.name}行动，${receiver.name}${window.BattleDrawFeedback.action(receiver, 1, drawn)}。`);
    });
  }
  function mimicOwners(battle, actor) {
    return (battle.mimicLinks || []).filter(link => link.targetUid === actor.uid).map(link => findUnit(battle, link.ownerUid)).filter(alive);
  }
  function handleSpecialCard(state, actor, target, card, deps) {
    if (card.mimicVoice) return mimicVoice(state, actor, target);
    if (card.idolKiss) return idolKiss(state, actor, target, deps, card);
    return false;
  }
  function mimicVoice(state, actor, target) {
    if (actor.usedMimic || !target || target.uid === actor.uid) return true;
    actor.usedMimic = true; actor.mimicUid = target.uid; actor.mimicName = target.name;
    state.battle.mimicLinks = (state.battle.mimicLinks || []).filter(link => link.ownerUid !== actor.uid);
    state.battle.mimicLinks.push({ ownerUid: actor.uid, targetUid: target.uid });
    window.NonokaIdolSkinFX?.mimic?.(state, actor, target);
    line(state, actor, "模仿之音");
    window.BattleLog.add(state, `${actor.name} 模仿${target.name}，本回合实体牌造成的伤害来源视为${target.name}。`);
    return true;
  }
  function idolKiss(state, actor, target, deps, card) {
    const index = card?._costCard ? actor.hand.indexOf(card._costCard) : state.battle.selectedCardIndex, cost = actor.hand[index];
    // 744 用户口径：弃置任意一张牌发动（排除状态牌）；花色不再限制为♥。
    if (actor.usedIdolKiss || !target || target.uid === actor.uid || target.side !== actor.side
      || !cost || cost._pendingDraw
      || window.BattleStatusCardRegistry?.isStatus?.(cost)) return true;
    // 结算兜底：双方满血（且无绿帽收益）时白弃♥牌 + 白耗限一次，与回春之手
    // 同类。判据与 UI/chooseTarget 同源，绿帽收益按既有玩法保留。
    if (window.BattleHealTargetRules?.healSkillValue
      && !window.BattleHealTargetRules.healSkillValue(
        state.battle, actor, { idolKiss: true, _costCard: cost }, target)) return false;
    actor.usedIdolKiss = true; actor.hand.splice(index, 1); window.BattleCards?.put(state.battle, actor, cost, "discard", { showDiscard: true }); card.suit = cost.suit;
    const amount = window.BattleHpValue.healPctStacks(actor, 10, visibleHand(actor).length) + deps.statOf(actor, "magic");
    line(state, actor, "偶像之吻", target);
    window.NonokaIdolSkinFX?.kiss?.(state, actor, target);
    const selfHealed = heal(state, actor, amount, actor, deps);
    const partnerHealed = target.uid !== actor.uid ? heal(state, target, amount, actor, deps) : 0;
    // 旧文案按理论值写「双方各恢复 X 点」，满血时是谎报；改为按实际值分列。
    window.BattleLog.add(state, selfHealed + partnerHealed > 0
      ? `${actor.name} 弃置${cost.suit || ""}${cost.name}发动偶像之吻，自己恢复${selfHealed}点、${target.name}恢复${partnerHealed}点生命。`
      : `${actor.name} 弃置${cost.suit || ""}${cost.name}发动偶像之吻，双方生命已满，未恢复生命。`);
    if (target.gender === "male" && target.ref !== "loki") triggerGreenHat(state, target);
    return true;
  }
  function heal(state, target, amount, actor, deps) {
    const healed = window.BattleHpValue.clean(window.EnemySkills?.beforeHeal?.(state, target, amount, actor, { name: "偶像之吻" }, deps.damage) ?? window.BattleHpValue.healCap(target, amount));
    if (healed > 0) {
      window.BattleHpValue.applyHeal(target, healed);
      window.BattleStats?.heal?.(state.battle, actor, healed);
      deps.pushFloat(state.battle, target.uid, "heal", healed);
      window.EnemySkills?.clearHolyScar?.(state, target);
      window.EnemySkills?.onHeal?.(state, deps.draw);
      window.ElranaAceNanaliSkills?.afterHeal?.(state, target, deps);
      window.HitwellSkills?.afterHeal?.(state, target, healed, deps);
      window.BertisGerlotSkills?.refreshArrogance?.(state);
    }
    return healed;
  }
  function triggerGreenHat(state, kissed) {
    state.battle.allies.filter(unit => unit.ref === "loki" && unit.hp > 0).forEach(loki => {
      if (!window.GreenHat.grant(loki)) return;
      line(state, loki, "青春草原");
      window.BattleLog.add(state, `${loki.name} 因${kissed.name}获得绿帽标记${loki.greenHat}/${window.GreenHat.MAX}，手牌上限、淫气上限各+1，攻击力+30%。`);
    });
  }
  function modifySlashDamage(state, actor, target, amount, card) {
    if (actor?.ref !== "loki" || !isKillCard(card)) return amount;
    const own = visibleHand(actor).filter(isKillCard).length + 1, other = visibleHand(target).filter(isKillCard).length;
    if (own <= other) return amount;
    line(state, actor, "智障力大");
    window.BattleLog.add(state, `${actor.name} 的杀牌数${own}大于${target.name}的${other}，智障力大使本次杀伤害翻倍。`);
    return amount * 2;
  }
  function sourceLabel(battle, actor, source, card) {
    const mimic = sourceActor(battle, actor, card);
    return mimic ? `${mimic.name}（${source}）` : source;
  }
  // 745：card 是造成伤害的牌。只有实体牌造成伤害时来源才换成被模仿者；
  // 技能伤害 / 虚拟牌 / 技能生成牌伤害仍按原出牌者归属（战报与受击类钩子同源）。
  // 调用点必须把 card 一并透传，否则按「不替换」安全回退。
  function sourceActor(battle, actor, card) {
    if (!isEntityCard(card)) return null;
    const mimic = actor?.mimicUid && findUnit(battle, actor.mimicUid);
    return alive(mimic) ? mimic : null;
  }
  // 746：受击/命中类「你使用实体牌造成伤害后，你……」技能的效果归属方单一真相源。
  // actor 是生效后伤害来源，cardUser 是原出牌者（模仿之音拥有者）。实体牌 + 模仿之音
  // 生效时归属被模仿者；其余情况（虚拟牌/技能载荷、458 文武决斗拼杀）原样返回 cardUser，
  // 既有归属口径不漂移。744 两个饰品例外不经此处（仍看原出牌者）。
  function effectOwner(battle, actor, cardUser, card) {
    return sourceActor(battle, cardUser || actor, card) || cardUser || actor;
  }
  return {
    afterCardPlayed, afterCardResponded, handleSpecialCard,
    beginTurn: window.NonokaNewMoonSkills.beginTurn,
    endTurn: window.NonokaNewMoonSkills.endTurn,
    toggleNewMoonCard: window.NonokaNewMoonSkills.toggleCard,
    resolveNewMoonShare: window.NonokaNewMoonSkills.resolveShare,
    modifySlashDamage, sourceLabel, sourceActor, effectOwner,
  };
})();
