// 642 四大将盖伊 · 饰品专用结算：⚔️【龙眼双刃斧】/【霸龙女王母乳】
// 主模块 demon-castle-guy-skills.js 必须先加载；实现挂到同一对象的
// handleRelicEffect，供 BattleCombatSkillHooks.handleSkillCard 单一转发。
// 【龙眼双刃斧】的玩家侧「选择一张【杀】牌」走独立挂起选牌器
// （battle.guyAxePicker + ui-battle-pickers-guy.js），敌方 AI 侧直接自动选牌；
// 生成的临时牌按温蒂【解答迷惑】同口径：temporary + void + noIntentCost，
// 不计入公共牌库，离开手牌或回合结束后由 BattleVoidCards 销毁。
if (!window.DemonCastleGuySkills)
  throw new Error("[demon-castle-guy-relic-effects] 主模块未装配：demon-castle-guy-skills.js 必须先加载");
(() => {
  const S = window.DemonCastleGuySkills, C = window.DemonCastleGuyCommon;
  const { log, line, stopped, visible, units, equipped, stateOf, handLimit } = C;

  const killCards = actor => visible(actor)
    .filter(c => window.CardUtils?.isKillCard?.(c));
  // 出牌阶段限一次：usedDragonEyeAxe 与 skill-once-per-turn 登记表同源，
  // 也是专属 AI 判据的唯一真相源（漏判会让 AI 每次决策都复制一张杀，48 次空转）。
  function canDragonEyeAxe(state, actor) {
    return !!actor && actor.hp > 0 && !stopped(actor)
      && !actor.usedDragonEyeAxe
      && equipped(state, actor, "龙眼双刃斧") && killCards(actor).length > 0;
  }
  function canDragonQueenMilk(state, actor) {
    return !!actor && actor.hp > 0 && !stopped(actor)
      && equipped(state, actor, "霸龙女王母乳")
      && !actor.usedDragonQueenMilk && killCards(actor).length === 0;
  }
  // 玩家侧选牌器可见的候选项：手牌中全部【杀】牌，按手牌原索引点击。
  function axeOptions(state, actor) {
    if (!actor) return [];
    return (actor.hand || []).map((card, index) => ({ card, index }))
      .filter(({ card }) => card && !card._pendingDraw
        && window.CardUtils?.isKillCard?.(card));
  }
  function copySlash(state, actor, source) {
    const copy = window.CardUtils?.clean?.(source, {
      temporary: true, void: true, noIntentCost: true,
      generatedBySkill: "龙眼双刃斧",
    }) || { ...source, temporary: true, void: true, noIntentCost: true,
      generatedBySkill: "龙眼双刃斧" };
    actor.usedDragonEyeAxe = true;
    if (state.battle?.animQueue) copy._pendingDraw = true;
    (actor.hand ||= []).push(copy);
    state.battle?.animQueue?.push({ type: "gainCards", uid: actor.uid,
      side: actor.side, count: 1, cards: [copy] });
    line(state, actor, "龙眼双刃斧");
    log(state, `${actor.name} 发动龙眼双刃斧，复制一张${copy.suit || ""}${copy.name}临时牌加入手牌（不消耗淫气）。`);
    return copy;
  }
  // 玩家点选 / AI 自动选牌共用同一入口：index 为手牌数组下标。
  function chooseAxe(state, actor, index) {
    const b = state?.battle;
    if (!b?.guyAxePicker || !canDragonEyeAxe(state, actor)) return false;
    const source = actor.hand?.[index];
    if (!source || source._pendingDraw
      || !window.CardUtils?.isKillCard?.(source)) return false;
    b.guyAxePicker = null;
    copySlash(state, actor, source);
    return true;
  }
  function dragonEyeAxe(state, actor) {
    if (!canDragonEyeAxe(state, actor)) return false;
    const b = state?.battle;
    if (actor.side === "ally") {
      b.guyAxePicker = { uid: actor.uid };
      log(state, `${actor.name} 发动龙眼双刃斧，请选择一张【杀】牌复制。`);
      return true;
    }
    // 敌方 AI 不开弹窗：按 AI 单一真相源选第一张【杀】牌直接复制。
    const source = killCards(actor)[0];
    return copySlash(state, actor, source), true;
  }
  function dragonQueenMilk(state, actor, api = {}) {
    if (!canDragonQueenMilk(state, actor)) return false;
    actor.usedDragonQueenMilk = true;
    const x = handLimit(actor);
    const draw = api.draw || window.BattleSystem?.draw;
    const got = draw?.(actor, x, state.battle);
    line(state, actor, "霸龙女王母乳");
    log(state, `${actor.name} 发动霸龙女王母乳，手中无【杀】牌，${window.BattleDrawFeedback?.action?.(actor, x, got) || `摸${x}张牌`}。`);
    // 主动饰品卡是 _skill 卡，按 repeatTactic 守卫本就不额外结算，不伪造牌面。
    return true;
  }
  function handleRelicEffect(state, actor, target, card, api = {}) {
    if (card.dragonEyeAxe) return dragonEyeAxe(state, actor);
    if (card.dragonQueenMilk) return dragonQueenMilk(state, actor, api);
    return false;
  }
  Object.assign(S, { handleRelicEffect, canDragonEyeAxe, canDragonQueenMilk,
    axeOptions, chooseAxe, copySlash, dragonEyeAxe, dragonQueenMilk,
    killCards, units, stateOf });
})();
