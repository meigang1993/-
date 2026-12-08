// 402【罗曼 · 血之狂暴】独立运行时（378 安全拆分口径）。
// 只负责出牌阶段的满血单档发动：挂起面板 / 实时置灰判据 / 弃置所有非【杀】牌 /
// X=弃置后实际保留的【杀】牌数 / 淫气上限加成与重置。聚合层 roman-skills.js
// 转发三个同名入口，对外 window.RomanSkills.* 一字未变。
// 402 收尾两处真 BUG 也落在这里：① 满血判据统一走 BattleHpValue（clean 掉
// 74.99999999999999 这类 IEEE754 尾巴，避免显示满血却被判未满）；② 弃置的牌
// 先还原转换态再剥运行时下划线字段，防止 _romanBloodDrink 等标记随牌进弃牌堆、
// 洗牌重抽后被错误翻倍且不可响应。
window.RomanRage = (() => {
  const D = () => window.GameDataRoman;
  const hasSkill = (unit, name) => !!unit
    && (unit.skills || []).some(s => s && s.name === name);
  const stopped = unit => !!window.MieryulaTimeStop?.isSkillDisabled?.(unit);
  const log = (state, text) => window.BattleLog?.add?.(state, text);
  const line = (state, unit, name) => window.BattleLines?.skill?.(state, unit, name);
  const unitOf = (b, uid) => b?.allies?.concat(b?.enemies || [])
    .find(u => u && u.uid === uid);
  const visibleHand = unit => (unit?.hand || [])
    .filter(c => c && !c._pendingDraw);
  const intentMax = unit => Math.min(99, Math.max(1,
    (unit?.stats?.bloodlust || 1) + (unit?.intentMaxBonus || 0)));
  const isRoman = unit => !!unit && unit.ref === "roman" && unit.hp > 0;
  // 入堆副本：先按 card-utils 的 _revertSnapshot 还原「获得即转换」的牌，
  // 再 clean 掉全部运行时下划线字段。直接 clean 会丢 _revertSnapshot，
  // 让【刺杀】这类转换产物混进牌库、原牌永久消失（card-utils 注释同款坑）。
  const safeDiscard = card => {
    const reverted = window.CardUtils?.revertConvertedCopy?.(card) ?? card;
    return window.CardUtils?.clean?.(reverted) ?? reverted;
  };

  // 402：生命值未满时弹窗照常出现、发动按钮置灰；判据渲染时按当前 hp 实时算，
  // 挂起期间被治疗回满血后下一次 render 自动解除置灰。
  function playPhaseStart(state, unit) {
    const b = state?.battle;
    // 敌方侧（剧情镜像/测试）不挂 picker，否则 AI 出牌会被无人可解的 locked 卡住。
    if (!isRoman(unit) || unit.side !== "ally" || !b || stopped(unit)
      || !hasSkill(unit, "血之狂暴")) return;
    if (b.romanRagePicker || unit.romanRageRoundNo === b.roundNo) return;
    b.romanRagePicker = { uid: unit.uid, roundNo: b.roundNo };
    b.locked = true;
    log(state, `${unit.name} 可以发动血之狂暴：损失当前50%生命值并弃置所有非【杀】牌手牌。`);
  }

  // 满血才可发动；损失 50% 当前生命值且扣完必须存活；X = 弃置所有非【杀】牌后
  // 「以此法保留」的【杀】牌数。每次调用都读当前 unit，供 UI 重渲染与结算双重校验。
  function rageOptionState(unit) {
    if (!unit) return null;
    const H = window.BattleHpValue;
    const maxHp = H?.maxHp?.(unit) ?? Number(unit.maxHp ?? unit.stats?.maxHp ?? 0);
    const hp = H?.hp?.(unit) ?? Number(unit.hp ?? 0);
    const full = maxHp > 0 && hp >= maxHp;
    const pct = Number(D()?.rageRule?.lossPct ?? 50);
    const loss = Math.max(1, Math.round(hp * pct / 100));
    const hand = visibleHand(unit);
    const keepKills = hand.filter(c => window.CardUtils?.isKillCard?.(c)).length;
    return { full, loss, pct, keepKills, discardCount: hand.length - keepKills,
      bonus: keepKills, disabled: !full || loss >= hp };
  }

  // index=null 为放弃；0 为发动。返回 true 表示本次选择被消费。
  function chooseRage(state, index) {
    const b = state?.battle, p = b?.romanRagePicker;
    if (!p) return false;
    const unit = unitOf(b, p.uid);
    // 400 复查五：挂起后才被时停时 playPhaseStart 守卫已过，这里补判并清挂起/锁定。
    if (unit && stopped(unit)) {
      b.romanRagePicker = null; b.locked = false;
      log(state, `${unit.name} 被时停，无法发动血之狂暴。`);
      return true;
    }
    const picked = index != null;
    if (picked && Number(index) !== 0) return false;
    // 402：结算入口再按当前状态判一次，生命值未满时拒绝，防置灰按钮被绕过。
    const preview = picked ? rageOptionState(unit) : null;
    if (picked && (!preview || preview.disabled)) return false;
    b.romanRagePicker = null; b.locked = false;
    if (!unit) return true;
    unit.romanRageRoundNo = p.roundNo;
    if (!picked) { log(state, `${unit.name} 放弃发动血之狂暴。`); return true; }

    // 代价 ① 损失当前 50% 生命值（扣完必须存活，上面已校验），走统一伤害写回
    // 避免 hp 小数尾巴；② 弃置所有非【杀】牌手牌（待摸牌不是手牌，保留）。
    const H = window.BattleHpValue;
    unit.hp = H?.applyDamage?.(unit, preview.loss) ?? (unit.hp - preview.loss);
    const kept = [], discards = [];
    (unit.hand || []).forEach(card => {
      if (!card || card._pendingDraw || window.CardUtils?.isKillCard?.(card)) kept.push(card);
      else discards.push(card);
    });
    unit.hand = kept;
    // 手牌数组被重建，旧的选牌/弃牌索引一律失效，避免后续出牌指向错牌。
    b.selectedCardIndex = null; b.selectedCostCardIndex = null;
    b.selectedSkillCard = null; b.selectedBagIndexes = null; b.discardPick = null;
    if (discards.length) {
      window.BattleCards?.putMany?.(b, unit, discards.map(safeDiscard),
        "discard", { showDiscard: true });
      window.CatherineSkills?.syncMagic?.(state, unit);
    }
    // X 按「弃置之后实际保留」的【杀】牌数算，不用发动前预览值。
    const keepKills = visibleHand(unit)
      .filter(c => window.CardUtils?.isKillCard?.(c)).length;
    unit.intentMaxBonus = (unit.intentMaxBonus || 0) + keepKills;
    unit.intent = intentMax(unit);
    window.BattleEffects?.pushFloat?.(b, unit.uid, "hp-loss", preview.loss);
    line(state, unit, "血之狂暴");
    log(state, `${unit.name} 发动血之狂暴，损失50%当前生命值（${preview.loss}点），弃置${discards.length}张非【杀】牌，`
      + `保留${keepKills}张【杀】牌；本回合淫气上限+${keepKills}并重置淫气（当前淫气 ${unit.intent}/${intentMax(unit)}）。`);
    return true;
  }

  return { playPhaseStart, rageOptionState, chooseRage, safeDiscard, intentMax };
})();
