// B 段 evaluate 主体：干净装配 + 真实 BattleSystem.useCard 四花色判定链。
// 638 原夹具未落盘，按 638-live-final.log 的基线口径用产品真实链重建。
async () => {
  const W = window, st = W.state;
  const mk = (name, suit, extra = {}) => Object.assign(
    { name, suit, type: "slash", power: 0, scale: "attack", text: "", price: 0 }, extra);
  const kasimTpl = (W.GameData.enemies?.demon_castle || [])
    .find(e => e.id === "four_general_kasim");
  const normals = (W.GameData.enemies?.demon_castle || [])
    .filter(e => e.type === "normal" && e.id !== "four_general_kasim").slice(0, 2);
  const foes = [kasimTpl, ...normals].filter(Boolean);
  const B = {};
  const scene = async (suit, opts = {}) => {
    await W.BattleSetup().create(st, "demon_castle", () => {},
      { test: true, allyIds: ["lokar"], enemies: foes });
    const b = st.battle, A = b.allies[0], K = b.enemies[0];
    b.phase = 4; b.locked = false; b.animQueue = []; b.played = [];
    b.activeUid = A.uid; b.selectedCardIndex = null; b.selectedSkillCard = null;
    b.pendingTargetUid = null; b.pendingTargetUids = null;
    A.name = "玩家"; A.ref = "lokar"; A.hp = A.maxHp = opts.sourceHp ?? 900;
    A.stats = { ...(A.stats || {}), attack: 30, magic: 1, speed: 4 };
    A.intent = 9; A.block = 0; A.statuses = [];
    A.hand = Array.from({ length: 10 }, (_, i) => mk("来源手牌" + i, "♠", { type: "tactic" }));
    b.enemies.forEach((e, i) => {
      e.hp = e.maxHp = 900; e.hand = []; e.statuses = []; e.block = 0;
      e.skills = []; e.ref = "test"; e.id = "test"; e.intent = 9;
      if (i === 0) { e.name = "凯西姆"; e.ref = "four_general_kasim";
        e.id = "four_general_kasim"; e.skills = [{ name: "人鱼悲歌" }]; }
      else e.name = "敌方" + i;
    });
    // 敌方共享牌堆全放同花色判定牌：判定从堆顶取，♦ 判定的摸 2 张也从
    // 同一堆取，整堆同花色才能保证 3 次判定花色稳定（638 原基线口径）。
    const pile = K.pileStats.deck;
    pile.length = 0;
    for (let i = 0; i < 15; i++) pile.push(mk("判定", suit));
    K.deck = pile;
    b.enemies.forEach(e => { e.deck = pile; e.discard = K.pileStats.discard;
      e.consumed = K.pileStats.consumed; });
    K.pileStats.discard.length = 0; K.pileStats.consumed.length = 0;
    st.battleLog = []; st.log = [];
    const card = mk("机枪扫杀", "♠", { sweep: true, targetless: true,
      scale: "attack", noIntentCost: false });
    let err = null;
    try { W.BattleSystem.useCard(st, A, A, card); }
    catch (x) { err = String(x.message || x); }
    const q = b.animQueue || [], logs = (st.battleLog || []).map(String);
    return { err, hps: b.enemies.map(e => e.hp),
      judges: q.filter(e => e.type === "judgement").length,
      elegyLogs: logs.filter(t => t.includes("发动人鱼悲歌")).length,
      discards: q.filter(e => e.type === "discardBatch").length,
      floats: q.filter(e => e.type === "pushFloat" || e.type === "float").length,
      locked: !!b.locked, anim: q.length,
      sourceHand: A.hand.length, sourceHp: A.hp, kasimHand: K.hand.length,
      logs };
  };
  B.heart = await scene("♥");
  B.club = await scene("♣");
  B.spade = await scene("♠", { sourceHp: 100 });
  B.diamond = await scene("♦");
  return { B };
}
