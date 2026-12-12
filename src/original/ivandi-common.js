// 458【伊万迪】共享判据：决斗 / 成长 / 聚合层共用，避免口径分裂。
// 只依赖 window 上已装配的通用模块（惰性），加载期零副作用。
window.IvandiCommon = (() => {
  const D = () => window.GameDataIvandi;
  const hasSkill = (unit, name) => !!unit
    && (unit.skills || []).some(s => s && s.name === name);
  const isIvandi = unit => !!unit && unit.ref === "ivandi" && unit.hp > 0;
  const stopped = unit => !!window.MieryulaTimeStop?.isSkillDisabled?.(unit);
  const visibleHand = unit => (unit?.hand || []).filter(c => c && !c._pendingDraw);
  // 458 专用：draw() 已把牌 push 进 hand，_pendingDraw 只是动画待播标记。
  // 「手牌中红色牌与黑色牌数量」按牌面语义必须计入刚摸到的牌；沿用全库
  // visibleHand 过滤 _pendingDraw，会让「结算后补摸 → 调整红黑比例 → 同回合
  // 连发」在动画队列未消费期间整段落空（真实 publish 实机已复现）。
  const duelHand = unit => (unit?.hand || []).filter(c => c);
  const red = card => ["♥", "♦"].includes(card?.suit);
  const black = card => ["♠", "♣"].includes(card?.suit);
  // 与 battle-combat.js 的 statOf 逐字一致（当前属性 = stats + temp*）。
  const stat = (unit, key) => (unit?.stats?.[key] || 0)
    + (key === "attack" ? unit?.tempAttack || 0 : 0)
    + (key === "magic" ? unit?.tempMagic || 0 : 0);
  const log = (state, text) => window.BattleLog?.add?.(state, text);
  const line = (state, unit, name) => window.BattleLines?.skill?.(state, unit, name);
  // 402 收尾同款：入堆前按 _revertSnapshot 还原转换态、再 clean 掉运行时标记，
  // 否则 _romanBloodDrink / battleCourageDone 会随牌进弃牌堆，洗牌重抽后被错误翻倍。
  const safeDiscard = card => {
    const reverted = window.CardUtils?.revertConvertedCopy?.(card) ?? card;
    return window.CardUtils?.clean?.(reverted) ?? reverted;
  };
  const syncMagic = (state, unit) =>
    window.CatherineSkills?.syncMagic?.(state, unit);
  // 458 ⭐【文武双全】成长属性唯一真相源。主干走全库 damageStatKey（决定
  // attackAmount 的加成键）。唯一盲区：三张虚拟战术牌的伤害根本不经过
  // attackAmount —— magicDuel / magicBullet 各自按 statOf(actor,"magic") 直伤，
  // demonInvasion 走攻+魔复合。它们无 scale、damageStatKey 仍返回 attack，
  // 若照此成长会「造成魔力伤害却涨攻击力」，故按三个专属结算字段覆盖。
  // 判据绝不退回 attackType：那是物理/魔法「元素属性」，不是攻/魔基础值。
  // 虚拟【魔杀】等 scale:"magic" 的魔力杀牌走 attackAmount，由 card-utils.js
  // 的 virtual 分支按牌面取键返回 magic，本函数直接透传即可（第五轮修复后
  // 实体与虚拟魔杀都按魔力结算、都涨魔力）。实体牌口径一字不动。
  const growthStatKey = (unit, card) => {
    if (card?._ivandiStatKey) return card._ivandiStatKey;
    if (card?.virtual && (card.magicDuel || card.magicBullet
      || card.demonInvasion)) return "magic";
    const base = window.CardUtils?.damageStatKey?.(unit, card);
    // 459：虚拟副本被剥掉牌面字段时按原牌模板补正；_soulBladeStatKey 等
    // 显式键（追魂之刃重放杀）优先，不能被原牌模板覆盖。
    if (card?.virtual && base === "attack") {
      const key = window.CardUtils?.originalStatKey?.(card);
      if (key === "magic") return key;
    }
    return base;
  };
  // 红黑计数只认四种花色；无花色牌既不计红也不计黑（与 401 无花色牌口径一致）。
  // 463 用户三次重做稿：弃置所有手牌，按弃置牌里红/黑谁多决定虚拟牌。
  // cards 即「将被弃置的全部手牌」，duelHand 不过滤 _pendingDraw，判据与
  // resolveDuel 的弃置范围逐字一致；相等时无法发动（技能按钮置灰），
  // 红多走【与我一战】攻击力伤害，黑多走【魔法对决】魔力伤害，
  // statKey 显式打进虚拟牌供【文武双全】判属性。
  function duelPreview(unit) {
    const cards = duelHand(unit);
    const redCount = cards.filter(red).length;
    const blackCount = cards.filter(black).length;
    const canActivate = cards.length > 0 && redCount !== blackCount;
    const redWins = redCount > blackCount;
    return {
      cards, red: redCount, black: blackCount, canActivate, redWins,
      virtualName: redWins ? D()?.DUEL_RED : D()?.DUEL_BLACK,
      statKey: redWins ? "attack" : "magic",
      reason: !cards.length ? "没有手牌可以弃置"
        : redCount === blackCount ? "弃置的红色牌与黑色牌数量相等，无法发动" : "可发动",
    };
  }
  const canDuel = unit => duelPreview(unit).canActivate;
  // 虚拟牌走 CardUtils.fromEntity（自带 virtual:true），extra 里的下划线字段
  // 在 clean 之后 spread，会原样保留，供伤害载荷透传到【文武双全】。
  const virtualCard = (name, statKey, ownerUid) =>
    window.CardUtils?.fromEntity?.(name, {
      ivandiDuelVirtual: true, _ivandiStatKey: statKey,
      _ivandiOwnerUid: ownerUid, noIntentCost: true,
    });
  return { D, hasSkill, isIvandi, stopped, visibleHand, duelHand, red, black,
    stat, log, line, safeDiscard, syncMagic, growthStatKey, duelPreview,
    canDuel, virtualCard };
})();
