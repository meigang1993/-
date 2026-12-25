// 668 真实 publish 实机：文武决斗拼杀中攻击力杀牌 / 魔力杀牌能否响应、
// AI 是否只打出一种杀牌、AI 决斗目标决策口径同源修复。不是只读源码。
process.env.PLAYWRIGHT_BROWSERS_PATH = process.env.PLAYWRIGHT_BROWSERS_PATH
  || "/data/workspace/.pw-browsers";
const path = require("path");
const { chromium } = require("playwright");
const HELP = require(path.join(__dirname, "..", "tests", "helpers", "preview-game.js"));
const ROOT = path.resolve(__dirname, "..");
let pass = 0, fail = 0;
const check = (name, ok, extra) => {
  if (ok) { pass += 1; console.log(`OK ${name}`); }
  else { fail += 1; console.log(`FAIL ${name}${extra !== undefined ? " ← " + JSON.stringify(extra).slice(0, 600) : ""}`); }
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
      // ── A. 全库两类杀牌响应矩阵 ──
      const slashes = codex.filter(c => W.CardUtils?.isSingleKill?.(c));
      out.matrix = slashes.map(c => ({ name: c.name, kind: W.CardDuelSlash.duelSlashKind(c),
        red: W.CardDuelSlash.isDuelSlash(c, red), black: W.CardDuelSlash.isDuelSlash(c, black),
        slashResponse: W.CardUtils.canRespondTo("slash", c) }));
      out.deck = { base: (W.GameDataCards?.baseDeck || []).filter(W.CardUtils.isSingleKill)
        .reduce((m, c) => { m[W.CardDuelSlash.duelSlashKind(c)] = (m[W.CardDuelSlash.duelSlashKind(c)] || 0) + 1; return m; }, {}) };
      // ── B. 虚拟牌响应链 ──
      const vRed = W.IvandiCommon.virtualCard("与我一战", "attack", "iv0");
      const vBlack = W.IvandiCommon.virtualCard("魔法对决", "magic", "iv0");
      out.virtual = { red: { virtual: !!vRed.virtual, need: W.CardDuelSlash.duelSlashNeed(vRed),
        counter: W.CardUtils.isCounterableTactic(vRed) },
        black: { virtual: !!vBlack.virtual, need: W.CardDuelSlash.duelSlashNeed(vBlack),
          counter: W.CardUtils.isCounterableTactic(vBlack) } };
      // ── C. 真实 useCard 链：红多/黑多 + 敌方混合杀 ──
      const shapeAt = (arr, i, data) => { while (arr.length <= i) arr.push({}); const u = arr[i];
        for (const k of Object.keys(u)) delete u[k]; return Object.assign(u, data); };
      const mk = (uid, name, side, over) => Object.assign({ uid, name, side,
        hp: 300, maxHp: 300, block: 0, hand: [], discard: [], consumed: [],
        statuses: [], battleRelics: [], skills: [], deck: [],
        stats: { attack: 10, magic: 10, speed: 10, handLimit: 99 } }, over || {});
      const c = (W.GameData?.characters || []).find(x => x.id === "ivandi");
      const skillCard = { ...((c?.skills || []).find(s => s.name === "文武决斗")?.card || {}), _skill: true };
      const K = (name, suit, scale) => ({ name, type: "slash", suit, scale });
      const run = (suits, foeHand, myHand) => {
        b.locked = false; b.animQueue = []; b._damageDepth = 0; b.phase = 4;
        b.reactionQueue = null; b.pendingVictory = false; b.pendingDefeat = false;
        b.victoryScreen = false; b.defeat = false; b.testComplete = false;
        st.battleLog = []; st.log = [];
        const IV = shapeAt(b.allies ||= [], 0, mk("iv0", "伊万迪", "ally", {
          ref: "ivandi", skills: (c?.skills || []).map(x => ({ ...x })),
          hp: 63, maxHp: 63,
          hand: suits.map((s, i) => ({ suit: s, name: "牌" + i, type: "slash" }))
            .concat((myHand || []).map(x => ({ ...x }))),
          stats: { attack: 4, magic: 4, speed: 4, handLimit: 3 } }));
        for (let i = 1; i < b.allies.length; i++) shapeAt(b.allies, i, mk("s" + i, "影", "ally", { hp: 0, maxHp: 0 }));
        const E = shapeAt(b.enemies ||= [], 0, mk("e0", "敌A", "enemy",
          { hand: (foeHand || []).map(x => ({ ...x })) }));
        for (let i = 1; i < b.enemies.length; i++) shapeAt(b.enemies, i, mk("es" + i, "影", "enemy", { hp: 0, maxHp: 0 }));
        b.roundOrder = ["iv0", "e0"]; b.roundIndex = 0; b.activeUid = "iv0";
        const diag = { preview: W.IvandiCommon?.duelPreview?.(IV, b),
          canPlay: W.BattleCardPlayability?.canPlay?.(IV, skillCard, b)
            ?? W.BattleCards?.canPlay?.(IV, skillCard, b) ?? null,
          lockedBefore: b.locked, usedBefore: !!IV.usedIvandiDuel };
        let err = "", used = null;
        try { used = W.BattleSystem?.useCard?.(st, IV, E, { ...skillCard }); } catch (e) { err = String(e.message || e); }
        diag.usedReturn = used === undefined ? "undefined" : used;
        const log = (st.battleLog || []).join(" | ");
        return { err, diag, hp: E.hp, myHp: IV.hp,
          foePlays: [...log.matchAll(/敌A 在[^|]*?中打出[^。|]*?([\u4e00-\u9fa5（）A-Za-z]+)[。|]/g)].map(m => m[1]),
          myPlays: [...log.matchAll(/伊万迪 在[^|]*?中打出[^。|]*?([\u4e00-\u9fa5（）A-Za-z]+)[。|]/g)].map(m => m[1]),
          duelLog: /发起与我一战|使用与我一战|发起魔法对决|使用魔法对决/.test(log),
          noSlashLog: /没有(物理|魔法)单体【杀】/.test(log),
          log: log.slice(0, 1300) };
      };
      const mixed = [K("杀（普攻）", "♠", "attack"), K("毒杀", "♣", "attack"),
        K("魔杀", "♥", "magic"), K("魅杀", "♦", "magic")];
      out.redMixed = run(["♥", "♦", "♠"], mixed, mixed);
      out.blackMixed = run(["♠", "♣", "♦"], mixed, mixed);
      out.redFoeOnlyMagic = run(["♥", "♦", "♠"], [K("魔杀", "♥", "magic")], []);
      out.blackFoeOnlyPhysical = run(["♠", "♣", "♦"], [K("杀（普攻）", "♠", "attack")], []);
      // ── D. AI 决策口径同源（668 修复） ──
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
        helperOld: { poisonBasic: W.BattleAIHelpers.hasBasicKill(foes[0]),
          charmMagic: W.BattleAIHelpers.hasMagicKill(foes[1]),
          poisonClash: W.CardDuelSlash.isDuelSlash(foes[0].hand[0], red),
          charmClash: W.CardDuelSlash.isDuelSlash(foes[1].hand[0], black) } };
      return out;
    });

    const M = R.matrix, phys = M.filter(x => x.kind === "attack"), magic = M.filter(x => x.kind === "magic"),
      speed = M.filter(x => x.kind === "speed");
    check("S1 全库两类杀牌响应矩阵：物理/魔法单体杀各自响应对应决斗、交叉不响应、且都能作为【杀】响应",
      phys.length === 18 && magic.length === 6 && speed.length === 1 && M.length === 25
      && phys.every(x => x.red && !x.black) && magic.every(x => !x.red && x.black)
      && speed.every(x => !x.red && !x.black) && M.every(x => x.slashResponse),
      { phys: phys.length, magic: magic.length, speed: speed.map(x => x.name),
        bad: M.filter(x => !(x.slashResponse && (x.kind === "attack" ? x.red && !x.black : x.kind === "magic" ? !x.red && x.black : !x.red && !x.black))) });
    check("S2 初始牌堆两类杀齐备（物理 16 / 魔法 16）、两张虚拟决斗牌可被看破且需求正确",
      R.deck.base.attack === 16 && R.deck.base.magic === 16
      && R.virtual.red.virtual && R.virtual.red.need === "attack" && R.virtual.red.counter
      && R.virtual.black.virtual && R.virtual.black.need === "magic" && R.virtual.black.counter,
      { deck: R.deck, virtual: R.virtual });
    check("S3 红多→与我一战：AI 用多种物理杀响应拼杀（不是只打出一种杀牌）",
      R.redMixed.err === "" && R.redMixed.duelLog && !R.redMixed.noSlashLog
      && new Set(R.redMixed.foePlays).size >= 2
      && R.redMixed.foePlays.every(n => ["杀（普攻）", "毒杀", "火杀", "雷杀", "刺杀"].includes(n)),
      R.redMixed);
    check("S4 黑多→魔法对决：AI 用多种魔法杀响应拼杀（不是只打出一种杀牌）",
      R.blackMixed.err === "" && R.blackMixed.duelLog && !R.blackMixed.noSlashLog
      && new Set(R.blackMixed.foePlays).size >= 2
      && R.blackMixed.foePlays.every(n => ["魔杀", "魅杀", "淫杀", "吸魔杀", "魔之连杀", "暗杀"].includes(n)),
      R.blackMixed);
    check("S5 牌面口径反例：魔法杀不响应与我一战、物理杀不响应魔法对决（直接结算，非 BUG）",
      R.redFoeOnlyMagic.err === "" && R.redFoeOnlyMagic.noSlashLog && R.redFoeOnlyMagic.foePlays.length === 0
      && R.blackFoeOnlyPhysical.err === "" && R.blackFoeOnlyPhysical.noSlashLog
      && R.blackFoeOnlyPhysical.foePlays.length === 0,
      { r: R.redFoeOnlyMagic, b: R.blackFoeOnlyPhysical });
    check("S6 668 真 BUG 修复：AI 决斗目标避开能拼的毒杀/魅杀目标（旧口径只认牌名）",
      R.ai.helperOld.poisonBasic === false && R.ai.helperOld.charmMagic === false
      && R.ai.helperOld.poisonClash === true && R.ai.helperOld.charmClash === true
      && R.ai.both.card === "与我一战" && R.ai.both.target === "有魅杀" && R.ai.both.score >= 90
      && R.ai.onlyMagic.card === "魔法对决" && R.ai.onlyMagic.target === "有毒杀",
      R.ai);
    check("Z 全程零 JS 错误", HELP.relevantErrors(errors).length === 0, HELP.relevantErrors(errors));
  } catch (e) { console.log("FATAL " + String(e.stack || e).slice(0, 700)); fail += 1; }
  finally { await browser.close(); }
  console.log(`\n668 决斗响应真实实机 ${pass} 通过 / ${fail} 失败`);
  if (fail) process.exit(1);
})();
