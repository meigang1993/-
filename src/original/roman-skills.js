// 400【罗曼】技能运行时：血之狂暴四档弹窗 / 饮欲而战翻倍不可响应 / 准备杀戮觉醒。
// 设计纪律：① 觉醒只改战斗单位 unit.skills / unit.art，绝不改 state.chars 模板
// （286 征服欲望曾因改模板造成存档里角色永久觉醒态）；② 血之狂暴的淫气上限加成
// 用 intentMaxBonus（battle-ai-tactics 的同一字段），回合开始与结束都清；
// ③ 饮欲而战条件在「指定目标」时一次性标记到 card 上，下划线字段由
// CardUtils.clean 剥除，不会污染弃牌堆重洗；④ 时停归属方禁用全部三个技能。
window.RomanSkills = (() => {
  const D = () => window.GameDataRoman;
  const hasSkill = (unit, name) => !!unit
    && (unit.skills || []).some(s => s && s.name === name);
  const stopped = unit => !!window.MieryulaTimeStop?.isSkillDisabled?.(unit);
  const log = (state, text) => window.BattleLog?.add?.(state, text);
  const line = (state, unit, name) => window.BattleLines?.skill?.(state, unit, name);
  const unitOf = (b, uid) => b?.allies?.concat(b?.enemies || [])
    .find(u => u && u.uid === uid);
  const handLimit = unit => window.BattleRuntimeHelpers?.handLimit?.(unit)
    ?? Math.max(0, unit?.stats?.handLimit || 0);
  const visibleHand = unit => (unit?.hand || [])
    .filter(c => c && !c._pendingDraw);
  const intentMax = unit => Math.min(99, Math.max(1,
    (unit?.stats?.bloodlust || 1) + (unit?.intentMaxBonus || 0)));
  const isRoman = unit => !!unit && unit.ref === "roman" && unit.hp > 0;
  const isSpecialSkin = (state, unit) => {
    const skin = window.SkinSystem?.byId?.(state?.equippedSkins?.roman)
      || window.SkinSystem?.byId?.(state?.testSkins?.roman);
    return !!skin?.specialIllustration || unit?.art === D()?.ARTS?.special;
  };

  // ── 准备杀戮：只给战斗单位挂两个既有技能效果，不改角色模板 ──
  function awaken(state, unit, viaPreshi) {
    if (!isRoman(unit) || unit.romanAwakened || !hasSkill(unit, "准备杀戮")) return false;
    // 400 复查五：时停按技能归属方禁用全部三个技能。普雷希在队「开局直接觉醒」
    // 走 battleStart，此前没经过 afterDamage 的 stopped 检查；不在这里补，
    // 被时停的罗曼开局照样拿到两个派生技能与觉醒立绘。
    if (stopped(unit)) return false;
    const d = D(); if (!d) return false;
    unit.romanAwakened = true;
    const gained = (d.derivedSkills || []).map(s => ({ ...s }));
    unit.skills = (unit.skills || [])
      .filter(s => !["战斗之勇", "嗜血杀戮"].includes(s?.name))
      .concat(gained);
    const special = isSpecialSkin(state, unit);
    unit.art = special ? d.ARTS.awakenedSpecial : d.ARTS.awakened;
    unit.avatar = unit.art;
    line(state, unit, viaPreshi ? "准备杀戮·普雷希" : "准备杀戮");
    log(state, `${unit.name} 发动准备杀戮，获得【战斗之勇】与【嗜血杀戮】`
      + (viaPreshi ? "（普雷希在队伍中，游戏开始时直接发动）。" : "。"));
    return true;
  }

  // ── 战斗开始：队伍里有普雷希则开局直接觉醒 ──
  function battleStart(state) {
    const b = state?.battle; if (!b) return;
    const preshi = (b.allies || []).some(u => u && u.ref === D()?.PRESH_ID && u.hp > 0);
    if (!preshi) return;
    (b.allies || []).filter(u => isRoman(u) && !stopped(u))
      .forEach(u => awaken(state, u, true));
  }

  // ── 出牌阶段开始：挂起四档选择（玩家可放弃） ──
  function playPhaseStart(state, unit) {
    const b = state?.battle;
    // 只对玩家侧弹窗：敌方侧（剧情镜像/测试）不挂 picker，
    // 否则 advanceToInput 会继续跑 AI 出牌，locked 却没人来解。
    if (!isRoman(unit) || unit.side !== "ally" || !b || stopped(unit)
      || !hasSkill(unit, "血之狂暴")) return;
    if (b.romanRagePicker || unit.romanRageRoundNo === b.roundNo) return;
    b.romanRagePicker = { uid: unit.uid, roundNo: b.roundNo };
    b.locked = true;
    log(state, `${unit.name} 可以发动血之狂暴：选择损失当前生命值的比例。`);
  }

  // 生命值不足以支付（扣完必须存活）的档位返回 null，UI 据此置灰。
  function lossOf(unit, opt) {
    if (!unit || !opt) return null;
    const loss = Math.max(1, Math.round(unit.hp * opt.pct / 100));
    return unit.hp - loss > 0 ? loss : null;
  }
  function rageOptionState(unit, index) {
    const opt = D()?.rageOptions?.[index];
    if (!opt) return null;
    return { ...opt, loss: lossOf(unit, opt), disabled: lossOf(unit, opt) == null };
  }

  // index=null 为放弃；返回 true 表示本次选择被消费。
  function chooseRage(state, index) {
    const b = state?.battle, p = b?.romanRagePicker;
    if (!p) return false;
    const unit = unitOf(b, p.uid);
    // 400 复查五：picker 挂起期间才被施加时停（敌方时停 / 恢复链 / 剧情预设）
    // 时，playPhaseStart 那道守卫已经过去，chooseRage 必须补判；同时清掉
    // 挂起与锁定，否则战斗会卡在「有弹窗但没人能解」的 locked 状态。
    if (unit && stopped(unit)) {
      b.romanRagePicker = null;
      b.locked = false;
      log(state, `${unit.name} 被时停，无法发动血之狂暴。`);
      return true;
    }
    let picked = null;
    if (index != null) {
      picked = rageOptionState(unit, Number(index));
      if (!picked || picked.disabled) return false;
    }
    b.romanRagePicker = null;
    b.locked = false;
    if (!unit) return true;
    unit.romanRageRoundNo = p.roundNo;
    if (!picked) { log(state, `${unit.name} 放弃发动血之狂暴。`); return true; }
    unit.hp -= picked.loss;
    unit.intentMaxBonus = (unit.intentMaxBonus || 0) + picked.bonus;
    unit.intent = intentMax(unit);
    window.BattleEffects?.pushFloat?.(b, unit.uid, "hp-loss", picked.loss);
    line(state, unit, "血之狂暴");
    log(state, `${unit.name} 发动血之狂暴，损失${picked.pct}%当前生命值`
      + `（${picked.loss}点），本回合淫气上限+${picked.bonus}并重置淫气`
      + `（当前淫气 ${unit.intent}/${intentMax(unit)}）。`);
    return true;
  }

  // ── 饮欲而战：指定目标时判定并标记该实体【杀】 ──
  function markBloodDrink(state, actor, target, card) {
    // 同一张牌本次使用已判定过（追魂之刃重放 / 直伤链补判定）→ 幂等，不重写日志。
    if (card?._romanBloodDrink) return true;
    if (!isRoman(actor) || !card || !hasSkill(actor, "饮欲而战")) return false;
    if (stopped(actor) || card.virtual) return false;
    if (!(window.CardUtils?.isKillCard?.(card) || card.type === "slash")) return false;
    if (visibleHand(actor).length >= handLimit(actor)) return false;
    card._romanBloodDrink = true;
    line(state, actor, "饮欲而战");
    log(state, `${actor.name} 的饮欲而战生效：此实体【杀】伤害翻倍且不可响应。`);
    return true;
  }
  // 400 复查三：攻击流程之外的直伤实体杀（【淫杀】经 TenriPakikiCards 直连
  // BattleSystem.damage）绕过 prepareSlash / attackAmount，原实现完全不触发
  // 饮欲而战；但 CardUtils 的实体判据认它（与锁魂镰刀同口径）。
  // 按项目「统一伤害结算链」纪律在 resolveDamage 入口补一次判定。
  // 两条路径的翻倍责任要分清，否则同一张牌被连锁 / 重放多段结算时会出现
  // 「第一段 10、第二段 5」的不一致（复查三 F1）：
  //   · 攻击流程：attackAmount 里 modifySlashDamage 每段各乘 2，并写
  //     _romanFlowDoubled 标记「本牌由攻击流程负责」，直伤入口直接跳过；
  //   · 直伤路径：没有 attackAmount，首次判定挂标记并乘 2，后续每段看到
  //     标记但无 _romanFlowDoubled，照样各乘 2，日志只写一次。
  function resolveDirectDrink(state, actor, target, card, amount) {
    if (!card || !isRoman(actor)) return amount;
    if (card._romanFlowDoubled) return amount;
    if (card._romanBloodDrink) return amount * 2;
    if (!window.CardUtils?.isEntityKillCard?.(card)) return amount;
    return markBloodDrink(state, actor, target, card) ? amount * 2 : amount;
  }
  function modifySlashDamage(state, actor, target, amount, card) {
    if (!card?._romanBloodDrink) return amount;
    // 声明攻击流程已负责本牌的翻倍，避免统一伤害链的直伤补判定重复乘 2。
    card._romanFlowDoubled = true;
    return amount * 2;
  }
  function suppressesResponse(state, actor, target, card) {
    return !!card?._romanBloodDrink;
  }

  // ── 击杀敌方一名角色后觉醒（挂在伤害后触发器，actor=伤害来源） ──
  function afterDamage(state, actor, target, card, hpLoss) {
    if (!isRoman(actor) || stopped(actor) || !target || target.hp > 0) return false;
    // 400 复查三：只对「本次造成生命值伤害后击杀」觉醒。对已阵亡目标的
    // 补刀 hpLoss=0，不该算作一次新的击杀（首次击杀被时停禁用时尤其明显）。
    if (!(hpLoss > 0)) return false;
    if (target.side === actor.side) return false;
    if (window.SakuraRisaSkills?.pendingRevival?.(target)) return false;
    return awaken(state, actor, false);
  }

  // 回合开始 / 结束都清本回合上限加成，避免时停跳过结束阶段时残留。
  function clearRageBonus(unit) {
    if (!unit || unit.ref !== "roman") return;
    unit.intentMaxBonus = 0;
  }
  return { awaken, battleStart, playPhaseStart, chooseRage, rageOptionState,
    markBloodDrink, resolveDirectDrink, modifySlashDamage, suppressesResponse,
    afterDamage, clearRageBonus, intentMax, visibleHand, handLimit, isSpecialSkin };
})();
