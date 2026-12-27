// 格洛特【复仇反击】【爆头一击】执行块（从 bertis-gerlot-skills.js 拆出，逐行搬迁）。
// 依赖：主文件把公共小工具在装配时注入，不复制定义，避免两处口径漂移。
window.GerlotRevengeSkills = ({ stat, virtualCard, alive, line, isKill, headshotCard }) => {
  function revengeSlash(state, api, source, target, times) {
    // 优先排入反应队列：受击方若带弹窗类受击技能（星野一【半魅魔血】交牌等），
    // 第一段即置 battle.locked，而 damage 首行在 locked 时直接返回 hpLoss 0
    // （battle-damage-lifecycle / resolution / utils 均有该分支）。
    // 原先的裸循环会把剩余段整段静默吞掉——既不报错也不写日志
    // （实测 times=2 只打出 1 段）。队列在解锁后才 flush，段因此不会丢失。
    const amount = stat(source, "attack");
    const actions = [];
    for (let i = 0; i < times; i += 1) {
      const action = window.BattleReactionQueue?.damageAction?.(
        source, target, amount, "复仇反击",
        virtualCard("杀（普攻）", { revengeCounter: true, counterattack: true }));
      if (action) actions.push(action);
    }
    if (actions.length && window.BattleReactionQueue?.enqueue?.(state, actions)) {
      window.BattleReactionQueue.flush(state, api.damage);
      return;
    }
    for (let i = 0; i < times && alive(source) && alive(target); i++) api.damage(state, target, amount, "复仇反击", source, virtualCard("杀（普攻）", { revengeCounter: true, counterattack: true }));
  }
  function resolveRevengeTrigger(state, source, target, times, api, skill = "复仇反击") {
    line(state, source, skill, target);
    revengeSlash(state, api, source, target, times);
  }
  function queueHeadshot(state, actor, target, amount, source, card, resume) {
    const b = state.battle, root = headshotCard(card);
    if (actor?.ref !== "gerlot" || !isKill(card)
      || root?.headshotDone || root?.headshotQueued || !b?.animQueue) return false;
    // 329：判据必须取「本次使用的杀牌」在出牌区显示的花色（card.suit）。
    // 此前取 root.suit，而 root = card._entitySourceCard || card：转换杀的
    // _entitySourceCard 是原实体牌，花色可能与转换后牌面不同 → 玩家看到
    // ♠杀 + ♠判定牌却显示「失败」（按原牌♥判），成败显示与杀牌颜色不同步。
    // 虚拟杀没有花色时回退原牌花色；仍无花色则事件标 killSuit=null，弹窗明示。
    const killSuit = card?.suit || root?.suit || null;
    const judge = drawJudge(state, actor,
      () => queueHeadshot(state, actor, target, amount, source, card, resume));
    if (!judge) return true;  // 命运邪眼挂起中，等 pick 续跑
    const success = !!judge?.suit && !!killSuit && sameColor(judge.suit, killSuit);
    // 「成功」的唯一含义就是本次伤害 ×2，日志/弹窗/结算三处共用同一 multiplier。
    const multiplier = success ? 2 : 1;
    root.headshotQueued = true;
    root.headshotDone = true; root.headshotMultiplier = multiplier; b.locked = true;
    line(state, actor, success ? "爆头成功" : "爆头失败");
    window.BattleLog.add(state, `${actor.name} 爆头一击判定：${judge?.suit || "?"}${judge?.name || "无牌"}（杀牌${killSuit || "无花色"}），${success ? "伤害翻倍" : "未触发"}。`);
    b.animQueue.push({
      type: "judgement", id: window.GameRandom.id("gh"), skill: "爆头一击",
      suit: judge.suit, name: judge.name, card: judge, discardTo: actor.discard,
      success, killSuit, multiplier, uid: actor.uid, runtimeRecovery: "restart",
      commit: () => {
        if (state.battle) state.battle.locked = false;
        // 329：判定动画播放期间 useCard 收尾会跑 BattleCardCleanup.clearPlayFlags，
        // 把牌上的 headshotMultiplier 删掉（防标记随牌洗回牌库）。此前 resume
        // 重算伤害时读不到倍数 → 弹窗/日志写「成功·伤害翻倍」，实际只打 1 倍。
        // 重挂一次让「成功」真的 ×2，resume 用完即清，不留残留。
        root.headshotMultiplier = multiplier;
        resume?.();
        delete root.headshotMultiplier;
      },
    });
    return true;
  }
  function modifyIncomingDamage(state, actor, amount, card) {
    if (actor?.ref !== "gerlot" || !isKill(card)) return amount;
    return amount * (headshotCard(card)?.headshotMultiplier || 1);
  }
  function drawJudge(state, unit, resume = null) {
    const I = window.EmilFateEyeIntercept;
    const run = forced => {
      if (!forced) window.BattlePileStats?.reshuffle(unit,
        cards => window.GameRandom.shuffle(cards, state));
      const card = forced || unit.deck.pop() || { suit: "?", name: "无牌" };
      if (!forced && card.suit !== "?" && !card._pendingDraw) unit.discard.push(card);
      return card;
    };
    return I?.guardDraw
      ? I.guardDraw(state, unit, "爆头一击", resume, run) : run(null);
  }
  const sameColor = (a, b) => !!a && !!b && (["♥", "♦"].includes(a) === ["♥", "♦"].includes(b));

  return { resolveRevengeTrigger, queueHeadshot, modifyIncomingDamage };
};
