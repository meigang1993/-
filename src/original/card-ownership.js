// 卡牌阵营归属：把「靠 stolenFromUid 反查角色」升级成不可变的阵营级字段。
// 牌堆按阵营共享（battle-setup.teamPile），因此归属只需记录 ally / enemy。
// 现状里 stolenFromUid 是运行时标记：入堆不清、重洗复用同一对象、clean 也不剥除，
// 牌会永久带着旧 uid；一旦该 uid 在 allies/enemies 里找不到，put 就回落 holder，
// 敌方牌会落进我方堆（我方永久占有 / 敌方永久失去），战报阵营也随之分叉。
// 本模块在牌首次结算时固化 originSide，之后即便原主离场也能归还到正确阵营堆。
window.CardOwnership = (() => {
  const unitsOf = battle => [...(battle?.allies || []), ...(battle?.enemies || [])];
  const valid = side => side === "ally" || side === "enemy" ? side : null;
  // 实际入堆的那张牌：就地改写类转换（冰心双刺剑 / 快乐玩具 / 暴走与极速）把
  // 原牌字段搬进 _revertSnapshot，改写态本身不带 stolenFromUid / originSide，
  // 而 put 以还原副本入堆。634 实测：拿改写态判归属会把敌方来源牌落到我方堆、
  // 堆里却躺着带 originSide:"enemy" 的副本，重洗摸出再打出时又漂回敌方堆。
  // 归属判据一律归一化到 landed（无快照时就是原对象，行为不变）。
  const landed = card => window.CardUtils?.revertConvertedCopy?.(card) || card;

  // 634 续轮：convertAs 产物必须继承代价牌的阵营归属。代价牌可能是从敌方
  // 偷来的（stolenFromUid / originSide），而产物是 cloneEntity 从模板生成的
  // 全新实体牌；若不继承，产物打出入堆时按使用者阵营落我方堆，敌方共享堆
  // 没多回这张牌、我方却凭空多一张可洗回重抽的实体牌，偷牌 + 转换一次就让
  // 牌库永久失衡（无脑冲撞等真正走 useCard 入堆的路径尤甚）。
  // 只继承已有字段：我方原生牌无归属 → 产物仍按使用者阵营落堆，行为不变。
  // extra 可显式覆盖（...inherit, ...extra 顺序），保持 convertAs 既有契约。
  function inheritOwnership(costCard) {
    const origin = landed(costCard);
    const out = {};
    if (origin?.stolenFromUid) out.stolenFromUid = origin.stolenFromUid;
    if (origin?.originSide) out.originSide = origin.originSide;
    return out;
  }

  function sideOf(battle, card) {
    const target = landed(card);
    const fixed = valid(target?.originSide);
    if (fixed) return fixed;
    const owner = target?.stolenFromUid
      && unitsOf(battle).find(unit => unit.uid === target.stolenFromUid);
    return valid(owner?.side);
  }

  // 结算时固化：只写一次，之后不可变。原主不在场时不臆测阵营。
  function fix(battle, card) {
    const target = landed(card);
    if (!target || target.originSide || !target.stolenFromUid) return sideOf(battle, card);
    const owner = unitsOf(battle).find(unit => unit.uid === target.stolenFromUid);
    if (owner && valid(owner.side)) target.originSide = owner.side;
    return sideOf(battle, card);
  }

  // 入堆去向：owner 在场用原逻辑；否则按已固化的阵营找同阵营共享牌堆；最后回落 holder。
  function destination(battle, holder, card) {
    const target = landed(card);
    const owner = target?.stolenFromUid
      && unitsOf(battle).find(unit => unit.uid === target.stolenFromUid);
    if (owner) return owner;
    const side = sideOf(battle, card);
    if (side) {
      const list = side === "enemy" ? battle?.enemies : battle?.allies;
      const mate = (list || []).find(unit => unit.side === side) || (list || [])[0];
      if (mate) return mate;
    }
    return holder;
  }

  // 战报阵营必须与 destination 同源：原主在场时按原主，否则才用固化阵营。
  // 否则「读档后 stolenFromUid 丢失、又被重新转交」会出现入堆在我方、
  // 战报却写敌方的分叉（sideOf 无条件优先 originSide 会盖掉在场 owner）。
  function trailSide(battle, card, actor) {
    const target = landed(card);
    const owner = target?.stolenFromUid
      && unitsOf(battle).find(unit => unit.uid === target.stolenFromUid);
    return valid(owner?.side) || sideOf(battle, card)
      || valid(actor?.side) || "ally";
  }

  return { sideOf, fix, destination, trailSide, landed, inheritOwnership };
})();
