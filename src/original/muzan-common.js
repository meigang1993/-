// 450【鬼舞辻无零】共享判据：三个技能子模块与聚合层共用，避免口径分裂。
// 只依赖 window 上已装配的通用模块，加载期零副作用。
window.MuzanCommon = (() => {
  const D = () => window.GameDataMuzan;
  const hasSkill = (unit, name) => !!unit
    && (unit.skills || []).some(s => s && s.name === name);
  const isMuzan = unit => !!unit && unit.ref === "muzan" && unit.hp > 0;
  const stopped = unit => !!window.MieryulaTimeStop?.isSkillDisabled?.(unit);
  const visibleHand = unit => (unit?.hand || []).filter(c => c && !c._pendingDraw);
  const killCards = unit => visibleHand(unit)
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
  return { D, hasSkill, isMuzan, stopped, visibleHand, killCards,
    stat, red, black, log, line, float, safeDiscard, syncMagic };
})();
