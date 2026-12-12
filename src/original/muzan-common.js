// 450【鬼舞辻无零】共享判据：三个技能子模块与聚合层共用，避免口径分裂。
// 只依赖 window 上已装配的通用模块，加载期零副作用。
window.MuzanCommon = (() => {
  const D = () => window.GameDataMuzan;
  const hasSkill = (unit, name) => !!unit
    && (unit.skills || []).some(s => s && s.name === name);
  const isMuzan = unit => !!unit && unit.ref === "muzan" && unit.hp > 0;
  const stopped = unit => !!window.MieryulaTimeStop?.isSkillDisabled?.(unit);
  const visibleHand = unit => (unit?.hand || []).filter(c => c && !c._pendingDraw);
  // 463：血墙「弃置所有【杀】牌」的判据不能沿用 visibleHand。准备阶段刚摸到 /
  // 技能生成的杀牌带 _pendingDraw（动画未播），visibleHand 会把它们过滤掉，
  // 实测「手牌里只有这类杀牌」时 killCards=0 → canActivate=false → 发动/跳过
  // 按钮根本不弹，玩家没得选就被跳过准备阶段。458 的 duelHand 已按同一坑修过，
  // 血墙这里对齐：判据按牌面语义计入全部手牌，与 activate 的弃置范围逐字一致。
  const wallHand = unit => (unit?.hand || []).filter(c => c);
  const killCards = unit => wallHand(unit)
    .filter(c => !!window.CardUtils?.isKillCard?.(c));
  // 与 battle-combat.js 的 statOf 逐字一致（当前属性 = stats + temp*）；
  // 成长技直接改战斗单位 stats 基础值，这里会自动读到成长后的数值。
  // BattleRuntimeHelpers 并不导出 stat，旧写法可选链恒为 undefined 走 fallback，
  // 行为虽等价但会让人误以为另有口径，直接写死避免以后改出漂移。
  const stat = (unit, key) => (unit?.stats?.[key] || 0)
    + (key === "attack" ? unit?.tempAttack || 0 : 0)
    + (key === "magic" ? unit?.tempMagic || 0 : 0);
  const red = card => ["♥", "♦"].includes(card?.suit);
  const black = card => ["♠", "♣"].includes(card?.suit);
  const log = (state, text) => window.BattleLog?.add?.(state, text);
  const line = (state, unit, name) => window.BattleLines?.skill?.(state, unit, name);
  const float = (battle, uid, kind, amount) =>
    window.BattleEffects?.pushFloat?.(battle, uid, kind, amount);
  // 402 收尾同款：入堆前先按 _revertSnapshot 还原转换态（直接 clean 会丢它，
  // 让【刺杀】混进牌库、原牌永久消失），再 clean 掉全部运行时标记。
  // 否则 _romanBloodDrink / battleCourageDone 会随牌进弃牌堆，洗牌重抽后
  // 被错误翻倍且不可响应、或【战斗之勇】永久不再摸牌。
  const safeDiscard = card => {
    const reverted = window.CardUtils?.revertConvertedCopy?.(card) ?? card;
    return window.CardUtils?.clean?.(reverted) ?? reverted;
  };
  // 全库弃牌纪律：重建手牌数组后同步魔力增幅（402 血之狂暴同款）。
  const syncMagic = (state, unit) =>
    window.CatherineSkills?.syncMagic?.(state, unit);
  return { D, hasSkill, isMuzan, stopped, visibleHand, wallHand, killCards,
    stat, red, black, log, line, float, safeDiscard, syncMagic };
})();
