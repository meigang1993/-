window.RuinsCardSkills = (() => {
  const alive = units => (units || []).filter(unit => unit.hp > 0);
  const visible = unit => (unit?.hand || []).filter(card => !card._pendingDraw);
  const stat = (unit, key) => (unit.stats?.[key] || 0)
    + (key === "attack" ? unit.tempAttack || 0 : 0)
    + (key === "magic" ? unit.tempMagic || 0 : 0);
  const log = (state, text) => window.BattleLog?.add?.(state, text);
  const isKillCard = card => !!card && (card.type === "slash"
    || /杀(?:（[^）]*）)?$/.test(card.name || ""));
  const slashCount = unit => visible(unit).filter(isKillCard).length;
  const foesOf = (state, actor) => alive(actor?.side === "ally"
    ? state.battle?.enemies : state.battle?.allies);
  const sample = (state, list) => window.GameRandom?.sample?.(list, state) || list[0];

  // 标记/偷牌必须等这一段受击动画演完再发放，否则会在挥砍动画播放期间
  // 就提前跳徽章、提前把牌偷走（与混乱/窒息等既有状态同一套挂接方式）。
  function afterHitSettled(state, fn) {
    if (typeof fn !== "function") return;
    if (window.BattleDamageLifecycle?.delayUntilHitSettled?.(state, fn)) return;
    fn();
  }

  // 打出后本牌已离开手牌，但文案口径是「指定目标时」手里的【杀】牌数，
  // 需要把这张正被结算的杀牌补回来，否则只剩这一张杀时会误判为 0。
  function slashCountWithPlayed(actor, card) {
    const held = visible(actor).includes(card);
    const bonus = card && isKillCard(card) && !held && card._playedFromHand ? 1 : 0;
    return slashCount(actor) + bonus;
  }

  // 卡片效果开关一律读数据标志位，卡名仅作旧数据兜底。
  // 直接写死卡名时，一旦卡牌改名效果会静默失效且无任何报错。
  const FLAG_BY_NAME = { 拼杀: "clashResponse", 魔之连杀: "chainBySlash" };
  function flagOn(card, flag) {
    if (!card) return false;
    if (card[flag] !== undefined) return !!card[flag];
    const legacy = FLAG_BY_NAME[card.name];
    return legacy ? legacy === flag : false;
  }

  // 拼杀：指定目标时，若我方【杀】牌数多于目标，则此杀不可响应
  function beforeResponseCheck(state, actor, target, card) {
    if (!card || card._clashChecked) return;
    if (!flagOn(card, "clashResponse")) return;
    card._clashChecked = true;
    if (!target || target.hp <= 0) return;
    const mine = slashCountWithPlayed(actor, card);
    const theirs = slashCount(target);
    if (mine > theirs) {
      card.ignoreResponse = true;
      log(state, `${actor.name} 的【杀】牌数（${mine}）多于${target.name}（${theirs}），此拼杀不可响应。`);
    }
  }

  // 747：魔之连杀的 X（使用者【杀】牌数）是「攻击次数」，每次各自随机指定
  // 一名存活敌方（主目标除外），可重复指定同一目标，不被存活敌人数截断。
  // 连锁载荷带 _chainExtra，虚拟【魔之连杀】同走本函数（chainBySlash 由 clean 继承）。
  // 748：X 必须在 resolveDamage 之前快照到 card._chainTimes（由 battle-damage.js 调用）。
  // 主目标受击技能（血刺黑判弃牌等）会先改手牌，按改后手牌算会把 3 次吃成 1 次；
  // _chainTimes 属一次性标记，clean / clearPlayFlags 均已登记清除。
  function snapshotChainTimes(actor, card) {
    if (!card || card._chainExtra || card._chainTimes !== undefined) return;
    if (!flagOn(card, "chainBySlash")) return;
    card._chainTimes = slashCountWithPlayed(actor, card);
  }

  function chainExtraTargets(state, actor, target, card, damage) {
    if (!card || card._chainExtra) return;
    if (!flagOn(card, "chainBySlash")) return;
    if (typeof damage !== "function" || !actor) return;
    if (card._chainDone) return;
    card._chainDone = true;
    const times = card._chainTimes ?? slashCountWithPlayed(actor, card);
    if (times <= 0) return;
    const amount = stat(actor, "magic");
    const candidates = () => foesOf(state, actor).filter(unit => unit !== target && unit.hp > 0);
    const picks = [];
    for (let i = 0; i < times; i += 1) {
      const pool = candidates();
      if (!pool.length) break;
      const pick = sample(state, pool);
      if (!pick) break;
      picks.push(pick);  // 不去重：每一击独立随机指定，可重复打同一目标
    }
    if (!picks.length) return;
    window.BattleLines?.skill?.(state, actor, "魔之连杀");
    log(state, `${actor.name} 的魔之连杀触发，根据【杀】牌数额外随机指定目标攻击${picks.length}次。`);
    // 748：额外攻击按虚拟牌口径（452 来源清单 / 组合进攻 2 段虚拟杀同源）。
    // 旧载荷 _skill:true 且不带 virtual，被 isEntityCard / isEntityOrVirtualCard 双否，
    // 心血之咒 / 半魅魔血 / 血刺 / 电磁反制 / 人鱼悲歌对 X 次额外攻击整段静默。
    // 改 virtual 后受击类技能放行、745「虚拟牌不替换来源」不变、不引锁魂镰刀；
    // _entitySourceCard 指向原牌，供按原牌判据的技能 / 存档清理溯源。
    const chainCard = () => ({
      name: "魔之连杀", type: "slash", scale: "magic", attackType: "magic",
      magicDamage: true, virtual: true, randomTarget: true, _chainExtra: true,
      _entitySourceCard: card,
    });
    // 额外攻击必须逐次结算并感知 locked：任一击触发受击类弹窗（如半魅魔血交牌）
    // 会置 battle.locked，而伤害入口在 locked 时直接 return {hpLoss:0}，
    // 裸 forEach 会把剩余次数整段吞掉——与疯狂刺刀 / 幻影剑舞曾出现的丢段同源。
    // 命中后若已锁定，把剩余次数排入反应队列，解锁后由 flush 继续结算。
    for (let i = 0; i < picks.length; i += 1) {
      // 前几击打死本次指定的目标时，改随机指定其他存活目标，攻击次数不丢。
      let pick = picks[i];
      if (!pick || pick.hp <= 0) {
        const pool = candidates();
        pick = pool.length ? sample(state, pool) : null;
      }
      if (!pick || pick.hp <= 0) break;
      // 关键：锁定检查必须在伤害之前。主目标受击弹窗会先置 locked，
      // 本函数正是在那之后被调用的，若先打再查，第一击就被吞掉了。
      if (state.battle?.locked) {
        const rest = [];
        for (let j = i; j < picks.length; j += 1) {
          let unit = picks[j];
          if (!unit || unit.hp <= 0) {
            const p = candidates();  // 续跑也按次数随机指定，死亡目标改指其他存活者
            unit = p.length ? sample(state, p) : null;
          }
          if (unit && unit.hp > 0) rest.push(unit);
        }
        if (rest.length && window.BattleReactionQueue?.enqueue) {
          window.BattleReactionQueue.enqueue(state, rest.map(unit =>
            window.BattleReactionQueue.damageAction(
              actor, unit, amount, "魔之连杀", chainCard())));
        }
        break;
      }
      damage(state, pick, amount, "魔之连杀", actor, chainCard());
    }
  }

  // 魅杀：造成伤害后为目标施加脆弱标记（受到伤害+50%）
  function applyVulnerable(state, actor, target, card) {
    if (!card || card.name !== "魅杀" || card._chainExtra) return;
    if (!target || target.hp <= 0) return;
    if (target.vulnerable) return;
    afterHitSettled(state, () => {
      if (!target || target.hp <= 0 || target.vulnerable) return;
      target.vulnerable = true;
      window.BattleLines?.skill?.(state, actor, "魅杀", target);
      log(state, `${target.name} 获得脆弱标记，受到的伤害提升50%。`);
    });
  }

  function modifyIncomingDamage(state, target, amount, card) {
    if (!target?.vulnerable || !amount) return amount;
    return Math.round(amount * 150 / 100);
  }

  // 吸魔杀：伤害结算、受击动画结束后才获得目标一张牌
  function stealAfterHit(state, actor, target, card) {
    if (!card || card.name !== "吸魔杀" || card._stealDone) return;
    if (!target || target.hp <= 0) return;
    card._stealDone = true;
    const steal = window.BattleCardStealApi;
    if (typeof steal !== "function") return;
    afterHitSettled(state, () => {
      if (!target || target.hp <= 0) return;
      steal(state, actor, target, card);
    });
  }

  function clearVulnerable(_state, unit) {
    if (unit) delete unit.vulnerable;
  }

  // 魔之连杀：连锁只认「这张牌指定了目标」，不认主目标是否真的掉了生命值。
  // 此前挂在 afterDamage（命中后才跑）上，主目标一旦被【闪】抵消、被守护，
  // 或结算瞬间战斗已锁定，afterDamage 根本不会执行 → 额外目标全部不结算，
  // 与描述「根据你【杀】牌数量，额外随机指定目标攻击等量次数」不符。
  // 现改为在伤害出口统一触发：命中 / 被闪 / 被守护 / 被锁定都会连锁。
  // 唯一例外是 killInvalidated——本次【杀】压根不成立，不连锁。
  function chainAfterResolution(state, actor, target, card, damage, result) {
    if (!card || !actor || result?.killInvalidated) return;
    chainExtraTargets(state, actor, target, card, damage);
  }

  return {
    beforeResponseCheck, snapshotChainTimes, chainExtraTargets, chainAfterResolution,
    applyVulnerable, stealAfterHit,
    modifyIncomingDamage, clearVulnerable,
  };
})();
