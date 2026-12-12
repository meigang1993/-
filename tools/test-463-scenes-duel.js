// 463 场景 C：文武决斗弃置所有手牌 —— 真实 useCard 链 / 红黑分支 / 相等置灰 /
// pending 牌也弃 / 结算后各摸 1 张 / 造成伤害重置 / 拼杀获胜载荷钩子。
const HELP = require("/data/workspace/repo/tests/helpers/preview-game.js");
module.exports = async H => {
  const { hall, check, collect } = H;
  const { page, errors } = await hall(H.browser);
  await HELP.startRegressionBattle(page);

  const R = await page.evaluate(() => {
    const W = window, st = W.state, b = st.battle;
    const C = W.GameDataIvandi?.characters?.[0];
    const skillCard = { ...(C?.skills?.find(s => s.name === "文武决斗")?.card || {}) };
    const hand = suits => suits.map(suit => ({ name: "牌", type: "tactic", suit }));
    const mk = (uid, side, over) => Object.assign({ uid, side, hp: 200, maxHp: 200,
      block: 0, hand: [], discard: [], consumed: [], statuses: [], battleRelics: [],
      skills: [], deck: [], stats: { attack: 10, magic: 10, speed: 10, handLimit: 99 } }, over || {});
    const run = opt => {
      b.locked = false; b.animQueue = []; b._damageDepth = 0; b.phase = 4;
      b.reactionQueue = null; b.pendingVictory = false; b.pendingDefeat = false;
      b.victoryScreen = false; b.defeat = false; b.testComplete = false;
      st.battleLog = []; st.log = [];
      const iv = Object.assign(b.allies[0] = b.allies[0] || {}, mk("iv0", "ally", {
        name: "伊万迪", ref: "ivandi", hp: 63, maxHp: 63,
        hand: hand(opt.suits || ["♥", "♦", "♠"]),
        skills: (C?.skills || []).map(x => ({ ...x })),
        stats: { attack: 4, magic: 4, speed: 4, handLimit: 3 } }));
      b.allies.splice(1);
      const foe = Object.assign(b.enemies[0] = b.enemies[0] || {}, mk("e0", "enemy", {
        name: "敌A", hp: 200, hand: [], deck: [] }));
      b.enemies.splice(1);
      b.roundOrder = ["iv0", "e0"]; b.roundIndex = 0; b.activeUid = "iv0";
      iv.usedIvandiDuel = false;
      const before = { hand: iv.hand.length, hp: foe.hp, atk: iv.stats.attack };
      let played = null, err = "";
      try { played = W.BattleSystem?.useCard?.(st, iv, foe, { ...skillCard, _skill: true }); }
      catch (e) { err = String(e.message || e); }
      return { before, played, err, hand: iv.hand.length,
        pending: iv.hand.filter(c => c._pendingDraw).length,
        used: !!iv.usedIvandiDuel, foeHp: foe.hp, atk: iv.stats.attack,
        log: (st.battleLog || []).join(" | ") };
    };
    // 判据矩阵（共享真相源，含 _pendingDraw）
    const P = W.IvandiCommon?.duelPreview;
    const matrix = {
      red: P?.({ hand: hand(["♥", "♦", "♠"]) }),
      black: P?.({ hand: hand(["♠", "♣", "♥"]) }),
      equal: P?.({ hand: hand(["♥", "♠"]) }),
      empty: P?.({ hand: [] }),
      pending: P?.({ hand: [{ suit: "♥" }, { suit: "♠" }, { suit: "♦", _pendingDraw: true }] }),
    };
    // 置灰模型（红黑相等 / 空手）
    // UICommonSkillModel 是工厂函数；458 实机同款回退到 UICommon.skillState，
    // 参数顺序是 (actor, card, battle)，不是 (card, actor, battle)。
    const Model = typeof W.UICommonSkillModel === "function"
      ? W.UICommonSkillModel() : W.UICommonSkillModel;
    // skillState(actor, skill, battle) 第二参是「技能对象」不是技能牌：
    // 它内部取 skill.card 并校验 skill.type === "active"。
    const skillObj = { ...(C?.skills?.find(x => x.name === "文武决斗") || {}) };
    const stateOf = hh => {
      const a = { side: "ally", uid: "iv0", ref: "ivandi", hp: 63, hand: hh,
        stats: { attack: 4, magic: 4, speed: 4 }, skills: [skillObj] };
      const bb = { activeUid: "iv0", locked: false, phase: 4, allies: [a],
        enemies: [{ uid: "e0", side: "enemy", hp: 200 }] };
      return Model?.skillState?.(a, skillObj, bb)
        || W.UICommon?.skillState?.(a, skillObj, bb) || null;
    };
    const grey = { equal: stateOf(hand(["♥", "♠"])), empty: stateOf([]) };
    // 拼杀获胜载荷：resetOnDamage 仍支持（受击方为敌方 + hpLoss>0）
    const owner = { uid: "iv0", ref: "ivandi", hp: 63, usedIvandiDuel: true,
      skills: [{ name: "文武决斗" }], side: "ally" };
    const target = { uid: "e0", name: "敌A", side: "enemy" };
    const st2 = { battle: { allies: [owner], enemies: [target] }, battleLog: [] };
    const reset = W.IvandiDuel?.resetOnDamage?.(st2, owner, target,
      { ivandiDuelVirtual: true, _ivandiOwnerUid: "iv0", name: "与我一战" }, 5, 0);
    return { red: run({ suits: ["♥", "♦", "♠"] }),
      black: run({ suits: ["♠", "♣", "♥"] }),
      matrix, grey, reset, usedAfter: owner.usedIvandiDuel,
      hint: W.GameData?.unlockHints?.ivandi,
      text: C?.skills?.find(s => s.name === "文武决斗")?.text || "" };
  });

  check("C1 红多：弃置全部 3 张手牌 → 虚拟【与我一战】、双方各摸 1 张、造成伤害重置次数",
    R.red.err === "" && R.red.played !== false
    && /弃置所有手牌（3张：红2／黑1）/.test(R.red.log)
    && /虚拟【与我一战】/.test(R.red.log)
    && /文武决斗结算完毕/.test(R.red.log)
    && R.red.hand <= 1 && R.red.used === false
    && R.red.foeHp < R.red.before.hp
    && /重置【文武决斗】的使用次数/.test(R.red.log), R.red);

  check("C2 黑多：同样弃尽手牌 → 虚拟【魔法对决】、魔力成长",
    R.black.err === "" && R.black.played !== false
    && /弃置所有手牌（3张：红1／黑2）/.test(R.black.log)
    && /虚拟【魔法对决】/.test(R.black.log)
    && R.black.hand <= 1, R.black);

  check("C3 判据矩阵：红>黑→与我一战/attack、黑>红→魔法对决/magic、相等与空手不可发动",
    R.matrix.red?.canActivate === true && R.matrix.red.virtualName === "与我一战"
    && R.matrix.black?.canActivate === true && R.matrix.black.virtualName === "魔法对决"
    && R.matrix.equal?.canActivate === false && R.matrix.empty?.canActivate === false
    && /弃置的红色牌与黑色牌数量相等/.test(R.matrix.equal?.reason || "")
    && /没有手牌可以弃置/.test(R.matrix.empty?.reason || ""), R.matrix);

  check("C4 463 pending 牌也计入弃置判据（红2黑1 可发动），与血墙同口径",
    R.matrix.pending?.red === 2 && R.matrix.pending?.black === 1
    && R.matrix.pending?.canActivate === true, R.matrix.pending);

  check("C5 红黑相等 / 空手置灰原因写进技能模型，不笼统报「条件不足」",
    R.grey.equal?.usable === false && /相等/.test(R.grey.equal?.reason || "")
    && R.grey.empty?.usable === false && /没有手牌/.test(R.grey.empty?.reason || ""), R.grey);

  check("C6 拼杀获胜伤害载荷仍能被 resetOnDamage 重置次数（用户稿括号口径）",
    R.reset === true && R.usedAfter === false, { reset: R.reset, usedAfter: R.usedAfter });

  check("C7 技能描述逐字含「弃置所有手牌」与 464「先摸再拼」摸牌句",
    /你可以弃置所有手牌，视为对一名敌方角色使用一张虚拟牌/.test(R.text)
    && /发动时你与目标角色各摸一张牌，再以此虚拟牌拼杀/.test(R.text)
    && !/此虚拟牌结算完毕后/.test(R.text), R.text);

  check("C8 文武决斗全程零 JS 错误", errors.length === 0, errors.slice(0, 2));
  collect(errors); await page.close();
};
