// 571 四大将普雷希：女王调教机制 + 专属 AI + 贝丝妲在队特殊对话
// 复用 PreshiSkills（女王威压 / 女王榨取）与 478 指向线 / 图标飞行单一挂点。
// 挂点：BattleCombatCardEffects（技能卡）/ EnemyDamageHooks.afterDamage /
//       BattleAI.characterMoves / BattleLineIntro.start。
window.DemonCastleEliteSkills = (() => {
  const U = () => window.CardUtils;
  const H = () => window.BattleAIHelpers;
  const log = (s, t) => window.BattleLog.add(s, t);
  const line = (s, u, n, t) => window.BattleLines?.skill?.(s, u, n, t);
  const has = (u, n) => !!u?.skills?.some(k => k.name === n);
  const stopped = u => !!window.MieryulaTimeStop?.isSkillDisabled?.(u);
  const vis = u => (u?.hand || []).filter(c => c && !c._pendingDraw);
  const units = s => (s?.battle?.allies || []).concat(s?.battle?.enemies || []);
  // 575：角色普雷希也补上【女王调教】，判据从「精英怪」扩到「拥有该技能者」；
  // 精英怪与玩家角色共用同一套发动 / 追伤 / AI 链，不对角色另开第二份实现。
  const isElite = u => u?.ai === "four_general_preshi" || u?.id === "four_general_preshi"
    || has(u, "女王调教");
  const trained = u => !!u && u.trainedBy;

  // 🔺【女王调教】限定技：指定敌方施加标记，走 BattleLines.skill 补指向线。
  function useQueenTraining(state, actor, target, card) {
    if (!card?.queenTraining || !isElite(actor) || stopped(actor)
        || !has(actor, "女王调教") || actor.usedQueenTraining) return false;
    if (!target || target.side === actor.side || target.hp <= 0) return false;
    actor.usedQueenTraining = true;
    target.trainedBy = actor.uid;
    line(state, actor, "女王调教", target);
    log(state, `${actor.name} 发动女王调教，${target.name}获得「调教」标记。`);
    return true;
  }

  // 实体单体【杀】对标记目标造成伤害后：摸1张 + 恢复1点淫气（不砍已有淫气）；
  // 击杀则重置限定技使用次数并令本场战斗手牌上限+1。
  function afterTrainingDamage(state, actor, target, card, hpLoss, damage, cardUser) {
    const u = U();
    const source = cardUser || actor;
    if (!source || !isElite(source) || !target || target.trainedBy !== source.uid) return;
    if (!u?.isEntityCard?.(card) || !u?.isSingleKill?.(card) || !(hpLoss > 0)) return;
    // 586：电锯剑第 2 段（_extraSlashResolution）不是新的「使用杀」，不得重复摸牌/回淫气。
    if (card?._extraSlashResolution) return;
    if (stopped(source)) return;
    const before = source.intent || 0;
    const cap = Math.min(99, Math.max(1,
      (source.stats?.bloodlust || 1) + (source.intentMaxBonus || 0)));
    source.intent = Math.min(Math.max(cap, before), before + 1);
    const drawn = window.BattleSystem?.draw?.(source, 1, state.battle);
    line(state, source, "女王调教摸牌", target);
    log(state, `${source.name} 的调教标记生效：摸1张牌并恢复1点淫气（${before}→${source.intent}）。`);
    if (target.hp <= 0) {
      source.usedQueenTraining = false;
      source.handLimitBonus = (source.handLimitBonus || 0) + 1;
      // 引擎 handLimit(unit) 读 stats.handLimit（battle-ai-helpers / battle-runtime-helpers 同口径），
      // 光记 bonus 字段不生效，必须同步落到 stats 才真的「本场战斗手牌上限+1」。
      source.stats.handLimit = (source.stats.handLimit || 0) + 1;
      line(state, source, "女王调教击杀", target);
      log(state, `${source.name} 击杀调教目标，女王调教次数重置，本场战斗手牌上限+1。`);
    }
    return drawn;
  }

  // 女王榨取 AI 逻辑：优先对友方男性角色发动（PreshiSkills 复用代码）。
  function drainTarget(state, unit) {
    if (!isElite(unit)) return null;
    const mates = units(state).filter(x => x.side === unit.side && x.uid !== unit.uid
      && x.hp > 0 && x.gender === "male");
    return mates[0] || null;
  }

  // 女王调教 AI：先标记，再「蓄力 + 单体【杀】」持续打被标记目标；
  // 没有蓄力时持续单体【杀】；无同路牌交回默认 AI（绝不空转）。
  function aiMove(state, actor, mates, foes, rawHand, canPlay, ctx) {
    if (!isElite(actor) || !ctx || stopped(actor)) return null;
    const u = U(), hand = (rawHand || []).filter(c => c && !c._pendingDraw && canPlay(actor, c));
    const kills = hand.filter(c => u?.isKillCard?.(c) && !c.sweep && u?.isEntityCard?.(c));
    const charge = hand.find(c => c.charge);
    const marked = units(state).find(x => x.trainedBy === actor.uid && x.hp > 0);
    // 用户稿「女王榨取 AI逻辑：优先对友方男性角色发动」：复用 PreshiSkills 的
    // preshiDrain 分发（isPreshi 靠 ref:"preshi"，battle-setup 不再覆盖），
    // 由 usedPreshiDrain 随回合开始清零，天然满足「出牌阶段限一次」。
    if (!actor.usedPreshiDrain && !stopped(actor)) {
      const male = drainTarget(state, actor);
      if (male) return { card: { name: "女王榨取", type: "tactic", _skill: true,
        preshiDrain: true, allyTarget: true, noIntentCost: true, icon: "⚔️" }, target: male };
    }
    if (!actor.usedQueenTraining && !marked && foes?.length)
      return { card: { name: "女王调教", type: "skill", _skill: true,
        queenTraining: true, noIntentCost: true, icon: "🔺" },
        target: foes.find(x => x.hp > 0) || null };
    if (!marked) return null;
    if (charge) return { card: charge, target: actor };
    if (kills.length) return { card: kills[0], target: marked };
    return null;
  }

  // 贝丝妲在队伍里：把数据表里的 10 句逐气泡对话转成 intro items。
  function bestaIntro(preshi, besta) {
    const tpl = (window.GameDataDemonCastleElite || [])[0];
    const cast = { "普雷希": preshi, "贝丝妲": besta };
    return (tpl?.specialDialogue || []).map(([who, text]) => ({ unit: cast[who], text }))
      .filter(item => item.unit && item.text);
  }
  const showBestaIntro = state => {
    const a = state?.battle?.allies, e = state?.battle?.enemies;
    const besta = a?.find(x => x.ref === "besta" && x.hp > 0);
    const preshi = e?.find(x => x.id === "four_general_preshi" && x.hp > 0);
    return !!(besta && preshi);
  };
  return { useQueenTraining, afterTrainingDamage, drainTarget, aiMove, bestaIntro, showBestaIntro };
})();
