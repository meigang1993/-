// 【影眼组幻梦师帕琦琦】响应牌 AI 决策（326）。
// 只在「帕琦琦在场且防守方是帕琦琦阵营」时介入；其余副本、其余角色一律放行。
// 由两条通用响应链用可选链调用：
//   · BattleCardCounterInteractions.counterTactic（【看破】/【偷袭】/【后空翻】）
//   · BattleDamageResolution.resolveDamage 的自动【闪】分支
// 返回 true = 允许使用响应牌（默认），false = 不使用，省下这张牌。
window.TenriPakikiAIResponse = (() => {
  const core = () => window.TenriPakikiCore;
  const alive = u => !!u && u.hp > 0;
  // 与 TenriPakikiCombat.dreamVoidsCard 的群体判据同口径：群体 / 无目标
  // 全体牌都算 AOE，【机枪扫杀】【枪林弹雨】【万箭】等一并纳入。
  const isAoe = card => {
    const U = window.CardUtils;
    return !!(card?.sweep || card?.allTargets || card?.aoeLineShown
      || (card?.targetless && (U?.isKillCard?.(card) || card?.demonInvasion
        || card?.hybridAttack))
      || U?.isGroupTargetCard?.(card));
  };
  // 帕琦琦方是否还有「除自己以外」的存活友方。
  function allySupport(state, pakiki) {
    const b = state?.battle;
    const team = pakiki?.side === "enemy" ? b?.enemies : b?.allies;
    return (team || []).some(u => alive(u) && u.uid !== pakiki?.uid);
  }
  function allowResponse(state, actor, target, card, kind) {
    const C = core();
    const pakiki = C?.findPakiki?.(state);
    if (!pakiki || !alive(pakiki) || !card) return true;
    const b = state?.battle;
    // 防守方按出牌者阵营推（与 counterTactic 的 defenders 同口径）。
    const defenders = actor?.side === "enemy" ? b?.allies : b?.enemies;
    if (!(defenders || []).some(u => u?.uid === pakiki.uid)) return true;
    // ① 出牌者带「梦」且这张牌本会被无效化：牌在结算前就被整张拦掉，
    //    再打【闪】/【看破】纯属白丢一张响应牌。
    if (window.TenriPakikiCombat?.dreamVoidsCard?.(state, actor, target, card))
      return false;
    // ② AOE 威胁牌：帕琦琦方还有其它存活友方时才值得动用响应牌保护全队；
    //    只剩帕琦琦自己时留牌，不孤身为一张 AOE 交【看破】/【闪】。
    if (isAoe(card) && !allySupport(state, pakiki)) return false;
    return true;
  }
  return { allowResponse, isAoe, allySupport };
})();
