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

  // ⚔️【阿娜温女王母乳】：出牌阶段限一次，弃 2 张同花色牌，我方全体恢复等同魔力值生命。
  function alwenQueenMilk(state, actor) {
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
    const h = H(), team = actor.side === "enemy" ? state.battle.enemies : state.battle.allies;
    for (const u of team) {
      if (!u || u.hp <= 0) continue;
      const before = h.hp(u);
      h.applyHeal(u, amount);
      const healed = h.clean(h.hp(u) - before);
      if (healed <= 0) continue;
      window.BattleStats?.heal?.(state.battle, actor, healed);
      window.BattleSystem?.pushFloat?.(state.battle, u.uid, "heal", healed);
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
    target.hp = h.clean(max * 0.3);
    target.visualHp = target.hp;
    target.visualBlock = target.block || 0;
    target.visualDefense = target.defenseSystem || 0;
    delete target.deathShown; delete target.deathAnimationPending;
    delete target.deferredDeathVisual; delete target.deathDiscarded;
    delete target.storedDiscarded; delete target.tenriRevivePending;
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

  function handleSkillCard(state, actor, target, card) {
    if (card.alwenQueenMilk) return alwenQueenMilk(state, actor);
    if (card.flowerElixir) return flowerElixir(state, actor, target);
    return false;
  }
  Object.assign(S, { handleSkillCard, alwenQueenMilk, flowerElixir, sameSuit });
})();
