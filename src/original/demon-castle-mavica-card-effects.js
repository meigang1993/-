// 620 四大将玛薇卡专用结算：阿娜温女王母乳 / 花妖秘药
// 主模块 demon-castle-mavica-skills.js 必须先加载；本文件把导出合并回同一对象，
// 供 BattleCombatSkillHooks.handleSkillCard 单一转发（347「包装既有 API」口径）。
// 610 纪律：时停守卫不能只挂自己回合入口，专用结算直调入口同样要判。
if (!window.DemonCastleMavicaSkills)
  throw new Error("[demon-castle-mavica-card-effects] 主模块未装配：demon-castle-mavica-skills.js 必须先加载");
(() => {
  const S = window.DemonCastleMavicaSkills;
  const { visible, line, log, equipped, stopped } = S;
  const H = () => window.BattleHpValue;
  const sameSuit = (a, b) => !!a?.suit && a.suit === b?.suit;

  // 629【阿娜温女王母乳】统一治疗链：与 489【打针】同款，优先走
  // BattleCardSpecials.healUnit（真实 useCard 链由 BattleCombatSkillHooks 透传 specials）；
  // 直调夹具（623/624/625/626 历史实机）没有 api 时按同一组公开挂点显式复刻，
  // 杜绝「绕过 beforeHeal 恢复封锁 / 圣痕解除 / 母亲照片 onHeal / 各 afterHeal 钩子」。
  function unifiedHeal(state, actor, unit, amount, api) {
    const card = { name: "阿娜温女王母乳", heal: amount, flatHeal: true };
    if (api?.specials?.healUnit) {
      api.specials.healUnit(state, actor, unit, card);
      return;
    }
    const h = H(), pushFloat = window.BattleSystem?.pushFloat;
    const v = h.clean(amount);
    const healed = h.clean(window.EnemySkills?.beforeHeal?.(
      state, unit, v, actor, card, window.BattleSystem?.damage) ?? h.healCap(unit, v));
    if (healed > 0) {
      h.applyHeal(unit, healed);
      window.BattleStats?.heal?.(state.battle, actor, healed);
    }
    window.BattleSystem?.pushFloat?.(state.battle, unit.uid, "heal", healed);
    if (healed > 0) {
      window.EnemySkills?.clearHolyScar?.(state, unit);
      window.EnemySkills?.onHeal?.(state, window.BattleSystem?.draw);
      window.ElranaAceNanaliSkills?.afterHeal?.(state, unit, api || {}, actor);
      window.HitwellSkills?.afterHeal?.(state, unit, healed, { pushFloat });
      window.BertisGerlotSkills?.refreshArrogance?.(state);
    }
    log(state, `${actor.name} 对${unit.name}使用阿娜温女王母乳，恢复${healed}点生命。`);
  }

  // ⚔️【阿娜温女王母乳】：出牌阶段限一次，弃 2 张同花色牌，我方全体恢复等同魔力值生命。
  function alwenQueenMilk(state, actor, api = {}) {
    if (stopped(actor) || actor.usedAlwenQueenMilk
      || !equipped(state, actor, "阿娜温女王母乳")) return false;
    // 623：与专属 AI / canPlay 置灰共用 S.milkPair 单一真相源。
    const pair = S.milkPair(actor);
    if (!pair) return false;
    pair.forEach(c => actor.hand.splice(actor.hand.indexOf(c), 1));
    window.BattleCards?.putMany?.(state.battle, actor, pair, "discard", { showDiscard: true });
    actor.usedAlwenQueenMilk = true;
    line(state, actor, "阿娜温女王母乳");
    const amount = (actor.stats?.magic || 0) + (actor.tempMagic || 0);
    log(state, `${actor.name} 发动阿娜温女王母乳，弃置2张${pair[0].suit}同花色牌，我方全体恢复${amount}点生命。`);
    const team = actor.side === "enemy" ? state.battle.enemies : state.battle.allies;
    for (const u of team) {
      if (!u || u.hp <= 0) continue;
      unifiedHeal(state, actor, u, amount, api);
    }
    return true;
  }

  // 【花妖秘药】：对一名已死亡的我方其他角色使用，复活并恢复 30% 生命，
  // 然后补齐至其手牌上限数量的手牌。复活口径复用 347 快速复生的清理项。
  function flowerElixir(state, actor, target) {
    if (stopped(actor) || !target || target.hp > 0
      || target.side !== actor.side || target.uid === actor.uid) return false;
    const b = state.battle, h = H();
    const max = h.maxHp(target);
    // 628/629：削命毒花把上限削到 0 的单位按「归零即死亡、本场无法恢复」不可复活，
    // 避免写「复活并恢复30%生命（0）」却仍是 0 血死亡态、还白补一轮手牌。
    // 判据与 AI / 置灰 / 目标选择共用 S.canReviveWithElixir 单一真相源。
    if (!S.canReviveWithElixir?.(target)) return false;
    target.hp = h.clean(max * 0.3);
    target.visualHp = target.hp;
    target.visualBlock = target.block || 0;
    target.visualDefense = target.defenseSystem || 0;
    delete target.deathShown; delete target.deathAnimationPending; delete target.deathAnimStartedAt;
    delete target.deferredDeathVisual; delete target.deathDiscarded;
    delete target.storedDiscarded; delete target.tenriRevivePending;
    // 629：丽莎【不死食尸鬼】的待复活标记同样必须清掉，否则复活后
    // pendingRevival 仍认她是待复活态，markDefeated / 胜负链 / shouldHoldRevival
    // 全部按死人处理，活着的单位反而进不了战斗结算（与 316 复活重置同款漏项）。
    delete target.risaRevivePending;
    // 476：复活后阵亡须重新计入【尸鬼进化】，幂等标记随复位一并清。
    delete target._muzanDeathCounted;
    target.statuses = (target.statuses || []).filter(s => s !== "待复活");
    line(state, actor, "花妖秘药", target);
    log(state, `${actor.name} 对${target.name}使用花妖秘药，复活并恢复30%生命（${target.hp}）。`);
    window.BattleSystem?.pushFloat?.(b, target.uid, "heal", target.hp);
    // 623：BattleRuntimeHelpers 是工厂函数、handLimit 只收 unit 一个参数；
    // 旧写法 ?.handLimit?.(b, target) 恒 undefined，回退成硬编码 4，
    // 手牌上限 6 的队友复活只补 4 张。现走全库统一 handLimit 真相源。
    const limit = window.BattleRuntimeHelpers?.().handLimit?.(target)
      ?? Math.max(0, target?.stats?.handLimit || 0);
    const need = Math.max(0, limit - visible(target).length);
    if (need) window.BattleSystem?.draw?.(target, need, b);
    log(state, `${target.name} 补齐至手牌上限，摸${need}张牌。`);
    return true;
  }

  function handleSkillCard(state, actor, target, card, api = {}) {
    if (card.alwenQueenMilk) return alwenQueenMilk(state, actor, api);
    if (card.flowerElixir) return flowerElixir(state, actor, target);
    return false;
  }
  Object.assign(S, { handleSkillCard, alwenQueenMilk, flowerElixir, sameSuit });
})();
