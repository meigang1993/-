// 642 四大将盖伊 · 公共判据与工具（316 安全拆分：本模块零依赖，先于五个实现模块装配）
// 单一真相源：isGuy / 手牌可见性 / 黑红牌数 / 实体牌与单体杀 / 淫气上限 / 装备判据。
// 五个实现模块（skills / card-effects / relic-effects / ai / playability）只读这里，
// 不各写一份漂移；用户「创建几个文件防行数」口径。
window.DemonCastleGuyCommon = (() => {
  const log = (s, t) => window.BattleLog?.add?.(s, t);
  const line = (s, u, n, t) => window.BattleLines?.skill?.(s, u, n, t);
  const has = (u, n) => !!u?.skills?.some(k => k.name === n);
  const stopped = u => !!window.MieryulaTimeStop?.isSkillDisabled?.(u);
  const visible = u => (u?.hand || []).filter(c => c && !c._pendingDraw);
  const units = b => (b?.allies || []).concat(b?.enemies || []);
  const isGuy = u => u?.ai === "four_general_guy"
    || u?.id === "four_general_guy" || has(u, "霸龙斩");
  const stateOf = b => window.state?.battle === b ? window.state : { battle: b };
  const equipped = (state, u, name) =>
    !!window.RelicSystem?.hasEquipped?.(state, u, name);
  const BLACK = ["♠", "♣"], RED = ["♥", "♦"];
  const colorCount = (u, color, exclude) => visible(u)
    .filter(c => c !== exclude && color.includes(c.suit)).length;
  const blackCount = (u, exclude) => colorCount(u, BLACK, exclude);
  const redCount = (u, exclude) => colorCount(u, RED, exclude);
  const entityCard = c => !!window.CardUtils?.isEntityCard?.(c);
  const singleKill = c => !!(window.CardUtils?.isSingleKill?.(c)
    || window.CardUtils?.isKillCard?.(c) && !c?.sweep);
  const intentMax = u => Math.min(99, Math.max(1,
    (u?.stats?.bloodlust || 1) + (u?.intentMaxBonus || 0)));
  const handLimit = u => window.BattleRuntimeHelpers?.handLimit?.(u)
    ?? Math.max(0, u?.stats?.handLimit || 0);
  // 642 通用 AI 饰品/技能位屏蔽判据：盖伊两张主动饰品卡全权归专属 AI。
  const activeSkill = (actor, card) => !!isGuy(actor)
    && !!(card?.dragonEyeAxe || card?.dragonQueenMilk);
  // 647【远古记忆】可翻倍的战术牌判据：盖伊专属 AI 与通用 AI 评分共用一份，
  // 避免通用位把「蓄力」当空卡、专属位却判得出伤害战术牌（614 同族口径分叉）。
  const damageTactic = c => !!c && c.type === "tactic" && !c.ancientMemory
    && (c.power > 0 || c.duel || c.magicDuel || c.magicBullet
      || c.demonInvasion || c.hybridAttack || c.pleasureParty);
  return { log, line, has, stopped, visible, units, isGuy, stateOf, equipped,
    BLACK, RED, blackCount, redCount, entityCard, singleKill, intentMax,
    handLimit, activeSkill, damageTactic };
})();
