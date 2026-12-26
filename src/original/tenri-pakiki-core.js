// 【影眼组幻梦师帕琦琦】核心：三技能执行、食能转移与收集、战斗开始/结束阶段。
// 子模块 tenri-pakiki-cards.js / tenri-pakiki-combat.js 由聚合层装配。
window.TenriPakikiCore = (() => {
  const isPakiki = unit => !!unit && (unit.ref === "tenri_pakiki"
    || unit.id === "tenri_pakiki" || unit.ai === "tenri_pakiki");
  const alive = unit => !!unit && unit.hp > 0;
  const stat = (unit, key) => (unit?.stats?.[key] || 0)
    + (key === "attack" ? (unit?.tempAttack || 0)
      : key === "magic" ? (unit?.tempMagic || 0) : 0);
  const units = state => (state?.battle?.allies || []).concat(state?.battle?.enemies || []);
  const findPakiki = state => units(state).find(isPakiki);
  const foesOf = (state, actor) => ((actor?.side === "ally"
    ? state?.battle?.enemies : state?.battle?.allies) || []).filter(alive);
  const log = (state, text) => window.BattleLog?.add?.(state, text);
  const line = (state, unit, name) => window.BattleLines?.skill?.(state, unit, name);
  const mark = (unit, status) => {
    unit.statuses ||= [];
    if (!unit.statuses.includes(status)) unit.statuses.push(status);
  };
  const unmark = (unit, status) => {
    unit.statuses = (unit.statuses || []).filter(item => item !== status);
  };
  const equipped = (state, unit, name) => !!window.RelicSystem?.hasEquipped?.(state, unit, name);
  // 331 安全拆分：discard / dreamPick 整体搬到 tenri-pakiki-core-helpers.js。
  // 缺模块时显式抛错，禁止静默兜底（否则 327 出牌区轨迹与 331 置灰判据会一起失效）。
  if (!window.TenriPakikiCoreHelpers?.dreamPick || !window.TenriPakikiCoreHelpers?.discard)
    throw new Error("[tenri-pakiki-core] 辅助模块未装配：tenri-pakiki-core-helpers.js 必须先加载");
  const { dreamPick, discard } = window.TenriPakikiCoreHelpers;
  // 326【敏感】：所有「快乐属性伤害」共用同一翻倍判据。此前只有【淫杀】
  // (usePleasureKill) 检查 pakikiSensitive，快乐梦境红判/黑判走 pleasureCard
  // 直接 directDamage，敏感者挨这两下却不翻倍，与描述「受到快乐属性伤害翻倍」
  // 不符。统一在这里算：命中即写一条触发日志，返回翻倍后的数值。
  function pleasureAmount(state, unit, base) {
    const sensitive = (unit?.pakikiSensitive || 0) > 0;
    if (sensitive) log(state, `${unit.name} 的“敏感”标记触发，受到的快乐属性伤害翻倍。`);
    return Math.max(0, base) * (sensitive ? 2 : 1);
  }
  // ⚔️ 快乐梦境：弃 4 张不同花色手牌，全体敌方获得「梦」标记。
  function useHappyDream(state, actor, card, api = {}) {
    if (actor.usedHappyDreamTurn === state.battle?.turn) {
      log(state, `${actor.name} 的快乐梦境本出牌阶段已发动过。`);
      return true;
    }
    const picked = dreamPick(actor);
    if (picked.length < 4) {
      log(state, `${actor.name} 发动快乐梦境失败：需要4张不同花色的手牌（当前${picked.length}种）。`);
      // 331 双保险：失败也写「本回合已尝试」，异常路径同样不会死循环。
      actor.usedHappyDreamTurn = state.battle?.turn;
      return true;
    }
    actor.usedHappyDreamTurn = state.battle?.turn;
    picked.forEach(c => {
      const i = actor.hand.indexOf(c);
      if (i >= 0) actor.hand.splice(i, 1);
    });
    discard(state, actor, picked);
    const foes = foesOf(state, actor).filter(alive);
    foes.forEach(foe => {
      foe.pakikiDream = { sourceUid: actor.uid, sourceSide: actor.side, sourceName: actor.name };
      mark(foe, "梦");
    });
    line(state, actor, "快乐梦境");
    log(state, `${actor.name} 弃置4张不同花色手牌，发动快乐梦境：${foes.length}名敌方角色获得“梦”标记。`);
    return true;
  }

  // 🔵 贪食之梦：把「食能」转移给指定敌方；没有合法目标时不发动。
  function transferFood(state, actor, targetUid) {
    const pakiki = findPakiki(state);
    const holder = units(state).find(u => u?.pakikiFood);
    if (!holder || !alive(holder)) return false;
    const foes = foesOf(state, actor || holder);
    // 显式指定目标时必须是合法存活敌方：找不到就失败，绝不悄悄改挑别人。
    // 只有 AI 自动出牌（不传 targetUid）才按手牌数挑选，与【嘲讽】同口径。
    const target = targetUid
      ? foes.find(u => u.uid === targetUid)
      : foes.slice().sort((a, b) => (b.hand?.length || 0) - (a.hand?.length || 0))[0];
    if (!targetUid && !alive(target)) return false;
    if (targetUid && !alive(target)) {
      log(state, `${pakiki?.name || "帕琦琦"} 发动贪食之梦失败：目标不是存活的敌方角色。`);
      return false;
    }
    unmark(holder, "食能");
    holder.pakikiFood = false;
    target.pakikiFood = true;
    mark(target, "食能");
    line(state, pakiki || holder, "贪食之梦");
    // 373：转移「食能」是纯标记效果，没有伤害载荷，334 的两处结算挂点完全够不到；
    // 玩家面板与敌方 AI 自动转移共用本函数，补一处覆盖两条路径。
    window.BattleTargetLine?.mark?.(state, pakiki || holder, target, "贪食之梦");
    log(state, `${pakiki?.name || "帕琦琦"} 发动贪食之梦，将“食能”标记转移给${target.name}。`);
    return true;
  }

  // 食能持有者结束阶段：帕琦琦获得其全部手牌，食能转回帕琦琦。
  function collectFood(state, unit) {
    const pakiki = findPakiki(state);
    if (!unit?.pakikiFood || unit === pakiki) return;
    // 施术者已阵亡：技能失效，不能让「食能」变成永不结算的僵尸标记。
    if (!alive(pakiki)) {
      unit.pakikiFood = false;
      unmark(unit, "食能");
      log(state, `${unit.name} 的“食能”标记因${pakiki?.name || "帕琦琦"}阵亡而清除。`);
      return;
    }
    const cards = (unit.hand || []).filter(c => !c._pendingDraw);
    unit.hand = (unit.hand || []).filter(c => c._pendingDraw);
    pakiki.hand ||= [];
    cards.forEach(c => { c._pendingDraw = true; pakiki.hand.push(c); });
    unmark(unit, "食能");
    unit.pakikiFood = false;
    pakiki.pakikiFood = true;
    mark(pakiki, "食能");
    window.NoaCharmSkills?.onHandGained?.(window.state, pakiki, unit, cards);
    window.BattleCards?.syncStatusCards?.(pakiki);
    window.BattleCards?.afterHandLost?.(state?.battle, unit);
    // 322：这是「角色间移牌」（敌方全部手牌 → 帕琦琦），必须走 giveCards 的
    // fromUid/fromSide/toUid/toSide 标准字段。此前用 gainCards 且不带 fromUid，
    // 动画处理器按「公共区摸牌」处理，牌从牌堆飞入而不是从敌人头像飞过来。
    if (cards.length) state?.battle?.animQueue?.push({
      type: "giveCards", fromUid: unit.uid, fromSide: unit.side,
      toUid: pakiki.uid, toSide: pakiki.side,
      count: cards.length, cards, stagger: 0,
    });
    log(state, `${unit.name} 的“食能”结算：${pakiki.name} 获得其${cards.length}张手牌，食能标记转移回${pakiki.name}。`);
  }

  function battleStart(state) {
    const pakiki = findPakiki(state);
    if (!pakiki) return;
    pakiki.pakikiFood = true;
    mark(pakiki, "食能");
    // 登场台词由 BattleLineIntro 按 skillLines.tenri_pakiki.intro 自动播，
    // 这里不再写战报，避免同一句出现两次。
    log(state, `${pakiki.name} 战斗开始时自动获得“食能”标记。`);
  }

  // 结束阶段：玩家侧走专用「指定目标 / 跳过」面板（open 成功返回 false 挂起）；
  // 敌方 AI 自动转移；食能持有者在此结算手牌收集。返回 false 会让 battle-end-phase
  // 暂停后续步骤，面板解决后由 finishTurnAndAdvance 重入 endPhase.run 续跑。
  function endTurn(state, unit) {
    if (unit?.pakikiFood && !isPakiki(unit)) { collectFood(state, unit); return true; }
    if (!isPakiki(unit) || !unit?.pakikiFood || !alive(unit)) return true;
    const foes = foesOf(state, unit);
    if (!foes.length) return true;
    if (unit.side !== "ally") { transferFood(state, unit); return true; }
    state.battle.pakikiGluttonyPicker = {
      unitUid: unit.uid,
      targets: foes.map(f => ({ uid: f.uid, name: f.name, hand: (f.hand || []).length })),
    };
    state.battle.locked = true;
    log(state, `${unit.name} 可以发动贪食之梦，指定一名敌方角色转移“食能”。`);
    return false;
  }

  function aiMove(state, actor, team, foes, rawHand, canPlay, ctx) {
    if (!isPakiki(actor) || !ctx) return null;
    const hand = (rawHand || []).filter(c => c && !c._pendingDraw && canPlay(actor, c));
    const enemies = (foes || []).filter(alive);
    if (!enemies.length) return null;
    // 331：与 useHappyDream 共用 dreamPick（真实手牌 4 花色），不再用
    // canPlay 过滤后的 hand 算 suits——弃牌不吃淫气，少算会让能发动时不发动。
    if (dreamPick(actor).length >= 4 && actor.usedHappyDreamTurn !== state.battle?.turn)
      return { card: { name: "快乐梦境", _skill: true, pakikiHappyDream: true, targetless: true }, target: actor };
    // 【淫技技师手套】是饰品主动技能卡，不在手牌里；由通用 skillMove 在
    // 专属决策之后兜底发动，这里不再找手牌（此前分支永远命中不了）。
    const profit = hand.find(c => c.smallProfit);
    if (profit) return { card: profit, target: actor };
    const pleasure = hand.find(c => c.pleasureKill || c._pakikiHappyToy);
    if (pleasure) {
      const target = ctx.slashTarget?.(actor, foes, [pleasure]) || enemies[0];
      return { card: pleasure, target };
    }
    return null;
  }

  return { isPakiki, alive, stat, units, findPakiki, foesOf, log, line, mark, unmark,
    equipped, discard, dreamPick, pleasureCard: name => ({ name, type: "skill", magicDamage: true,
      damageTypes: ["pleasure"], skipDamageModify: true, skipCriticalFx: true }),
    pleasureAmount, useHappyDream, transferFood, collectFood, battleStart, endTurn, aiMove };
})();
