// 571 魔王城新牌与饰品结算链（淫斗 / 淫肉派对 / 女王调教 / 魅魔女王鞭 / 魅魔女王母乳）
// 用户口径「欲就是淫」：只认全库既有【淫杀】，不新造「欲」字牌名。
// 复用 336 快乐属性链（TenriPakikiCards.usePleasureKill）与 464 拼杀判据口径，
// 虚无牌用 battle-cards-system.js 的 card.void（与拷贝魔眼同口径，离手即消耗）。
window.DemonCastleCardEffects = (() => {
  const log = (s, t) => window.BattleLog.add(s, t);
  const line = (s, u, n, t) => window.BattleLines?.skill?.(s, u, n, t);
  const isPleasureKill = c => c?.name === "淫杀" || !!c?.pleasureKill;
  const pleasureKill = () => ({ ...window.TenriPakikiCore.pleasureCard("淫杀"),
    pleasureKill: true, virtual: true, generatedBySkill: true, type: "slash",
    noIntentCost: true, ignoreResponse: false, skipDamageModify: true });
  const put = (state, u, c, pile, opts) =>
    window.BattleCards?.put?.(state.battle, u, c, pile, opts || { skipAnim: true });
  const stat = (ctx, u, k) => ctx.statOf ? ctx.statOf(u, k)
    : window.BattleHpValue?.currentStat?.(u, k) || 0;

  // 【淫斗】：目标先打出1张【淫杀】，双方轮流，未打出者受最后打出牌者魔力值的魔法伤害。
  function pleasureDuel(state, actor, target, card, ctx) {
    if (!target || target.hp <= 0 || target.side === actor.side) return false;
    const take = u => (u.hand || []).find(c => isPleasureKill(c));
    let holder = target, other = actor, last = actor, rounds = 0;
    while (rounds++ < 99) {
      const slash = take(holder);
      if (!slash) break;
      holder.hand.splice(holder.hand.indexOf(slash), 1);
      put(state, holder, slash, "discard");
      last = holder;
      const swap = holder; holder = other; other = swap;
    }
    const amount = stat(ctx, last, "magic");
    ctx.damage(state, holder, amount, card.name, last,
      { ...card, type: "tactic", ignoreResponse: true, magicDamage: true,
        duelUserUid: actor.uid, _entitySourceCard: card._entitySourceCard || card });
    log(state, `${actor.name} 使用淫斗，${holder.name}无法继续打出【淫杀】，受到${last.name}的${amount}点魔法伤害（${rounds - 1}轮拼杀）。`);
    return true;
  }

  // 【淫肉派对】：全体敌方各受等同魔力值的快乐属性伤害，目标可打出1张【淫杀】抵消。
  function pleasureParty(state, actor, card, ctx) {
    const foes = (actor.side === "enemy" ? state.battle.allies : state.battle.enemies)
      .filter(u => u.hp > 0);
    const amount = stat(ctx, actor, "magic");
    let hit = 0;
    foes.forEach(u => {
      const answer = (u.hand || []).find(c => isPleasureKill(c));
      if (answer) {
        u.hand.splice(u.hand.indexOf(answer), 1);
        put(state, u, answer, "discard");
        log(state, `${u.name} 打出【淫杀】抵消了淫肉派对。`);
        return;
      }
      hit += 1;
      ctx.damage(state, u, amount, card.name, actor,
        { ...card, type: "tactic", magicDamage: true, damageTypes: ["pleasure"],
          ignoreBlock: true, ignoreResponse: true, _entitySourceCard: card._entitySourceCard || card });
    });
    log(state, `${actor.name} 使用淫肉派对，${foes.length}名敌方目标中${hit}名受到${amount}点快乐属性伤害。`);
    return true;
  }

  // ⚔️【魅魔女王母乳】：出牌阶段限一次，生成2张虚无【淫杀】，此杀不消耗淫气。
  function queenMilk(state, actor, card, ctx) {
    // 657 用户口径校正：本效果是主动饰品效果，不是角色技能；时停只禁技能、不禁饰品。
    // 专用结算直调路径照常发动是设计内，不得再加时停守卫。
    if (actor.usedQueenMilk) return false;
    if (!window.RelicSystem?.hasEquipped?.(state, actor, "魅魔女王母乳")) return false;
    actor.usedQueenMilk = true;
    line(state, actor, "魅魔女王母乳");
    // 581 真 BUG 修复：type:"draw" 不在 BattleEffectEventRunner 的事件表里，
    // drain 时整段丢弃，落位钩子 syncIncomingHand 不会清 _pendingDraw，
    // 两张牌进了手牌却被 visible() 永远过滤（表现为「发动了但没生成牌」）。
    // 与武器库 / 影舞步同款走 gainCards；593 再收成**一条**事件带全部
    // cards 且 stagger:0：整批同时起飞、一次清标记一次落位，不再两段连播。
    const gained = [];
    for (let i = 0; i < 2; i++) {
      const c = { ...pleasureKill(), void: true, suit: "♥",
        _entitySourceCard: card._entitySourceCard || card };
      if (state.battle.animQueue) c._pendingDraw = true;
      actor.hand.push(c);
      gained.push(c);
    }
    state.battle.animQueue?.push({ type: "gainCards", uid: actor.uid,
      side: actor.side, count: gained.length, cards: gained, stagger: 0 });
    log(state, `${actor.name} 发动魅魔女王母乳，生成2张虚无【淫杀】（不消耗淫气）。`);
    return true;
  }

  // ⭐【魅魔女王鞭】锁定技：实体单体【杀】造成伤害后，对同目标视为使用虚拟【淫杀】。
  function whipAfterDamage(state, actor, target, card, hpLoss, damage) {
    if (!(hpLoss > 0) || !target || target.hp <= 0) return;
    // 586 与【伊迪斯电锯剑】冲突修复：电锯剑把同一张实体单体杀结算成第 2 段伤害，
    // 载荷带 _extraSlashResolution（全库「额外伤害段」统一标记）。那段不是新的
    // 「使用牌」，不该再追加 1 张虚拟【淫杀】，否则一次使用触发两次鞭、还连锁
    // 「敏感」翻倍。与 400 战斗之勇 / 多目标连锁抑制重复结算同口径。
    if (card?._extraSlashResolution) return;
    if (!window.CardUtils?.isEntityCard?.(card) || !window.CardUtils?.isSingleKill?.(card)) return;
    if (!window.RelicSystem?.hasEquipped?.(state, actor, "魅魔女王鞭")) return;
    line(state, actor, "魅魔女王鞭", target);
    log(state, `${actor.name} 的魅魔女王鞭触发，对${target.name}追加1张虚拟【淫杀】。`);
    window.TenriPakikiCards?.usePleasureKill?.(state, actor, target, pleasureKill(), { damage });
  }

  // 单一分发入口：技能卡（女王调教）与两张新战术牌、主动饰品卡共用。
  function resolve(state, actor, target, card, ctx) {
    if (card.queenTraining)
      return window.DemonCastleEliteSkills?.useQueenTraining?.(state, actor, target, card);
    if (card.pleasureDuel) return pleasureDuel(state, actor, target, card, ctx);
    if (card.pleasureParty) return pleasureParty(state, actor, card, ctx);
    if (card.queenMilk) return queenMilk(state, actor, card, ctx);
    return false;
  }
  return { resolve, pleasureDuel, pleasureParty, queenMilk, whipAfterDamage, pleasureKill };
})();
