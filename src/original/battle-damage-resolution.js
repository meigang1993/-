window.BattleDamageResolution = ({
  deps, utils, needsResponse, canDodge,
  getResponseApi, getHitWithoutDodge,
}) => {
  const { queueAttackAnim } = utils;
  if (!window.BattleWhiteLolita) throw new Error("[battle-white-lolita] 模块未装配：battle-white-lolita.js 必须先于 battle-damage-resolution.js 加载");
  if (!window.BattleDamageResolutionModifiers) throw new Error("[battle-damage-resolution-modifiers] 模块未装配：battle-damage-resolution-modifiers.js 必须先于 battle-damage-resolution.js 加载");
  const { triggerWhiteLolita } = window.BattleWhiteLolita({ deps });
  const modifiers = window.BattleDamageResolutionModifiers({ deps });
  // 744/745 模仿之音：萌虎跑跑交牌按生效后来源（心血之咒/复仇反击同口径）；745 起仅实体牌伤害替换，技能/虚拟牌伤害仍归原出牌者。
  function resolveDamage(state, target, amount, source, actor, card) {
    triggerWhiteLolita(state, actor, target, card);
    if (window.GerdaSkills?.allowKill?.(state, window.NonokaLokiSkills?.sourceActor?.(state.battle, actor, card) || actor, target, card) === false) {
      queueAttackAnim(state, actor, target, card);
      window.WithererSkills?.afterKillFailed?.(state, actor, card);
      window.FloraCarlosSkills?.queueSpeedAssaultSettlement?.(state, card);
      // killInvalidated：本次【杀】根本不成立（魔偶无效 / 邦迪使杀牌失效），
      // 魔之连杀不连锁——连锁只认「这张牌指定了目标」，不认是否造成生命值伤害。
      return { dodged: false, hpLoss: 0, blockLoss: 0, killInvalidated: true };
    }
    if (window.BondiSkills?.invalidateKillCard?.(state, target, card)) {
      queueAttackAnim(state, actor, target, card);
      window.WithererSkills?.afterKillFailed?.(state, actor, card);
      window.FloraCarlosSkills?.queueSpeedAssaultSettlement?.(state, card);
      return { dodged: false, hpLoss: 0, blockLoss: 0, killInvalidated: true };
    }

    const effectiveCard = card?.krowFemaleTarget && target?.gender !== "female"
      ? {
        ...card, krowFemaleTarget: false,
        _entitySourceCard: card._entitySourceCard || card,
      }
      : card;
    if (window.BondiSkills?.invalidateKillCard?.(
      state, target, effectiveCard)) {
      queueAttackAnim(state, actor, target, effectiveCard);
      window.WithererSkills?.afterKillFailed?.(state, actor, effectiveCard);
      window.FloraCarlosSkills?.queueSpeedAssaultSettlement?.(
        state, effectiveCard);
      return { dodged: false, hpLoss: 0, blockLoss: 0, killInvalidated: true };
    }
    // 400 复查：【淫杀】等直连 damage 的实体杀绕过攻击流程，按同一实体判据补一次判定与翻倍，已标记的牌跳过。
    amount = window.RomanSkills?.resolveDirectDrink?.(
      state, actor, target, effectiveCard, amount) ?? amount;
    // 400 复查四：【战斗之勇】曾在 resolveDamage 每段补挂，导致【大乱杀】/
    // 【魔之连杀】等多目标牌因连锁 payload 是新对象而重复摸牌。已收敛到
    // useCard 的「直伤技能牌」出口按原 card 补一次，这里不再按伤害段挂。
    window.ElranaAceNanaliSkills?.beforeKillTargeted?.(
      state, actor, target, effectiveCard, deps);
    // 653：专用结算单体杀/虚拟杀绕过攻击流会漏佯攻，与 400 复查同款补挂点，_feintTriggered 幂等防重复。
    window.BondiSkills?.beforeKillTargeted?.(state, actor, target, effectiveCard);
    if (effectiveCard?.virtual && !effectiveCard._countAsPlayed) {
      amount = window.ElranaAceNanaliSkills?.modifySlashDamage?.(
        state, actor, target, amount, effectiveCard) ?? amount;
    }
    // 伤害数值修正链已拆到 battle-damage-resolution-modifiers.js（加载顺序见
    // publish-bundles.json）。返回值含 effectiveActor / tsBlocked / tsInStopped，
    // 后续「不可响应」判定仍要用，故一并返回而不是只取 amount。
    const mods = modifiers.compute(
      state, target, amount, source, actor, effectiveCard);
    amount = mods.amount;
    source = mods.source;
    const { effectiveActor, tsBlocked, tsInStopped } = mods;
    // 581：翻倍表现标记由数值修正链写下，读取即删（不落弃牌堆、不随重洗复用）。
    // 只有「实际命中出口」拿到 hpLoss / blockLoss 才播，闪抵消 / 防止 / 失效一律不播。
    const preshiOut = !!effectiveCard?._preshiDoubleOut;
    const preshiIn = !!effectiveCard?._preshiDoubleIn;
    if (effectiveCard) { delete effectiveCard._preshiDoubleOut; delete effectiveCard._preshiDoubleIn; }
    const finishHit = result => {
      if (result && !result.dodged && (result.hpLoss || result.blockLoss)) {
        window.DemonCastleGuySkills?.consumeAncientMemory?.(state, effectiveActor, effectiveCard); // 642 远古记忆：抵消不白吃层数
        if (preshiOut && !tsBlocked)
          window.PreshiSkills?.emitDamageLine?.(state, effectiveActor, "女王威压造成伤害");
        if (preshiIn && !tsInStopped)
          window.PreshiSkills?.emitDamageLine?.(state, target, "女王威压受到伤害");
      }
      return result;
    };
    window.RuinsCardSkills?.beforeResponseCheck?.(state, actor, target, effectiveCard);
    // 粉色魅魔装（被动）：佩戴者使用的红色牌不可被响应。
    window.RuinsRelicEffects?.beforeResponseCheck?.(state, actor, target, effectiveCard);
    // 女王威压：逐目标判定该角色是否不可响应。
    // 不写成牌上的 ignoreResponse —— 群体牌共用同一牌对象会误压手牌更多的目标，
    // 且残留标记会在弃牌堆重洗复用后永久生效。
    const preshiNoResponse = !tsBlocked && (window.PreshiSkills?.suppressesResponse?.(state, effectiveActor, target, effectiveCard) || window.DemonCastleGuySkills?.suppressesResponse?.(state, effectiveActor, target, effectiveCard)); // 642 霸龙斩：黑牌数逐目标实时判定
    // 时停标记：被时停的角色不可响应（与女王威压同一并入点）。
    const timeStopNoResponse = window.MieryulaTimeStop?.suppressesResponse?.(target)
      || window.MieryulaTimeStop?.suppressesResponse?.(effectiveActor);
    // 【夏娃重刃】斯安威斯坦：额外回合里的实体杀牌不可响应。
    const evaNoResponse = !tsBlocked && window.TenriEvaSkills?.suppressesResponse?.(
      state, effectiveActor || actor, effectiveCard);
    // 400【罗曼·饮欲而战】：指定目标时已按「实体杀 + 手牌数<上限」标记。
    const romanNoResponse = !tsBlocked && window.RomanSkills?.suppressesResponse?.(
      state, effectiveActor || actor, target, effectiveCard);
    queueAttackAnim(state, actor, target, effectiveCard);
    if (deps.isKillCard(effectiveCard)
      && (effectiveCard?.ignoreResponse || effectiveCard?.speedNoResponse || preshiNoResponse || timeStopNoResponse || evaNoResponse || romanNoResponse)) {
      window.BattleLog.add(state,
        `${target.name} 无法使用响应牌响应本次杀。`);
    }
    window.WithererSkills?.refreshShiftState?.(target);
    // 响应链成闭包：跳过护驾后由 api.resumeResponse 回到这里继续自动响应
    // （曹操【护驾】「无人响应后你仍可自行使用【闪】」）。
    const continueResponse = () => {
      // 326 帕琦琦 AI 响应决策：本就被「梦」无效化的牌、以及帕琦琦方孤身
      // 面对的 AOE，不自动打出【闪】（连带拦掉神速之翼的兜底转化，否则
      // 省下的响应牌又会被 dodgeAsFlash 造一张出来）。
      const pakikiSkip = window.TenriPakikiSkills?.allowResponse?.(
        state, effectiveActor || actor, target, effectiveCard, "dodge") === false;
      const responseCards = !pakikiSkip
        && !(effectiveCard?.ignoreResponse || preshiNoResponse || timeStopNoResponse || evaNoResponse || romanNoResponse)
        && needsResponse(effectiveCard)
        ? (target.noResponse ? [] : target.hand.filter(candidate => canDodge(effectiveCard, candidate)))
        : [];
      let response = !state.settings?.manualResponse
        && actor.side === "enemy" && target.side === "ally"
        ? responseCards.find(candidate => candidate.deflect) || responseCards[0]
        : responseCards[0];
      if (response
        && !window.RuinsRelicEffects?.missileLauncherBlock?.(state, actor, target, effectiveCard, responseCards, response)) {
        response = null;
      }
      if (response) {
        const api = getResponseApi();
        if (api.shouldManualDodge(
          state, actor, target, effectiveCard, response
        )) {
          api.queueManualDodge(
            state, actor, target, amount, source, effectiveCard,
            responseCards.indexOf(response),
            response.deflect && !state.settings?.manualResponse);
          return { dodged: true, hpLoss: 0 };
        }
      }
      // 神速之翼：对所有"需用【闪】抵消"的牌生效（含【杀】、机枪扫杀、坦克炮弹）。
      // 双闪威胁若凑不齐 2 张响应资源，不要先转化第一张：dodgeAsFlash 会立刻把源牌
      // 移出手牌并播日志，随后 autoDodge 凑不齐第二张 → 抵消失败却白丢一张牌。
      const wingCanUse = c => !target.noResponse && canDodge(effectiveCard, c);
      const needTwoDodges = !!(effectiveCard?.krowFemaleTarget || effectiveCard?.twoDodgesRequired || effectiveCard?.evaRampage);
      const wingPool = (target.hand || []).filter(item => wingCanUse({ ...item, name: "闪", type: "response" })).length;
      // 344【大乱杀】要求「1 张单体【杀】+1 张【闪】」，且两张必须是不同类型。
      // 神速之翼只能把牌转成【闪】：走到这里说明 responseCards 为空（手里连
      // 一张「杀」型响应牌都没有），起手补闪后 autoDodge 再也凑不出「杀」，
      // 先转化只会白丢一张牌，甚至被回退分支凑成「两张闪」错误抵消。
      // 手里真有杀牌时 response 非空，会走 autoDodge 的第二张补闪路径，
      // 那里的 dodgeAsFlash 才是合法的「1 杀 + 转化闪」。
      const wingNeedsKill = !!effectiveCard?.evaRampage;
      if (!response && !pakikiSkip
        && !(effectiveCard?.ignoreResponse || preshiNoResponse || timeStopNoResponse || evaNoResponse || romanNoResponse)
        && needsResponse(effectiveCard)
        && (!needTwoDodges || wingPool >= 2)
        && !wingNeedsKill) {
        response = window.FloraCarlosSkills?.dodgeAsFlash?.(
          state, target, actor, effectiveCard,
          { ...deps, responseTo: effectiveCard, afterCardResponded: window.NonokaLokiSkills?.afterCardResponded },
          [], wingCanUse);
      }
      if (response && response.name !== "闪"
        && !window.RuinsRelicEffects?.missileLauncherBlock?.(state, actor, target, effectiveCard, responseCards, response)) {
        response = null;
      }
      if (response && getResponseApi().autoDodge(
        state, actor, target, amount, source, effectiveCard, response
      )) {
        window.FloraCarlosSkills?.queueSpeedAssaultSettlement?.(
          state, effectiveCard);
        return { dodged: true, hpLoss: 0 };
      }
      return finishHit(getHitWithoutDodge()(
        state, actor, target, amount, source, effectiveCard));
    };
    // 护驾先于自动响应询问：有【闪】也能选让队友替出，不被自动用闪抢掉时机。
    const guarded = window.GuestCharacterSkills?.guardOphelia?.(
      state, actor, target, amount, source, effectiveCard,
      { canDodge, draw: deps.draw, hitWithoutDodge: getHitWithoutDodge(),
        resumeResponse: continueResponse });
    if (guarded) {
      window.FloraCarlosSkills?.queueSpeedAssaultSettlement?.(
        state, effectiveCard);
      return guarded;
    }
    // 挂起时必须停住，否则继续自动响应会先耗掉自己的【闪】。
    if (state.battle?.locked) return { dodged: false, hpLoss: 0 };
    return continueResponse();
  }

  return { resolveDamage, triggerWhiteLolita };
};
