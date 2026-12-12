// 465 场景：摸到的杀 / 两张决斗牌全单体杀矩阵 / AI 被决斗。
module.exports = async ({ page, check }) => {
  const R = await page.evaluate(() => {
    const W = window, st = W.state, b = st.battle, CU = W.CardUtils, DS = W.CardDuelSlash;
    const K = n => CU.fromEntity(n, { suit: "♠" });
    const mk = (uid, name, side, over) => Object.assign({ uid, name, side,
      hp: 300, maxHp: 300, block: 0, hand: [], discard: [], consumed: [],
      statuses: [], battleRelics: [], skills: [], deck: [],
      stats: { attack: 10, magic: 20, speed: 10, handLimit: 99 } }, over || {});
    const reset = () => {
      b.locked = false; b.animQueue = []; b._damageDepth = 0; b.phase = 4;
      b.reactionQueue = null; b.pendingVictory = false; b.pendingDefeat = false;
      b.victoryScreen = false; b.defeat = false; b.testComplete = false;
      b.speech = null; st.battleLog = []; st.log = [];
      (b.allies || []).concat(b.enemies || []).forEach(u => {
        delete u.noResponse; delete u.usedControlEye;
      });
    };
    const setup = (actorSide, targetHand, actorHand = []) => {
      reset();
      const A = Object.assign(b.allies[0] = b.allies[0] || {}, mk("a0", "我方", "ally",
        { hand: actorHand.slice() }));
      b.allies.splice(1);
      const E = Object.assign(b.enemies[0] = b.enemies[0] || {}, mk("e0", "敌A", "enemy",
        { hand: targetHand.slice() }));
      b.enemies.splice(1);
      b.roundOrder = ["a0", "e0"]; b.roundIndex = 0; b.activeUid = "a0";
      return actorSide === "enemy" ? { actor: E, target: A } : { actor: A, target: E };
    };
    const run = (cardName, actorSide, targetHand, actorHand = []) => {
      const { actor, target } = setup(actorSide, targetHand, actorHand);
      let err = "";
      try { W.BattleSystem?.useCard?.(st, actor, target, K(cardName)); }
      catch (x) { err = x.message; }
      return { err, hp: target.hp, actorHp: actor.hp,
        log: (st.battleLog || []).join(" | ") };
    };
    const out = {};
    // ① 摸到的杀（_pendingDraw）：目标侧与发起者侧
    out.pending = {
      targetPhysical: run("与我一战", "ally", [{ ...K("杀（普攻）"), _pendingDraw: true }]),
      targetMagic: run("魔法对决", "ally", [{ ...K("魔杀"), _pendingDraw: true }]),
      actorPhysical: run("与我一战", "ally", [K("火杀")],
        [{ ...K("火杀"), _pendingDraw: true }]),
      actorMagic: run("魔法对决", "ally", [K("魔杀")],
        [{ ...K("魔杀"), _pendingDraw: true }]),
    };
    // ② 全单体杀矩阵：从真实牌表动态枚举，按 duelSlashKind 分组
    const all = Object.values(W.GameDataCards?.baseDeck || [])
      .concat(W.GameDataCards?.eliteCards || []);
    const byName = new Map(all.map(c => [c.name, c]));
    const ent = n => { const c = CU.fromEntity(n); delete c.virtual; return c; };
    out.matrix = {};
    for (const cardName of ["与我一战", "魔法对决"]) {
      const need = DS.duelSlashNeed(ent(cardName));
      const names = [...new Set(all.filter(c => DS.duelSlashKind(c) === need)
        .map(c => c.name))];
      out.matrix[cardName] = { need, total: names.length, cases: {} };
      for (const n of names) {
        const r = run(cardName, "ally", [{ ...byName.get(n), suit: "♠" }]);
        out.matrix[cardName].cases[n] = { err: r.err,
          played: /敌A 在(?:与我一战|魔法对决)中打出/.test(r.log),
          slashLog: (r.log.match(/敌A 在[^|]*中打出[^|]*/) || [""])[0] };
      }
    }
    // ③ AI 被决斗 / AI 发起决斗 / noResponse
    out.ai = {
      aiTargetPhysical: run("与我一战", "ally", [K("火杀")]),
      aiTargetMagic: run("魔法对决", "ally", [K("淫杀")]),
      aiActorPhysical: run("与我一战", "enemy", [], [K("火杀")]),
      aiActorMagic: run("魔法对决", "enemy", [], [K("魔杀")]),
    };
    {
      const { actor, target } = setup("ally", [K("火杀")]);
      target.noResponse = true;
      let err = "";
      try { W.BattleSystem?.useCard?.(st, actor, target, K("与我一战")); }
      catch (x) { err = x.message; }
      out.ai.noResponse = { err, hp: target.hp,
        log: (st.battleLog || []).join(" | ") };
    }
    return out;
  });
  const P = /在与我一战中打出|在魔法对决中打出/;
  check("B1 摸到的杀（_pendingDraw）能打出：目标侧与发起者侧、物理与魔法四组全覆盖",
    Object.values(R.pending).every(x => x.err === "" && P.test(x.log))
    && /我方 在与我一战中打出/.test(R.pending.actorPhysical.log)
    && /我方 在魔法对决中打出/.test(R.pending.actorMagic.log)
    && /敌A 在与我一战中打出/.test(R.pending.targetPhysical.log)
    && /敌A 在魔法对决中打出/.test(R.pending.targetMagic.log), R.pending);
  const cards = Object.keys(R.matrix);
  check("B2 两张决斗牌打完全库所有单体杀：动态枚举 16 物理 / 5 魔法，逐张真实打出零异常",
    cards.length === 2 && R.matrix["与我一战"].need === "physical"
    && R.matrix["魔法对决"].need === "magic"
    && R.matrix["与我一战"].total === 16 && R.matrix["魔法对决"].total === 5
    && cards.every(k => Object.values(R.matrix[k].cases).every(c =>
      c.err === "" && c.played === true)),
    Object.fromEntries(cards.map(k => [k, { total: R.matrix[k].total,
      bad: Object.entries(R.matrix[k].cases).filter(([, c]) => !c.played || c.err) }])));
  check("B3 AI 被决斗能打出杀（敌方为 target）；AI 发起决斗走同一条拼杀链",
    /敌A 在与我一战中打出/.test(R.ai.aiTargetPhysical.log)
    && /敌A 在魔法对决中打出/.test(R.ai.aiTargetMagic.log)
    && /敌A 使用/.test(R.ai.aiActorPhysical.log)
    && /敌A 使用/.test(R.ai.aiActorMagic.log)
    && Object.values(R.ai).every(x => x.err === ""), R.ai);
  check("B4 被 noResponse 封锁的 AI 正确写「无法使用或打出响应牌」并直接结算，不进入拼杀",
    R.ai.noResponse.err === ""
    && /无法使用或打出响应牌/.test(R.ai.noResponse.log)
    && !P.test(R.ai.noResponse.log)
    && R.ai.noResponse.hp === 290, R.ai.noResponse);
};
