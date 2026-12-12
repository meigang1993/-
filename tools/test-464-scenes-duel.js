// 464 场景：先摸再拼真实链 + 两张决斗牌物理/魔法判据 + 虚拟牌同步。
module.exports = async ({ page, check }) => {
  const R = await page.evaluate(() => {
    const W = window, st = W.state, b = st.battle, CU = W.CardUtils, DS = W.CardDuelSlash;
    const ent = n => { const c = CU.fromEntity(n); delete c.virtual; return c; };
    const out = {};
    // ① 实体模板 / 虚拟牌字段同步
    out.sync = ["与我一战", "魔法对决"].map(n => {
      const e = ent(n), v = CU.fromEntity(n, { ivandiDuelVirtual: true,
        _ivandiStatKey: "magic", _ivandiOwnerUid: "x" });
      return { n, textSame: e.text === v.text, duel: !!v.duel, magicDuel: !!v.magicDuel,
        need: DS.duelSlashNeed(v), statKey: CU.damageStatKey({ stats: { attack: 4 } }, v) };
    });
    // ② 判据矩阵：23 张牌 × 4 形态
    const names = ["杀（普攻）", "火杀", "雷杀", "毒杀", "刺杀", "双重打杀", "暴走杀",
      "咬杀", "圣杀", "怒杀", "勒杀", "追杀", "撞杀", "仇杀", "魔杀", "淫杀",
      "机枪扫杀", "魔弹特攻", "闪", "眩晕", "与我一战", "魔法对决", "魔王军入侵"];
    const forms = { plain: names.map(ent), virtual: names.map(n => CU.fromEntity(n)),
      pending: names.map(n => ({ ...ent(n), _pendingDraw: true })),
      converted: names.map(n => ({ ...ent(n), convertedFrom: "杀（普攻）" })) };
    out.matrix = Object.fromEntries(Object.entries(forms).map(([k, cards]) => [k, {
      physical: cards.filter(c => DS.isDuelSlash(c, ent("与我一战"))).map(c => c.name),
      magic: cards.filter(c => DS.isDuelSlash(c, ent("魔法对决"))).map(c => c.name),
    }]));
    out.need = { duel: DS.duelSlashNeed(ent("与我一战")),
      magicDuel: DS.duelSlashNeed(ent("魔法对决")),
      other: DS.duelSlashNeed(ent("蓄力")) };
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
    // ④ 文武决斗真实链：先摸再拼（牌堆里放杀）
    const runIvandi = (suits, myDeck, foeHand, foeDeck) => {
      b.locked = false; b.animQueue = []; b._damageDepth = 0; b.phase = 4;
      b.reactionQueue = null; b.pendingVictory = false; b.pendingDefeat = false;
      st.battleLog = []; st.log = [];
      const C = W.GameDataIvandi.characters[0];
      const card = { ...(C.skills.find(s => s.name === "文武决斗").card || {}), _skill: true };
      const iv = Object.assign(b.allies[0] = b.allies[0] || {}, mk("iv0", "ally", {
        name: "伊万迪", ref: "ivandi", hand: suits.map(s => ({ name: "牌", type: "tactic", suit: s })),
        deck: myDeck, skills: C.skills.map(x => ({ ...x })),
        stats: { attack: 10, magic: 20, speed: 10 } }));
      b.allies.splice(1);
      const foe = Object.assign(b.enemies[0] = b.enemies[0] || {}, mk("e0", "enemy",
        { name: "敌A", hand: foeHand, deck: foeDeck }));
      b.enemies.splice(1);
      b.roundOrder = ["iv0", "e0"]; b.roundIndex = 0; b.activeUid = "iv0";
      iv.usedIvandiDuel = false;
      let err = "";
      try { W.BattleSystem?.useCard?.(st, iv, foe, card); } catch (x) { err = x.message; }
      return { err, foeHp: foe.hp, ivHp: iv.hp, used: !!iv.usedIvandiDuel,
        log: (st.battleLog || []).join(" | ") };
    };
    // 牌堆顶恰好是对应类型单体杀、敌方只有 1 张同类杀：
    // 拼杀必发生且伊万迪多摸的那张正好接上最后一手 → 反噬修复的可观测证据。
    out.ivandi = {
      red: runIvandi(["♥", "♦", "♠"], [K("杀（普攻）")], [K("杀（普攻）")], []),
      black: runIvandi(["♠", "♣", "♥"], [K("魔杀")], [K("魔杀")], []),
    };
    return out;
  });
  check("B1 虚拟牌由同一实体模板克隆：描述逐字同步、判据与属性键一致",
    R.sync.every(x => x.textSame && x.statKey === (x.need === "magic" ? "magic" : "attack")
      && (x.n === "与我一战" ? x.duel && x.need === "physical"
        : x.magicDuel && x.need === "magic")), R.sync);
  check("B2 判据 23 张 × 4 形态：物理 14 / 魔法 2，群体杀与非杀牌一律不参与拼杀",
    Object.values(R.matrix).every(v => v.physical.length === 14
      && v.magic.length === 2 && v.physical.includes("火杀")
      && v.magic.includes("淫杀") && !v.physical.includes("机枪扫杀")
      && !v.magic.includes("杀（普攻）"))
    && JSON.stringify(R.need) === JSON.stringify({ duel: "physical", magicDuel: "magic", other: "" }),
    R.need);
  check("B3 实体【与我一战】火杀可拼、魔杀不可拼；【魔法对决】淫杀可拼、普攻杀不可拼",
    /在与我一战中打出/.test(R.real.fireSlash.log.join(""))
    && /没有物理单体【杀】/.test(R.real.magicSlashOnly.log.join(""))
    && /在魔法对决中打出/.test(R.real.lewdSlash.log.join(""))
    && /没有魔法单体【杀】/.test(R.real.normalSlashOnly.log.join(""))
    && R.real.fireSlash.hp === 200   // 我方无杀接火杀 → 拼杀落败挨打，证明火杀确实可拼
    && R.real.normalSlashOnly.hp === 180
    && Object.values(R.real).every(x => x.err === ""), R.real);
  check("B4 文武决斗先摸再拼：红黑两分支写「拼杀前各摸一张」、拼杀真实发生、零 JS 异常",
    ["red", "black"].every(k => {
      const x = R.ivandi[k];
      return x.err === "" && /文武决斗发动，拼杀前各摸一张/.test(x.log)
        && /在与我一战中打出|在魔法对决中打出/.test(x.log)
        && /文武决斗结算完毕。/.test(x.log)
        // 战报是倒序（新在前）：摸牌日志位置应在「使用虚拟牌」之后
        && (x.log.indexOf("文武决斗发动，拼杀前各摸一张")
          > x.log.indexOf("使用与我一战")
          || x.log.indexOf("文武决斗发动，拼杀前各摸一张")
          > x.log.indexOf("使用魔法对决"));
    }), R.ivandi);
  check("B5 反噬已修：红黑两分支均由伊万迪拼杀获胜、敌方掉血、次数重置",
    [R.ivandi.red, R.ivandi.black].every(x => x.foeHp < 200 && x.used === false
      && x.ivHp === 200 && /重置【文武决斗】的使用次数/.test(x.log)), R.ivandi);
};
