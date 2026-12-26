// 606 破灭者贝丝妲：混沌之力 / 深渊之手 / 诅咒标记 / 妈妈镰刀 / 暗影奇袭限次
// 挂点：GuestCharacterSkills.countsForLimit（手牌上限豁免）、
//       BattleCards.afterHandLost（反噬弃尽 / 失去最后手牌追伤）、
//       BattleCombatAttackValues.applyAttackRelics（妈妈镰刀）、
//       EnemyDamageHooks.afterDamage（暗杀施加诅咒）、
//       BattleTurnInput 的 playPhaseStart（出牌阶段开始清零 uses 与 616 铺垫态）。
// 专用结算（暗影奇袭 / 妈妈母乳 / 冰哈酒）在 demon-castle-besta-card-effects.js，
// 由本模块导出的对象合并挂载，缺子模块时显式抛错（316 安全拆分纪律）。
// 淫气口径统一：用户稿旧称按 312/568 长期纪律写作「淫气」。
window.DemonCastleBestaSkills = (() => {
  const log = (s, t) => window.BattleLog.add(s, t);
  const line = (s, u, n, t) => window.BattleLines?.skill?.(s, u, n, t);
  const has = (u, n) => !!u?.skills?.some(k => k.name === n);
  const stopped = u => !!window.MieryulaTimeStop?.isSkillDisabled?.(u);
  const visible = u => (u?.hand || []).filter(c => c && !c._pendingDraw);
  const black = c => c?.suit === "♠" || c?.suit === "♣";
  const units = b => (b?.allies || []).concat(b?.enemies || []);
  const isBesta = u => u?.ai === "breaker_besta" || u?.id === "breaker_besta"
    || u?.ref === "breaker_besta" || has(u, "混沌之力");
  const stateOf = b => window.state?.battle === b ? window.state : { battle: b };
  const equipped = (state, u, name) => !!window.RelicSystem?.hasEquipped?.(state, u, name);

  // ⭐【混沌之力】：获得的手牌不计入手牌上限（全库 countsForLimit 单一真相源转发）。
  function countsForLimit(unit, card) {
    return !(isBesta(unit) && has(unit, "混沌之力") && !stopped(unit));
  }

  // ⭐【混沌之力】反噬：手牌数超过 13 张时弃置所有手牌（整批一条动画，403 口径）。
  function chaosBacklash(state, unit) {
    // 610 第四轮复查：反噬是破灭者贝丝妲【混沌之力】的锁定技，必须按归属方
    // 守卫（与 countsForLimit 同源）。此前 afterHandLost / afterCardsLanded 对
    // 全体单位无条件调用本函数，友方攒到 14 张会被误弃尽、写错战报、播错台词。
    if (!isBesta(unit) || stopped(unit) || visible(unit).length <= 13) return false;
    const b = state.battle, cards = unit.hand.splice(0);
    const normal = cards.filter(c => !c.void && !c.copiedByEdis);
    const voids = cards.filter(c => c.void || c.copiedByEdis);
    if (normal.length) window.BattleCards?.putMany?.(b, unit, normal, "discard", { showDiscard: true });
    voids.forEach(c => window.BattleCards?.put?.(b, unit, c, "consumed"));
    line(state, unit, "混沌之力");
    log(state, `${unit.name} 的混沌之力反噬，手牌超过13张，弃置所有手牌（共${cards.length}张）。`);
    return true;
  }

  // 606 再次复查：反噬是「获得牌后」被动，原先只挂在 afterHandLost（离手时），
  // 摸牌 / 技能生成 / 交牌 / 偷牌落位时都不检查，14 张以上可长期留存；
  // 且待播动画牌被 visible 过滤，落位后若不重判就永远不反噬。
  // 与 RuinsRelicEffects.afterCardsLanded 共用「动画落位后」单一挂点：
  // 此时 _pendingDraw 已清，visible 手牌数就是真实手牌数。
  const LANDED_TYPES = { drawBatch: "uid", gainCards: "uid",
    giveCards: "toUid", stealCard: "toUid" };
  function afterCardsLanded(event) {
    const b = window.state?.battle;
    const key = LANDED_TYPES[event?.type];
    if (!b || !key) return;
    const unit = units(b).find(u => u.uid === event[key]);
    if (unit) chaosBacklash(stateOf(b), unit);
  }

  // ⭐【深渊之手】：回合内令敌方一名角色失去最后的手牌后，按魔力值补暗属性伤害。
  function abyssHand(state, active, victim) {
    if (!isBesta(active) || stopped(active) || !has(active, "深渊之手")
      || !victim || victim.hp <= 0 || victim.side === active.side
      || visible(victim).length) return;
    // 610 第四轮复查：按「回合 + victim」逐条记录，不能只存最后一个 key 的单值。
    // 单值时 a0→a1→a0 交替弃光手牌会让同一 victim 同回合重复吃到追伤。
    const b = state.battle, turn = b.turn;
    const done = (b.bestaAbyssDone && typeof b.bestaAbyssDone === "object"
      && b.bestaAbyssDone.turn === turn)
      ? b.bestaAbyssDone : (b.bestaAbyssDone = { turn, uids: {} });
    const key = `${turn}:${victim.uid}`;
    if (done.uids[key]) return;
    done.uids[key] = true;
    const amount = (active.stats?.magic || 0) + (active.tempMagic || 0);
    line(state, active, "深渊之手", victim);
    log(state, `${active.name} 的深渊之手触发，${victim.name}失去最后的手牌，追加${amount}点暗属性伤害。`);
    window.BattleSystem?.damage?.(state, victim, amount, "深渊之手", active,
      { name: "深渊之手", type: "skill", _skill: true, dark: true,
        magicDamage: true, ignoreResponse: true, noIntentCost: true });
  }

  // 统一失去手牌钩子：混沌之力反噬 + 深渊之手追伤。
  function afterHandLost(battle, unit) {
    if (!battle || !unit) return;
    const state = stateOf(battle);
    chaosBacklash(state, unit);
    const active = units(battle).find(u => u.uid === battle.activeUid)
      || units(battle).find(u => u.uid === battle.thinkingUid);
    if (active && active.uid !== unit.uid) abyssHand(state, active, unit);
  }

  // ⭐【妈妈镰刀】：使用【杀】指定敌方角色为目标时，从摸牌堆摸一张黑色牌。
  function onSlashResolve(state, actor, target, card) {
    if (!equipped(state, actor, "妈妈镰刀") || stopped(actor)
      || !window.CardUtils?.isKillCard?.(card)
      || !target || target.hp <= 0 || target.side === actor.side) return;
    const deck = actor.pileStats?.deck || [];
    const i = deck.findIndex(black);
    if (i < 0) return;
    const [picked] = deck.splice(i, 1);
    if (state.battle?.animQueue) picked._pendingDraw = true;
    actor.hand.push(picked);
    state.battle.animQueue?.push({ type: "gainCards", uid: actor.uid,
      side: actor.side, count: 1, cards: [picked], stagger: 0 });
    line(state, actor, "妈妈镰刀", target);
    log(state, `${actor.name} 的妈妈镰刀触发，从摸牌堆摸到1张黑色牌。`);
  }

  // 【暗杀】命中后施加「诅咒」：攻击力与魔力各减 50%，持续一轮回合。
  // 采用增量式减半并保存差值，到期只加回差值，不覆盖期间的属性成长（458 同款坑）。
  function applyCurse(state, actor, target, card) {
    if (!card?.curseMark || !target || target.hp <= 0 || target.side === actor?.side) return;
    const stats = target.stats;
    if (!stats || target._curseDebuff) return;
    const a = Math.floor((stats.attack || 0) / 2), m = Math.floor((stats.magic || 0) / 2);
    stats.attack -= a; stats.magic -= m;
    target._curseDebuff = { attack: a, magic: m };
    target.curseUntilRound = (state.battle?.roundNo || 1) + 1;
    log(state, `${target.name} 获得「诅咒」标记，攻击力与魔力减少50%，持续一轮回合。`);
  }
  function expireCurse(unit, battle) {
    if (!unit?._curseDebuff || (battle?.roundNo || 0) < unit.curseUntilRound) return;
    const d = unit._curseDebuff;
    if (unit.stats) { unit.stats.attack += d.attack; unit.stats.magic += d.magic; }
    delete unit._curseDebuff; delete unit.curseUntilRound;
  }
  // 606 再次复查：护甲值伤害也算「造成伤害」，与 594/600 同口径；只认 hpLoss
  // 会让护甲全额吸收的暗杀不施加诅咒（暗属性特效照常播出，标记却整段丢失）。
  function afterDamage(state, actor, target, card, hpLoss, damage, cardUser,
    _direct = null, blockLoss = 0) {
    if (!(hpLoss > 0 || blockLoss > 0) || card?._extraSlashResolution) return;
    applyCurse(state, cardUser || actor, target, card);
  }

  // ⚔️【暗影奇袭】676 用户稿校正：出牌阶段无限发动，没有黑牌发动不了。
  // 公开描述的时机/限次表述只留「出牌阶段」四字，原有完整效果文字保留；
  // 无限发动/没黑牌发动不了是机制说明，不写进描述。原 606 的 X 次限次
  // 口径整体撤销，shadowRaidLimit 不再作为发动条件。uses 只作战报逐次计数，
  // 由 playPhaseStart 每回合清零；raidReady 仍是发动条件单一真相源。
  function playPhaseStart(state, unit) {
    if (!isBesta(unit)) return;
    unit.shadowRaidUses = 0;
    // 616：专属 AI 的「偷牌/摸牌铺垫」每回合重置，封顶 2 张。
    if (state?.battle) state.battle.bestaRaidSetup = { turn: state.battle.turn, count: 0 };
  }
  // 606 严格复查：发动条件单一真相源，由结算 / 专属 AI / 置灰守卫共用。
  // 与 597【魔后刺剑】空转同族：通用技能位曾以 60 分抢回【暗影奇袭】，结算
  // return false 又不消耗限一次，autoEnemy 反复点空卡打到 48 次上限；现由
  // battle-ai.js 两处 bestaRaid 屏蔽 + 本判据同源收口。
  // 609 用户稿校正：本技能不消耗淫气，判据不得带 intent > 0；676 起不再带 uses/limit
  // 次数判据（无限发动），只认「有黑色可见手牌」——黑牌正是每次发动的代价，
  // 随发动单调减少，天然收敛，不会重蹈空转。
  function raidReady(actor) {
    if (!isBesta(actor) || stopped(actor) || !has(actor, "暗影奇袭")) return false;
    return visible(actor).some(black);
  }
  function canShadowRaid(state, actor, target) {
    return raidReady(actor) && !!target && target.hp > 0
      && target.side !== actor.side && visible(target).length > 0;
  }

  // 罗卡尔在队伍里的战前特殊对话（与 591 bestaIntro 同款交换气泡）。
  function lokarIntro(besta, lokar) {
    const tpl = (window.GameDataDemonCastleBoss || [])
      .find(e => e.id === "breaker_besta");
    const cast = { "破灭者贝丝妲": besta, "罗卡尔": lokar };
    return (tpl?.lokarDialogue || []).map(([who, text]) => ({ unit: cast[who], text }))
      .filter(item => item.unit && item.text);
  }
  return { isBesta, has, visible, black, stopped, line, log, units, stateOf,
    equipped, countsForLimit, chaosBacklash, afterCardsLanded, afterHandLost, onSlashResolve,
    applyCurse, expireCurse, afterDamage, playPhaseStart, raidReady, canShadowRaid,
    lokarIntro };
})();
