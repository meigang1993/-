// 669 真实 publish 实机：攻击力/魔力单体杀与两张决斗牌一一响应、虚拟牌同步、
// 文武决斗反噬危险链，以及 AI 是否打出两种决斗对应杀牌。不是只读源码。
process.env.PLAYWRIGHT_BROWSERS_PATH = process.env.PLAYWRIGHT_BROWSERS_PATH
  || "/data/workspace/.pw-browsers";
const path = require("path");
const { chromium } = require("playwright");
const HELP = require(path.join(__dirname, "..", "tests", "helpers", "preview-game.js"));
const ROOT = path.resolve(__dirname, "..");
let pass = 0, fail = 0;
const check = (name, ok, extra) => {
  if (ok) { pass += 1; console.log(`OK ${name}`); }
  else { fail += 1; console.log(`FAIL ${name}${extra !== undefined ? " ← " + JSON.stringify(extra).slice(0, 900) : ""}`); }
};

(async () => {
  const browser = await chromium.launch({ headless: true, args: ["--no-sandbox"] });
  const page = await browser.newPage({ viewport: { width: 1600, height: 1000 } });
  const errors = HELP.collectErrors(page);
  try {
    await HELP.startRegressionBattle(page);
    const R = await page.evaluate(async () => {
      const W = window, st = W.state, b = st.battle;
      const out = {};
      const codex = W.GameDataCards?.cardCodex || [];
      const clone = n => W.CardUtils.cloneEntity(n, {});
      const red = clone("与我一战"), black = clone("魔法对决");
      // ── A. 669 新判据：攻击力/魔力基础值分类矩阵 ──
      const slashes = codex.filter(c => W.CardUtils?.isSingleKill?.(c));
      out.matrix = slashes.map(c => ({ name: c.name, kind: W.CardDuelSlash.duelSlashKind(c),
        stat: W.CardUtils.damageStatKey({}, c),
        red: W.CardDuelSlash.isDuelSlash(c, red), black: W.CardDuelSlash.isDuelSlash(c, black),
        slashResponse: W.CardUtils.canRespondTo("slash", c) }));
      out.deck = { base: (W.GameDataCards?.baseDeck || []).filter(W.CardUtils.isSingleKill)
        .reduce((m, c) => { const k = W.CardDuelSlash.duelSlashKind(c); m[k] = (m[k] || 0) + 1; return m; }, {}) };
      out.need = { red: W.CardDuelSlash.duelSlashNeed(red), black: W.CardDuelSlash.duelSlashNeed(black),
        redTemplate: red.duelStatKey, blackTemplate: black.duelStatKey,
        redLabel: W.CardDuelSlash.duelSlashLabel("attack"), blackLabel: W.CardDuelSlash.duelSlashLabel("magic") };
      // ── B. 虚拟牌同步（含剥字段形态）──
      const vRed = W.IvandiCommon.virtualCard("与我一战", "attack", "iv0");
      const vBlack = W.IvandiCommon.virtualCard("魔法对决", "magic", "iv0");
      const stripHard = c => { delete c.duelStatKey; delete c._ivandiStatKey; delete c.duel; delete c.magicDuel; return c; };
      // 669「同步更新虚拟牌」：只剥模板字段、保留 duelStatKey/_ivandiStatKey 显式键时仍正确拼杀。
      const stripTemplate = c => { delete c.duel; delete c.magicDuel; return c; };
      out.virtual = { red: { virtual: !!vRed.virtual, key: vRed.duelStatKey,
          need: W.CardDuelSlash.duelSlashNeed(vRed), counter: W.CardUtils.isCounterableTactic(vRed) },
        black: { virtual: !!vBlack.virtual, key: vBlack.duelStatKey,
          need: W.CardDuelSlash.duelSlashNeed(vBlack), counter: W.CardUtils.isCounterableTactic(vBlack) },
        strippedRed: W.CardDuelSlash.isDuelSlash(clone("毒杀"), stripHard({ ...vRed })),
        strippedBlack: W.CardDuelSlash.isDuelSlash(clone("魅杀"), stripHard({ ...vBlack })),
        partialRed: W.CardDuelSlash.isDuelSlash(clone("毒杀"), stripTemplate({ ...vRed })),
        partialBlack: W.CardDuelSlash.isDuelSlash(clone("魅杀"), stripTemplate({ ...vBlack })) };
      // ── C. 真实 useCard 链：红多/黑多 + 敌方混合杀 / 反噬 ──
      const shapeAt = (arr, i, data) => { while (arr.length <= i) arr.push({}); const u = arr[i];
        for (const k of Object.keys(u)) delete u[k]; return Object.assign(u, data); };
      const mk = (uid, name, side, over) => Object.assign({ uid, name, side,
        hp: 300, maxHp: 300, block: 0, hand: [], discard: [], consumed: [],
        statuses: [], battleRelics: [], skills: [], deck: [],
        stats: { attack: 10, magic: 10, speed: 10, handLimit: 99 } }, over || {});
      const c = (W.GameData?.characters || []).find(x => x.id === "ivandi");
      const skillCard = { ...((c?.skills || []).find(s => s.name === "文武决斗")?.card || {}), _skill: true };
      const K = (name, suit, scale, extra) => ({ name, type: "slash", suit, scale, ...(extra || {}) });
      const C = (name, suit, type) => ({ name, type, suit });
      const run = (suits, foeHand, myHand) => {
        b.locked = false; b.animQueue = []; b._damageDepth = 0; b.phase = 4;
        b.reactionQueue = null; b.pendingVictory = false; b.pendingDefeat = false;
        b.victoryScreen = false; b.defeat = false; b.testComplete = false;
        st.battleLog = []; st.log = [];
        const IV = shapeAt(b.allies ||= [], 0, mk("iv0", "伊万迪", "ally", {
          ref: "ivandi", skills: (c?.skills || []).map(x => ({ ...x })),
          hp: 63, maxHp: 63,
          hand: suits.map((s, i) => (typeof s === "string" ? C("牌" + i, s, "tactic") : { ...s }))
            .concat((myHand || []).map(x => ({ ...x }))),
          stats: { attack: 4, magic: 4, speed: 4, handLimit: 3 } }));
        for (let i = 1; i < b.allies.length; i++) shapeAt(b.allies, i, mk("s" + i, "影", "ally", { hp: 0, maxHp: 0 }));
        const E = shapeAt(b.enemies ||= [], 0, mk("e0", "敌A", "enemy",
          { hand: (foeHand || []).map(x => ({ ...x })) }));
        for (let i = 1; i < b.enemies.length; i++) shapeAt(b.enemies, i, mk("es" + i, "影", "enemy", { hp: 0, maxHp: 0 }));
        b.roundOrder = ["iv0", "e0"]; b.roundIndex = 0; b.activeUid = "iv0";
        const diag = { preview: W.IvandiCommon?.duelPreview?.(IV, b),
          canPlay: W.BattleCardPlayability?.canPlay?.(IV, skillCard, b)
            ?? W.BattleCards?.canPlay?.(IV, skillCard, b) ?? null };
        let err = "";
        try { W.BattleSystem?.useCard?.(st, IV, E, { ...skillCard }); } catch (e) { err = String(e.message || e); }
        const log = (st.battleLog || []).join(" | ");
        return { err, diag, hp: E.hp, myHp: IV.hp,
          foePlays: [...log.matchAll(/敌A 在[^|]*?中打出[^。|]*?([\u4e00-\u9fa5（）A-Za-z]+)[。|]/g)].map(m => m[1]),
          myPlays: [...log.matchAll(/伊万迪 在[^|]*?中打出[^。|]*?([\u4e00-\u9fa5（）A-Za-z]+)[。|]/g)].map(m => m[1]),
          duelLog: /发起与我一战|使用与我一战|发起魔法对决|使用魔法对决/.test(log),
          noSlashLog: /没有(物理|魔法)单体【杀】/.test(log),
          log: log.slice(0, 1400) };
      };
      const mixed = [K("杀（普攻）", "♠", "attack"), K("毒杀", "♣", "attack"),
        K("魔杀", "♥", "magic"), K("魅杀", "♦", "magic")];
      out.redMixed = run(["♥", "♦", "♠"], mixed, mixed);
      out.blackMixed = run(["♠", "♣", "♦"], mixed, mixed);
      out.redFoeOnlyMagic = run(["♥", "♦", "♠"], [K("魔杀", "♥", "magic")], []);
      out.blackFoeOnlyAttack = run(["♠", "♣", "♦"], [K("杀（普攻）", "♠", "attack")], []);
      // 669「更有危险」：速度杀不参与拼杀，敌方只持风杀时与我一战直接结算伤害；
      // 伊万迪没有对应攻击力杀时，敌方拼赢 → 反噬打在伊万迪自己身上。
      out.windFoe = run(["♥", "♦", "♠"], [K("风杀", "♠", "speed", { wind: true })], []);
      out.backfire = run(["♥", "♦", "♠"],
        [K("杀（普攻）", "♠", "attack"), K("毒杀", "♣", "attack")], []);
      // ── D. AI 决策口径同源（668 修复在 669 新判据下仍成立）──
      const foes = [{ uid: "p", name: "有毒杀", side: "ally", hp: 100, maxHp: 100,
          hand: [K("毒杀", "♠", "attack")], stats: {}, statuses: [] },
        { uid: "m", name: "有魅杀", side: "ally", hp: 100, maxHp: 100,
          hand: [K("魅杀", "♥", "magic")], stats: {}, statuses: [] }];
      const aiBase = { uid: "e", name: "AI", side: "enemy", hp: 100, maxHp: 100,
        stats: { attack: 20, magic: 20 }, battleRelics: [], skills: [], intent: 3, block: 0 };
      const choose = hand => {
        const bb = { ...b, allies: foes, enemies: [{ ...aiBase, hand }] };
        const r = W.BattleAI.choose(bb, bb.enemies[0], () => true);
        return { card: r?.card?.name, target: r?.target?.name, score: r?.score };
      };
      out.ai = { both: choose([clone("与我一战"), clone("魔法对决")]),
        onlyMagic: choose([clone("魔法对决")]),
        onlyAttack: choose([clone("与我一战")]) };
      return out;
    });

    const M = R.matrix, atk = M.filter(x => x.kind === "attack"), mag = M.filter(x => x.kind === "magic"),
      speed = M.filter(x => x.kind === "speed");
    check("S1 669 新判据：攻击力单体杀响应与我一战、魔力单体杀响应魔法对决、速度杀不参与、全库 25 张仍可作【杀】响应",
      atk.length === 18 && mag.length === 6 && speed.length === 1 && M.length === 25
      && atk.every(x => x.stat === "attack" && x.red && !x.black)
      && mag.every(x => x.stat === "magic" && !x.red && x.black)
      && speed.every(x => !x.red && !x.black) && M.every(x => x.slashResponse),
      { atk: atk.length, mag: mag.length, speed: speed.map(x => x.name),
        bad: M.filter(x => !(x.slashResponse && (x.kind === "attack" ? x.red && !x.black : x.kind === "magic" ? !x.red && x.black : !x.red && !x.black))) });
    check("S2 实体模板 duelStatKey 与虚拟牌同源、剥模板字段仍走拼杀链、全剥离不误判、标签与牌面不变",
      R.need.red === "attack" && R.need.black === "magic"
      && R.need.redTemplate === "attack" && R.need.blackTemplate === "magic"
      && R.need.redLabel === "物理单体【杀】" && R.need.blackLabel === "魔法单体【杀】"
      && R.deck.base.attack === 16 && R.deck.base.magic === 16
      && R.virtual.red.virtual && R.virtual.red.key === "attack" && R.virtual.red.need === "attack" && R.virtual.red.counter
      && R.virtual.black.virtual && R.virtual.black.key === "magic" && R.virtual.black.need === "magic" && R.virtual.black.counter
      && R.virtual.strippedRed === false && R.virtual.strippedBlack === false
      && R.virtual.partialRed === true && R.virtual.partialBlack === true,
      { need: R.need, deck: R.deck, virtual: R.virtual });
    check("S3 红多→与我一战：AI 打出多种攻击力单体杀响应拼杀（不是只打出一种杀牌）",
      R.redMixed.err === "" && R.redMixed.duelLog && !R.redMixed.noSlashLog
      && new Set(R.redMixed.foePlays).size >= 2
      && R.redMixed.foePlays.every(n => ["杀（普攻）", "毒杀", "火杀", "雷杀", "刺杀"].includes(n)),
      R.redMixed);
    check("S4 黑多→魔法对决：AI 打出多种魔力单体杀响应拼杀（不是只打出一种杀牌）",
      R.blackMixed.err === "" && R.blackMixed.duelLog && !R.blackMixed.noSlashLog
      && new Set(R.blackMixed.foePlays).size >= 2
      && R.blackMixed.foePlays.every(n => ["魔杀", "魅杀", "淫杀", "吸魔杀", "魔之连杀", "暗杀"].includes(n)),
      R.blackMixed);
    check("S5 一一对应反例：魔力杀不响应与我一战、攻击力杀不响应魔法对决",
      R.redFoeOnlyMagic.err === "" && R.redFoeOnlyMagic.noSlashLog && R.redFoeOnlyMagic.foePlays.length === 0
      && R.blackFoeOnlyAttack.err === "" && R.blackFoeOnlyAttack.noSlashLog
      && R.blackFoeOnlyAttack.foePlays.length === 0,
      { r: R.redFoeOnlyMagic, b: R.blackFoeOnlyAttack });
    check("S6 更有危险：速度杀不能凑拼杀直接吃伤害；伊万迪无对应杀时敌方拼赢反噬到伊万迪",
      R.windFoe.err === "" && R.windFoe.noSlashLog && R.windFoe.foePlays.length === 0
      && R.windFoe.hp < 300
      && R.backfire.err === "" && !R.backfire.noSlashLog
      && R.backfire.foePlays.length >= 1 && R.backfire.myHp < 63,
      { wind: R.windFoe, backfire: R.backfire });
    check("S7 AI 决斗目标判据与结算链同源：避开能拼的目标，两种决斗牌都会选",
      R.ai.both.card === "与我一战" && R.ai.both.target === "有魅杀" && R.ai.both.score >= 90
      && R.ai.onlyMagic.card === "魔法对决" && R.ai.onlyMagic.target === "有毒杀"
      && R.ai.onlyAttack.card === "与我一战" && R.ai.onlyAttack.target === "有魅杀",
      R.ai);
    check("Z 全程零 JS 错误", HELP.relevantErrors(errors).length === 0, HELP.relevantErrors(errors));
  } catch (e) { console.log("FATAL " + String(e.stack || e).slice(0, 900)); fail += 1; }
  finally { await browser.close(); }
  console.log(`\n669 决斗危险口径真实实机 ${pass} 通过 / ${fail} 失败`);
  if (fail) process.exit(1);
})();
