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
  const discard = (state, unit, cards) => {
    if (!cards?.length) return;
    if (window.BattleCards?.putMany) {
      window.BattleCards.putMany(state.battle, unit, cards, "discard", {});
    } else {
      cards.forEach(card => window.BattleCards?.put?.(state.battle, unit, card, "discard", {}));
    }
  };

  // ⚔️ 快乐梦境：弃 4 张不同花色手牌，全体敌方获得「梦」标记。
  function useHappyDream(state, actor, card, api = {}) {
    if (actor.usedHappyDreamTurn === state.battle?.turn) return true;
    const hand = (actor.hand || []).filter(c => !c._pendingDraw);
    const picked = [], seen = new Set();
    hand.forEach(c => {
      if (picked.length < 4 && c?.suit && !seen.has(c.suit)) { seen.add(c.suit); picked.push(c); }
    });
    if (picked.length < 4) {
      log(state, `${actor.name} 发动快乐梦境失败：需要4张不同花色的手牌（当前${picked.length}种）。`);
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
    const target = foes.find(u => u.uid === targetUid)
      || foes.slice().sort((a, b) => (b.hand?.length || 0) - (a.hand?.length || 0))[0];
    if (!alive(target)) return false;
    unmark(holder, "食能");
    holder.pakikiFood = false;
    target.pakikiFood = true;
    mark(target, "食能");
    line(state, pakiki || holder, "贪食之梦");
    log(state, `${pakiki?.name || "帕琦琦"} 发动贪食之梦，将“食能”标记转移给${target.name}。`);
    return true;
  }

  // 食能持有者结束阶段：帕琦琦获得其全部手牌，食能转回帕琦琦。
  function collectFood(state, unit) {
    const pakiki = findPakiki(state);
    if (!alive(pakiki) || !unit?.pakikiFood || unit === pakiki) return;
    const cards = (unit.hand || []).filter(c => !c._pendingDraw);
    unit.hand = (unit.hand || []).filter(c => c._pendingDraw);
    pakiki.hand ||= [];
    cards.forEach(c => { c._pendingDraw = true; pakiki.hand.push(c); });
    unmark(unit, "食能");
    unit.pakikiFood = false;
    pakiki.pakikiFood = true;
    mark(pakiki, "食能");
    window.BattleCards?.syncStatusCards?.(pakiki);
    state?.battle?.animQueue?.push({
      type: "gainCards", uid: pakiki.uid, side: pakiki.side,
      fromZone: "hand", count: cards.length, cards, stagger: 0,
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
    const suits = new Set(hand.map(c => c.suit).filter(Boolean));
    if (suits.size >= 4 && actor.usedHappyDreamTurn !== state.battle?.turn)
      return { card: { name: "快乐梦境", _skill: true, pakikiHappyDream: true, targetless: true }, target: actor };
    const glove = hand.find(c => c.pakikiGlove);
    if (glove && hand.some(c => ["♥", "♦"].includes(c.suit) && !c._pendingDraw))
      return { card: glove, target: enemies[0] };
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
    equipped, discard, pleasureCard: name => ({ name, type: "skill", magicDamage: true,
      damageTypes: ["pleasure"], skipDamageModify: true, skipCriticalFx: true }),
    useHappyDream, transferFood, collectFood, battleStart, endTurn, aiMove };
})();
