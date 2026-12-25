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
  // 666 用户四次重做稿：不再弃置手牌，改为「手牌数是全场最多」才发动，
  // 红黑按当前手牌判；cards 即当前全部手牌，duelHand 不过滤 _pendingDraw
  // （draw() 已 push 进 hand，与 458/464 拼杀判据同纪律）。相等时无法发动
  // （技能按钮置灰），红多走【与我一战】攻击力伤害，黑多走【魔法对决】魔力伤害，
  // statKey 显式打进虚拟牌供【文武双全】判属性。
  // 666【全场最多手牌】：与 duelHand 同口径算存活单位手牌，并列最多同样计入
  // （普雷希【女王威压】topHand 同口径）；无 battle 的 VM 夹具不置灰。
  const duelTopHand = (unit, battle) => {
    const b = battle || window.state?.battle;
    if (!b || !unit) return true;
    const all = (b.allies || []).concat(b.enemies || []);
    // 单位不属于这场战斗（夹具 / 跨 battle 载荷 / 存档恢复中的临时单位）时
    // 不与别人的手牌比，避免把另一场战斗的手牌数串进来造成假置灰。
    if (!all.some(item => item && item.uid === unit.uid)) return true;
    const others = all.filter(item => item && item.hp > 0 && item.uid !== unit.uid);
    if (!others.length) return true;
    return duelHand(unit).length >= Math.max(...others.map(item => duelHand(item).length));
  };
  function duelPreview(unit, battle) {
    const cards = duelHand(unit);
    const redCount = cards.filter(red).length;
    const blackCount = cards.filter(black).length;
    // battle 由调用方显式传入（UI 置灰 / canPlay / 结算各自持有自己的 battle），
    // 不退回全局 window.state：否则夹具、存档恢复与跨 battle 载荷会串到另一场
    // 战斗的单位手牌上，出现「红多本可发动却被判手牌非全场最多」的假置灰。
    const top = duelTopHand(unit, battle);
    const canActivate = top && cards.length > 0 && redCount !== blackCount;
    const redWins = redCount > blackCount;
    return {
      cards, red: redCount, black: blackCount, top, canActivate, redWins,
      virtualName: redWins ? D()?.DUEL_RED : D()?.DUEL_BLACK,
      statKey: redWins ? "attack" : "magic",
      reason: !top ? "手牌数不是全场最多，无法发动"
        : !cards.length ? "没有手牌"
          : redCount === blackCount ? "红色牌与黑色牌数量相等，无法发动" : "可发动",
    };
  }
  const canDuel = (unit, battle) => duelPreview(unit, battle).canActivate;
  // 虚拟牌走 CardUtils.fromEntity（自带 virtual:true），extra 里的下划线字段
  // 在 clean 之后 spread，会原样保留，供伤害载荷透传到【文武双全】。
  // 669：duelStatKey 与实体模板同源显式打进虚拟牌，红多→攻击力单体杀拼
  // 【与我一战】、黑多→魔力单体杀拼【魔法对决】；剥字段形态也不退化成
  // 「无需拼杀直接打伤害」，文武决斗始终走真实拼杀链、有反噬危险。
  const virtualCard = (name, statKey, ownerUid) =>
    window.CardUtils?.fromEntity?.(name, {
      ivandiDuelVirtual: true, _ivandiStatKey: statKey,
      duelStatKey: statKey,
      _ivandiOwnerUid: ownerUid, noIntentCost: true,
    });
  return { D, hasSkill, isIvandi, stopped, visibleHand, duelHand, red, black,
    stat, log, line, safeDiscard, syncMagic, growthStatKey, duelTopHand,
    duelPreview, canDuel, virtualCard };
})();
