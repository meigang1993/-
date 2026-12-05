// 【被合体的食尸鬼少女们】牌与饰品结算（2026-12-03）。
// 2 张掉落牌（投掷粪球 / 媚药）+ 1 张状态牌（大便）+ 2 件饰品
// （尸女乳房 / 尸女鬼淫手）。全部以「包装既有 API」方式接入，
// 不改 battle-combat.js / battle-card-playability.js 等已达 189 行硬约束的文件。
// 接入点：
//   BattleStatusCards.apply      → 生成带施加者攻击力的【大便】
//   BattleCards.put              → 【大便】离手触发伤害并消耗
//   WithererSkills.noIntentCost  → 【尸女鬼淫手】用杀免淫气
//   BattleCombatSkillHooks       → 媚药 / 尸女乳房专用结算
//   TenriInstituteSkills.beforeCardPlayed → 实体牌快乐属性
window.TenriGhoulCards = (() => {
  const KEY = "poop";
  const log = (state, text) => window.BattleLog?.add?.(state, text);
  const visible = unit => (unit?.hand || []).filter(c => !c._pendingDraw);
  const attackOf = unit => (unit?.stats?.attack || 0) + (unit?.tempAttack || 0);
  const magicOf = unit => (unit?.stats?.magic || 0) + (unit?.tempMagic || 0);
  const hasRelic = (state, unit, name) =>
    !!window.RelicSystem?.hasEquipped?.(state, unit, name);
  const unitsOf = state =>
    (state?.battle?.allies || []).concat(state?.battle?.enemies || []);

  // 【投掷粪球】：障碍牌 statusKey 走 BattleStatusCards.apply；
  // 这里把「施加者攻击力」固化在状态牌上，离手时按快照结算（与地雷同口径）。
  function applyPoop(state, actor, target, sourceCard) {
    const base = window.BattleStatusCardRegistry?.create?.(KEY);
    if (!base) return false;
    const card = { ...base, poopAttack: attackOf(actor),
      poopSourceUid: actor?.uid || "", poopSourceName: actor?.name || "" };
    return !!window.BattleStatusCardStorage?.add?.(state, target, card,
      `${actor?.name} 使用${sourceCard?.name}，`);
  }
  // 【大便】离手：任何从手牌区移出（使用 / 弃置 / 被拆 / 被偷）都触发，
  // 造成施加者攻击力伤害后此牌进消耗堆。_poopTriggered 防递归。
  function triggerPoop(state, holder, card) {
    if (!state?.battle || !holder || card?._poopTriggered !== true) return;
    const amount = Math.max(0, card.poopAttack || 0);
    const source = unitsOf(state).find(u => u?.uid === card.poopSourceUid) || holder;
    log(state, `${holder.name} 将【大便】移出手牌区，受到${amount}点伤害，此牌消耗。`);
    const payload = { name: "大便", type: "skill", ignoreResponse: true,
      skipDamageModify: true, skipCriticalFx: true, noIntentCost: true };
    if (window.BattleSystem?.damage) {
      window.BattleSystem.damage(state, holder, amount, "大便", source, payload);
    } else if (amount > 0) {
      const before = holder.hp;
      window.BattleHpValue?.applyDamage?.(holder, amount);
      window.SakuraRisaSkills?.preventDeath?.(state, holder);
      const loss = before - holder.hp;
      if (loss > 0) window.BattleSystem?.pushFloat?.(state.battle, holder.uid, "hp-loss", loss);
    }
  }
  // 【媚药】：本场战斗淫气上限 +1（不改动当前淫气，与【贡献计划】同口径）。
  function useAphrodisiac(state, actor) {
    actor.intentMaxBonus = (actor.intentMaxBonus || 0) + 1;
    log(state, `${actor.name} 使用媚药，本场战斗淫气上限+1。`);
    return true;
  }
  // 【尸女乳房】：出牌阶段限一次，弃 1 张手牌，恢复攻击力+魔力值生命。
  // 用户稿「7AI逻辑：0以下生命值会发动」按「生命值受损即发动」实现
  // （生命值 0 以下已是阵亡，不可能再发动），口径已写入开发日记 §347。
  function useBreast(state, actor, api = {}) {
    const turn = state?.battle?.turn ?? 0;
    if (actor.ghoulBreastTurn === turn) {
      log(state, `${actor.name} 的尸女乳房本出牌阶段已发动过。`);
      return true;
    }
    // 384：满血时 healCap 会算成 0，原实现仍弃 1 张牌并写「恢复0点」，
    // 属白丢牌。与 AI 守卫同口径：生命值已满直接不发动，也不消耗限一次。
    const maxHp = window.BattleHpValue?.maxHp?.(actor)
      ?? actor.maxHp ?? actor.stats?.maxHp ?? 0;
    if (maxHp && actor.hp >= maxHp) {
      log(state, `${actor.name} 生命值已满，尸女乳房不发动。`);
      return true;
    }
    // 384：玩家侧走费用卡选牌态，弃「手牌区里选中的那张」；
    // AI / 没有选中牌的路径仍回退到原来的「第一张可见牌」自动判据。
    const picked = api?.selectedHand?.(state, actor)?.card || actor?._activeCostCard;
    const usable = card => card && !card._pendingDraw && !card._skill
      && !card._pakikiHappyToy && (actor.hand || []).includes(card);
    const cost = usable(picked) ? picked
      : visible(actor).find(card => !card._skill && !card._pakikiHappyToy);
    if (!cost) {
      log(state, `${actor.name} 发动尸女乳房失败：没有可弃置的手牌。`);
      return true;
    }
    actor.ghoulBreastTurn = turn;
    const i = actor.hand.indexOf(cost);
    if (i >= 0) actor.hand.splice(i, 1);
    window.BattleCards?.put?.(state.battle, actor, cost, "discard", { showDiscard: true });
    const H = window.BattleHpValue;
    const healed = H?.healCap?.(actor, attackOf(actor) + magicOf(actor))
      ?? Math.max(0, attackOf(actor) + magicOf(actor));
    H?.applyHeal?.(actor, healed);
    actor.visualHp = actor.hp;
    window.BattleSystem?.pushFloat?.(state.battle, actor.uid, "heal", healed);
    window.EnemySkills?.onHeal?.(state, window.BattleSystem?.draw);
    log(state, `${actor.name} 发动尸女乳房，弃置一张${cost.name}，恢复${healed}点生命值。`);
    return true;
  }
  // 【尸女鬼淫手】：锁定技，实体牌伤害视为快乐属性 + 用【杀】不消耗淫气。
  function beforeCardPlayed(state, actor, card) {
    if (!hasRelic(state, actor, "尸女鬼淫手")) return;
    if (!window.CardUtils?.isEntityCard?.(card)) return;
    // 348：牌对象在共享牌堆里复用，加工前留原值快照，收尾由
    // BattleCardCleanup.clearPlayFlags 恢复；否则重洗后未佩戴者也会打出快乐属性。
    if (!card._ghoulRelicSnapshot)
      card._ghoulRelicSnapshot = { pleasure: card.pleasure,
        damageTypes: card.damageTypes, noIntentCost: card.noIntentCost };
    card.damageTypes = Array.isArray(card.damageTypes)
      ? [...card.damageTypes] : [];
    if (!card.damageTypes.includes("pleasure")) card.damageTypes.push("pleasure");
    card.pleasure = true;
    if (window.CardUtils?.isKillCard?.(card)) card.noIntentCost = true;
  }
  const noIntentCost = (actor, card) =>
    hasRelic(window.state, actor, "尸女鬼淫手")
    && !!window.CardUtils?.isKillCard?.(card);
  function handleSkillCard(state, actor, target, card, api = {}) {
    if (card?.ghoulAphrodisiac) return useAphrodisiac(state, actor);
    if (card?.ghoulBreast) return useBreast(state, actor, api);
    return false;
  }

  // 装配：三个被包装对象都在 battle-rules bundle，本模块在 battle-skills
  // bundle 之后加载，页面启动时包装先于战斗初始化完成。缺模块时静默跳过，
  // 便于纯数据/静态夹具单独加载本文件。
  function install() {
    const S = window.BattleStatusCards;
    if (S?.apply && !S.__ghoulPoopInstalled) {
      const orig = S.apply;
      S.apply = function (state, actor, target, sourceCard) {
        if (sourceCard?.statusKey !== KEY)
          return orig.call(this, state, actor, target, sourceCard);
        return applyPoop(state, actor, target, sourceCard);
      };
      S.__ghoulPoopInstalled = true;
    }
    const B = window.BattleCards;
    if (B?.put && !B.__ghoulPoopInstalled) {
      const orig = B.put;
      B.put = function (b, holder, card, pile = "discard", opts = {}) {
        // 弃牌 / 使用 / 被拆等路径都是「先 splice 出手牌、再 put」，
        // 不能用 holder.hand.includes(card) 判离手；只认牌本身与去向。
        const poop = card?.poop === true && !card._poopTriggered
          && (pile === "discard" || pile === "consumed");
        if (poop) { card._poopTriggered = true; pile = "consumed"; }
        const result = orig.call(this, b, holder, card, pile, opts);
        if (poop) triggerPoop(window.state, holder, card);
        return result;
      };
      B.__ghoulPoopInstalled = true;
    }
    const W = window.WithererSkills;
    if (W && !W.__ghoulIntentInstalled) {
      const base = W.noIntentCost;
      W.noIntentCost = (actor, card) =>
        !!base?.(actor, card) || noIntentCost(actor, card);
      W.__ghoulIntentInstalled = true;
    }
  }
  install();
  return { KEY, applyPoop, triggerPoop, useAphrodisiac, useBreast,
    beforeCardPlayed, noIntentCost, handleSkillCard, install };
})();
