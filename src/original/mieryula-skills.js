// 米尔尤拉（嗜血公主）技能：渴血杀戮 / 神奇怀表，以及【无谋霸姬】的转发。
// 独立成模块是为了不让 battle-combat.js 等大文件继续膨胀；
// 时停标记在 mieryula-time-stop.js，战术牌免疫在 mieryula-tactic-immunity.js。
window.MieryulaSkills = (() => {
  // 与 skill-once-per-turn 同一口径：缺文件时直接抛错，而不是静默放行。
  function TS() {
    const stop = window.MieryulaTimeStop;
    if (!stop?.mark) throw new Error(
      "[mieryula-time-stop] 时停模块未装配：mieryula-time-stop.js 必须先于 mieryula-skills.js 加载");
    return stop;
  }
  const alive = unit => !!unit && unit.hp > 0;
  const isMieryula = unit => unit?.ref === "mieryula" || unit?.id === "mieryula";
  const attackOf = unit => (unit?.stats?.attack || 0) + (unit?.tempAttack || 0);
  const allUnits = battle => (battle?.allies || []).concat(battle?.enemies || []);
  const line = (state, unit, name, target) =>
    window.BattleLines?.skill(state, unit, name, target);
  // 无谋霸姬（战术牌免疫 / 无法使用战术牌 / 无战术牌时伤害翻倍）已拆到
  // mieryula-tactic-immunity.js，此处只做转发，既有调用点无需改动。
  // 与 skill-once-per-turn 同一口径：缺文件时直接抛错，而不是静默放行。
  const immunity = () => {
    const mod = window.MieryulaTacticImmunity;
    if (!mod?.immunizesTactic) throw new Error(
      "[mieryula-tactic-immunity] 未装配：mieryula-tactic-immunity.js"
      + " 必须先于 mieryula-skills.js 加载");
    return mod;
  };

  // ------------------------------------------------------- 渴血杀戮（主动）
  // 可选牌名：全部正式【杀】牌（与温蒂【解答迷惑】的牌池同源）。
  function slashPool(state) {
    return window.BattleCommonHelpers.uniqueCardPool(state, "slash");
  }
  // 本回合每项限一次：已选过的牌名不再出现在选项里。
  function availableSlashNames(state, actor) {
    const used = actor?.mieryulaBloodthirstUsed || {};
    return slashPool(state).filter(card => !used[card.name]).map(card => card.name);
  }
  function openBloodthirst(state, actor) {
    if (!availableSlashNames(state, actor).length) return false;
    state.battle.mieryulaBloodthirstPicker = { uid: actor.uid, cardName: null };
    state.battle.locked = true;
    return true;
  }
  function chooseBloodthirstCard(state, name) {
    const battle = state?.battle;
    const picker = battle?.mieryulaBloodthirstPicker;
    const actor = picker && allUnits(battle).find(u => u.uid === picker.uid);
    if (!picker || !actor || picker.cardName) return false;
    if (!availableSlashNames(state, actor).includes(name)) return false;
    picker.cardName = name;
    // 728【全体牌点击选择后无法直接发动】：【流星杀】【大乱杀】【机枪扫杀】等
    // 群体/无目标杀牌本就不该再要求玩家点一名敌方角色，此前统一走
    // 「选牌名 → 点敌人」两段，选完全体牌名后提示条仍要点人，像没接上效果。
    // 这里按原牌模板的 targetless / sweep 判据直接打出，目标取首个存活敌人
    // 作结算锚点，群体结算链照常打全体；单体牌仍保留点敌方角色环节。
    const template = window.CardUtils?.fromEntity?.(name);
    if (template?.targetless || window.CardUtils?.isGroupTargetCard?.(template)) {
      const anchor = (battle.enemies || []).find(u => alive(u));
      if (anchor) return useBloodthirstVirtual(state, anchor.uid,
        { useCard: window.BattleSystem?.useCard });
    }
    return true;
  }
  // 玩家点敌方角色后真正打出这张虚拟牌；不消耗淫气。
  function useBloodthirstVirtual(state, targetUid, ctx) {
    const battle = state?.battle;
    const picker = battle?.mieryulaBloodthirstPicker;
    const actor = picker && allUnits(battle).find(u => u.uid === picker.uid);
    if (!picker?.cardName || !actor) return false;
    const target = (battle.enemies || []).find(u => u.uid === targetUid && alive(u));
    if (!target) return false;
    const name = picker.cardName;
    const card = window.CardUtils?.fromEntity(name, {
      virtual: true, _skill: true, _skipHandMove: true,
      mieryulaBloodthirstVirtual: true, noBloodlustCost: true,
    });
    if (!card) return false;
    battle.mieryulaBloodthirstPicker = null;
    battle.locked = false;
    actor.mieryulaBloodthirstUsed ||= {};
    actor.mieryulaBloodthirstUsed[name] = true;
    line(state, actor, "渴血杀戮", target);
    window.BattleLog?.add(state,
      `${actor.name} 将鲜血化作${name}，视为使用一张虚拟${name}且不消耗淫气。`);
    ctx?.useCard?.(state, actor, target, card);
    return true;
  }
  function cancelBloodthirst(state) {
    const battle = state?.battle;
    if (!battle?.mieryulaBloodthirstPicker) return false;
    battle.mieryulaBloodthirstPicker = null;
    battle.locked = false;
    return true;
  }

  // ------------------------------------------------- 技能牌入口（战斗分发）
  function handleSpecialCard(state, actor, target, card, deps, ctx) {
    if (!isMieryula(actor) || !alive(actor)) return false;
    if (!state?.battle) return false;

    // 神奇怀表：限定技，指定所有敌方角色并施加时停。
    if (card?.mieryulaTimeStop) {
      if (actor.usedMieryulaTimeStop) return true;
      actor.usedMieryulaTimeStop = true;
      line(state, actor, "神奇怀表");
      // 373：技能卡 target=self，record 拒绝自我目标；效果是对全体敌方施加时停标记
      // （无伤害载荷），补一条全体线。目标口径与 TS().mark 的 battle.enemies 完全一致。
      window.BattleTargetLine?.mark?.(state, actor,
        (state.battle.enemies || []).filter(u => u && u.hp > 0), "神奇怀表");
      const count = TS().mark(state, actor);
      window.BattleLog?.add(state, count
        ? `${actor.name} 发动神奇怀表，${count}名敌方角色被时停，将跳过其回合且技能失效。`
        : `${actor.name} 发动神奇怀表，但没有可时停的敌方角色。`);
      return true;
    }

    // 渴血杀戮：对友方男性造成攻击力伤害，随后选择一项杀牌牌名。
    if (card?.mieryulaBloodthirst) {
      // 744：牌名池耗尽时不白扣队友血（openBloodthirst 同样返回 false），
      // 技能栏已按同一判据置灰并写明原因；脚本/AI 直调路径也要挡住。
      if (!availableSlashNames(state, actor).length) return true;
      if (!target || target.side !== actor.side || target.uid === actor.uid
        || target.gender !== "male" || !alive(target)) return true;
      line(state, actor, "渴血杀戮", target);
      const amount = attackOf(actor);
      // 与女王榨取同口径：技能伤害不再被后续修正链二次放大。
      ctx?.damage?.(state, target, amount, "渴血杀戮", actor,
        { name: "渴血杀戮", type: "skill", mieryulaBloodthirst: true,
          ignoreResponse: true, skipDamageModify: true });
      window.BattleLog?.add(state,
        `${actor.name} 发动渴血杀戮，对${target.name}造成${amount}点伤害。`);
      // 敌方拿到该技能时自动完成，不锁定界面等待玩家替它选牌。
      return actor.side === "ally" ? openBloodthirst(state, actor) : true;
    }
    return false;
  }

  // ------------------------------------------------------------ 回合流转
  // 米尔尤拉的下个回合开始时解除时停，并清空「本回合每项限一次」的记录。
  function onTurnStart(state, unit) {
    const battle = state?.battle;
    if (!battle) return;
    // 兜底：时停拥有者一旦阵亡，就永远等不到「她的下一个回合开始」，
    // 标记会永久留在敌人身上、BGM 的 suspend 也永不 resume（整局静音）。
    // 所以每个回合开始都检查一次拥有者是否还活着。
    const ownerUid = battle.mieryulaTimeStopOwner;
    if (ownerUid) {
      const owner = allUnits(battle).find(item => item.uid === ownerUid);
      if (!owner || owner.hp <= 0) TS().clear(state);
    }
    if (!isMieryula(unit)) return;
    unit.mieryulaBloodthirstUsed = {};
    // 时停不再在她的下个回合开始统一清除：回合按速度排序，速度比她慢的敌人
    // 排在她的回合之后，标记会先被清掉、那些敌人一次都跳不过，技能等于失效。
    // 改为：敌人真的跳过其回合时逐个消耗（见 battle-turn-start.js 的 consume）。
    // 这里只保留拥有者阵亡的兜底（上面已处理），避免标记与 BGM 永久残留。
  }

  return {
    immunizesTactic: (...a) => immunity().immunizesTactic(...a),
    interceptTactic: (...a) => immunity().interceptTactic(...a),
    blockTacticDamage: (...a) => immunity().blockTacticDamage(...a),
    blocksTactic: (...a) => immunity().blocksTactic(...a),
    hasTacticInHand: (...a) => immunity().hasTacticInHand(...a),
    modifyOutgoingDamage: (...a) => immunity().modifyOutgoingDamage(...a),
    slashPool, availableSlashNames, chooseBloodthirstCard, useBloodthirstVirtual,
    cancelBloodthirst, handleSpecialCard, onTurnStart,
  };
})();
