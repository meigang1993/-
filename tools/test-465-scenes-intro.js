// 465 场景：三新角色登场台词（数据表 + 真实开场气泡）。
const WANT = {
  muzan: "最初食尸鬼鬼舞辻无零参战。被囚百年，力量未复，护女儿却不必靠力量。",
  fused_girl: "六个姐妹，一个身体。母亲大人，这次换我们一起保护你。",
  ivandi: "巴比伦大魅魔伊万迪参战。文武双全，谁来与我一战？",
};
module.exports = async ({ page, check }) => {
  const R = await page.evaluate(WANT => {
    const W = window, st = W.state, b = st.battle;
    const D = W.BattleLineData;
    const chars = [].concat(W.GameDataMuzan?.characters || [],
      W.GameDataFusedGirl?.characters || [], W.GameDataIvandi?.characters || []);
    const out = { table: {}, entrance: {}, keys: Object.keys(D.allyIntroLines).length };
    for (const [ref, want] of Object.entries(WANT)) {
      out.table[ref] = D.allyIntroLines[ref];
      out.entrance[ref] = chars.find(c => c.id === ref)?.entrance;
    }
    // 真实开场台词链：把三新角色放到 allies 前三位，调 BattleLines.intro
    const shape = (arr, i, data) => { while (arr.length <= i) arr.push({});
      const u = arr[i]; for (const k of Object.keys(u)) delete u[k];
      return Object.assign(u, data); };
    const mk = (ref, name, uid) => ({ uid, ref, name, side: "ally", hp: 100,
      maxHp: 100, hand: [], deck: [], discard: [], consumed: [], statuses: [],
      battleRelics: [], skills: [], stats: { attack: 4, magic: 4, speed: 4 },
      face: name[0] });
    Object.keys(WANT).forEach((ref, i) => shape(b.allies, i,
      mk(ref, { muzan: "鬼舞辻无零", fused_girl: "合成少女", ivandi: "伊万迪" }[ref], "v" + i)));
    b.enemies.forEach((e, i) => { e.hp = 100; e.uid = e.uid || "e" + i; });
    b.speech = null; b.introLineQueue = null;
    b.locked = false; b.animQueue = [];
    // 测试夹具 enterRegressionBattle 把 BattleLines.intro stub 成 () => 0 以跳过开场动画。
    // 这里按 battle-lines.js 的真实构造复刻一条 introFlow 并挂回去，验证台词真正被取用。
    const L = W.BattleLineData;
    const speech = W.BattleSpeechController({ duration: 6000, splitLimit: 34 });
    const refsOf = u => [u?.ref, u?.id, u?.ai].filter(Boolean);
    const lineKeyOf = (lines, u, name) => refsOf(u).find(r => lines[r]?.[name]);
    const flow = W.BattleLineIntro({ showMany: speech.showMany,
      showPages: speech.showPages, lineKeyOf, refsOf,
      lineOf: (lines, u, name, target) => {
        const v = lines[lineKeyOf(lines, u, name)]?.[name];
        return typeof v === "function" ? v(target)
          : Array.isArray(v) ? W.GameRandom.transientSample(v) : v;
      } });
    W.BattleLines.intro = state2 => flow.start(state2);
    let err = "";
    try { W.BattleLines?.intro?.(st); } catch (x) { err = x.message; }
    out.speech = { err, lines: (st.battle.speech?.lines || [])
      .map(x => ({ name: x.name, text: x.text })) };
    return out;
  }, WANT);
  check("A1 三新角色登场台词落库：allyIntroLines 与各自 entrance 逐字一致且非空",
    Object.entries(WANT).every(([ref, t]) =>
      R.table[ref] === t && R.entrance[ref] === t && t.length > 10)
    && R.keys >= 35, { table: R.table, entrance: R.entrance, keys: R.keys });
  check("A2 真实开场气泡：BattleLines.intro 把三条台词一并显示，零 JS 异常",
    R.speech.err === "" && Object.values(WANT).every(t =>
      R.speech.lines.some(x => x.text === t))
    && R.speech.lines.length >= 3, R.speech);
};
