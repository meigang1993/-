// 464【与我一战 / 魔法对决】决斗拼杀判据单一真相源。
// 669 用户「攻击力单体杀响应与我一战，魔力单体杀响应魔法对决」：分类口径由
// 「牌面元素属性（物理/魔法）」收紧为「伤害结算基础值（攻击力/魔力）」，
// 与 CardUtils.damageStatKey / attackAmount 同源；speed 类（【风杀】）不参与
// 任何决斗拼杀，敌方不能再拿速度杀凑数，文武决斗的拼杀更硬、更有危险。
// 实体牌与文武决斗生成的虚拟牌（fromEntity 从同一模板克隆）都带 duelStatKey
// 显式键，剥字段 / 仅留牌名形态也不退化成「无需拼杀直接打伤害」。
window.CardDuelSlash = (() => {
  // 与 visibleHand / isSingleKillCard 不同，按 458 纪律【不过滤 _pendingDraw】：
  // draw() 已把牌 push 进 hand，_pendingDraw 只是动画待播标记，「先摸再拼」
  // 摸到的牌按牌面语义必须能立刻参与拼杀，否则文武决斗仍会 100% 反噬。
  // 分类只认伤害基础值：攻击力结算 / 魔力结算；群体杀 isSingleKill 为 false。
  const duelSlashKind = card => {
    if (!window.CardUtils?.isSingleKill?.(card)) return "";
    return window.CardUtils?.damageStatKey?.({}, card) || "";
  };
  // 决斗牌要求的拼杀基础值：duelStatKey 为实体模板与虚拟牌同源的显式键，
  // _ivandiStatKey 为文武决斗虚拟牌的成长属性键，二者都优先于牌面兜底。
  // 与我一战要攻击力单体杀，魔法对决要魔力单体杀，严格一一对应。
  const duelSlashNeed = duelCard => {
    const key = duelCard?.duelStatKey || duelCard?._ivandiStatKey;
    if (key === "attack" || key === "magic") return key;
    return duelCard?.magicDuel ? "magic" : duelCard?.duel ? "attack" : "";
  };
  const isDuelSlash = (card, duelCard) => {
    const need = duelSlashNeed(duelCard);
    return !!need && duelSlashKind(card) === need;
  };
  // 玩家可见文案沿用 464「物理/魔法单体【杀】」：物理即攻击力结算、魔法即
  // 魔力结算，与上面的基础值判据一一对应，不改动牌面 / 战报 / 464 实机口径。
  const duelSlashLabel = kind => kind === "magic" ? "魔法单体【杀】" : "物理单体【杀】";
  return { duelSlashKind, duelSlashNeed, isDuelSlash, duelSlashLabel };
})();
