// 718 专项：
// A 神影手「指定多个目标偷到牌后选牌弹窗立即出现」修复：移牌飞牌（stealCard）
// 与盗贼灵巧摸牌（drawBatch）动画播完、动画队列 idle 后才显示下一名敌人的选牌弹窗；
// B 717 诊断成果转正：敌方出牌阶段（借刀杀人 → 铁甲红怒·红怒）判定挂起，
// 改判 / 不发动都不卡住回合，判定弹窗连续显示不闪空窗。
// 全程真实 publish 浏览器 DOM 点击链。
process.env.PLAYWRIGHT_BROWSERS_PATH = process.env.PLAYWRIGHT_BROWSERS_PATH || "/data/workspace/.pw-browsers";
const path = require("path");
const { chromium } = require(require.resolve("playwright", { paths: [__dirname, "/data/workspace/repo"] }));
const HELP = require(path.join(__dirname, "..", "tests", "helpers", "preview-game.js"));
const sleep = ms => new Promise(r => setTimeout(r, ms));
let pass = 0, fail = 0;
const ck = (n, ok, d) => { if (ok) { pass++; console.log("OK " + n); } else { fail++; console.log("FAIL " + n + (d !== undefined ? " ← " + JSON.stringify(d).slice(0, 2600) : "")); } };
(async () => {
  const br = await chromium.launch({ headless: true, args: ["--no-sandbox"] });
  const p = await br.newPage({ viewport: { width: 1600, height: 1000 } });
  const errors = HELP.collectErrors(p);
  try {
    await HELP.startRegressionBattle(p);
    // ── A 神影手动画时序 ──
    const setup = await p.evaluate(async () => {
      const W = window, st = W.state;
      const enemies = (W.GameData.enemies.machine_factory || [])
        .filter(e => e.type === "normal").slice(0, 4);
      await W.BattleSetup().create(st, "machine_factory", () => {}, { test: true,
        allyIds: ["chelsea", "emil", "lokar"], enemies });
      const b = st.battle;
      b.animQueue = []; b.played = []; st.battleLog = []; b.locked = false;
      b.phase = 3; b.activeUid = b.allies.find(u => u.ref === "chelsea").uid;
      b.fateEyePrompt = null; b.chelseaPhantomHand = null; b.chelseaPhantomChoice = null;
      b.chelseaPhantomSlashUids = [];
      const mk = (n, x = {}) => ({ name: n, suit: "♠", type: "tactic",
        uid: "a7" + Math.random().toString(36).slice(2), ...x });
      b.allies.concat(b.enemies).forEach(u => { u.hp = u.maxHp = 5000; u.hand = []; u.intent = 9;
        if (u.pileStats) { u.pileStats.deck = []; u.pileStats.discard = []; }
        u.deck = u.pileStats?.deck || []; u.discard = u.pileStats?.discard || []; });
      const C = b.allies.find(u => u.ref === "chelsea");
      b.enemies.forEach((u, i) => { u.hand = [mk("敌牌" + i + "a"),
        mk("敌牌" + i + "b", { suit: "♥", type: "slash" })]; });
      C.pileStats.deck = [mk("摸牌1"), mk("摸牌2"), mk("摸牌3"), mk("摸牌4")];
      C.deck = C.pileStats.deck;
      const q = W.ChelseaDrawPhase.queue(st, C); W.render?.();
      return { q, enemies: b.enemies.map(e => ({ uid: e.uid, name: e.name })) };
    });
    ck("S1 摸牌阶段询问在位，4 名敌人可选", setup.q && setup.enemies.length === 4, setup);
    await p.locator('[data-chelsea-phantom-use]').click();
    await sleep(700);
    for (let i = 0; i < 2; i++) {
      await p.locator(`[data-target="${setup.enemies[i].uid}"]`).first().click();
      await sleep(250);
    }
    await p.locator('[data-chelsea-phantom-confirm]').click();
    await p.waitForFunction(() => window.state.battle?.handReveal?.mode === "chelseaPhantom",
      null, { timeout: 15000 });
    await p.evaluate(() => window.BattleEffects.whenIdle());
    const before = await p.evaluate(() => { const b = window.state.battle, p = b.chelseaPhantomHand;
      const C = b.allies.find(u => u.ref === "chelsea");
      return { stage: p?.stage, index: p?.index, picks: p?.picks, queue: p?.queue || [],
        reveal: b.handReveal?.targetUid || null,
        overlay: document.querySelectorAll(".hand-reveal-overlay").length,
        cards: document.querySelectorAll("[data-hand-reveal-pick]").length,
        CHand: C.hand.map(c => c.name), anim: (b.animQueue || []).map(e => e.type) }; });
    ck("S2 统一发动：第 1 名弹 2 张牌背展示，动画队列已空（基线）",
      before.stage === "pick" && before.index === 0 && before.picks === 0
      && before.queue.length === 2 && before.reveal === before.queue[0]
      && before.overlay === 1 && before.cards === 2 && before.anim.length === 0, before);
    // 页面内 30ms 采样器：完整记录点击后「动画播放 → 弹窗出现」的帧序列。
    await p.evaluate(() => {
      const W = window, b = W.state.battle;
      W.__718A = { frames: [] };
      // 入队探针：动画事件在 drain 播放时会被 shift 出队列，帧快照看不到正在播的那条，
      // 用 push 钩子记录本次点牌真正入队的事件类型（移牌 + 灵巧摸牌）。
      W.__718Apush = [];
      const q = b.animQueue, origPush = q.push;
      q.push = function (...events) {
        events.forEach(e => W.__718Apush.push(e?.type));
        return origPush.apply(this, events);
      };
      W.__718Atimer = setInterval(() => {
        const q = b.chelseaPhantomHand;
        W.__718A.frames.push({
          draining: !!W.BattleEffects?.draining,
          anim: (b.animQueue || []).map(e => e.type),
          overlay: document.querySelectorAll(".hand-reveal-overlay").length,
          flying: document.querySelectorAll(".flying-card,.draw-card-fly,.steal-card-fly").length,
          picks: q?.picks ?? null, index: q?.index ?? null,
          reveal: b.handReveal?.targetUid || null,
          token: !!b._chelseaPhantomAdvanceToken,
        });
        if (W.__718A.frames.length > 600) clearInterval(W.__718Atimer);
      }, 30);
    });
    await p.locator('[data-hand-reveal-pick="1"]').click();
    await p.waitForFunction(() => {
      const b = window.state.battle;
      return !!(b.handReveal?.mode === "chelseaPhantom" && b.chelseaPhantomHand?.picks === 1);
    }, null, { timeout: 20000 });
    await p.evaluate(() => window.BattleEffects.whenIdle());
    const A = await p.evaluate(() => {
      const W = window, b = W.state.battle, p = b.chelseaPhantomHand;
      clearInterval(W.__718Atimer);
      return { frames: W.__718A.frames, pushes: W.__718Apush, final: {
        picks: p?.picks, index: p?.index, reveal: b.handReveal?.targetUid || null,
        cards: document.querySelectorAll("[data-hand-reveal-pick]").length,
        anim: (b.animQueue || []).map(e => e.type), token: !!b._chelseaPhantomAdvanceToken,
        dex: (W.state.battleLog || []).map(String).filter(x => /的盗贼灵巧发动/.test(x)).length,
        logs: (W.state.battleLog || []).map(String).filter(x => /怪盗神影手获得|共获得/.test(x)),
      } };
    });
    const F = A.frames, animFrames = F.filter(f => f.draining || f.anim.length || f.flying),
      bothEvents = A.pushes.includes("stealCard")
        && (A.pushes.includes("drawBatch") || A.pushes.includes("drawGroup")),
      popupDuringAnim = animFrames.filter(f => f.overlay >= 1),
      firstPopup = F.find(f => f.overlay >= 1 && f.picks === 1),
      popupAt = firstPopup ? F.indexOf(firstPopup) : -1;
    ck("S3 移牌与盗贼灵巧摸牌两类动画事件都真实入队播放",
      animFrames.length >= 3 && bothEvents && F.some(f => f.flying >= 1),
      { animFrames: animFrames.length, bothEvents, flying: F.some(f => f.flying >= 1),
        types: [...new Set(F.flatMap(f => f.anim))],
        steal: F.filter(f => f.anim.includes("stealCard")).length,
        draw: F.filter(f => f.anim.includes("drawBatch") || f.anim.includes("drawGroup")).length });
    ck("S4 动画播放期间绝不显示下一名敌人的选牌弹窗（修复核心）",
      popupDuringAnim.length === 0 && F.some(f => f.token && f.overlay === 0 && f.picks === 1),
      { popupDuringAnim: popupDuringAnim.length, tokenFrames: F.filter(f => f.token).length });
    ck("S5 弹窗首次出现时动画队列已空、无飞牌元素、drain 已结束",
      !!firstPopup && popupAt > 0 && firstPopup.anim.length === 0
      && firstPopup.flying === 0 && !firstPopup.draining
      && firstPopup.index === 1 && firstPopup.reveal === before.queue[1]
      && !firstPopup.token, { popupAt, firstPopup });
    ck("S6 动画结束后才推进到第 2 名：2 张牌背可点、灵巧 1 次、无残留队列/令牌",
      A.final.picks === 1 && A.final.index === 1 && A.final.reveal === before.queue[1]
      && A.final.cards === 2 && A.final.anim.length === 0 && !A.final.token
      && A.final.dex === 1 && A.final.logs.some(x => /敌牌\db/.test(x)), A.final);
    await p.evaluate(() => window.BattleEffects.whenIdle());
    await p.locator('[data-hand-reveal-pick="1"]').click();
    await p.waitForFunction(() => !window.state.battle?.chelseaPhantomHand,
      null, { timeout: 20000 }).catch(() => {});
    await p.evaluate(() => window.BattleEffects.whenIdle());
    const A2 = await p.evaluate(() => { const W = window, b = W.state.battle;
      const C = b.allies.find(u => u.ref === "chelsea");
      return { phase: b.phase, locked: b.locked, hand: !!b.chelseaPhantomHand,
        token: !!b._chelseaPhantomAdvanceToken,
        dex: (W.state.battleLog || []).map(String).filter(x => /的盗贼灵巧发动/.test(x)).length,
        CHands: C.hand.map(c => c.name), enemyHands: b.enemies.map(e => e.hand.length),
        log: (W.state.battleLog || []).map(String).find(x => /共获得/.test(x)) || "" }; });
    ck("S7 第 2 名选完收口：解锁、phase 4、灵巧 2 次、共获得2张、每敌只掉1张",
      !A2.hand && !A2.locked && A2.phase === 4 && !A2.token
      && A2.dex === 2 && /共获得2张手牌/.test(A2.log)
      && A2.enemyHands[0] === 1 && A2.enemyHands[1] === 1
      && A2.enemyHands.slice(2).every(n => n === 2), A2);

    // ── B 717 敌方出牌阶段判定挂起（改判 / 不发动双路径）──
    const runEnemyCase = mode => p.evaluate(async m => {
        const W = window, st = W.state;
        const foes = (W.GameData.enemies.machine_factory || []);
        const mino = foes.find(e => e.id === "mecha_minotaur");
        const clone = foes.find(e => e.id === "elrana_clone");
        await W.BattleSetup().create(st, "machine_factory", () => {}, { test: true,
          allyIds: ["emil", "chelsea", "gerlot", "tachibana_chiyo"],
          enemies: [{ ...mino }, { ...clone }] });
        const b = st.battle;
        const all = () => b.allies.concat(b.enemies);
        const M = b.allies.find(u => u.ref === "emil");
        const minoU = b.enemies.find(u => u.ai === "minotaur" || u.id === "mecha_minotaur");
        const cloneU = b.enemies.find(u => u.ai === "elrana_clone" || u.id === "elrana_clone");
        let seq = 0;
        const mk = (name, suit, x = {}) => ({ name, suit, type: "tactic", power: 0,
          uid: "b7" + (seq++) + "_" + Math.random().toString(36).slice(2), ...x });
        b.animQueue = []; b.played = []; st.battleLog = []; b.locked = false;
        b.judgement = null; b.fateEyePrompt = null; b.phase = 4; b.turn = 141;
        b._fateEyePendingResumes = []; b._fateEyeReplacementUids = [];
        b.reactionQueue = null; b.comboPartnerUid = null; b.thinkingUid = null;
        ["_fateEyeForced", "_fateEyePass", "_fateEyePhaseResume", "_fateEyePrepareResume",
          "_fateEyeTurnResume", "_fateEyeAttackResumes", "_fateEyeCardFinalizes",
          "_startPhaseToken", "_chiyoJudgeCtx"].forEach(k => delete b[k]);
        all().forEach(u => {
          u.hp = u.maxHp = 5000; u.block = 0; u.hand = []; u.statuses = [];
          u.intent = 9; u.playedSlashThisTurn = false; u.skipPlayPhase = false;
          u.skills = u === M ? [{ name: "命运邪眼" }] : (u.skills || []);
          if (u.pileStats) { u.pileStats.deck = []; u.pileStats.discard = []; u.pileStats.consumed = []; }
          u.deck = u.pileStats?.deck || []; u.discard = u.pileStats?.discard || [];
        });
        b.allies.forEach(u => { u.soulChain = 2; if (!u.statuses.includes("锁魂")) u.statuses.push("锁魂"); });
        M.hand = [mk("改判黑牌", "♠", { type: "slash" })];
        minoU.pileStats.deck = [mk("原判定红", "♥")]; minoU.deck = minoU.pileStats.deck;
        minoU.pileStats.discard = []; minoU.discard = minoU.pileStats.discard;
        minoU.hand = [mk("杀", "♠", { type: "slash", scale: "attack" })];
        cloneU.hand = [mk("借刀杀人", "♦", { borrowSlash: true })];
        b.activeUid = cloneU.uid;
        b.comboPartnerUid = minoU.uid;
        W.render();
        W.__718B = { frames: [] };
        W.__718Btimer = setInterval(() => {
          W.__718B.frames.push({
            prompt: !!b.fateEyePrompt, locked: !!b.locked, turn: b.turn,
            enemyPlayResume: !!b._fateEyeEnemyPlayResume,
            popupText: document.querySelector(".judgement-popup")?.textContent?.slice(0, 120) || "",
          });
          if (W.__718B.frames.length > 600) clearInterval(W.__718Btimer);
        }, 30);
        const frames = W.__718B.frames;
        const snap = () => ({ prompt: !!b.fateEyePrompt, locked: !!b.locked, turn: b.turn,
          enemyPlayResume: !!b._fateEyeEnemyPlayResume,
          popupText: document.querySelector(".judgement-popup")?.textContent?.slice(0, 120) || "" });
        W.BattleSystem.advanceToInput(st, () => W.render?.());
        const waitFor = async cond => {
          for (let i = 0; i < 400 && !cond(); i++) await new Promise(r => setTimeout(r, 30));
        };
        await waitFor(() => !!b.fateEyePrompt);
        const hang = snap();
        // 真实 DOM 点击：改判走手牌区已有手牌，不发动走提示条按钮（700 口径）。
        if (m === "改判") document.querySelector('.active-hand [data-card-index="0"]')?.click();
        else document.querySelector("[data-fate-eye-skip]")?.click();
        await waitFor(() => b.turn > 141 && !b.locked);
        await W.BattleEffects.whenIdle();
        clearInterval(W.__718Btimer);
        const popupSeq = frames.map(f => f.popupText);
        return { mode: m, hang, frames, seq: popupSeq,
          final: { prompt: !!b.fateEyePrompt, locked: !!b.locked, turn: b.turn,
            enemyPlayResume: !!b._fateEyeEnemyPlayResume,
            hp: b.allies.concat(b.enemies).map(u => u.hp),
            logs: (st.battleLog || []).map(String).slice(0, 10) },
          // 空窗后又出现弹窗 = 「闪一下」；只在最终收口后允许为空。
          gap: (() => {
            const first = popupSeq.findIndex(x => x !== "");
            const last = popupSeq.length - 1 - [...popupSeq].reverse().findIndex(x => x !== "");
            return first >= 0 && popupSeq.slice(first, last + 1).some(x => x === "");
          })(),
        };
      }, mode);
    const B1 = await runEnemyCase("改判");
    ck("S8 717 改判：敌方出牌阶段判定挂起时预置续跑闭包、弹窗亮出技能与原判定牌",
      B1.hang.prompt && B1.hang.locked && B1.hang.enemyPlayResume
      && /技能【铁甲红怒·红怒】判定/.test(B1.hang.popupText)
      && /待命运邪眼确认/.test(B1.hang.popupText) && /♥原判定红/.test(B1.hang.popupText),
      B1.hang);
    ck("S9 717 改判：回合推进、解锁、无续跑残留，判定弹窗换成♠改判黑牌且不闪空窗",
      B1.final.turn === 142 && !B1.final.locked && !B1.final.prompt
      && !B1.final.enemyPlayResume && !B1.gap
      && B1.seq.some(s => /判定失败/.test(s) && /♠改判黑牌/.test(s))
      && B1.final.hp.some(h => h < 5000),
      { final: B1.final, gap: B1.gap, seq: B1.seq.filter((s, i, a) => s !== a[i - 1]).slice(0, 8) });
    const B2 = await runEnemyCase("不发动");
    ck("S10 717 不发动：挂起态同源、弹窗同样亮出技能与原判定牌",
      B2.hang.prompt && B2.hang.locked && B2.hang.enemyPlayResume
      && /待命运邪眼确认/.test(B2.hang.popupText) && /♥原判定红/.test(B2.hang.popupText),
      B2.hang);
    ck("S11 717 不发动：回合推进、解锁、原判定牌生效、判定弹窗不闪空窗",
      B2.final.turn === 142 && !B2.final.locked && !B2.final.prompt
      && !B2.final.enemyPlayResume && !B2.gap
      && B2.seq.some(s => /判定成功/.test(s) && /♥原判定红/.test(s))
      && B2.final.hp.some(h => h < 5000)
      && B2.final.logs.some(x => /不发动命运邪眼/.test(x)),
      { final: B2.final, gap: B2.gap, seq: B2.seq.filter((s, i, a) => s !== a[i - 1]).slice(0, 8) });
    const bad = HELP.relevantErrors(errors).filter(e => !/favicon|404|ERR_FILE_NOT_FOUND/.test(e));
    ck("S12 全程零 JS 错误", bad.length === 0, bad);
  } catch (e) { console.log("FATAL " + String(e.stack || e).slice(0, 3000)); fail++; }
  finally { await br.close(); }
  console.log("\n718 神影手动画时序 / 717 敌方出牌阶段挂起转正实机  " + pass + " 通过 / " + fail + " 失败");
  if (fail) process.exit(1);
})();
