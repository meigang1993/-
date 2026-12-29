// 712 专项实机：① 鬼斩 / 影舞步连续判定 × 命运邪眼改判 / 不发动；
// ② 影舞步改判为黑色时影舞者能否获得该黑色改判牌、有无卡牌归属 BUG；
// ③ 敌方卡牌当改判牌（在场原主 / 已固化离场）的归属复查；
// ④ 被替换后原判定牌是否弃置弃牌堆、判定动画 commit 是否一牌两堆；
// ⑤ 712 修复点：带归属的判定牌（正常揭牌 / 影舞步暂存）按归属归堆。
// 真实 publish 浏览器。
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
      const W = window, st = W.state, out = { cases: [], edges: [] };
      const enemies = (W.GameData.enemies.machine_factory || [])
        .filter(e => e.type === "normal").slice(0, 4);
      await W.BattleSetup().create(st, "machine_factory", () => {}, { test: true,
        allyIds: ["emil", "lokar"], enemies });
      const b = st.battle;
      let seq = 0;
      const mk = (n, suit, x = {}) => ({ name: n, suit, type: "tactic",
        uid: "v" + (seq++) + "_" + Math.random().toString(36).slice(2), ...x });
      const all = () => (b.allies || []).concat(b.enemies || []);
      const M = b.allies.find(u => u.ref === "emil"), A = b.allies.find(u => u.ref === "lokar");
      const ev = () => b.animQueue.filter(e => e.type === "judgement");
      const clear = () => {
        b.animQueue = []; b.played = []; st.battleLog = []; b.locked = false;
        b.judgement = null; b.fateEyePrompt = null; b.phase = 4; b.turn = 130;
        b._fateEyePendingResumes = []; b._fateEyeReplacementUids = [];
        b.reactionQueue = null; delete b._shadowDanceCtx; delete b._chiyoJudgeCtx;
        delete b._fateEyeForced; delete b._fateEyePass; delete b._fateEyePhaseResume;
        delete b._fateEyePrepareResume; delete b._fateEyeTurnResume;
        all().forEach(u => {
          u.hp = u.maxHp = 5000; u.hand = []; u.statuses = []; u.intent = 9;
          u.skills = u.ref === "emil" ? [{ name: "命运邪眼" }] : [];
          u.ai = "machine_grunt"; u.ref = "";
          if (u.pileStats) { u.pileStats.deck = []; u.pileStats.discard = []; u.pileStats.consumed = []; }
          u.deck = u.pileStats?.deck || []; u.discard = u.pileStats?.discard || []; });
        M.ref = "emil"; A.ref = "lokar";
      };
      const setDeck = (u, cards) => { u.pileStats.deck = cards; u.deck = cards;
        u.pileStats.discard = []; u.discard = u.pileStats.discard;
        u.pileStats.consumed = []; u.consumed = u.pileStats.consumed; };
      const names = arr => (arr || []).map(c => c.name + c.suit);
      const uids = () => {
        const s = new Set();
        all().forEach(u => ["hand", "deck", "discard", "consumed"].forEach(k =>
          (u[k] || []).forEach(c => { if (!c.generatedBySkill) s.add(c.uid); })));
        return s;
      };
      const dump = tag => ({ tag, prompt: !!b.fateEyePrompt, locked: b.locked,
        skill: b.judgement?.skill || "", anims: ev().length,
        queue: (b._fateEyePendingResumes || []).length,
        shadow: b._shadowDanceCtx ? { judged: b._shadowDanceCtx.judged.length,
          drawn: b._shadowDanceCtx.drawn } : null,
        chiyo: b._chiyoJudgeCtx ? { red: b._chiyoJudgeCtx.red } : null,
        hands: all().map(u => (u.hand || []).map(c => ({ n: c.name + c.suit,
          origin: c.originSide || "", stolen: c.stolenFromUid || "",
          void: !!c.void, temp: !!c.temporary, gen: c.generatedBySkill || "" }))),
        a0discard: names(b.allies[0].discard), e0discard: names(b.enemies[0].discard),
        a0consumed: names(b.allies[0].consumed), e0consumed: names(b.enemies[0].consumed),
        e0deck: names(b.enemies[0].deck), a0deck: names(b.allies[0].deck),
        logs: (st.battleLog || []).map(String).slice(-12) });
      const drive = (mode, max = 14) => { const s = []; let n = 0;
        while (b.fateEyePrompt && n++ < max) {
          const before = b.judgement?.skill || "";
          W.EmilFateEye.pick(st, mode === "改判" ? 0 : null);
          s.push({ n, before, ...dump("pick" + n) });
        }
        return s; };
      const playAnims = async () => {
        const played = [];
        for (const e of ev().slice()) {
          b.animQueue.splice(b.animQueue.indexOf(e), 1);
          await W.BattleEffectEventRunner(W.BattleEffectHandlers)
            .runEvent(st, e, () => W.render?.(), () => W.render?.(), () => true);
          played.push({ name: e.card?.name, suit: e.card?.suit,
            replace: !!e.fateEyeReplace, discardTo: !!e.discardTo,
            origin: e.card?.originSide || "", stolen: e.card?.stolenFromUid || "" });
        }
        await W.render?.();
        return played;
      };
      const hooks = () => W.EnemyKillHooks({ black: c => ["♠", "♣"].includes(c?.suit),
        hasSkill: (u, n) => (u.skills || []).some(s => s.name === n),
        drawJudge: (bt, actor, skill, so, resume) =>
          W.BattleStatusCardTriggers.drawJudge(st, actor, skill, so, resume) });

      // ── A 连续判定 × 改判 / 不发动 ──
      const shadowCase = async (id, mode, handCards, deckCards) => {
        clear();
        const S = b.enemies[0]; S.ai = "ruins_shadow_dancer"; setDeck(S, deckCards);
        M.hand = handCards; setDeck(M, [mk("我方牌库", "♥")]);
        const beforeUids = uids();
        W.RuinsElitePrepareSkills.shadowDance(st, S);
        const hang = dump("hang"); const s = drive(mode); const after = dump("after");
        const evt = await playAnims(); const anim = dump("anim");
        out.cases.push({ id, mode, beforeUids: [...beforeUids], hang, seq: s, after, anim, evt });
      };
      const SD = () => [mk("原判红止", "♥"), mk("原判黑1", "♠"), mk("原判黑2", "♣")];
      await shadowCase("影舞步/改判黑·我方原生牌", "改判",
        [mk("改判黑", "♠"), mk("备用红", "♥")], SD());
      await shadowCase("影舞步/改判黑·敌方来源牌", "改判",
        [mk("改判黑", "♠", { stolenFromUid: "e1" }), mk("备用红", "♥")], SD());
      await shadowCase("影舞步/改判黑·已固化离场", "改判",
        [mk("改判黑", "♠", { stolenFromUid: "e9", originSide: "enemy" }),
          mk("备用红", "♥")], SD());
      await shadowCase("影舞步/不发动", "不发动", [mk("改判红", "♥")], SD());
      const chiyoCase = async (id, mode, handCards) => {
        clear();
        const C = b.enemies[0];
        C.skills = [{ name: "红缨连鬼斩" }, { name: "心眼拔刀术" }];
        setDeck(C, [mk("连鬼黑止", "♠"), mk("连鬼红2", "♦"), mk("连鬼红1", "♥")]);
        M.hand = handCards; setDeck(M, [mk("我方牌库", "♥")]);
        A.hand = [mk("目标红桃", "♥")];
        const beforeUids = uids();
        hooks().beforeKillTargeted(st, C, A, { name: "杀", type: "slash", suit: "♥" });
        const hang = dump("hang"); const s = drive(mode); const after = dump("after");
        const evt = await playAnims(); const anim = dump("anim");
        out.cases.push({ id, mode, beforeUids: [...beforeUids], hang, seq: s, after, anim, evt });
      };
      await chiyoCase("红缨连鬼斩/改判", "改判",
        Array.from({ length: 6 }, (_, i) => mk("改判红" + i, "♥")));
      await chiyoCase("红缨连鬼斩/不发动", "不发动",
        Array.from({ length: 4 }, (_, i) => mk("改判红" + i, "♥")));

      // ── B 敌方牌当改判牌（chain 真实 resume 重入，原判定牌须弃置弃牌堆）──
      const enemyCardCase = async (id, extra) => {
        clear();
        const T = b.enemies[0];
        const original = mk("原判黑", "♠");
        setDeck(T, [original]);
        M.hand = [mk("敌方来源改判", "♥", extra), mk("备用", "♣")];
        setDeck(M, [mk("我方牌库", "♥")]);
        const beforeUids = uids();
        const successOf = c => ["♥", "♦"].includes(c.suit);
        const resume = () => W.BattleStatusCardTriggers.drawJudge(st, T,
          "人鱼悲歌", successOf, resume);
        W.BattleStatusCardTriggers.drawJudge(st, T, "人鱼悲歌", successOf, resume);
        const hang = dump("hang"); const s = drive("改判"); const after = dump("after");
        const evt = await playAnims(); const anim = dump("anim");
        out.cases.push({ id, beforeUids: [...beforeUids], hang, seq: s, after, anim, evt,
          originalUid: original.uid });
      };
      await enemyCardCase("敌方牌改判/在场原主", { stolenFromUid: "e1" });
      await enemyCardCase("敌方牌改判/固化离场", { stolenFromUid: "e9", originSide: "enemy" });

      // ── C 712 修复点：带归属的判定牌按归属归堆 ──
      const ownedCase = async (id, mode, handCards) => {
        clear();
        const S = b.enemies[0]; S.ai = "ruins_shadow_dancer";
        setDeck(S, [mk("我方来源红止", "♥", { originSide: "ally", stolenFromUid: "a0" }),
          mk("我方来源黑1", "♠", { originSide: "ally", stolenFromUid: "a0" })]);
        M.hand = handCards; setDeck(M, [mk("我方牌库", "♥")]);
        const beforeUids = uids();
        W.RuinsElitePrepareSkills.shadowDance(st, S);
        const hang = dump("hang"); const s = drive(mode); const after = dump("after");
        // 影舞者打出获得的临时副本，检查不串阵营
        const gain = S.hand.find(c => c.generatedBySkill === "影舞步");
        let putGain = false;
        if (gain) { S.hand.splice(S.hand.indexOf(gain), 1);
          W.BattleCards.put(b, S, gain, "discard", { skipAnim: true }); putGain = true; }
        const evt = await playAnims();
        out.edges.push({ id, beforeUids: [...beforeUids], hang, seq: s, after,
          anim: dump("anim"), putGain, afterPut: dump("afterPut"), evt });
      };
      await ownedCase("影舞步/敌方牌改判黑+我方来源原判定牌", "改判",
        [mk("敌方来源改判黑", "♠", { stolenFromUid: "e1", originSide: "enemy" }),
          mk("备用红", "♥")]);
      await ownedCase("影舞步/不发动·我方来源判定牌", "不发动", [mk("改判红", "♥")]);
      // 鬼斩 + 敌方来源红改判牌
      clear();
      { const C = b.enemies[0]; C.skills = [{ name: "红缨连鬼斩" }, { name: "心眼拔刀术" }];
        setDeck(C, [mk("连鬼黑止", "♠"), mk("连鬼红", "♥")]);
        M.hand = [mk("敌方来源改判红", "♥", { stolenFromUid: "e1", originSide: "enemy" })];
        setDeck(M, [mk("我方牌库", "♥")]); A.hand = [mk("目标红桃", "♥")];
        const beforeUids = uids();
        hooks().beforeKillTargeted(st, C, A, { name: "杀", type: "slash", suit: "♥" });
        const hang = dump("hang"); const s = drive("改判"); const after = dump("after");
        const evt = await playAnims();
        out.edges.push({ id: "红缨连鬼斩/敌方牌改判红", beforeUids: [...beforeUids],
          hang, seq: s, after, anim: dump("anim"),
          putGain: false, afterPut: dump("afterPut"), evt }); }
      return out;
    });
    const C = O.cases, E = O.edges;
    const shadow = C.filter(c => c.id.startsWith("影舞步"));
    const chiyo = C.filter(c => c.id.startsWith("红缨"));
    const enemyCard = C.filter(c => c.id.startsWith("敌方牌改判"));
    ck("S1 鬼斩/影舞步连续判定：挂起期零判定偷偷结算、逐张弹窗（改判/不发动都触发下一张）、收口无残留",
      C.length === 8 && C.every(c => c.hang.prompt && c.hang.locked
        && c.hang.anims === 0 && c.hang.queue === 0
        && c.seq.length >= 1 && c.seq.every(x => !!x.before)
        && !c.after.prompt && !c.after.locked && !c.after.shadow && !c.after.chiyo
        && c.after.queue === 0),
      C.map(c => ({ id: c.id, hang: [c.hang.prompt, c.hang.anims], picks: c.seq.length,
        after: [c.after.prompt, c.after.shadow, c.after.chiyo] })));
    ck("S2 影舞步改判为黑色：影舞者获得该黑色改判牌（临时副本、同名同花色、恰好 1 份），并继续下一张弹窗",
      shadow.filter(c => c.mode === "改判").every((c, i) =>
        c.seq[0].shadow?.drawn === 1
        && c.after.hands[2].filter(h => h.gen === "影舞步" && /改判黑♠/.test(h.n)
          && h.void && h.temp).length === 1
        && c.seq.length >= 2),
      shadow.filter(c => c.mode === "改判").map(c => ({ id: c.id, seq: c.seq.length,
        hands: c.after.hands[2], drawn: c.seq[0]?.shadow })));
    ck("S3 敌方来源 / 已固化离场的黑色改判牌：改判牌归还敌方共享堆，我方堆零污染，副本不串阵营",
      shadow.filter(c => /敌方来源牌|已固化离场/.test(c.id)).every(c =>
        c.after.e0discard.includes("改判黑♠") && !c.after.a0discard.includes("改判黑♠")
        && c.evt.find(e => e.name === "改判黑")?.replace === true
        && c.evt.find(e => e.name === "改判黑")?.discardTo === false
        && c.evt.find(e => e.name === "改判黑")?.origin === "enemy"
        && c.anim.e0discard.join() === c.after.e0discard.join()),
      shadow.filter(c => /敌方来源牌|已固化离场/.test(c.id)).map(c => ({ id: c.id,
        a0: c.after.a0discard, e0: c.after.e0discard, evt: c.evt })));
    ck("S4 不发动 / 我方原生改判牌：原判定牌全部弃置判定者（敌方）共享弃牌堆，改判牌按归属回我方堆",
      C.filter(c => c.mode === "不发动" || c.id.includes("我方原生牌")).every(c =>
        c.after.a0discard.length === (c.mode === "改判" ? 2 : 0)
        && c.anim.e0discard.join() === c.after.e0discard.join()),
      C.filter(c => c.mode === "不发动" || c.id.includes("我方原生牌")).map(c => ({ id: c.id,
        a0: c.after.a0discard, e0: c.after.e0discard, e0anim: c.anim.e0discard,
        a0anim: c.anim.a0discard })));
    ck("S5 鬼斩逐张改判/不发动：改判牌全归我方堆，被替换与正常揭牌的原判定牌全弃置敌方堆，动画 commit 不重复",
      chiyo.every(c => ["连鬼黑止♠", "连鬼红2♦", "连鬼红1♥"].every(n =>
          c.after.e0discard.includes(n) || c.after.e0deck.includes(n))
        && c.after.e0discard.some(x => /连鬼/.test(x))
        && c.after.a0discard.filter(x => /改判/.test(x)).length
          === (c.mode === "改判" ? 6 : 0)
        && c.evt.every(e => !e.replace || e.discardTo === false)
        && c.anim.e0discard.join() === c.after.e0discard.join()),
      chiyo.map(c => ({ id: c.id, a0: c.after.a0discard, e0: c.after.e0discard,
        deck: c.after.e0deck, evt: c.evt })));
    ck("S6 敌方卡牌当改判牌（chain 真实 resume 重入）：原判定牌从牌堆取出并弃置敌方堆，改判牌归敌方堆，无挂起残留",
      enemyCard.length === 2 && enemyCard.every(c =>
        c.hang.prompt && c.hang.anims === 0
        && c.after.e0discard.includes("敌方来源改判♥")
        && c.after.e0discard.includes("原判黑♠")
        && !c.after.e0deck.includes("原判黑♠")
        && !c.after.a0discard.length
        && c.evt.length === 1 && c.evt[0].replace === true
        && !c.evt[0].discardTo
        && c.anim.e0discard.join() === c.after.e0discard.join()),
      enemyCard.map(c => ({ id: c.id, hang: c.hang.anims, a0: c.after.a0discard,
        e0: c.after.e0discard, deck: c.after.e0deck, evt: c.evt })));
    ck("S7 712 归属修复：带归属的判定牌（正常揭牌 / 影舞步暂存）按归属回我方共享堆，不落敌方堆、不一牌两堆",
      E.filter(e => /我方来源/.test(e.id)).every(e =>
        e.after.a0discard.includes("我方来源黑1♠")
        && e.after.a0discard.includes("我方来源红止♥")
        && !e.after.e0discard.some(x => /我方来源/.test(x))
        && e.anim.e0discard.join() === e.after.e0discard.join()),
      E.filter(e => /我方来源/.test(e.id)).map(e => ({ id: e.id,
        a0: e.after.a0discard, e0: e.after.e0discard })));
    ck("S8 影舞者打出临时副本：带敌方归属进敌方消耗区、带我方归属不进敌方消耗区，归属不串味",
      E.filter(e => e.putGain).every(e =>
        e.afterPut.e0consumed.includes("敌方来源改判黑♠")
        || e.afterPut.a0consumed.includes("我方来源黑1♠"))
      && E.find(e => e.id.includes("敌方牌改判黑")).afterPut.a0consumed.length === 0,
      E.filter(e => e.putGain).map(e => ({ id: e.id, a0c: e.afterPut.a0consumed,
        e0c: e.afterPut.e0consumed })));
    ck("S9 鬼斩敌方牌改判红：改判牌与被替换原判定牌全归敌方共享堆，我方堆零污染",
      (() => { const e = E.find(x => x.id === "红缨连鬼斩/敌方牌改判红");
        return e && e.after.e0discard.includes("敌方来源改判红♥")
          && e.after.e0discard.includes("连鬼红♥")
          && e.after.e0discard.includes("连鬼黑止♠")
          && !e.after.a0discard.length; })(),
      E.find(x => x.id === "红缨连鬼斩/敌方牌改判红")?.after);
    ck("S10 全程零 JS 错误", errors.filter(e =>
      !/favicon|404 \(Not Found\)|net::ERR_FILE_NOT_FOUND/.test(e)).length === 0,
      errors.slice(0, 5));
  } catch (e) { console.log("FATAL " + String(e.stack || e).slice(0, 1200)); fail += 1; }
  finally { await br.close(); }
  console.log(`\n712 鬼斩/影舞步连续判定 × 邪眼改判归属实机  ${pass} 通过 / ${fail} 失败`);
  process.exitCode = fail ? 1 : 0;
})();
