window.CharacterSkillAccess = (() => {
  const definitions = [
    { flags: ["bloodPact"], name: "热血契约", target: "self", cost: "card" },
    { flags: ["lokarWindSlash"], name: "狂风绝息斩", target: "self" },
    { flags: ["extract"], name: "榨取精华", target: "friendlyMale", prepare: "awaitingExtractUid" },
    { flags: ["fusedGirlSwoop"], name: "尸鬼飞袭", target: "enemy", prepare: "awaitingFusedGirlSwoopUid" },
    { flags: ["ivandiDuel"], name: "文武决斗", target: "enemy" },
    { flags: ["dargalisCarry"], name: "异次元搬运", target: "friendlyOther", cost: "cards" },
    // 686 触手陷阱：选一张红牌作代价，转换后指定敌方目标。
    { flags: ["emilTentacleTrap"], name: "触手陷阱", target: "enemy", cost: "red" },
    { flags: ["mannyArmory"], name: "次元军火库", target: "self" },
    { flags: ["millerSlot"], name: "贪玩老虎机", target: "self" },
    { flags: ["mimicVoice"], name: "模仿之音", target: "other", prepare: "awaitingMimicUid" },
    { flags: ["idolKiss"], name: "偶像之吻", target: "friendlyOther", cost: "anyNonStatus" },
    { flags: ["speedAssault"], name: "神速之袭", target: "enemy", prepare: "awaitingSpeedAssaultUid" },
    { flags: ["wendyTutor"], name: "解答迷惑", target: "self" },
    { flags: ["crazyShooting"], name: "疯狂射击", target: "self", cost: "red" },
    { flags: ["bertisWhip"], name: "苦肉鞭笞", target: "friendlyOther" },
    { flags: ["crazySlaughter"], name: "疯狂屠戮", target: "self" },
    { flags: ["berserkWill"], name: "狂战意志", target: "self" },
    { flags: ["ultimateBlade"], name: "终极刀魔", target: "self" },
    { flags: ["elranaHeal"], name: "回春之手", target: "friendly", cost: "card" },
    { flags: ["aceContribution"], name: "贡献计划", target: "friendlyOther" },
    { flags: ["ailengBet", "elranaBag"], name: "计算下注", target: "self", cost: "cards" },
    { flags: ["bestaEndSlash"], name: "终焉鬼影斩", target: "self" },
    { flags: ["withererPeek"], name: "杀欲窥视", target: "enemy" },
    { flags: ["withererShift"], name: "暴走与极速", target: "self" },
    { flags: ["kaiichiMilk"], name: "半魅魔精华", target: "friendlyFemale" },
    { flags: ["artinaSniper"], name: "狙击目标", target: "enemy", require: "hand" },
    { flags: ["mariaHonorBlessing"], name: "荣誉祝福", target: "self", cost: "cards" },
    { flags: ["mannyBarrett"], name: "巴特雷", target: "self" },
    { flags: ["bertisTakeFood"], name: "取粮", target: "self" },
    { flags: ["ailengCharge"], name: "充能精华", target: "friendlyFemale" },
    { flags: ["catherineSteal"], name: "窃取", target: "enemy" },
    { flags: ["preshiDrain"], name: "女王榨取", target: "friendlyMale" },
    // 575 角色普雷希【女王调教】：限定技指定敌方，复用 571 精英技能卡的结算链。
    { flags: ["queenTraining"], name: "女王调教", target: "enemy" },
    { flags: ["mieryulaBloodthirst"], name: "渴血杀戮", target: "friendlyMale" },
    { flags: ["mieryulaTimeStop"], name: "神奇怀表", target: "self" },
  ];
  const matchesOf = card => definitions.filter(def =>
    def.flags.some(flag => card?.[flag]));
  const definitionOf = card => {
    const matches = matchesOf(card);
    return matches.length === 1 ? matches[0] : null;
  };
  const allUnits = battle => (battle?.allies || []).concat(battle?.enemies || []);
  const livingMember = (battle, unit) =>
    !!unit && unit.hp > 0 && allUnits(battle).includes(unit);
  function skillsOf(actor) {
    return window.UICommon?.skillsOf?.(actor) || actor?.skills || [];
  }
  function owns(actor, def) {
    return skillsOf(actor).some(skill =>
      skill?.type === "active" && skill.name === def.name
      && def.flags.some(flag => skill.card?.[flag]));
  }
  function canActor(battle, actor, card) {
    const matches = matchesOf(card);
    if (!matches.length || actor?.side !== "ally") return true;
    if (matches.length !== 1) return false;
    const [def] = matches;
    return livingMember(battle, actor) && owns(actor, def);
  }
  function phaseAllowed(battle, actor, def) {
    if (!def.prepare) return battle?.phase === 4;
    const phase = battle?.phase;
    return battle?.[def.prepare] === actor.uid
      && (phase === 1 || def.flags.includes("speedAssault") && phase === 6);
  }
  function targetAllowed(battle, actor, target, mode, def) {
    if (!livingMember(battle, target)) return false;
    // 需要「展示/取走目标手牌」的技能：空手牌目标直接判为非法，
    // 否则界面可点但执行时静默失败（点了没反应）。
    if (def?.require === "hand"
      && !(target.hand || []).some(card => !card._pendingDraw)) return false;
    if (mode === "self") return target === actor;
    if (mode === "other") return target !== actor;
    if (mode === "enemy") return target.side !== actor.side;
    if (mode === "friendly") return target.side === actor.side;
    if (mode === "friendlyOther") return target.side === actor.side && target !== actor;
    if (mode === "friendlyMale") return target.side === actor.side && target.gender === "male";
    return mode === "friendlyFemale"
      && target.side === actor.side && target.gender === "female";
  }
  function selectedCard(battle, actor, card) {
    const explicit = [card?._costCard, actor?._activeCostCard]
      .find(item => actor?.hand?.includes(item));
    return explicit || actor?.hand?.[battle?.selectedCardIndex];
  }
  function costAllowed(battle, actor, card, kind) {
    if (!kind) return true;
    if (kind === "cards") {
      const indexes = [...new Set(card?._bagIndexes || battle?.selectedBagIndexes || [])];
      return !!indexes.length && indexes.every(index =>
        actor.hand?.[index] && !actor.hand[index]._pendingDraw);
    }
    const cost = selectedCard(battle, actor, card);
    if (!cost || cost._pendingDraw) return false;
    if (kind === "heart") return cost.suit === "♥";
    if (kind === "anyNonStatus") return !window.BattleStatusCardRegistry?.isStatus?.(cost);
    if (kind === "red") return cost.suit === "♥" || cost.suit === "♦";
    if (kind === "attack") {
      return window.CardUtils?.isKillCard?.(cost) || cost.type === "tactic";
    }
    return true;
  }
  function canResolve(state, actor, target, card, canPlay) {
    const battle = state?.battle, matches = matchesOf(card);
    if (!matches.length || actor?.side !== "ally") return true;
    if (matches.length !== 1) return false;
    const [def] = matches;
    // 主动恢复技能与单体恢复牌同口径：满血目标结算 healCap=0，弃牌与限一次
    // 照样消耗。useCard 最外层也拦一次，覆盖绕过选目标的路径。
    const healSkillOk = !window.BattleHealTargetRules?.isHealSkillCard?.(card)
      || window.BattleHealTargetRules.healSkillValue(battle, actor, card, target);
    return canActor(battle, actor, card)
      && battle?.activeUid === actor.uid
      && phaseAllowed(battle, actor, def)
      && targetAllowed(battle, actor, target, def.target, def)
      && costAllowed(battle, actor, card, def.cost)
      && healSkillOk
      && (!canPlay || canPlay(actor, card, battle));
  }
  return { definitions, definitionOf, canActor, canResolve };
})();
