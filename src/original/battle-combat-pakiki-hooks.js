// 【影眼组幻梦师帕琦琦】战斗主链路挂点（从 battle-combat.js 拆出，避免主文件越过 189 行）。
// 全部机制委托 TenriPakikiSkills；本模块只负责「牌照常消耗」的搬运与返回值约定。
window.BattleCombatPakikiHooks = (() => {
  const skills = () => window.TenriPakikiSkills;
  // 出牌前：食能持有者用【杀】不消耗淫气 + 快乐玩具把战术牌就地转成【淫杀】。
  function beforeCardPlayed(state, actor, card) {
    skills()?.beforeCardPlayed?.(state, actor, card);
  }
  // 结算前拦截：返回 true 表示该牌已被无效化并消耗完，调用方应直接 return false。
  // 与米尔尤拉【无谋霸姬】同口径——牌照常消耗，效果一步都不结算。
  // 梦穴突袭必须在消耗牌效果结算之前触发，否则治疗/摸牌已生效收不回。
  function intercept(state, actor, target, card, api) {
    const s = skills();
    if (!s) return false;
    const consume = () => {
      if (!card._skill && !card._skipHandMove) {
        const handIndex = actor.hand.indexOf(card);
        if (handIndex >= 0) actor.hand.splice(handIndex, 1);
        api.putCard(state, actor, card,
          card.type === "consume" || card.copiedByEdis || card.void
            ? "consumed" : "discard", {});
      }
      card._countAsPlayed = true;
    };
    if (s.interceptCard?.(state, actor, target, card)) { consume(); return true; }
    // 梦穴突袭命中时模块内部已把牌移出手牌、经 BattleCards.put 归属守卫归堆
    // （723 修复），这里只记账，不重复入堆。
    if (s.interceptConsume?.(state, actor, target, card,
      { useVirtualKill: api.useVirtualKill }) === true) {
      card._countAsPlayed = true; return true;
    }
    return false;
  }
  // 专用结算：淫杀 / 零头小利 / 快乐梦境 / 淫技技师手套。
  // 放在战报之后、看破响应之前，自带 ignoreResponse，不二次放大。
  function handleSkillCard(state, actor, target, card, api) {
    const done = !!skills()?.useSkillCard?.(state, actor, target, card, api);
    // 【零头小利】是研究所掉落战术牌，必须走【克罗研究记录】额外结算。
    // 玩家侧会打开 3 选 1 弹窗并 locked，repeatTactic 会自行暂存到
    // krowRepeatResume，选牌解锁后由 resumeInterruptedActions 补跑。
    if (done && card?.smallProfit && !card?._repeat) {
      api.repeatTactic?.(state, actor, target, card);
    }
    return done;
  }
  // 牌离手（已进弃牌堆）后还原快乐玩具转换，避免牌库被【淫杀】污染。
  function revert(state, actor, target, card) {
    skills()?.revertCard?.(state, actor, target, card);
  }
  return { beforeCardPlayed, intercept, handleSkillCard, revert };
})();
