// 642 四大将盖伊 · 三个技能与共用判据（主模块）
// 挂点（与 606/620/633 同款「框架只加一行可选链转发」）：
//   battle-combat-attack-flow.js     → resolve 前 markFreeIntent（霸龙斩免淫气）
//   battle-damage-resolution.js      → suppressesResponse（霸龙斩不可响应）
//   battle-damage-triggers.js        → afterDamage（狂龙之吼计数 / 狂野杀回淫气）
//   battle-damage-resolution-modifiers.js → modifyOutgoingDamage（远古记忆翻倍）
//   battle-end-phase.js              → endTurn（狮子奋迅迅猛标记）
//   battle-combat-skill-hooks.js     → handleSkillCard（专用结算单一转发）
//   battle-ai.js                     → aiMove（专属决策位）
// 专用结算拆在 card-effects / relic-effects 两个子模块，本文件只做判据与分发，
// 守住 189 行硬约束（用户「创建几个文件防行数」口径）。
if (!window.DemonCastleGuyCommon)
  throw new Error("[demon-castle-guy-skills] 公共模块未装配：demon-castle-guy-common.js 必须先加载");
window.DemonCastleGuySkills = (() => {
  const C = window.DemonCastleGuyCommon;
  const { log, line, has, stopped, visible, units, isGuy, stateOf, equipped,
    blackCount, redCount, entityCard, singleKill, intentMax, handLimit } = C;

  // 【霸龙斩】条件单一真相源：盖伊 / 锁定技在 / 实体单体【杀】/ 敌方存活目标。
  const slashTarget = (actor, target, card) => !!isGuy(actor)
    && !stopped(actor) && has(actor, "霸龙斩") && entityCard(card)
    && singleKill(card) && !card.virtual && !!target && target.hp > 0
    && target.side !== actor.side;
  // 黑牌数按「打出之后」计（与 571 女王威压 handSize 同口径），排除正在用的牌。
  function suppressesResponse(state, actor, target, card) {
    if (!slashTarget(actor, target, card)) return false;
    return blackCount(actor, card) > blackCount(target);
  }
  // 红牌数压制 → 本次【杀】不消耗淫气。判定发生在攻击流程 resolve 顶部，
  // 早于 spendIntent；沿用全库 noIntentCost 牌面标记，由 clearPlayFlags 统一清，
  // 重洗复用不残留（488 剑心 / 625 风杀同款一次性标记纪律）。
  function freeIntent(actor, target, card) {
    return slashTarget(actor, target, card)
      && redCount(actor, card) > redCount(target);
  }
  function markFreeIntent(state, actor, target, card) {
    if (!freeIntent(actor, target, card)) return false;
    card.noIntentCost = true;
    line(state, actor, "霸龙斩", target);
    log(state, `${actor.name} 发动霸龙斩，红色牌数压制${target.name}，此【杀】不消耗淫气。`);
    return true;
  }
  // canPlay 阶段目标未知：只要存在「红牌数被己方压制」的存活敌方目标就放行，
  // 避免淫气耗尽时把本可免耗的【杀】置灰（霸龙斩的核心收益）。
  function freeIntentPossible(actor, card, battle = window.state?.battle) {
    if (!isGuy(actor) || stopped(actor) || !has(actor, "霸龙斩")
      || !entityCard(card) || !singleKill(card) || card.virtual) return false;
    const mine = redCount(actor, card);
    const foes = (actor.side === "enemy" ? battle?.allies : battle?.enemies) || [];
    return mine > 0 && foes.some(u => u && u.hp > 0 && mine > redCount(u));
  }
  // 淫气耗尽、指定目标未被红牌压制时按「无有效目标」同口径判使用失败，杜绝白打实体杀。
  function rejectUnpaidSlash(state, actor, target, card) {
    if (!slashTarget(actor, target, card) || freeIntent(actor, target, card)
      || (actor.intent || 0) > 0) return false;
    // 645 真 BUG：freeIntentPossible 目标未知宽松放行，指定红牌更多的目标时这里判「使用失败」，
    // 但收尾钩子仍跑会白嫖【狂野杀】摸牌。打标记供 afterCardPlayed 拦截，clearPlayFlags 清。
    card._guyUnpaidSlash = true;
    log(state, `${actor.name} 使用${card.name}失败：淫气不足，且红色牌数未压制${target.name}。`);
    return true;
  }

  // 【狂龙之吼】计数桶按 (battle.turn, 盖伊 uid) 分桶，回合切换自动失效；
  // 只在敌方角色（b.activeUid）回合内累计本人受到的实体牌伤害次数。
  function roarBox(b, guy) {
    const key = guy?.uid || "?";
    const box = b.guyRoar && b.guyRoar.turn === b.turn
      ? b.guyRoar : (b.guyRoar = { turn: b.turn, counts: {}, fired: {} });
    box.counts[key] ||= 0;
    return box;
  }
  function flipUnit(state, unit) {
    if (window.GuardKellySkills?.markFaceDown)
      return window.GuardKellySkills.markFaceDown(state, unit);
    unit.faceDown = true;
    unit.statuses ||= [];
    if (!unit.statuses.includes("翻面")) unit.statuses.push("翻面");
    return true;
  }
  function dragonRoar(state, actor, target, card, hpLoss, blockLoss) {
    const b = state?.battle;
    // 克罗研究记录等额外结算牌仍带 _repeat，entityCard 已认其为实体牌；
    // 用户稿数的是「受到实体牌伤害的次数」，不能像虚拟牌那样排除（机尾机枪同族口径）。
    if (!b || !(Number(hpLoss) > 0 || Number(blockLoss) > 0)
      || !entityCard(card)) return false;
    const guys = units(b).filter(u => u && u.hp > 0 && isGuy(u)
      && !stopped(u) && has(u, "狂龙之吼") && u.uid === target?.uid);
    if (!guys.length) return false;
    const owner = units(b).find(u => u.uid === b.activeUid && u.hp > 0);
    if (!owner || owner.side === target.side) return false;
    const guy = guys[0], box = roarBox(b, guy);
    box.counts[guy.uid] += 1;
    const count = box.counts[guy.uid];
    // 阈值为「当前手牌数」（638 龙族同款；0 时按 1 处理，不能用 falsy 回退上限）。
    const threshold = Math.max(1, visible(guy).length);
    if (count < threshold || box.fired[guy.uid]) return false;
    box.fired[guy.uid] = true;
    line(state, guy, "狂龙之吼", owner);
    log(state, `${guy.name} 发动狂龙之吼，${owner.name}回合内第${count}次实体牌伤害达到手牌数，${owner.name}陷入翻面。`);
    return flipUnit(state, owner);
  }
  function afterDamage(state, actor, target, card, hpLoss, blockLoss, api = {}) {
    const roared = dragonRoar(state, actor, target, card, hpLoss, blockLoss);
    const hit = window.DemonCastleGuySkills?.handleDamageEffect?.(
      state, actor, target, card, hpLoss, blockLoss, api);
    return roared || !!hit;
  }

  // 【狮子奋迅】「迅猛」标记：基础攻击力按层数线性 +10%（不累乘，658 用户口径）；
  // 每 10 层手牌上限与淫气上限各 +1。基准快照只记一次，避免叠加漂移。
  function furyBase(unit) {
    unit.guyFuryBase ||= { attack: unit.stats?.attack || 0,
      handLimit: unit.stats?.handLimit || 0,
      bloodlust: unit.stats?.bloodlust || 1 };
    return unit.guyFuryBase;
  }
  // 与绿帽 greenHatAttackBonus 同款增量口径：只补上「本次层数对应的增量差」，
  // 三项都绝不整个覆盖 stats，避免把其它来源的加成（荣誉祝福 / 强化 /
  // 女王调教击杀的手牌上限 / 凋零者长舌头吸取 / 鲜血之忆的淫气上限等）抹掉。
  // 644 复查真 BUG：旧写法把 handLimit / bloodlust 覆盖回「基准 + 迅猛增量」，
  // 会让上述动态加成或减益在下一次叠迅猛时凭空消失（吸走的上限被白送回来）。
  function applyFury(unit) {
    const base = furyBase(unit), n = unit.guyFuryMarks || 0;
    if (!unit.stats) return;
    const bonus = Math.round(base.attack * 0.1 * n);
    const gain = Math.floor(n / 10);
    unit.stats.attack = (unit.stats.attack || 0) + bonus - (unit.guyFuryAttackBonus || 0);
    unit.stats.handLimit = (unit.stats.handLimit || 0) + gain - (unit.guyFuryLimitBonus || 0);
    unit.stats.bloodlust = (unit.stats.bloodlust || 0) + gain - (unit.guyFuryBloodlustBonus || 0);
    unit.guyFuryAttackBonus = bonus;
    unit.guyFuryLimitBonus = gain;
    unit.guyFuryBloodlustBonus = gain;
  }
  function lionRush(state, unit) {
    if (!isGuy(unit) || stopped(unit) || unit.hp <= 0
      || !has(unit, "狮子奋迅") || !unit.playedSlashThisTurn) return false;
    unit.guyFuryMarks = (unit.guyFuryMarks || 0) + 1;
    applyFury(unit);
    line(state, unit, "狮子奋迅");
    log(state, `${unit.name} 发动狮子奋迅，获得第${unit.guyFuryMarks}枚“迅猛”标记，基础攻击力+10%（当前${unit.stats.attack}）。`);
    return true;
  }
  function endTurn(state, unit) { lionRush(state, unit); return true; }

  // 【远古记忆】下一张战术牌伤害翻倍（机制参考「蓄力」，层数可叠加）。
  // 数值修正链早于响应判定，被【闪】/【看破】/【后空翻】抵消时也会跑到，
  // 故这里只记层数并翻倍，绝不清零；消耗统一由命中出口 consumeAncientMemory 做。
  function modifyOutgoingDamage(state, actor, amount, card) {
    const layers = actor?.guyAncientMemory || 0;
    if (!(layers > 0) || !(amount > 0) || card?.type !== "tactic"
      || !entityCard(card) || card.ancientMemory) return amount;
    card._guyAncientMemoryLayers = layers;
    return amount * Math.pow(2, layers);
  }
  // finishHit（真实拿到 hpLoss / blockLoss）才标记并播台词：被抵消的战术牌不白吃层数。
  // 层数绝不在第一段命中就清零 —— 【枪林弹雨】等群体战术牌按目标逐段走数值链，
  // 早清会让第 2 段起全部丢掉翻倍（真实 VM 复现 [40,10,10]）。统一由
  // card-effects 的 afterCardPlayed 在出牌收尾按本标记清零，同牌多段只清一次。
  function consumeAncientMemory(state, actor, card) {
    const layers = card?._guyAncientMemoryLayers || 0;
    if (!(layers > 0) || !actor || card._guyMemoryConsumed
      || !(actor.guyAncientMemory > 0)) return false;
    card._guyMemoryConsumed = true;
    // 644 复查真 BUG：真实伤害链的 effectiveCard 常是 CardUtils.clean / 对决转换
    // 生成的副本（带 _entitySourceCard 指回原牌），而 afterCardPlayed 钩子拿到的是
    // 原牌。标记只写副本时收尾看不到 → guyAncientMemory 永不清零，
    // 「下一张战术牌翻倍」退化成「此后每张战术牌永久翻倍」。同步回写原牌，
    // 原牌标记由 clearPlayFlags 在收尾清掉，不污染共享牌堆重洗。
    const origin = card._entitySourceCard;
    if (origin && origin !== card) origin._guyMemoryConsumed = true;
    line(state, actor, "远古记忆");
    log(state, `${actor.name} 的远古记忆生效，${card.name}伤害×${Math.pow(2, layers)}。`);
    return true;
  }

  // 专用结算单一转发：两个子模块把实现挂到本对象上，缺失时静默返回 false
  // （跨 bundle 惰性转发，347「包装既有 API」口径）。
  function handleSkillCard(state, actor, target, card, api = {}) {
    if (window.DemonCastleGuySkills?.handleCardEffect?.(state, actor, target, card, api)) return true;
    return !!window.DemonCastleGuySkills?.handleRelicEffect?.(state, actor, target, card, api);
  }
  return { suppressesResponse, freeIntent, freeIntentPossible,
    rejectUnpaidSlash, markFreeIntent, afterDamage, dragonRoar,
    endTurn, lionRush, applyFury, furyBase, modifyOutgoingDamage,
    consumeAncientMemory, handleSkillCard,
    slashTarget, roarBox, flipUnit, intentMax, handLimit, equipped, stateOf };
})();
