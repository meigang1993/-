window.BattleAI = (() => {
  const helpers = window.BattleAIHelpers;
  const slashPlan = window.BattleAISlashPlanner;
  const skillPlan = window.BattleAISkillPlanner;

  function choose(battle, actor, canPlay) {
    const {
      alive, hpPct, visible, handLimit, healTarget, lowHandAllies, withHand,
      hasDodge, keyCount, keepValue, stat, targetByPolicy, topBy,
      hasBasicKill, hasMagicKill, singleKill,
    } = helpers;
    const {
      slashScore, slashTarget, bestSlash,
      edisSetupMove, edisSlashMove, monaSlashMove,
    } = slashPlan;
    const {
      magicBulletTarget, borrowPartner, otherAlly,
      comboPartner, costCard, skillMove,
    } = skillPlan;
    const context = {
      alive,
      canPlay,
      hpPct,
      visible,
      handLimit,
      healTarget,
      lowHandAllies,
      withHand,
      hasDodge,
      keyCount,
      keepValue,
      stat,
      slashScore,
      slashTarget,
      magicBulletTarget,
      borrowPartner,
      otherAlly,
      comboPartner,
      costCard,
      targetByPolicy,
      topBy,
      hasBasicKill,
      hasMagicKill,
      singleKill,
    };
    const team = battle.enemies;
    const foes = battle.allies;
    const rawHand = actor.hand.filter(card => !card._pendingDraw);
    const playable = rawHand.filter(card => canPlay(actor, card));
    const guardHand = window.GuardKellySkills?.aiHand?.(
      actor, playable, context) || playable;
    // 研究所防爆队保留【闪】：链式应用，不与凯丽的 aiHand 互斥。
    const hand = window.TenriInstituteAI?.aiHand?.(
      actor, guardHand, context) || guardHand;
    let target = null;
    let slash = null;
    const ensureSlash = (focusOnly = false) => {
      if (focusOnly) {
        const focusedTarget = slashTarget(actor, foes, hand, true);
        return bestSlash(actor, hand, focusedTarget);
      }
      target ||= slashTarget(actor, foes, hand);
      slash ||= bestSlash(actor, hand, target);
      return slash;
    };
    const bakar = window.BakarSkills?.aiMove?.(actor, foes, hand);
    if (bakar) return bakar;
    // 英雄级帕琦琦自带【淫技技师手套】饰品 → skillMove(relicOnly) 会先给出
    // 手套技能卡（skillScore 有敌方即 20 分），把【快乐梦境】/【淫杀】/
    // 【零头小利】全挤掉，与 aiLogic「凑齐 4 花色优先快乐梦境」矛盾。
    // 帕琦琦专属决策必须抢在通用饰品技能之前；它对非帕琦琦返回 null，
    // 不影响其它敌人。其余角色的饰品技能仍走原 skillMove 顺序。
    // aiMove 只读 state.battle.turn 做限一次比较；用 battle 兜底，避免
    // 窗口 state 被换（测试夹具 / 多战斗实例）时读到别的战斗的 turn。
    const aiState = window.state?.battle === battle ? window.state : { battle };
    const pakikiMove = window.TenriPakikiSkills?.aiMove?.(
      aiState, actor, team, foes, rawHand, canPlay, context);
    if (pakikiMove) return pakikiMove;
    // 【夏娃重刃】专属决策（残血优先 / 杀牌输出）同样抢在通用饰品技能之前。
    const evaMove = window.TenriEvaSkills?.aiMove?.(
      aiState, actor, team, foes, rawHand, canPlay, context);
    if (evaMove) return evaMove;
    // 【被合体的食尸鬼少女们】优先蓄力与杀牌 / 缺血时发动尸女乳房。
    const ghoulMove = window.TenriGhoulSkills?.aiMove?.(
      aiState, actor, team, foes, rawHand, canPlay, context);
    if (ghoulMove) return ghoulMove;
    // 597 魔后艾恩专属决策必须抢在通用饰品技能之前：此前 skillMove(relicOnly)
    // 以 60 分先把【魔后刺剑】返回，aiMove 连同「淫气耗尽 / 有消耗牌」守卫
    // 一起被架空；结算失败又不消耗限一次 → autoEnemy 反复点空卡、通用 AI 接不上。
    const einMove = window.DemonCastleBossAI?.aiMove?.(
      aiState, actor, team, foes, rawHand, canPlay, context);
    if (einMove) return einMove;
    // 606 破灭者贝丝妲：616 起「资源铺垫 → 暗影奇袭 → 妈妈母乳」三段前置，
    // 抢在通用饰品技能之前；其余牌（含次数用尽后）一律交回通用 AI 评分链。
    const bestaMove = window.DemonCastleBestaAI?.aiMove?.(
      aiState, actor, team, foes, rawHand, canPlay, context);
    if (bestaMove) return bestaMove;
    // 620 四大将玛薇卡：阿娜温女王母乳 / 花妖秘药两段前置，其余交回通用链。
    const mavicaMove = window.DemonCastleMavicaAI?.aiMove?.(
      aiState, actor, team, foes, rawHand, canPlay, context);
    if (mavicaMove) return mavicaMove;
    // 633 四大将凯西姆 / 642 四大将盖伊：专属决策位（返回 null 落回通用评分链）。
    const kasimMove = window.DemonCastleKasimAI?.aiMove?.(aiState, actor, team, foes, rawHand, canPlay, context) || window.DemonCastleGuyAI?.aiMove?.(aiState, actor, team, foes, rawHand, canPlay, context);
    if (kasimMove) return kasimMove;
    // 598：艾恩的刺剑全权归专属 AI（aiLogic「英雄级：没有淫气后发动」），
    // 通用饰品技能位与通用技能位都不得抢回；597 只屏蔽了前者，
    // normalSkill 仍会在淫气未耗尽时以 60 分返回刺剑（真实 autoEnemy 实机抓到）。
    const einRapier = skill => window.DemonCastleBossAI?.isEin?.(actor)
      && skill?.card?.queenRapier;
    // 606 严格复查（598 同款纪律，616 仍有效）：贝丝妲的【暗影奇袭】全权归专属 AI，
    // 通用饰品技能位与通用技能位都不得抢回；次数用尽 / 无合法目标时抢回会结算
    // 失败又不消耗限一次，把 autoEnemy 拖成 48 次空转。发动条件由 raidReady
    // 单一真相源把关（609：本技能不消耗淫气，淫气耗尽不影响发动）。
    const bestaRaid = skill => window.DemonCastleBestaSkills?.isBesta?.(actor)
      && skill?.card?.shadowRaid;
    // 630：母乳全权归专属 AI，且只有 S().hasHurtAlly（我方任意角色不满血）
    // 才会由专属决策返回；通用饰品/技能位一律屏蔽，避免满血时 60 分抢回空卡。
    const mavicaMilk = skill => window.DemonCastleMavicaSkills?.isMavica?.(actor)
      && skill?.card?.alwenQueenMilk;
    // 633：水牢术 / 海神之叉全权归专属 AI（判据在 DemonCastleKasimCommon.activeSkill），
    // 通用饰品/技能位不得抢回空卡（597/606/623 同族：48 次空转）。
    const relicSkill = skillMove(actor, team, foes, canPlay, true);
    if (relicSkill && !einRapier(relicSkill) && !bestaRaid(relicSkill)
      && !mavicaMilk(relicSkill) && !window.DemonCastleKasimCommon?.activeSkill?.(actor, relicSkill?.card) && !window.DemonCastleGuyCommon?.activeSkill?.(actor, relicSkill?.card)) return relicSkill;
    const characterMoves = [
      // 571 四大将普雷希：女王调教标记后蓄力 + 单体【杀】持续追击。
      () => window.DemonCastleEliteSkills?.aiMove?.(window.state, actor, team, foes, rawHand, canPlay, context),
      // 488 魔王城 4 只普通怪：剑心展示 / 同色出牌 / 打针治疗抢在默认 AI 之前。
      () => window.DemonCastleSkills?.aiMove?.(
        window.state, actor, team, foes, rawHand, canPlay, context),
      // 研究所 4 只普通怪的专属 AI 排在最前：需要「先蓄力再输出」「跳过保命战术」
      // 时抢在 tacticMove / skillMove 之前；防爆队内部返回 null 交回默认 AI。
      () => window.TenriInstituteAI?.aiMove?.(
        window.state, actor, team, foes, rawHand, canPlay, context),
      () => window.RuinsEnemySkills?.aiMove?.(
        window.state, actor, team, foes, rawHand, canPlay, context),
      () => window.SakuraRisaSkills?.aiMove?.(
        window.state, actor, team, foes, rawHand, canPlay, context),
      () => window.GuardKellySkills?.aiMove?.(
        window.state, actor, team, foes, rawHand, canPlay, context),
      () => window.BondiSkills?.aiMove?.(
        window.state, actor, team, foes, rawHand, canPlay, context),
      () => window.WithererSkills?.aiMove?.(
        window.state, actor, team, foes, rawHand, canPlay, context),
      () => window.UnderwaterTrainSkills?.flashbangMove?.(window.state, actor),
      () => window.UnderwaterTrainSkills?.controlEyeMove?.(window.state, actor),
      () => window.EnemySkills?.hammerMove?.(window.state, actor),
      () => window.EnemySkills?.grenadeMove?.(window.state, actor),
      () => window.EnemySkills?.radarMove?.(window.state, actor),
      () => window.OrcDungeonSkills?.droneMove?.(window.state, actor),
      () => window.OrcDungeonSkills?.witchMove?.(window.state, actor),
      () => edisSetupMove(
        context, actor, team, foes, hand, ensureSlash),
      () => edisSlashMove(actor, foes, hand),
      () => monaSlashMove(actor, foes, hand),
    ];
    for (const move of characterMoves) {
      const result = move();
      if (result) return result;
    }
    const tactic = window.BattleAITactics.tacticMove(
      context, actor, team, foes, hand, ensureSlash, 70);
    if (tactic) return tactic;
    const dragonSlash = window.AbeMikeSkills?.dragonSlashMove?.(actor);
    if (dragonSlash) return dragonSlash;
    const trainMove = window.UnderwaterTrainSkills?.slimeMove?.(actor);
    if (trainMove) return trainMove;
    const normalSkill = skillMove(actor, team, foes, canPlay);
    // 623：阿娜温女王母乳全权归专属 AI（有 2 张同花色 + 不满血队友才发）。
    // 620 只屏蔽 relicSkill，normalSkill 仍会在无同花色对时以 60 分抢回空卡、
    // 结算 return false 又不消耗限一次 → autoEnemy 实测 48 次空转（597/606 同族）。
    if (normalSkill && !einRapier(normalSkill) && !bestaRaid(normalSkill)
      && !mavicaMilk(normalSkill) && !window.DemonCastleKasimCommon?.activeSkill?.(actor, normalSkill?.card) && !window.DemonCastleGuyCommon?.activeSkill?.(actor, normalSkill?.card)) return normalSkill;
    const fallbackTactic = window.BattleAITactics.tacticMove(
      context, actor, team, foes, hand, ensureSlash, 1);
    if (fallbackTactic) return fallbackTactic;
    if (ensureSlash()) return { card: slash, target };
    return window.WithererSkills?.beforeEndMove?.(actor) || null;
  }

  return {
    choose,
    helpers: {
      magicBulletTarget: skillPlan.magicBulletTarget,
      slashScore: slashPlan.slashScore,
    },
  };
})();
