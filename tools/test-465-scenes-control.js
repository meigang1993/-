// 465 场景：AI 拉芙【控神魔眼】强制决斗口径（物理单体杀全可拼）。
module.exports = async ({ page, check }) => {
  const R = await page.evaluate(() => {
    const W = window, st = W.state, b = st.battle, CU = W.CardUtils;
    const K = n => CU.fromEntity(n, { suit: "♠" });
    const mk = (uid, name, side, over) => Object.assign({ uid, name, side,
      hp: 300, maxHp: 300, block: 0, hand: [], discard: [], consumed: [],
      statuses: [], battleRelics: [], skills: [], deck: [],
      stats: { attack: 10, magic: 20, speed: 10, handLimit: 99 } }, over || {});
    const out = {};
    for (const [label, hand] of [
      ["普攻杀", [K("杀（普攻）")]], ["火杀", [K("火杀")]],
      ["拼杀", [K("拼杀")]], ["拳斗杀", [K("拳斗杀")]],
      ["魔杀", [K("魔杀")]],
      ["pending普攻杀", [{ ...K("杀（普攻）"), _pendingDraw: true }]],
    ]) {
      b.locked = false; b.animQueue = []; b._damageDepth = 0; b.phase = 4;
      b.reactionQueue = null; b.speech = null; b.pendingVictory = false;
      b.pendingDefeat = false; st.battleLog = []; st.log = [];
      const A = Object.assign(b.allies[0] = b.allies[0] || {}, mk("a0", "我方1", "ally",
        { hand: [K("杀（普攻）")] }));
      const A2 = Object.assign(b.allies[1] = b.allies[1] || {}, mk("a1", "我方2", "ally",
        { hand: hand.slice() }));
      b.allies.splice(2);
      const E = Object.assign(b.enemies[0] = b.enemies[0] || {}, mk("e0", "拉芙", "enemy",
        { hand: [K("杀（普攻）")], ai: "raff_assassin" }));
      b.enemies.splice(1);
      delete A.usedControlEye; delete A2.usedControlEye; delete E.usedControlEye;
      E.usedControlEye = false;
      let err = "";
      try { W.UnderwaterTrainSkills?.useControlEye?.(st, E,
        (_s, unit, amount, name) => { unit.hp -= amount;
          W.BattleLog.add(st, `${name}: ${unit.name}-${amount}`); },
        W.BattleSystem?.draw || (() => [])); }
      catch (x) { err = x.message; }
      out[label] = { err, hp2: A2.hp,
        log: (st.battleLog || []).join(" | ").slice(0, 500) };
    }
    return out;
  });
  const PLAY = /我方2 在控神魔眼决斗中打出/;
  check("C1 控神魔眼强制决斗：物理单体杀（火杀/拼杀/拳斗杀）与刚摸到的普攻杀全部能拼",
    ["普攻杀", "火杀", "拼杀", "拳斗杀", "pending普攻杀"].every(k =>
      R[k].err === "" && PLAY.test(R[k].log) && R[k].hp2 === 300
      && !/控神魔眼·与我一战: 我方2-/.test(R[k].log)),
    Object.fromEntries(["普攻杀", "火杀", "拼杀", "拳斗杀", "pending普攻杀"]
      .map(k => [k, R[k]])));
  check("C2 魔法单体杀【魔杀】仍正确不参与物理【与我一战】，伤害按旧链落到我方2",
    R["魔杀"].err === "" && !PLAY.test(R["魔杀"].log)
    && R["魔杀"].hp2 === 290
    && /控神魔眼·与我一战: 我方2-10/.test(R["魔杀"].log), R["魔杀"]);
};
