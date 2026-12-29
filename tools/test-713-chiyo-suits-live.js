// 713 专项实机：① 入侵者橘千樱（真实 elite 数据）【红缨连鬼斩】连续判定 ×
// 命运邪眼改判 / 不发动的卡牌归属复查；② 全库掉落卡牌 / 赏金奖励 / 商店随机
// 刷新（含手动刷新）的花色随机性。真实 publish 浏览器。
process.env.PLAYWRIGHT_BROWSERS_PATH = process.env.PLAYWRIGHT_BROWSERS_PATH || "/data/workspace/.pw-browsers";
const path = require("path");
const { chromium } = require(require.resolve("playwright", { paths: [__dirname, "/data/workspace/repo"] }));
const HELP = require(path.join(__dirname, "..", "tests", "helpers", "preview-game.js"));
let pass = 0, fail = 0;
const ck = (n, ok, d) => { if (ok) { pass++; console.log("OK " + n); } else { fail++; console.log("FAIL " + n + (d !== undefined ? " ← " + JSON.stringify(d).slice(0, 2600) : "")); } };
(async () => {
  const br = await chromium.launch({ headless: true, args: ["--no-sandbox"] });
  const p = await br.newPage({ viewport: { width: 1600, height: 1000 } });
  const errors = HELP.collectErrors(p);
  try {
    await HELP.startRegressionBattle(p);
    const O = await p.evaluate(async () => {
      const W = window, st = W.state, out = { chiyo: [], suits: {}, meta: {} };
      // ── ① 橘千樱（真实 elite 数据）──
      const tpl = (W.GameData.enemies.machine_factory || []).find(e => e.id === "invader_chiyo");
      await W.BattleSetup().create(st, "machine_factory", () => {}, { test: true,
        allyIds: ["emil", "lokar"], enemies: [{ ...tpl, type: "elite" }] });
      const b = st.battle;
      let sq = 0;
      const mk = (n, suit, x = {}) => ({ name: n, suit, type: "tactic",
        uid: "c" + (sq++) + "_" + Math.random().toString(36).slice(2), ...x });
      const all = () => (b.allies || []).concat(b.enemies || []);
      const M = b.allies.find(u => u.ref === "emil"), A = b.allies.find(u => u.ref === "lokar");
      const C = b.enemies[0];
      out.meta = { name: C.name, ai: C.ai, id: C.id, type: C.type,
        skills: (C.skills || []).map(s => s.name) };
      const clear = () => {
        b.animQueue = []; b.played = []; st.battleLog = []; b.locked = false;
        b.judgement = null; b.fateEyePrompt = null; b.phase = 4;
        b._fateEyePendingResumes = []; b._fateEyeReplacementUids = [];
        delete b._chiyoJudgeCtx; delete b._fateEyeForced; delete b._fateEyePass;
        all().forEach(u => { u.hp = u.maxHp = 5000; u.hand = []; u.statuses = []; u.intent = 9;
          if (u.pileStats) { u.pileStats.deck = []; u.pileStats.discard = []; u.pileStats.consumed = []; }
          u.deck = u.pileStats?.deck || []; u.discard = u.pileStats?.discard || []; });
      };
      const setDeck = (u, cards) => { u.pileStats.deck = cards; u.deck = cards;
        u.pileStats.discard = []; u.discard = u.pileStats.discard;
        u.pileStats.consumed = []; u.consumed = u.pileStats.consumed; };
      const nm = arr => (arr || []).map(c => c.name + c.suit);
      const dump = tag => ({ tag, prompt: !!b.fateEyePrompt, locked: b.locked,
        anims: b.animQueue.filter(e => e.type === "judgement").length,
        a0discard: nm(b.allies[0].discard), e0discard: nm(b.enemies[0].discard),
        e0deck: nm(b.enemies[0].deck), a0hand: nm(b.allies[0].hand),
        chiyo: b._chiyoJudgeCtx ? { red: b._chiyoJudgeCtx.red } : null,
        queue: (b._fateEyePendingResumes || []).length,
        logs: (st.battleLog || []).map(String).slice(-14) });
      const drive = (mode, max = 12) => { let n = 0; const seq = [];
        while (b.fateEyePrompt && n++ < max) {
          W.EmilFateEye.pick(st, mode === "改判" ? 0 : null);
          seq.push(dump("pick" + n));
        }
        return seq; };
      const hooks = () => W.EnemyKillHooks({ black: c => ["♠", "♣"].includes(c?.suit),
        hasSkill: (u, n) => (u.skills || []).some(s => s.name === n),
        drawJudge: (bt, actor, skill, so, resume) =>
          W.BattleStatusCardTriggers.drawJudge(st, actor, skill, so, resume) });
      const playAnims = () => {
        const events = [];
        for (const e of b.animQueue.filter(x => x.type === "judgement").slice()) {
          b.animQueue.splice(b.animQueue.indexOf(e), 1);
          events.push({ name: e.card?.name, suit: e.card?.suit,
            replace: !!e.fateEyeReplace, discardTo: !!e.discardTo,
            origin: e.card?.originSide || "", stolen: e.card?.stolenFromUid || "" });
          if (e.discardTo && e.card && !e.discardTo.includes(e.card)
            && !W.EmilFateEyeIntercept?.isReplacement?.(st, e.card)) e.discardTo.push(e.card);
          e.commit?.();
        }
        return events;
      };
      const chiyoCase = (id, mode, handCards, deckCards) => {
        clear(); setDeck(C, deckCards); M.hand = handCards;
        setDeck(M, [mk("我方牌库", "♥")]); A.hand = [mk("目标红桃", "♥")];
        hooks().beforeKillTargeted(st, C, A, { name: "杀", type: "slash", suit: "♥" });
        const hang = dump("hang"); const seq = drive(mode); const after = dump("after");
        const evt = playAnims();
        out.chiyo.push({ id, mode, hang, seq, after, anim: dump("anim"), evt });
      };
      const CD = () => [mk("鬼斩黑止", "♠"), mk("鬼斩红2", "♦"), mk("鬼斩红1", "♥")];
      chiyoCase("橘千樱鬼斩/改判·我方牌", "改判",
        Array.from({ length: 6 }, (_, i) => mk("改判红" + i, "♥")), CD());
      chiyoCase("橘千樱鬼斩/不发动", "不发动", [mk("改判红", "♥")], CD());
      chiyoCase("橘千樱鬼斩/改判·敌方来源牌", "改判",
        [mk("敌方来源改判红", "♥", { stolenFromUid: C.uid, originSide: "enemy" }),
          mk("备用红", "♥")], CD());
      chiyoCase("橘千樱鬼斩/改判·我方来源原判定牌", "改判",
        Array.from({ length: 6 }, (_, i) => mk("改判红" + i, "♥")),
        [mk("我方来源黑止", "♠", { stolenFromUid: "a0", originSide: "ally" }),
          mk("我方来源红1", "♥", { stolenFromUid: "a0", originSide: "ally" })]);

      // ── ② 掉落 / 赏金 / 商店花色随机性 ──
      const U = W.LocalCoreUtils, G = W.GameRandom, D = W.GameData;
      const allowed = {};
      (D.eliteCards || []).forEach(c => (allowed[c.name] ||= new Set()).add(c.suit));
      const core = () => ({ gold: 100000, resources: { gold: 100000, relics: [] },
        defeatedElites: Object.keys(D.eliteUnlocks || {}),
        unlockedShopCards: [...new Set(Object.values(D.eliteUnlocks || {}).flat())],
        inventoryLedger: [], inventoryRevision: 0,
        shopCards: [], shopAuthorityVersion: 0,
        deckAdditions: [], random: G.create(20261229) });
      const legit = (name, suit) => !!allowed[name]?.has(suit);
      const rebuildable = c => !!W.GameStoreSaveSchema?.rebuildCard?.(c);
      // 掉落：30 个 eliteUnlocks 敌人各 400 次（rareReward 同款抽样）
      const drops = [];
      for (const [eid, names] of Object.entries(D.eliteUnlocks || {})) {
        const c = core(), pool = (D.eliteCards || []).filter(x => names.includes(x.name));
        const tally = {};
        for (let i = 0; i < 400; i++) {
          const card = U.sample(pool, c);
          if (!card) continue;
          const k = card.name + card.suit; tally[k] = (tally[k] || 0) + 1;
        }
        drops.push({ eid, pool: pool.map(x => x.name + x.suit), tally,
          suits: [...new Set(Object.keys(tally).map(k => k.slice(-1)))],
          outOfPool: Object.keys(tally).filter(k => !pool.some(x => x.name + x.suit === k)),
          legit: Object.keys(tally).every(k => legit(k.slice(0, -1), k.slice(-1))),
          rebuild: pool.every(x => rebuildable(x)) });
      }
      out.suits.drops = drops;
      // 赏金：cardReward / targetCardReward 各 400 次
      const bounty = { all: {}, target: {} };
      {
        const s = { random: G.create(777) }; const tally = {};
        for (let i = 0; i < 400; i++) {
          const r = W.BountyRewards.rollReward({}, s);
          if (r?.type === "card" && r.card) { const k = r.card.name + r.card.suit; tally[k] = (tally[k] || 0) + 1; }
        }
        bounty.all = { tally, n: Object.values(tally).reduce((a, b) => a + b, 0), suits: [...new Set(Object.keys(tally).map(k => k.slice(-1)))],
          legit: Object.keys(tally).every(k => legit(k.slice(0, -1), k.slice(-1))),
          rebuild: Object.keys(tally).every(k => rebuildable({ name: k.slice(0, -1), suit: k.slice(-1) })) };
      }
      {
        const s = { random: G.create(888) }; const tally = {};
        for (let i = 0; i < 400; i++) {
          const r = W.BountyRewards.rollReward({ type: "hunt", targetId: "invader_chiyo" }, s);
          if (r?.type === "card" && r.card) { const k = r.card.name + r.card.suit; tally[k] = (tally[k] || 0) + 1; }
        }
        bounty.target = { tally, n: Object.values(tally).reduce((a, b) => a + b, 0), suits: [...new Set(Object.keys(tally).map(k => k.slice(-1)))],
          legit: Object.keys(tally).every(k => legit(k.slice(0, -1), k.slice(-1))) };
      }
      out.suits.bounty = bounty;
      // 商店：shopRefresh 与手动 refreshShop 各 200 次
      const shop = {};
      {
        const c = core(); const tally = {}; const before = [];
        for (let i = 0; i < 200; i++) {
          W.LocalCoreCommerceOps.shopRefresh(c);
          (c.shopCards || []).forEach(s => { const k = s.card?.name + s.card?.suit;
            tally[k] = (tally[k] || 0) + 1; });
          before.push((c.shopCards || []).map(s => s.card?.suit).join(""));
        }
        shop.refresh = { tally, suits: [...new Set(Object.keys(tally).map(k => k.slice(-1)))],
          combos: Object.keys(tally).length, distinctStocks: new Set(before).size,
          rebuild: (c.shopCards || []).every(s => rebuildable(s.card)),
          validStock: W.GameStoreSaveSchema.validShopStock(c) };
      }
      {
        const c = core(); const tally = {}; let changed = 0; const before = [];
        for (let i = 0; i < 200; i++) {
          const r = W.LocalCoreCommerceOps.refreshShop(c);
          if (r && r.changed) changed += 1;
          (c.shopCards || []).forEach(s => { const k = s.card?.name + s.card?.suit;
            tally[k] = (tally[k] || 0) + 1; });
          before.push((c.shopCards || []).map(s => s.card?.suit).join(""));
        }
        shop.manual = { tally, suits: [...new Set(Object.keys(tally).map(k => k.slice(-1)))],
          combos: Object.keys(tally).length, changed, distinctStocks: new Set(before).size,
          rebuild: (c.shopCards || []).every(s => rebuildable(s.card)),
          validStock: W.GameStoreSaveSchema.validShopStock(c),
          outOfAllowed: Object.keys(tally).filter(k => !legit(k.slice(0, -1), k.slice(-1))).length };
      }
      out.suits.shop = shop;
      out.suits.allowedNames = Object.keys(allowed).length;
      return out;
    });
    const { chiyo, suits, meta } = O;
    const C1 = chiyo.find(c => c.id.includes("改判·我方牌"));
    const C2 = chiyo.find(c => c.id.includes("不发动"));
    const C3 = chiyo.find(c => c.id.includes("改判·敌方来源牌"));
    const C4 = chiyo.find(c => c.id.includes("我方来源原判定牌"));
    ck("S1 真实入侵者橘千樱：elite 数据、ai、双技能与霸王色抗性齐备",
      meta.name === "入侵者橘千樱" && meta.ai === "invader_chiyo"
      && meta.id === "invader_chiyo" && meta.type === "elite"
      && ["红缨连鬼斩", "心眼拔刀术", "霸王色抗性"].every(n => meta.skills.includes(n)), meta);
    ck("S2 橘千樱鬼斩连续判定 × 邪眼：挂起期零偷偷结算、逐张弹窗、收口无残留、心眼拔刀术台词恰好 1 次",
      chiyo.length === 4 && chiyo.every(c => c.hang.prompt && c.hang.locked
        && c.hang.anims === 0 && c.seq.length >= 1
        && !c.after.prompt && !c.after.locked && !c.after.chiyo
        && c.after.queue === 0
        && c.after.logs.filter(x => /触发心眼拔刀术/.test(x)).length === 1),
      chiyo.map(c => ({ id: c.id, hang: [c.hang.prompt, c.hang.anims], picks: c.seq.length,
        after: [c.after.prompt, c.after.chiyo], lines: c.after.logs.filter(x => /心眼拔刀术/.test(x)).length })));
    ck("S3 我方牌改判 / 不发动：改判牌归我方堆、原判定牌守恒于敌方弃牌堆/牌堆、动画 commit 不重复",
      C1.after.a0discard.filter(x => /改判/.test(x)).length === 6
      && ["鬼斩黑止♠", "鬼斩红2♦", "鬼斩红1♥"].every(n =>
        C1.after.e0discard.includes(n) || C1.after.e0deck.includes(n))
      && !C1.after.e0discard.some(x => /改判/.test(x))
      && C1.anim.e0discard.join() === C1.after.e0discard.join()
      && C2.after.e0discard.filter(x => /鬼斩/.test(x)).length >= 3
      && C2.anim.e0discard.join() === C2.after.e0discard.join()
      && C2.after.a0discard.length === 0,
      { c1: C1.after, c2: C2.after });
    ck("S4 敌方来源改判牌：归还敌方共享堆、我方堆零污染，被替换原判定牌弃置敌方堆，替换事件摘 discardTo",
      C3.after.e0discard.includes("敌方来源改判红♥")
      && !C3.after.a0discard.includes("敌方来源改判红♥")
      && C3.after.a0discard.length === 1
      && C3.after.e0discard.filter(x => /鬼斩/.test(x)).length >= 3
      && C3.evt.filter(e => e.replace).every(e => !e.discardTo)
      && C3.anim.e0discard.join() === C3.after.e0discard.join(),
      { after: C3.after, evt: C3.evt });
    ck("S5 我方来源原判定牌：按归属回我方共享堆，不落敌方堆、不一牌两堆",
      C4.after.a0discard.filter(x => /我方来源/.test(x)).length === 2
      && !C4.after.e0discard.some(x => /我方来源/.test(x))
      && C4.anim.a0discard.join() === C4.after.a0discard.join()
      && C4.evt.filter(e => e.replace).every(e => !e.discardTo),
      { after: C4.after, evt: C4.evt });
    const dr = suits.drops;
    ck("S6 全库掉落卡牌：30 个精英/BOSS 解锁池各 400 次抽样，花色随机（每池 ≥2 花色）、不越出该池实例、合法且可重建",
      dr.length >= 30 && dr.every(d => d.suits.length >= 2
        && Object.keys(d.tally).length >= 2 && d.outOfPool.length === 0
        && d.legit && d.rebuild),
      dr.filter(d => d.suits.length < 2 || d.outOfPool.length || !d.legit || !d.rebuild)
        .map(d => ({ eid: d.eid, suits: d.suits, out: d.outOfPool, legit: d.legit, rebuild: d.rebuild })));
    ck("S7 赏金卡牌奖励：cardReward / targetCardReward 各 400 次花色随机、只在允许花色内且可重建存档",
      suits.bounty.all.suits.length === 4 && suits.bounty.all.legit
      && suits.bounty.all.rebuild && Object.keys(suits.bounty.all.tally).length >= 20
      && suits.bounty.target.suits.length >= 3 && suits.bounty.target.legit
      && Object.keys(suits.bounty.target.tally).length >= 5,
      suits.bounty);
    ck("S8 商店随机刷新：shopRefresh 与手动 refreshShop 都 4 花色全覆盖、库存组合数充足、每次都变、存档校验通过",
      ["refresh", "manual"].every(k => suits.shop[k].suits.length === 4
        && suits.shop[k].combos >= 200 && suits.shop[k].distinctStocks >= 150
        && suits.shop[k].rebuild && suits.shop[k].validStock)
      && suits.shop.manual.changed === 200,
      { refresh: { ...suits.shop.refresh, tally: undefined },
        manual: { ...suits.shop.manual, tally: undefined } });
    ck("S9 商店 4 花色全随机覆盖（与卡牌允许花色无关）口径如实登记：越界组合存在但不影响 rebuildCard / validShopStock",
      suits.shop.manual.outOfAllowed > 0 && suits.shop.refresh.rebuild
      && suits.allowedNames > 30,
      { outOfAllowed: suits.shop.manual.outOfAllowed, allowedNames: suits.allowedNames });
    ck("S10 全程零 JS 错误", errors.filter(e =>
      !/favicon|404 \(Not Found\)|net::ERR_FILE_NOT_FOUND/.test(e)).length === 0,
      errors.slice(0, 5));
  } catch (e) { console.log("FATAL " + String(e.stack || e).slice(0, 1200)); fail += 1; }
  finally { await br.close(); }
  console.log(`\n713 橘千樱鬼斩改判归属 / 掉落与商店花色随机性实机  ${pass} 通过 / ${fail} 失败`);
  process.exitCode = fail ? 1 : 0;
})();
