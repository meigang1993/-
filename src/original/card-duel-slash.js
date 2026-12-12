// 464【与我一战 / 魔法对决】决斗拼杀判据单一真相源。
// 从 card-utils.js 拆出以守 189 行红线；实体牌与文武决斗生成的虚拟牌
// （CardUtils.fromEntity 从同一模板克隆）共用这一份判据，天然同步。
window.CardDuelSlash = (() => {
  // 与 visibleHand / isSingleKillCard 不同，这里按 458 纪律【不过滤 _pendingDraw】：
  // draw() 已把牌 push 进 hand，_pendingDraw 只是动画待播标记，「先摸再拼」
  // 摸到的牌按牌面语义必须能立刻参与拼杀，否则文武决斗仍会 100% 反噬。
  // 分类只认牌面属性：物理单体杀（攻击力结算）/ 魔法单体杀（魔力结算），
  // 群体杀（机枪扫杀等）isSingleKill 为 false，一律不参与拼杀。
  const duelSlashKind = card => {
    if (!window.CardUtils?.isSingleKill?.(card)) return "";
    const magical = card?.scale === "magic" || card?.attackType === "magic"
      || !!card?.magicDamage || !!card?.magicDuel || !!card?.demonInvasion
      || !!card?.magicBullet;
    return magical ? "magic" : "physical";
  };
  // 决斗牌要求的拼杀种类：与我一战（duel）要物理，魔法对决（magicDuel）要魔法。
  const duelSlashNeed = duelCard => duelCard?.magicDuel ? "magic"
    : duelCard?.duel ? "physical" : "";
  const isDuelSlash = (card, duelCard) => {
    const need = duelSlashNeed(duelCard);
    return !!need && duelSlashKind(card) === need;
  };
  const duelSlashLabel = kind => kind === "magic" ? "魔法单体【杀】" : "物理单体【杀】";
  return { duelSlashKind, duelSlashNeed, isDuelSlash, duelSlashLabel };
})();
