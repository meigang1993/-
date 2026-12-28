// A 段 evaluate 主体（真实 startRegressionBattle 战斗 DOM）
async () => {
  const W = window, st = W.state, b = st.battle;
  const CARD = (name, type, suit, extra = {}) => Object.assign(
    { name, type, suit, power: 0, scale: "attack", text: "", price: 0 }, extra);
  const a = b.allies[0], e = b.enemies[0];
  const ctx = { putCard: (s, holder, card, pile, opts) =>
    W.BattleCards.put(s.battle, holder, card, pile, opts) };
  const helpers = { log: (s, t) => W.BattleLog.add(s, t), reveal: () => {},
    visible: x => (x?.hand || []).filter(c => !c._pendingDraw) };
  const HI = W.BattleCardHandInteractions(ctx, helpers);
  const info = { view: st.view, publicZone: !!document.querySelector(".public-zone"),
    unitArt: !!document.querySelector("[data-target] .unit-art"),
    battleScreen: !!document.querySelector(".battle-screen") };
  const ORIG_RELIC = W.RelicSystem;
  const reset = setup => {
    b.locked = false; b.animQueue = []; b.played = []; b.phase = 4;
    b.activeUid = a.uid; b.selectedCardIndex = null; b.selectedSkillCard = null;
    b.pendingTargetUid = null; b.pendingTargetUids = null;
    b.manualDodge = null; b.reactionQueue = null; b._damageDepth = 0;
    [a, e].forEach(u => { u.hp = u.maxHp = 900; u.hand = []; u.statuses = [];
      u.skills = []; u.ref = "test"; u.id = "test"; u.block = 0; u.intent = 9;
      u.pileStats = { deck: [], discard: [], consumed: [] };
      u.discard = u.pileStats.discard; u.consumed = u.pileStats.consumed; });
    W.RelicSystem = Object.assign({}, ORIG_RELIC, { hasEquipped: () => false });
    if (setup) setup();
    st.log = [];
    W.render?.();
  };
  const probe = async (name, setup, fire) => {
    reset(setup);
    const seen = [];
    const mo = new MutationObserver(recs => recs.forEach(r => r.addedNodes.forEach(n => {
      if (n.nodeType !== 1) return;
      if (n.classList?.contains("flying-card") || n.classList?.contains("skill-icon-flight"))
        seen.push(String(n.className));
    })));
    mo.observe(document.body, { childList: true });
    let err = null, ret = null;
    const events = [];
    const q = b.animQueue, orig = q.push.bind(q);
    q.push = (...evs) => { evs.forEach(x => events.push(x.type)); return orig(...evs); };
    try { ret = fire(); await W.BattleEffects.drain(st, () => {}); }
    catch (x) { err = String(x.message || x); }
    q.push = orig;
    W.RelicSystem = ORIG_RELIC;
    await new Promise(r => setTimeout(r, 60));
    mo.disconnect();
    return { name, ret, err, events: [...new Set(events)], seen: [...new Set(seen)],
      flying: seen.filter(x => x.includes("flying-card")).length,
      icons: seen.filter(x => x.includes("skill-icon-flight")).length,
      discardFly: seen.some(x => x.includes("discard-card-fly")),
      consumeFly: seen.some(x => x.includes("consume-card-fly")) };
  };
  const rows = [];
  rows.push(await probe("卡牌·拆解(弃手牌)",
    () => { a.hand = [CARD("牌A", "tactic", "♠")]; },
    () => HI.discardTarget(st, e, a, { name: "拆解", type: "tactic", discardTarget: true })));
  rows.push(await probe("卡牌·拆解(拆状态牌)",
    () => { a.hand = [CARD("眩晕", "status", "", { stun: true, status: true })]; },
    () => HI.discardTarget(st, e, a, { name: "拆解", type: "tactic", discardTarget: true })));
  rows.push(await probe("拆牌类·状态牌消耗",
    () => { const c = CARD("粘液", "status", "", { status: true }); a.hand = [c]; a.__c = c; },
    () => W.BattleStatusCardStorage.consumeRemoved(st, a, a.__c)));
  rows.push(await probe("技能·水牢术",
    () => { e.ref = "four_general_kasim"; e.id = "four_general_kasim";
      e.skills = [{ name: "水牢术" }];
      e.hand = [CARD("牌A", "tactic", "♠"), CARD("牌B", "tactic", "♥")];
      a.hand = [CARD("牌D", "tactic", "♠"), CARD("牌E", "tactic", "♥")]; },
    () => W.DemonCastleKasimSkills.waterPrison(st, e, a)));
  rows.push(await probe("技能·暗影奇袭",
    () => { e.ref = "breaker_besta"; e.id = "breaker_besta";
      e.skills = [{ name: "暗影奇袭" }]; e.shadowRaidUses = 0; e.shadowRaidLimit = 9;
      e.hand = [CARD("黑牌", "tactic", "♠")];
      a.hand = [CARD("牌D", "tactic", "♠"), CARD("牌E", "tactic", "♥")]; },
    () => W.DemonCastleBestaSkills.shadowRaid(st, e, a, { shadowRaid: true })));
  rows.push(await probe("技能·飞叶快刀",
    () => { e.ref = "four_general_mavica"; e.id = "four_general_mavica";
      e.skills = [{ name: "飞叶快刀" }]; e.hand = [CARD("牌A", "tactic", "♠")];
      a.hand = [CARD("牌A", "tactic", "♥")]; b.activeUid = a.uid; },
    () => W.DemonCastleMavicaSkills.onEnemyTurnStart(st, a)));
  rows.push(await probe("技能·荣誉祝福(无目标弃牌类·cast 修复)",
    () => { a.hand = [CARD("牌A", "tactic", "♠"), CARD("牌B", "tactic", "♥")]; },
    () => { W.MariaHonorBlessing({ line: () => {}, alive: z => z?.hp > 0 })
      .honorBlessing(st, a, { _bagIndexes: [0, 1] });
      W.BattleTargetLine?.cast?.(st, a, "荣誉祝福", null); }));
  rows.push(await probe("饰品·整理箱",
    () => { a.hand = [CARD("牌A", "tactic", "♠"), CARD("牌B", "tactic", "♥")]; },
    () => W.DemonCastleBossCardEffects.organizeBox(st, a,
      { organizeBox: true }, { draw: () => 2 })));
  rows.push(await probe("饰品·魔后刺剑",
    () => { a.hand = [CARD("消耗A", "consume", "♠"), CARD("消耗B", "consume", "♥")];
      W.RelicSystem = Object.assign({}, W.RelicSystem, { hasEquipped: () => true }); },
    () => W.DemonCastleBossCardEffects.queenRapier(st, a, { queenRapier: true }, {})));
  rows.push(await probe("技能·人鱼悲歌♣",
    () => { e.ref = "four_general_kasim"; e.id = "four_general_kasim";
      e.skills = [{ name: "人鱼悲歌" }];
      e.pileStats.deck = [CARD("判定", "slash", "♣")]; e.deck = e.pileStats.deck;
      a.hand = [CARD("牌D", "tactic", "♠"), CARD("牌E", "tactic", "♥")]; },
    () => W.DemonCastleKasimSkills.mermaidElegy(st, a, e,
      { name: "杀（普攻）", type: "slash", suit: "♠" }, 10, 0,
      { draw: () => 2, damage: () => {} })));
  const exempt = (() => {
    reset(() => { a.hand = [CARD("牌A", "tactic", "♠")]; });
    b.played.unshift({ name: "杀了", type: "slash", suit: "♠",
      _playedByName: a.name, _playedAction: "使用了" });
    W.BattleCards.put(b, a, CARD("被弃", "tactic", "♥"), "discard", {});
    const before = b.animQueue.filter(x => x.type === "targetLine").length;
    const ret = W.BattleTargetLine.cast(st, a, "主牌附属锁定技", null);
    const r = { ret, lines: b.animQueue.filter(x => x.type === "targetLine").length - before,
      topAction: b.played?.[0]?._playedAction };
    W.RelicSystem = ORIG_RELIC;
    return r;
  })();
  W.RelicSystem = ORIG_RELIC;
  return { info, rows, exempt, build: document.querySelector('meta[name="game-build"]')?.content };
}
