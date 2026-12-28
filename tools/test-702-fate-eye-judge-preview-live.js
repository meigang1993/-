// 702 实机：命运邪眼挂起时判定牌弹窗必须翻开原判定牌供玩家确认（展示≠生效）。
// 用户反馈「命运触发弹窗后判定牌弹窗没有显示，玩家不知道判定牌，没办法确认」。
// 覆盖 status / chain 两分支、真实 DOM 点击改判与不发动、全体连击排队、落盘、
// 牌库守恒与替换演出，零 JS 错误。
process.env.PLAYWRIGHT_BROWSERS_PATH = process.env.PLAYWRIGHT_BROWSERS_PATH || "/data/workspace/.pw-browsers";
const path = require("path");
const { chromium } = require(require.resolve("playwright", { paths: [__dirname, "/data/workspace/repo"] }));
const HELP = require(path.join(__dirname, "..", "tests", "helpers", "preview-game.js"));
const sleep = ms => new Promise(r => setTimeout(r, ms));
let pass = 0, fail = 0;
const ck = (n, ok, d) => { if (ok) { pass++; console.log("OK " + n); } else { fail++; console.log("FAIL " + n + (d !== undefined ? " ← " + JSON.stringify(d).slice(0, 2400) : "")); } };
(async () => {
  const br = await chromium.launch({ headless: true, args: ["--no-sandbox"] });
  const p = await br.newPage({ viewport: { width: 1600, height: 1000 } });
  const errors = HELP.collectErrors(p);
  try {
    await HELP.startRegressionBattle(p);
    const O = await p.evaluate(async () => {
      const W = window, st = W.state, out = {};
      const enemies = (W.GameData.enemies.machine_factory || []).filter(e => e.type === "normal").slice(0, 3);
      await W.BattleSetup().create(st, "machine_factory", () => {}, { test: true,
        allyIds: ["emil", "lokar"], enemies });
      const b = st.battle, E = b.allies.find(u => u.ref === "emil"), F = b.enemies;
      const mk = (n, x = {}) => ({ name: n, suit: "♠", type: "tactic", uid: "v" + Math.random().toString(36).slice(2), ...x });
      const all = () => b.allies.concat(b.enemies);
      const black = c => ["♠", "♣"].includes(c.suit);
      const clear = () => {
        b.animQueue = []; b.played = []; st.battleLog = []; b.locked = false;
        b.judgement = null; b.fateEyePrompt = null;
        delete b._fateEyeForced; delete b._fateEyePass; b._fateEyePendingResumes = [];
        b._fateEyeReplacementUids = [];
        all().forEach(u => { u.hp = u.maxHp = 5000; u.hand = []; u.statuses = []; u.intent = 9;
          u.skills = u.ref === "emil" ? [{ name: "命运邪眼" }] : [];
          if (u.pileStats) { u.pileStats.deck = []; u.pileStats.discard = []; u.pileStats.consumed = []; } });
      };
      const setDeck = (u, cards) => { u.pileStats.deck = cards; u.deck = cards;
        u.pileStats.discard = []; u.discard = u.pileStats.discard; };
      const setup = () => { setDeck(E, [mk("我方牌库", { suit: "♥" })]);
        E.hand = [mk("改判红", { suit: "♥" }), mk("蓝手牌", { suit: "♣" })]; };
      const ev = () => b.animQueue.filter(e => e.type === "judgement");
      const dom = () => ({ popup: document.querySelectorAll(".judgement-popup").length,
        card: document.querySelector(".judgement-popup .card-title b")?.textContent || "",
        label: document.querySelector(".judgement-popup b span")?.textContent || "",
        cls: document.querySelector(".judgement-popup")?.className || "",
        tip: document.querySelector(".hand-panel .discard-prompt")?.textContent || "",
        pickable: document.querySelectorAll(".fate-eye-pickable").length,
        skip: !!document.querySelector("[data-fate-eye-skip]") });
      const counts = () => ({ ally: all().filter(u => u.side === "ally")
        .flatMap(u => [u.deck, u.discard, u.consumed, u.hand].flat()).length,
        enemy: all().filter(u => u.side === "enemy")
          .flatMap(u => [u.deck, u.discard, u.consumed, u.hand].flat()).length });

      // ── A status 分支：挂起时翻开原判定牌，但未生效 ──
      clear(); setup();
      F[0].hand = [W.BattleStatusCardRegistry.create("stun", E)];
      setDeck(F[0], [mk("黑判定", { suit: "♠" })]);
      const beforeA = counts();
      W.BattleStatusCards.judgement(st, F[0]);
      await W.render?.();
      out.hang = { prompt: !!b.fateEyePrompt, locked: b.locked, pending: !!b.judgement?.fateEyePending,
        dom: dom(), deck: F[0].deck.map(c => c.name), discard: F[0].discard.map(c => c.name),
        anims: ev().length, settled: (st.battleLog || []).map(String).some(x => /眩晕判定：/.test(x)),
        counts: counts(), before: beforeA,
        screenCls: document.querySelector(".battle-screen")?.className || "" };
      return out;
    });
    const { hang } = O;
    ck("S1 702 status 挂起：判定牌弹窗翻开原判定牌「黑判定」并标「待命运邪眼确认」",
      hang.prompt && hang.locked && hang.pending && hang.dom.popup === 1
      && hang.dom.card === "黑判定" && /待命运邪眼确认/.test(hang.dom.label)
      && /fate-eye-pending/.test(hang.dom.cls), hang);
    ck("S2 展示≠生效：原判定牌仍在牌堆顶、无判定事件、无判定结算战报、牌库未变",
      hang.deck.join() === "黑判定" && hang.discard.length === 0
      && hang.anims === 0 && !hang.settled
      && hang.counts.ally === hang.before.ally && hang.counts.enemy === hang.before.enemy, hang);
    ck("S3 玩家能确认：提示条点名当前判定牌，手牌区两张可点 + 「不发动」在位，背景仍锁",
      /当前判定牌 ♠黑判定/.test(hang.dom.tip) && hang.dom.pickable === 2
      && hang.dom.skip && /battle-locked/.test(hang.screenCls)
      && /hand-sharing/.test(hang.screenCls), hang);

    // ── B 真实 DOM 点手牌改判 ──
    await p.locator('.active-hand [data-card-index="0"]').click();
    await sleep(200);
    const A = await p.evaluate(() => {
      const W = window, b = W.state.battle, E = b.allies.find(u => u.ref === "emil"), F = b.enemies;
      return { prompt: !!b.fateEyePrompt, locked: b.locked, pending: !!b.judgement?.fateEyePending,
        popup: document.querySelectorAll(".judgement-popup").length,
        anims: b.animQueue.filter(e => e.type === "judgement").map(e => ({ suit: e.suit,
          name: e.name, replace: !!e.fateEyeReplace, discardTo: !!e.discardTo })),
        deck: F[0].deck.map(c => c.name), discard: F[0].discard.map(c => c.name),
        hand: E.hand.map(c => c.name),
        logs: (W.state.battleLog || []).map(String).filter(x => /判定：|命运邪眼/.test(x)),
        skip: !!document.querySelector("[data-fate-eye-skip]") };
    });
    ck("S4 真实点手牌改判：预览弹窗撤掉、判定事件用改判牌并带替换演出、锁释放",
      !A.prompt && !A.locked && !A.pending && A.popup === 0 && !A.skip
      && A.anims.length === 1 && A.anims[0].suit === "♥" && A.anims[0].name === "改判红"
      && A.anims[0].replace && !A.anims[0].discardTo, A);
    ck("S5 原判定牌未生效且恰好一次回判定者弃牌堆，改判牌离手不重复入堆、技能效果按改判牌",
      A.deck.length === 0 && A.discard.join() === "黑判定"
      && A.hand.join() === "蓝手牌"
      && A.logs.some(x => /眩晕判定：♥改判红，未触发/.test(x))
      && A.logs.some(x => /发动命运邪眼，打出♥改判红替换/.test(x)), A);

    // ── C 真实 DOM 点「不发动」 ──
    const B = await p.evaluate(async () => {
      const W = window, st = W.state, b = st.battle;
      const E = b.allies.find(u => u.ref === "emil"), F = b.enemies;
      const mk = (n, x = {}) => ({ name: n, suit: "♠", type: "tactic", uid: "w" + Math.random().toString(36).slice(2), ...x });
      b.animQueue = []; b.locked = false; b.fateEyePrompt = null; b.judgement = null;
      b._fateEyePendingResumes = []; b._fateEyeReplacementUids = []; st.battleLog = [];
      b.allies.concat(b.enemies).forEach(u => { u.hand = []; u.statuses = [];
        if (u.pileStats) { u.pileStats.deck = []; u.pileStats.discard = []; u.pileStats.consumed = []; } });
      F[0].hand = [W.BattleStatusCardRegistry.create("stun", E)];
      E.hand = [mk("红手牌2", { suit: "♥" })];
      F[0].pileStats.deck = [mk("原本黑", { suit: "♠" })]; F[0].deck = F[0].pileStats.deck;
      F[0].pileStats.discard = []; F[0].discard = F[0].pileStats.discard;
      W.BattleStatusCards.judgement(st, F[0]);
      await W.render?.();
      return { card: document.querySelector(".judgement-popup .card-title b")?.textContent,
        label: document.querySelector(".judgement-popup b span")?.textContent };
    });
    ck("S6 不发动入口：挂起时判定弹窗同样显示原判定牌供确认",
      B.card === "原本黑" && /待命运邪眼确认/.test(B.label || ""), B);
    await p.locator("[data-fate-eye-skip]").click();
    await sleep(200);
    const C = await p.evaluate(() => {
      const W = window, b = W.state.battle, E = b.allies.find(u => u.ref === "emil"), F = b.enemies;
      return { prompt: !!b.fateEyePrompt, locked: b.locked,
        popup: document.querySelectorAll(".judgement-popup").length,
        pending: !!b.judgement?.fateEyePending,
        label: document.querySelector(".judgement-popup b span")?.textContent || "",
        card: document.querySelector(".judgement-popup .card-title b")?.textContent || "",
        hand: E.hand.map(c => c.name), discard: F[0].discard.map(c => c.name),
        anims: b.animQueue.filter(e => e.type === "judgement").map(e => ({ suit: e.suit, name: e.name })),
        logs: (W.state.battleLog || []).map(String).filter(x => /判定：/.test(x)),
        skip: !!document.querySelector("[data-fate-eye-skip]") };
    });
    // 真实点击会驱动动画 drain：生效后的判定弹窗正常显示「原本黑 / 成功」，
    // 只要不再是 fateEyePending 预览态即为收口正确。
    ck("S7 真实点「不发动」：原判定牌生效、预览态收口不再待确认、手牌不消耗",
      !C.prompt && !C.locked && !C.pending && !C.skip
      && (C.popup === 0 || C.card === "原本黑" && !/待命运邪眼确认/.test(C.label))
      && C.hand.join() === "红手牌2" && C.discard.join() === "原本黑"
      && (C.anims.length === 0 || C.anims[0].name === "原本黑")
      && C.logs.some(x => /眩晕判定：♠原本黑，跳过出牌阶段/.test(x)), C);

    // ── D chain 分支 / 全体连击排队 / 落盘 / 牌库守恒 ──
    const D = await p.evaluate(async () => {
      const W = window, st = W.state, b = st.battle, out = {};
      const E = b.allies.find(u => u.ref === "emil"), F = b.enemies;
      const mk = (n, x = {}) => ({ name: n, suit: "♠", type: "tactic", uid: "y" + Math.random().toString(36).slice(2), ...x });
      const clear = () => { b.animQueue = []; st.battleLog = []; b.locked = false;
        b.judgement = null; b.fateEyePrompt = null; delete b._fateEyeForced; delete b._fateEyePass;
        b._fateEyePendingResumes = []; b._fateEyeReplacementUids = [];
        b.allies.concat(b.enemies).forEach(u => { u.hand = []; u.statuses = [];
          if (u.pileStats) { u.pileStats.deck = []; u.pileStats.discard = []; u.pileStats.consumed = []; } }); };
      const setDeck = (u, cards) => { u.pileStats.deck = cards; u.deck = cards;
        u.pileStats.discard = []; u.discard = u.pileStats.discard; };
      const ev = () => b.animQueue.filter(e => e.type === "judgement");
      const judge = (u, skill, resume) => W.BattleStatusCardTriggers.drawJudge(st, u, skill, c => ["♠", "♣"].includes(c.suit), resume);
      const counts = () => ({ ally: b.allies.flatMap(u => [u.deck, u.discard, u.consumed, u.hand].flat()).length,
        enemy: b.enemies.flatMap(u => [u.deck, u.discard, u.consumed, u.hand].flat()).length });
      // chain 单链
      clear(); setDeck(E, [mk("我方牌库", { suit: "♥" })]); E.hand = [mk("改判红3", { suit: "♥" })];
      setDeck(F[0], [mk("链黑判定", { suit: "♠" })]);
      const r = () => judge(F[0], "判定类技能链", r);
      judge(F[0], "判定类技能链", r);
      out.chainHang = { pending: !!b.judgement?.fateEyePending, suit: b.judgement?.suit,
        name: b.judgement?.name, anims: ev().length, deck: F[0].deck.length,
        popup: document.querySelectorAll(".judgement-popup").length };
      await W.render?.();
      out.chainHang.domCard = document.querySelector(".judgement-popup .card-title b")?.textContent || "";
      const before = counts();
      W.EmilFateEye.pick(st, 0);
      out.chainAfter = { pending: !!b.judgement?.fateEyePending,
        anims: ev().map(e => ({ suit: e.suit, name: e.name, replace: !!e.fateEyeReplace })),
        discard: F[0].discard.map(c => c.name), deck: F[0].deck.length,
        counts: counts(), before };
      W.EmilFateEye.cancel(st);
      // 全体 3 单位：只第一个预览，其余排队
      clear(); setDeck(E, [mk("我方牌库", { suit: "♥" })]);
      E.hand = [mk("改判红4", { suit: "♥" }), mk("改判红5", { suit: "♦" }), mk("改判红6", { suit: "♥" })];
      F.forEach((u, i) => setDeck(u, [mk("全体黑" + i, { suit: "♠" })]));
      F.forEach((u, i) => { const resume = () => judge(u, "全体判定" + i, resume); judge(u, "全体判定" + i, resume); });
      out.group = { popup: b.judgement?.name, pending: !!b.judgement?.fateEyePending,
        anims: ev().length, queue: (b._fateEyePendingResumes || []).length };
      let g = 0; while (b.fateEyePrompt && g++ < 8) W.EmilFateEye.pick(st, null);
      out.group.after = { anims: ev().length, pending: !!b.judgement?.fateEyePending,
        queue: (b._fateEyePendingResumes || []).length };
      W.EmilFateEye.cancel(st);
      // 落盘：预览弹窗随挂起态清掉
      clear(); setDeck(E, [mk("我方牌库", { suit: "♥" })]); E.hand = [mk("改判红7", { suit: "♥" })];
      setDeck(F[0], [mk("落盘黑", { suit: "♠" })]);
      const r2 = () => judge(F[0], "落盘链", r2);
      judge(F[0], "落盘链", r2);
      const data = { chars: [], deck: [], shopCards: [], bounties: [], pendingBountyRewards: [],
        battle: JSON.parse(JSON.stringify(b)) };
      W.GameStoreCompact.compactSaveData(data);
      out.compact = { judgementLeft: data.battle.judgement, promptLeft: !!data.battle.fateEyePrompt,
        locked: data.battle.locked };
      return out;
    });
    const { chainHang, chainAfter, group, compact } = D;
    ck("S8 chain 分支挂起：判定弹窗同样翻开原判定牌，且未生效、未推进动画",
      chainHang.pending && chainHang.suit === "♠" && chainHang.name === "链黑判定"
      && chainHang.popup === 1 && chainHang.domCard === "链黑判定"
      && chainHang.anims === 0 && chainHang.deck === 1, { chainHang });
    ck("S9 chain 改判：判定牌换成改判牌带替换演出、原牌恰好一次归堆、牌库总量守恒",
      !chainAfter.pending && chainAfter.anims.length === 1
      && chainAfter.anims[0].suit === "♥" && chainAfter.anims[0].replace
      && chainAfter.discard.join() === "链黑判定" && chainAfter.deck === 0
      && chainAfter.counts.ally === chainAfter.before.ally
      && chainAfter.counts.enemy === chainAfter.before.enemy, { chainAfter });
    ck("S10 全体排队：只有首链预览判定牌，其余不额外弹窗、不偷偷结算，收口后无残留",
      group.popup === "全体黑0" && group.pending && group.anims === 0 && group.queue === 2
      && !group.after.pending && group.after.queue === 0 && group.after.anims === 3, group);
    ck("S11 落盘清理：预览判定弹窗随 fateEyePrompt 一起清掉并释放 locked",
      compact.judgementLeft == null && !compact.promptLeft && !compact.locked, compact);
    const bad = HELP.relevantErrors(errors).filter(e => !/favicon|404|ERR_FILE_NOT_FOUND/.test(e));
    ck("S12 全程零 JS 错误", bad.length === 0, bad);
  } catch (e) { console.log("FATAL " + String(e.stack || e).slice(0, 3000)); fail++; }
  finally { await br.close(); }
  console.log("\n702 命运邪眼判定牌预览（挂起即可确认）实机  " + pass + " 通过 / " + fail + " 失败");
  if (fail) process.exit(1);
})();
