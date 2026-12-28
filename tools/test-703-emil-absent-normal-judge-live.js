// 703 实机：埃米尔不在队里（或阵亡 / 无手牌）时是否走正常判定。
// 覆盖 status / chain 两分支、全体 / 连击上下文、判定弹窗 DOM、技能效果、
// 原判定牌归堆与牌库守恒；有埃米尔且有手牌时仍保留 702 预览挂起（回归对照）。
process.env.PLAYWRIGHT_BROWSERS_PATH = process.env.PLAYWRIGHT_BROWSERS_PATH || "/data/workspace/.pw-browsers";
const path = require("path");
const { chromium } = require(require.resolve("playwright", { paths: [__dirname, "/data/workspace/repo"] }));
const HELP = require(path.join(__dirname, "..", "tests", "helpers", "preview-game.js"));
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
      // 队伍里不放埃米尔。
      await W.BattleSetup().create(st, "machine_factory", () => {}, { test: true,
        allyIds: ["virtual_dragon_sword", "lokar", "chelsea"], enemies });
      const b = st.battle, F = b.enemies, black = c => ["♠", "♣"].includes(c.suit);
      const mk = (n, x = {}) => ({ name: n, suit: "♠", type: "tactic", uid: "n" + Math.random().toString(36).slice(2), ...x });
      const all = () => b.allies.concat(b.enemies);
      const clear = () => {
        b.animQueue = []; b.played = []; st.battleLog = []; b.locked = false;
        b.judgement = null; b.fateEyePrompt = null; b.reactionQueue = null;
        delete b._fateEyeForced; delete b._fateEyePass; b._fateEyePendingResumes = [];
        b._fateEyeReplacementUids = [];
        all().forEach(u => { u.hp = u.maxHp = 5000; u.hand = []; u.statuses = []; u.intent = 9;
          u.skipPlayPhase = false; u.skipPlayReason = "";
          if (u.pileStats) { u.pileStats.deck = []; u.pileStats.discard = []; u.pileStats.consumed = []; } });
      };
      const setDeck = (u, cards) => { u.pileStats.deck = cards; u.deck = cards;
        u.pileStats.discard = []; u.discard = u.pileStats.discard; };
      const ev = () => b.animQueue.filter(e => e.type === "judgement");
      const judge = (u, skill, resume) => W.BattleStatusCardTriggers.drawJudge(st, u, skill, black, resume);
      // 只数牌堆三区：状态牌判定结算后按规则消耗（移出手牌），不算牌库泄漏。
      const counts = () => ({ ally: b.allies.flatMap(u => [u.deck, u.discard, u.consumed].flat()).length,
        enemy: b.enemies.flatMap(u => [u.deck, u.discard, u.consumed].flat()).length });
      const stateOf = () => ({ emil: !!W.EmilCore.emilOf(b), prompt: !!b.fateEyePrompt,
        locked: b.locked, pending: !!b.judgement?.fateEyePending,
        anims: ev().map(e => ({ suit: e.suit, name: e.name, success: e.success,
          replace: !!e.fateEyeReplace })),
        queue: (b._fateEyePendingResumes || []).length,
        eyeLogs: (st.battleLog || []).map(String).filter(x => /命运邪眼/.test(x)).length });

      // ── A 无埃米尔：status 分支（眩晕） ──
      clear(); setDeck(b.allies[0], [mk("我方牌库", { suit: "♥" })]);
      F[0].hand = [W.BattleStatusCardRegistry.create("stun", b.allies[0])];
      setDeck(F[0], [mk("黑判定", { suit: "♠" })]);
      const beforeA = counts();
      W.BattleStatusCards.judgement(st, F[0]);
      out.status = { ...stateOf(), before: beforeA, after: counts(),
        deck: F[0].deck.map(c => c.name), discard: F[0].discard.map(c => c.name),
        skipPlay: F[0].skipPlayPhase, reason: F[0].skipPlayReason,
        logs: (st.battleLog || []).map(String).filter(x => /判定：/.test(x)) };

      // ── B 无埃米尔：chain 分支（判定类技能链） ──
      clear(); setDeck(F[0], [mk("链黑判定", { suit: "♠" })]);
      const r = () => judge(F[0], "判定类技能链", r);
      judge(F[0], "判定类技能链", r);
      out.chain = { ...stateOf(), deck: F[0].deck.length,
        discard: F[0].discard.map(c => c.name) };

      // ── C 无埃米尔：全体 3 单位 + 连击 2 段 ──
      clear();
      F.forEach((u, i) => setDeck(u, [mk("全体黑" + i, { suit: "♠" })]));
      F.forEach((u, i) => { const resume = () => judge(u, "全体判定" + i, resume); judge(u, "全体判定" + i, resume); });
      out.group = stateOf();
      clear(); setDeck(F[0], [mk("连击黑1", { suit: "♠" }), mk("连击黑2", { suit: "♣" })]);
      const seg = () => judge(F[0], "连击判定", seg);
      judge(F[0], "连击判定", seg); judge(F[0], "连击判定", seg);
      out.combo = stateOf();

      // ── D 有埃米尔但在队里、无手牌 / 阵亡：也应正常判定 ──
      await W.BattleSetup().create(st, "machine_factory", () => {}, { test: true,
        allyIds: ["emil", "lokar"], enemies });
      const b2 = st.battle, E = b2.allies.find(u => u.ref === "emil"), F2 = b2.enemies;
      const clear2 = () => {
        b2.animQueue = []; st.battleLog = []; b2.locked = false; b2.judgement = null;
        b2._fateEyeReplacementUids = [];
        b2.fateEyePrompt = null; b2._fateEyePendingResumes = [];
        b2.allies.concat(b2.enemies).forEach(u => { u.hand = []; u.statuses = [];
          if (u.pileStats) { u.pileStats.deck = []; u.pileStats.discard = []; u.pileStats.consumed = []; } });
      };
      const set2 = (u, cards) => { u.pileStats.deck = cards; u.deck = cards;
        u.pileStats.discard = []; u.discard = u.pileStats.discard; };
      const state2 = () => ({ emil: !!W.EmilCore.emilOf(b2), anyEmil: !!W.EmilCore.anyEmil?.(b2),
        prompt: !!b2.fateEyePrompt, locked: b2.locked, pending: !!b2.judgement?.fateEyePending,
        anims: b2.animQueue.filter(e => e.type === "judgement").map(e => e.suit),
        queue: (b2._fateEyePendingResumes || []).length });
      // 无手牌
      clear2(); E.hp = 5000; E.maxHp = 5000; E.hand = [];
      F2[0].hand = [W.BattleStatusCardRegistry.create("stun", E)];
      set2(F2[0], [mk("无手牌黑", { suit: "♠" })]);
      W.BattleStatusCards.judgement(st, F2[0]);
      out.noHand = state2();
      // 阵亡
      clear2(); E.hp = 0; E.hand = [mk("埃米尔手牌", { suit: "♥" })];
      F2[0].hand = [W.BattleStatusCardRegistry.create("stun", E)];
      set2(F2[0], [mk("阵亡黑", { suit: "♠" })]);
      W.BattleStatusCards.judgement(st, F2[0]);
      out.dead = state2();
      // 对照：存活且有手牌 → 仍需 702 预览挂起
      clear2(); E.hp = 5000; E.maxHp = 5000; E.hand = [mk("改判红", { suit: "♥" })];
      F2[0].hand = [W.BattleStatusCardRegistry.create("stun", E)];
      set2(F2[0], [mk("对照黑", { suit: "♠" })]);
      W.BattleStatusCards.judgement(st, F2[0]);
      out.control = state2();
      W.EmilFateEye.cancel(st);

      // ── E 无埃米尔：判定弹窗真实 DOM（动画链驱动中） ──
      await W.BattleSetup().create(st, "machine_factory", () => {}, { test: true,
        allyIds: ["virtual_dragon_sword", "lokar"], enemies });
      const b3 = st.battle, F3 = b3.enemies;
      st.battleLog = [];
      b3.animQueue = []; b3.locked = false; b3.judgement = null; b3.fateEyePrompt = null;
      b3._fateEyePendingResumes = []; b3._fateEyeReplacementUids = [];
      b3.allies.concat(b3.enemies).forEach(u => { u.hand = []; u.statuses = [];
        u.hp = u.maxHp = 5000;
        if (u.pileStats) { u.pileStats.deck = []; u.pileStats.discard = []; u.pileStats.consumed = []; } });
      F3[0].hand = [W.BattleStatusCardRegistry.create("stun", b3.allies[0])];
      F3[0].pileStats.deck = [mk("弹窗黑判定", { suit: "♠" })]; F3[0].deck = F3[0].pileStats.deck;
      F3[0].pileStats.discard = []; F3[0].discard = F3[0].pileStats.discard;
      W.BattleStatusCards.judgement(st, F3[0]);
      const drainP = W.BattleEffects.drain(st, () => W.render());
      await new Promise(r => setTimeout(r, 420));
      out.dom = { popup: document.querySelectorAll(".judgement-popup").length,
        card: document.querySelector(".judgement-popup .card-title b")?.textContent || "",
        label: document.querySelector(".judgement-popup b span")?.textContent || "",
        cls: document.querySelector(".judgement-popup")?.className || "",
        prompt: !!b3.fateEyePrompt, pending: !!b3.judgement?.fateEyePending,
        skip: !!document.querySelector("[data-fate-eye-skip]"),
        pickable: document.querySelectorAll(".fate-eye-pickable").length,
        tip: document.querySelector(".hand-panel .discard-prompt")?.textContent || "" };
      await drainP;
      out.after = { popup: document.querySelectorAll(".judgement-popup").length,
        judgement: !!b3.judgement, anims: b3.animQueue.length, locked: b3.locked,
        skipPlay: F3[0].skipPlayPhase, reason: F3[0].skipPlayReason,
        discard: F3[0].discard.map(c => c.name),
        logs: (st.battleLog || []).map(String).filter(x => /判定：|命运邪眼/.test(x)) };
      return out;
    });
    const { status, chain, group, combo, noHand, dead, control, dom, after } = O;
    ck("S1 队伍无埃米尔：status 判定不挂起、无预览态、无锁、无命运邪眼日志、判定事件正常生成",
      !status.emil && !status.prompt && !status.locked && !status.pending
      && status.eyeLogs === 0 && status.anims.length === 1
      && status.anims[0].suit === "♠" && status.anims[0].name === "黑判定"
      && status.anims[0].success === true && !status.anims[0].replace
      && status.queue === 0, status);
    ck("S2 无埃米尔：技能效果按原判定牌结算（眩晕黑判成功→跳过出牌阶段）、原牌恰好归堆一次、牌库守恒",
      status.skipPlay && status.reason === "眩晕"
      && status.deck.length === 0 && status.discard.join() === "黑判定"
      && status.logs.some(x => /眩晕判定：♠黑判定，跳过出牌阶段/.test(x))
      && status.after.ally === status.before.ally && status.after.enemy === status.before.enemy, status);
    ck("S3 无埃米尔：chain 判定类技能链正常揭牌结算、无排队链",
      !chain.emil && !chain.prompt && !chain.locked && !chain.pending
      && chain.anims.length === 1 && chain.anims[0].suit === "♠"
      && chain.anims[0].success === true && !chain.anims[0].replace
      && chain.queue === 0 && chain.deck === 0 && chain.discard.join() === "链黑判定", chain);
    ck("S4 无埃米尔：全体 3 单位 / 连击 2 段全部正常揭牌，不挂起、不排队、无预览",
      group.anims.length === 3 && combo.anims.length === 2
      && [group, combo].every(x => !x.emil && !x.prompt && !x.locked
        && !x.pending && x.queue === 0 && x.anims.every(a => !a.replace)), { group, combo });
    // emilOf 只判「存活 + 带命运邪眼」，无手牌时由 shouldAsk 的 visible 判据放行；
    // 阵亡时 emilOf / anyEmil 都找不到改判者。两条路径都应正常判定。
    ck("S5 埃米尔在队里但无手牌 / 已阵亡：无可打出的手牌或无存活改判者，均走正常判定",
      noHand.emil && !noHand.prompt && !noHand.pending && noHand.anims.length === 1
      && noHand.anims[0] === "♠" && noHand.queue === 0
      && !dead.emil && !dead.anyEmil && !dead.prompt && !dead.pending
      && dead.anims.length === 1 && dead.anims[0] === "♠" && dead.queue === 0,
      { noHand, dead });
    ck("S6 回归对照：埃米尔存活且有手牌时仍按 702 挂起并显示判定牌预览",
      control.emil && control.prompt && control.locked && control.pending
      && control.anims.length === 0, control);
    ck("S7 无埃米尔：判定弹窗真实显示「眩晕 成功」与原判定牌，无命运邪眼按钮/提示/预览",
      dom.popup === 1 && dom.card === "弹窗黑判定" && dom.label === "成功"
      && /judgement-popup success/.test(dom.cls) && !/fate-eye-pending/.test(dom.cls)
      && !dom.prompt && !dom.pending && !dom.skip && dom.pickable === 0
      && !/命运邪眼/.test(dom.tip), dom);
    ck("S8 动画收口：弹窗自动消失、无残留判定态/动画/锁，判定效果落地",
      after.popup === 0 && !after.judgement && after.anims === 0 && !after.locked
      && after.skipPlay && after.reason === "眩晕"
      && after.discard.join() === "弹窗黑判定"
      && after.logs.some(x => /眩晕判定：♠弹窗黑判定/.test(x))
      && !after.logs.some(x => /命运邪眼/.test(x)), after);
    const bad = HELP.relevantErrors(errors).filter(e => !/favicon|404|ERR_FILE_NOT_FOUND/.test(e));
    ck("S9 全程零 JS 错误", bad.length === 0, bad);
  } catch (e) { console.log("FATAL " + String(e.stack || e).slice(0, 3000)); fail++; }
  finally { await br.close(); }
  console.log("\n703 埃米尔不在队里走正常判定实机  " + pass + " 通过 / " + fail + " 失败");
  if (fail) process.exit(1);
})();
