window.RuinsEnemySkills = (() => {
  // 惰性解析：避免依赖打包顺序（曾因 enemy 在 grunt 之前加载而永久为空）
  const grunt = new Proxy({}, { get: (_, key) => window.RuinsGruntSkills?.[key] });
  const dragon = new Proxy({}, { get: (_, key) => window.RuinsDragonSkills?.[key] });
  const witherer = new Proxy({}, { get: (_, key) => window.RuinsWithererSkills?.[key] });
  const elite = new Proxy({}, { get: (_, key) => window.RuinsEliteSkills?.[key] });
  const log = (state, text) => window.BattleLog?.add?.(state, text);

  const isRuins = unit => typeof unit?.ai === "string" && unit.ai.startsWith("ruins_");

  function prepare(state, unit, damage) {
    if (!isRuins(unit)) return;
    dragon?.prepare?.(state, unit);
    grunt?.tankPrepare?.(state, unit, damage);
    elite?.prepare?.(state, unit, damage);
  }

  // damage 透传：潜影背刺已改到结束阶段发动，需要真实的伤害结算函数。
  function endTurn(state, unit, damage) {
    if (!isRuins(unit) && unit?.side !== "ally") return;
    grunt?.endTurn?.(state, unit);
    dragon?.endTurn?.(state, unit);
    witherer?.endTurn?.(state, unit);
    elite?.endTurn?.(state, unit, damage);
  }

  function beforeKillUsed(state, actor, card) {
    if (!isRuins(actor)) return;
    grunt?.beforeKillUsed?.(state, actor, card);
    dragon?.beforeKillUsed?.(state, actor, card);
  }

  function beforeKillTargeted(state, actor, target, card) {
    grunt?.beforeKillTargeted?.(state, actor, target, card);
    if (!isRuins(actor) && !isRuins(target)) return;
    elite?.beforeKillTargeted?.(state, actor, target, card);
  }

  // 供目标选择环节调用：某些敌人（如隐身中的希尔德）不可被指定为实体单体【杀】
  // 的目标；虚拟杀不受此限，判定口径在 RuinsEliteSkills.blocksKillTarget 内收口。
  function blocksKillTarget(target, card) {
    return !!elite?.blocksKillTarget?.(target, card);
  }

  function modifyDamage(state, target, amount, card) {
    let result = amount;
    if (isRuins(target)) {
      result = elite?.modifyDamage?.(state, target, result, card) ?? result;
    }
    return result;
  }

  function beforeHeal(state, target, amount, actor, card, damage) {
    return isRuins(target)
      ? elite?.beforeHeal?.(state, target, amount, actor, card, damage) ?? amount
      : amount;
  }

  function afterDamage(state, actor, target, card, hpLoss, damage, directDamage = null) {
    grunt?.afterDamage?.(state, actor, target, card, hpLoss);
    if (isRuins(actor) || isRuins(target)) {
      dragon?.afterDamage?.(state, actor, target, card, hpLoss, damage, directDamage);
      witherer?.afterDamage?.(state, actor, target, card, hpLoss, damage);
    }
  }

  function afterDodged(state, actor, target, card) {
    elite?.afterDodged?.(state, actor, target, card);
  }

  function beforeCardPlayed(state, actor, card) {
    dragon?.beforeCardPlayed?.(state, actor, card);
  }

  function allyTurnStart(state, unit) {
    dragon?.allyTurnStart?.(state, unit);
  }

  function aiMove(state, actor, team, foes, hand, canPlay, context) {
    if (!isRuins(actor)) return null;
    // 时停（米尔尤拉【神奇怀表】）：技能失效。杂兵/精英/巨龙的自主动作
    // 不走 canPlay，若这里不拦，被时停的敌人照样会用地雷、狙击、炮击。
    if (window.MieryulaTimeStop?.isSkillDisabled?.(actor)) return null;
    const moves = [
      () => grunt?.landmineMove?.(state, actor),
      () => grunt?.sniperMove?.(state, actor),
      () => grunt?.tankMove?.(state, actor),
      () => grunt?.landmineRpsMove?.(state, actor),
      () => elite?.helicopterMove?.(state, actor),
      () => elite?.carrierRamMove?.(state, actor),
      () => dragon?.aiMove?.(state, actor),
    ];
    for (const move of moves) {
      const result = move();
      if (result) return result;
    }
    return null;
  }

  // 前置守卫：供出牌流程在打印「XX 使用YY」日志之前调用。
  // 通用日志先于技能效果打印，若不在日志前拦截，守卫命中时会留下
  // 「使用了N次但只生效一次」的误导性日志。
  // battle 必须由调用方传入：317 起登记表里有按「回合号」比较的 SPECIAL 项
  // （pakikiGlove / pakikiHappyDream / speedAssault）。漏传时 battle?.turn 为
  // undefined，而 actor.usedXxxTurn 初始也是 undefined，undefined === undefined
  // 会恒为 true → 帕琦琦的【快乐梦境】【淫技技师手套】在真实 useCard 链路里
  // 一次都发不出去（AI 能选、日志没有、牌未消耗）。320 英雄级真实战斗复测查出。
  function isSkillBlocked(actor, card, battle = window.state?.battle) {
    // 统一走 SkillOncePerTurn 登记表：全项目「出牌阶段限一次」只有一份登记，
    // 新增技能不必再来这里补分支（旧的三条已并入登记表）。
    // 缺登记表时直接抛错而非静默放行（静默=用过了还能用，且无报错）。
    const registry = window.SkillOncePerTurn;
    if (!registry?.blocked) {
      throw new Error("[skill-once-per-turn] 登记表未装配："
        + "skill-once-per-turn.js 必须先于 ruins-enemy-skills.js 加载");
    }
    return !!registry.blocked(actor, card, battle);
  }

  function useSkillCard(state, actor, target, card, damage) {
    if (card?.ruinsPlaceLandmine) return runUse(() => grunt?.usePlaceLandmine?.(state, actor, target));
    if (card?.ruinsSnipe) return runUse(() => grunt?.useSnipe?.(state, actor, target));
    if (card?.ruinsTankShell) return runUse(() => grunt?.useTankShell?.(state, actor));
    if (card?.ruinsLandmineRps) return runUse(() => grunt?.useLandmineRps?.(state, actor));
    return false;
  }

  // 透传技能函数的返回值：守卫命中（出牌阶段限一次）时须返回 false，
  // 否则外层会误判为「打出成功」并打印使用日志，出现「用了三次但只生效一次」的噪音。
  function runUse(action) { return !!action(); }

  function battleStart(state) {
    (state.battle?.enemies || []).filter(isRuins).forEach(unit => {
      if (unit.ai === "ruins_dragon") { unit.ruinsHitsThisTurn = 0; unit.ruinsGunFired = false; }
    });
  }

  return {
    prepare, endTurn, beforeKillUsed, beforeKillTargeted, blocksKillTarget, modifyDamage,
    beforeHeal,
    afterDamage, afterDodged, beforeCardPlayed, allyTurnStart,
    aiMove, useSkillCard, isSkillBlocked, battleStart,
    landmineRps: {
      playPhaseStart: (state, unit) => grunt?.playPhaseStart?.(state, unit),
      open: (state, unit) => grunt?.openLandmineRps?.(state, unit),
      resolveChoice: (state, choice) => grunt?.resolveLandmineRpsChoice?.(state, choice),
      confirm: state => grunt?.confirmLandmineRps?.(state),
      skip: state => grunt?.skipLandmineRps?.(state),
    },
  };
})();
