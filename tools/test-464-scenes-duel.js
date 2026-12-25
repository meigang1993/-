// 464 场景：两张决斗牌实体真实链（物理/魔法交叉响应）。
// 670：删除同族过期时点快照 B1/B2/B4/B5（虚拟牌 physical/magic 判据、
// 23 张 × 4 形态矩阵、666 前的「先摸再拼」、464 反噬已修口径），
// 当前口径由 666/669 护栏与实机覆盖；保留仍有效的 B3 实体交叉响应链。
module.exports = async ({ page, check }) => {
  const R = await page.evaluate(() => {
    const W = window, st = W.state, b = st.battle, CU = W.CardUtils, DS = W.CardDuelSlash;
    const ent = n => { const c = CU.fromEntity(n); delete c.virtual; return c; };
    const out = {};
    // ③ 真实 useCard 链：实体【与我一战】火杀可拼、【魔法对决】淫杀可拼
    const mk = (uid, side, over) => Object.assign({ uid, side, hp: 200, maxHp: 200,
      block: 0, hand: [], discard: [], consumed: [], statuses: [], battleRelics: [],
      skills: [], deck: [], stats: { attack: 10, magic: 20, speed: 10, handLimit: 99 } }, over || {});
    const run = (cardName, foeHand, hand) => {
      b.locked = false; b.animQueue = []; b._damageDepth = 0; b.phase = 4;
      b.reactionQueue = null; b.pendingVictory = false; b.pendingDefeat = false;
      b.victoryScreen = false; b.defeat = false; b.testComplete = false;
      st.battleLog = []; st.log = [];
      const a = Object.assign(b.allies[0] = b.allies[0] || {}, mk("a0", "ally",
        { name: "我方", hand, stats: { attack: 10, magic: 20, speed: 10 } }));
      b.allies.splice(1);
      const e = Object.assign(b.enemies[0] = b.enemies[0] || {}, mk("e0", "enemy",
        { name: "敌A", hand: foeHand, deck: [] }));
      b.enemies.splice(1);
      b.roundOrder = ["a0", "e0"]; b.roundIndex = 0; b.activeUid = "a0";
      let err = "";
      try { W.BattleSystem?.useCard?.(st, a, e, CU.fromEntity(cardName, { suit: "♠" })); }
      catch (x) { err = x.message; }
      return { err, hp: e.hp, log: (st.battleLog || []).slice(0, 5) };
    };
    const K = n => CU.fromEntity(n, { suit: "♠" });
    out.real = {
      fireSlash: run("与我一战", [K("火杀")], []),
      magicSlashOnly: run("与我一战", [K("魔杀")], []),
      lewdSlash: run("魔法对决", [K("淫杀")], [K("魔杀")]),
      normalSlashOnly: run("魔法对决", [K("杀（普攻）")], []),
    };
    return out;
  });
  // 670：删除过期时点快照断言 B1/B2（464 physical/magic 判据与 23×4 矩阵，
  // 669 真相源改走 damageStatKey 攻击力/魔力基础值，由 669 实机 S1/S2 覆盖）。
  check("B3 实体【与我一战】火杀可拼、魔杀不可拼；【魔法对决】淫杀可拼、普攻杀不可拼",
    /在与我一战中打出/.test(R.real.fireSlash.log.join(""))
    && /没有物理单体【杀】/.test(R.real.magicSlashOnly.log.join(""))
    && /在魔法对决中打出/.test(R.real.lewdSlash.log.join(""))
    && /没有魔法单体【杀】/.test(R.real.normalSlashOnly.log.join(""))
    && R.real.fireSlash.hp === 200   // 我方无杀接火杀 → 拼杀落败挨打，证明火杀确实可拼
    && R.real.normalSlashOnly.hp === 180
    && Object.values(R.real).every(x => x.err === ""), R.real);
  // 670：删除过期时点快照断言 B4/B5（666 前「先摸再拼」与 464「反噬已修」
  // 口径；666 改结算完毕后摸牌、669 让无对应杀时反噬真实生效，均由 666/669 实机覆盖）。
};
