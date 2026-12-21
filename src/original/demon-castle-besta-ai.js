// 606 破灭者贝丝妲专属 AI（用户稿「优先发动此技能」）
// 挂点：BattleAI.choose 的专属决策位，抢在通用饰品技能之前（597/598 同款）。
// 598 契约：autoEnemy 以 !move.target 为「停止出牌」信号，故每条带 card 的返回
// 都必须带合法 target；无明确目标给 actor，群体杀给存活敌方目标。
// 616：专属决策只负责「资源铺垫 → 暗影奇袭 → 妈妈母乳」三段前置，之后一律
// return null 交回 BattleAI.choose 的通用 AI 评分链（614 已登记魔王城 6 张掉
// 落牌评分）。此前专属 AI 全权接管到底、只硬编码冰哈酒/杀牌/drawCards，
// 偷牌类与 614 新登记的战术牌都拿不到，且奇袭次数用尽后观感像「没接通用 AI」。
window.DemonCastleBestaAI = (() => {
  const S = () => window.DemonCastleBestaSkills;
  const stopped = u => !!window.MieryulaTimeStop?.isSkillDisabled?.(u);
  const units = s => (s?.battle?.allies || []).concat(s?.battle?.enemies || []);
  // 616 用户「优先使用偷牌和摸牌类卡牌才能发动奇袭」：偷牌（stealCard）与
  // 纯获得类摸牌（drawCards / drawTeam / 零头小利展示 3 选 1）同源。
  // 奇袭每次要弃 1 张黑色实体牌（raidReady 的 visible.some(black)），先补牌
  // 才能把出牌阶段开始时锁定的 X 次真正打满；评分与目标一律复用
  // BattleAITactics.tacticMove / tacticScore（614 单一真相源），不另写 rank。
  // 【整理箱】是「弃尽手牌再摸等量」的消耗牌，会连带葬送黑牌资源，不进
  // 铺垫阶段（次数用尽后仍由通用评分链按 614 口径使用）。
  const isResource = c => !!(c && (c.stealCard || c.drawCards || c.drawTeam
    || c.smallProfit));
  // 每回合最多铺垫 2 张：补牌是手段不是目的，封顶避免摸牌链把奇袭拖到 48 次上限。
  const SETUP_CAP = 2;

  function aiMove(state, actor, mates, foes, rawHand, canPlay, ctx) {
    if (!S()?.isBesta?.(actor) || stopped(actor) || !ctx) return null;
    const s = state?.battle === window.state?.battle ? state : window.state;
    const hand = (rawHand || []).filter(c => c && !c._pendingDraw && canPlay(actor, c));
    const alive = units(state).filter(u => u.hp > 0);
    const foesAlive = foes || alive.filter(u => u.side !== actor.side);
    const limit = actor.shadowRaidLimit ?? S().visible(actor).filter(S().black).length;
    const raidPending = (actor.shadowRaidUses || 0) < limit;

    // ① 616 资源铺垫：奇袭还没开张时，先按通用评分出偷牌 / 摸牌类牌补黑牌资源。
    // 每回合封顶 2 张、次数用尽不做铺垫；setup 记在 battle 上由 playPhaseStart
    // 每回合重置，不进存档瞬态键（与 610 bestaAbyssDone 同款回合内决策态）。
    const b = s?.battle;
    const setup = b && b.bestaRaidSetup && b.bestaRaidSetup.turn === b.turn
      ? b.bestaRaidSetup : (b ? (b.bestaRaidSetup = { turn: b.turn, count: 0 }) : null);
    if (raidPending && (actor.shadowRaidUses || 0) === 0
      && setup && setup.count < SETUP_CAP) {
      const resources = hand.filter(isResource);
      if (resources.length) {
        const move = window.BattleAITactics?.tacticMove?.(
          ctx, actor, mates, foesAlive, resources, () => null, 1);
        if (move?.card && move?.target) {
          setup.count += 1;
          return { card: move.card, target: move.target };
        }
      }
    }
    // ② 用户稿「优先发动此技能」：选有手牌的敌方目标，次数按出牌阶段开始黑牌数。
    const raidTarget = foesAlive.find(u => u && u.hp > 0 && S().canShadowRaid(s, actor, u));
    if (raidTarget) return { card: { name: "暗影奇袭", type: "skill", _skill: true,
      shadowRaid: true, noIntentCost: true, icon: "⚔️" }, target: raidTarget };
    // ③ 英雄级【妈妈母乳】：先生成 2 张虚无【暗杀】再交回通用 AI 出杀。
    if (!actor.usedMotherMilk && S().equipped(s, actor, "妈妈母乳")
      && !hand.some(c => c.darkAssassination)) return { card: { name: "妈妈母乳",
        type: "tactic", _skill: true, motherMilk: true, targetless: true,
        noIntentCost: true, icon: "⚔️" }, target: actor };
    // 616：其余（冰哈酒 / 暗杀 / 实体杀 / 614 魔王城战术牌 / 偷牌 / 摸牌）全权
    // 交回 BattleAI.choose 通用评分链；次数用尽、空手、时停都由此保证继续出牌。
    return null;
  }
  return { aiMove, isResource };
})();
