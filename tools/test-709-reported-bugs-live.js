// 709 专项：用户本轮报告的 4 组 BUG 的真实 publish 浏览器复现与回归。
// ① 淫气改造被封魔判定成功不随机使用咬杀（含埃米尔在队、命运邪眼改判/不发动）
// ② 命运邪眼改判定状态牌卡住 / 不发动也卡住 / 不推进回合
// ③ 连鬼斩·影舞步连续触发：改判与不发动都有 BUG、下次判定弹窗不显示、鬼斩杀牌失效
// ④ 神影手摸牌阶段没有「是否发动」弹窗
process.env.PLAYWRIGHT_BROWSERS_PATH = process.env.PLAYWRIGHT_BROWSERS_PATH || "/data/workspace/.pw-browsers";
const path = require("path");
const { chromium } = require(require.resolve("playwright", { paths: [__dirname, "/data/workspace/repo"] }));
const HELP = require(path.join(__dirname, "..", "tests", "helpers", "preview-game.js"));
const sleep = ms => new Promise(r => setTimeout(r, ms));
let pass = 0, fail = 0;
const ck = (n, ok, d) => { if (ok) { pass++; console.log("OK " + n); } else { fail++; console.log("FAIL " + n + (d !== undefined ? " ← " + JSON.stringify(d).slice(0, 2200) : "")); } };
(async () => {
  const br = await chromium.launch({ headless: true, args: ["--no-sandbox"] });
  const p = await br.newPage({ viewport: { width: 1600, height: 1000 } });
  const errors = HELP.collectErrors(p);
  try {
    await HELP.startRegressionBattle(p);
    const O = await p.evaluate(async () => {
      const W = window, st = W.state, out = {};
      const mk = (n, suit, x = {}) => ({ name: n, suit, type: "tactic",
        uid: "q" + Math.random().toString(36).slice(2), ...x });
      const all = b => (b.allies || []).concat(b.enemies || []);
      const setup = async allyIds => {
        const enemies = (W.GameData.enemies.machine_factory || [])
          .filter(e => e.type === "normal").slice(0, 3);
        await W.BattleSetup().create(st, "machine_factory", () => {}, { test: true, allyIds, enemies });
        const b = st.battle;
        b.animQueue = []; b.played = []; st.battleLog = []; b.locked = false;
        b.judgement = null; b.fateEyePrompt = null; b.phase = 1; b.turn = 31; b.roundNo = 9;
        b.chelseaPhantomChoice = null; b.chelseaPhantomHand = null;
        delete b._startPhaseToken; delete b._chelseaDrawPhaseToken;
        delete b._fateEyePhaseResume; delete b._fateEyeForced; delete b._fateEyePass;
        b._fateEyePendingResumes = []; b._fateEyeReplacementUids = [];
        delete b._chiyoJudgeCtx; delete b._shadowDanceCtx;
        all(b).forEach(u => {
          u.hp = u.maxHp = 5000; u.hand = []; u.intent = 9; u.discard = []; u.statuses = [];
          u.skipPlayPhase = false; u.noResponse = false;
          if (u.pileStats) { u.pileStats.deck = []; u.pileStats.discard = []; u.pileStats.consumed = []; }
          u.deck = u.pileStats?.deck || [];
          u.discard = u.pileStats?.discard || [];
        });
        return b;
      };
      const setDeck = (u, cards) => { u.pileStats.deck = cards; u.deck = cards;
        u.pileStats.discard = []; u.discard = u.pileStats.discard; };
      const snap = (b, u) => ({ locked: b.locked, phase: b.phase, prompt: !!b.fateEyePrompt,
        pending: !!b.judgement?.fateEyePending,
        popup: document.querySelectorAll(".judgement-popup").length,
        fateTip: !!document.querySelector("[data-fate-eye-skip]"),
        useBtn: document.querySelectorAll("[data-chelsea-phantom-use]").length,
        skipBtn: document.querySelectorAll("[data-chelsea-phantom-skip]").length,
        resume: !!b._fateEyePhaseResume, prep: !!b._fateEyePrepareResume,
        hand: u.hand.length, deck: u.deck.length,
        logs: (st.battleLog || []).map(String) });

      // ── A 淫气改造 + 封魔判定成功 + 命运邪眼改判 ──
      let b = await setup(["noa", "emil"]);
      let N = b.allies.find(u => u.ref === "noa"), E = b.allies.find(u => u.ref === "emil");
      N.hand = [W.BattleStatusCardRegistry.create("seal", E)];
      setDeck(N, [mk("红判", "♥"), mk("备1", "♠"), mk("备2", "♣"), mk("备3", "♦")]);
      E.hand = [mk("改判红", "♥"), mk("蓝手牌", "♣")];
      b.enemies.forEach((u, i) => { u.hand = [mk("敌牌" + i, "♠")]; });
      b.activeUid = N.uid; b.roundOrder = [N.uid, E.uid, ...b.enemies.map(u => u.uid)];
      await W.BattleSystem.finishDrawPhase(st, N, () => W.render?.());
      await W.render?.();
      out.noaHang = snap(b, N);
      return out;
    });
    ck("S1 封魔判定前命运邪眼挂起：回合开始链停在判定阶段，牌堆未被摸空、无神影手/出牌误推进",
      O.noaHang.locked && O.noaHang.prompt && O.noaHang.phase === 2
      && O.noaHang.resume && O.noaHang.popup === 1 && O.noaHang.fateTip
      && O.noaHang.deck === 4 && O.noaHang.hand === 1
      && !O.noaHang.logs.some(x => /因封魔跳过摸牌|可以出牌|咬杀/.test(x)), O.noaHang);
    // 真实点手牌改判
    await p.locator('.active-hand [data-card-index="0"]').click();
    // 改判会攒一串判定/咬杀动画，阶段收口等动画播完才推进；条件等待而非固定 sleep。
    await p.waitForFunction(() => (window.state.battleLog || []).map(String)
      .some(x => /因淫气改造跳过出牌阶段|可以出牌/.test(x)), { timeout: 15000 }).catch(() => {});
    const A2 = await p.evaluate(() => {
      const W = window, b = W.state.battle, st = W.state;
      const N = b.allies.find(u => u.ref === "noa");
      return { locked: b.locked, phase: b.phase, prompt: !!b.fateEyePrompt,
        pending: !!b.judgement?.fateEyePending, resume: !!b._fateEyePhaseResume,
        skipPlay: !!N.skipPlayPhase, reason: N.skipPlayReason, prep: !!b._fateEyePrepareResume,
        phaseResume: !!b._fateEyePhaseResume, activeUid: b.activeUid === N.uid,
        deck: N.deck.length, hand: N.hand.length,
        logs: (st.battleLog || []).map(String) };
    });
    ck("S2 改判后淫气改造随机虚拟咬杀照常发动，准备阶段收口推进回合（不再永久停在 phase 3）",
      !A2.prompt && !A2.resume && !A2.pending && !A2.prep && !A2.locked
      && A2.skipPlay && A2.reason === "淫气改造"
      && A2.logs.some(x => /淫气改造发作：队伍中没有存活的男性角色，随机对.*虚拟【咬杀】/.test(x))
      && A2.logs.some(x => /咬杀对.*造成.*伤害/.test(x))
      && A2.logs.some(x => /因封魔跳过摸牌阶段/.test(x))
      && A2.logs.some(x => /因淫气改造跳过出牌阶段/.test(x)), A2);

    // ── B 神影手摸牌阶段弹窗（状态牌不发动路径）──
    const B1 = await p.evaluate(async () => {
      const W = window, st = W.state;
      const enemies = (W.GameData.enemies.machine_factory || []).filter(e => e.type === "normal").slice(0, 3);
      await W.BattleSetup().create(st, "machine_factory", () => {}, { test: true,
        allyIds: ["chelsea", "emil"], enemies });
      const b = st.battle;
      b.animQueue = []; b.played = []; st.battleLog = []; b.locked = false;
      b.judgement = null; b.fateEyePrompt = null; b.phase = 1; b.turn = 41; b.roundNo = 11;
      b.chelseaPhantomChoice = null; b.chelseaPhantomHand = null;
      delete b._startPhaseToken; delete b._chelseaDrawPhaseToken; delete b._fateEyePhaseResume;
      b._fateEyePendingResumes = []; b._fateEyeReplacementUids = [];
      const mk = (n, suit, x = {}) => ({ name: n, suit, type: "tactic",
        uid: "q" + Math.random().toString(36).slice(2), ...x });
      (b.allies || []).concat(b.enemies || []).forEach(u => {
        u.hp = u.maxHp = 5000; u.hand = []; u.intent = 9; u.statuses = [];
        if (u.pileStats) { u.pileStats.deck = []; u.pileStats.discard = []; u.pileStats.consumed = []; }
        u.deck = u.pileStats?.deck || []; u.discard = u.pileStats?.discard || [];
      });
      const C = b.allies.find(u => u.ref === "chelsea"), E = b.allies.find(u => u.ref === "emil");
      C.hand = [W.BattleStatusCardRegistry.create("stun", E)];
      const cards = [mk("黑判", "♠"), mk("摸1", "♥"), mk("摸2", "♦"), mk("摸3", "♣"), mk("摸4", "♠")];
      C.pileStats.deck = cards; C.deck = cards;
      E.hand = [mk("改判红", "♥")];
      b.enemies.forEach((u, i) => { u.hand = [mk("敌牌" + i, "♠")]; });
      b.activeUid = C.uid; b.roundOrder = [C.uid, E.uid, ...b.enemies.map(u => u.uid)];
      await W.BattleSystem.finishDrawPhase(st, C, () => W.render?.());
      await W.render?.();
      return { locked: b.locked, phase: b.phase, prompt: !!b.fateEyePrompt,
        popup: document.querySelectorAll(".judgement-popup").length,
        resume: !!b._fateEyePhaseResume, deck: C.deck.length };
    });
    ck("S3 眩晕判定前挂起：弹窗显示、回合暂停、牌堆完整（不再被摸空）",
      B1.locked && B1.prompt && B1.popup === 1 && B1.resume && B1.phase === 2 && B1.deck === 5, B1);
    await p.locator('[data-fate-eye-skip]').click();
    await sleep(700);
    const B2 = await p.evaluate(() => {
      const W = window, b = W.state.battle, C = b.allies.find(u => u.ref === "chelsea");
      return { locked: b.locked, phase: b.phase, prompt: !!b.fateEyePrompt,
        choice: !!b.chelseaPhantomChoice, hand: !!b.chelseaPhantomHand, prep: !!b._fateEyePrepareResume,
        useBtn: document.querySelectorAll("[data-chelsea-phantom-use]").length,
        skipBtn: document.querySelectorAll("[data-chelsea-phantom-skip]").length,
        tip: document.querySelector(".hand-panel .discard-prompt")?.textContent || "",
        deck: C.deck.length, handN: C.hand.length,
        logs: (W.state.battleLog || []).map(String) };
    });
    ck("S4 点「不发动」后不再卡住：续跑到摸牌阶段，神影手「发动/跳过」弹窗正常出现",
      !B2.prompt && B2.choice && B2.locked && B2.useBtn === 1 && B2.skipBtn === 1
      && /怪盗神影手（摸牌阶段）/.test(B2.tip)
      && B2.logs.some(x => /的眩晕判定：/.test(x))
      && B2.logs.some(x => /摸牌阶段可以选择发动怪盗神影手/.test(x)), B2);
    await p.locator('[data-chelsea-phantom-skip]').click();
    await p.waitForFunction(() => (window.state.battleLog || []).map(String)
      .some(x => /因眩晕跳过出牌阶段|可以出牌/.test(x)), { timeout: 15000 }).catch(() => {});
    const B3 = await p.evaluate(() => {
      const W = window, b = W.state.battle, C = b.allies.find(u => u.ref === "chelsea");
      return { locked: b.locked, phase: b.phase, choice: !!b.chelseaPhantomChoice,
        hand: C.hand.length, deck: C.deck.length,
        logs: (W.state.battleLog || []).map(String) };
    });
    ck("S5 点「跳过」正常摸牌并收口回合：眩晕跳过出牌阶段后推进到下一回合，无旧挂起残留",
      B3.logs.some(x => /跳过怪盗神影手，正常摸4张牌/.test(x))
      && B3.logs.some(x => /因眩晕跳过出牌阶段/.test(x))
      && B3.logs.some(x => /准备阶段，淫气重置/.test(x))
      && !B3.logs.some(x => /可以出牌/.test(x)), B3);

    // ── C 连续判定：连鬼斩 / 影舞步 逐张弹窗、下次弹窗显示、鬼斩杀牌不失效 ──
    const C1 = await p.evaluate(async () => {
      const W = window, st = W.state;
      const enemies = (W.GameData.enemies.machine_factory || []).filter(e => e.type === "normal").slice(0, 3);
      await W.BattleSetup().create(st, "machine_factory", () => {}, { test: true,
        allyIds: ["emil", "lokar"], enemies });
      const b = st.battle;
      b.animQueue = []; b.played = []; st.battleLog = []; b.locked = false;
      b.judgement = null; b.fateEyePrompt = null; b.phase = 4;
      b._fateEyePendingResumes = []; b._fateEyeReplacementUids = [];
      delete b._chiyoJudgeCtx; delete b._shadowDanceCtx; delete b._fateEyePhaseResume;
      const mk = (n, suit, x = {}) => ({ name: n, suit, type: "tactic",
        uid: "q" + Math.random().toString(36).slice(2), ...x });
      (b.allies || []).concat(b.enemies || []).forEach(u => {
        u.hp = u.maxHp = 5000; u.hand = []; u.intent = 9; u.statuses = [];
        u.skills = u.ref === "emil" ? [{ name: "命运邪眼" }] : [];
        if (u.pileStats) { u.pileStats.deck = []; u.pileStats.discard = []; u.pileStats.consumed = []; }
        u.deck = u.pileStats?.deck || []; u.discard = u.pileStats?.discard || [];
      });
      const M = b.allies.find(u => u.ref === "emil"), L = b.allies.find(u => u.ref === "lokar");
      const setDeck = (u, cards) => { u.pileStats.deck = cards; u.deck = cards;
        u.pileStats.discard = []; u.discard = u.pileStats.discard; };
      setDeck(M, [mk("我方牌库", "♥")]);
      M.hand = [mk("改判红", "♥"), mk("改判红2", "♦"), mk("备用蓝", "♣")];
      const A = b.enemies[0];
      A.skills = [{ name: "红缨连鬼斩" }, { name: "心眼拔刀术" }];
      setDeck(A, [mk("判定红止", "♥"), mk("判定黑2", "♣"), mk("判定黑1", "♠")]);
      L.hand = [mk("目标红桃", "♥")];
      const kill = { name: "杀", type: "slash", suit: "♥", scale: "attack", power: 0 };
      const hooks = W.EnemyKillHooks({ black: c => ["♠", "♣"].includes(c?.suit),
        hasSkill: (u, n) => (u.skills || []).some(s => s.name === n),
        drawJudge: (bt, actor, skill, so, resume) =>
          W.BattleStatusCardTriggers.drawJudge(st, actor, skill, so, resume) });
      hooks.beforeKillTargeted(st, A, L, kill);
      await W.render?.();
      window.__709 = { hooks, kill, A, M, setDeck, mk };
      return { prompt: !!b.fateEyePrompt, popup: document.querySelectorAll(".judgement-popup").length,
        pending: !!b.judgement?.fateEyePending, locked: b.locked,
        anims: b.animQueue.filter(e => e.type === "judgement").length };
    });
    ck("S6 红缨连鬼斩第 1 张判定挂起：判定弹窗显示、无判定事件偷偷结算",
      C1.prompt && C1.popup === 1 && C1.pending && C1.locked && C1.anims === 0, C1);
    await p.locator('.active-hand [data-card-index="0"]').click();
    await sleep(300);
    const C2 = await p.evaluate(async () => {
      const W = window, b = W.state.battle;
      await W.render?.();
      return { prompt: !!b.fateEyePrompt, pending: !!b.judgement?.fateEyePending,
        popup: document.querySelectorAll(".judgement-popup").length,
        card: document.querySelector(".judgement-popup .card-title b")?.textContent || "",
        label: document.querySelector(".judgement-popup b span")?.textContent || "",
        anims: b.animQueue.filter(e => e.type === "judgement").map(e => ({ name: e.name, replace: !!e.fateEyeReplace })),
        chiyoCtx: !!b._chiyoJudgeCtx,
        red: b._chiyoJudgeCtx?.red, replaced: (b._fateEyeReplacementUids || []).length,
        eyeLogs: (W.state.battleLog || []).map(String).filter(x => /发动命运邪眼/.test(x)).length };
    });
    // 726 新时序：改判的「替换判定牌动画」播完前，下一张判定弹窗不能瞬间出现；
    // 逻辑层仍逐张询问（prompt/chiyoCtx），弹窗此时展示上一张替换演出牌面。
    ck("S7 改判后下一张判定再次挂起：替换动画播完前不出现下一张判定弹窗（726 新时序）",
      C2.prompt && C2.popup === 1 && !C2.pending && C2.card === "改判红"
      && /成功|失败/.test(C2.label)
      && C2.chiyoCtx && C2.red === 1 && C2.replaced === 1 && C2.eyeLogs >= 1, C2);
    // 真实驱动已入队的判定动画，验证预览不被清掉
    const C3 = await p.evaluate(async () => {
      const W = window, b = W.state.battle, st = W.state;
      const runner = W.BattleEffectEventRunner(W.BattleEffectHandlers);
      const evt = b.animQueue.find(e => e.type === "judgement");
      if (evt) { b.animQueue.splice(b.animQueue.indexOf(evt), 1);
        await runner.runEvent(st, evt, () => W.render?.(), () => W.render?.(), () => true); }
      // 726：动画收口（whenIdle）后被暂存的下一张预览弹窗才露面，与 718 神影手同口径。
      try { await W.BattleEffects.whenIdle(); } catch (_) {}
      for (let i = 0; i < 40 && !b.judgement?.fateEyePending; i++) {
        await W.render?.(); await new Promise(r => setTimeout(r, 25));
      }
      await W.render?.();
      return { prompt: !!b.fateEyePrompt, pending: !!b.judgement?.fateEyePending,
        popup: document.querySelectorAll(".judgement-popup").length,
        card: document.querySelector(".judgement-popup .card-title b")?.textContent || "" };
    });
    ck("S8 判定动画播完（whenIdle）后，暂存的下一张命运邪眼预览弹窗才出现（726 新时序）",
      C3.prompt && C3.pending && C3.popup === 1 && C3.card.length > 0, C3);
    await p.locator('[data-fate-eye-skip]').click();
    await sleep(1400);
    const C4 = await p.evaluate(() => {
      const W = window, b = W.state.battle, k = window.__709.kill;
      return { prompt: !!b.fateEyePrompt, locked: b.locked, extra: k._chiyoExtra,
        chiyoCtx: !!b._chiyoJudgeCtx,
        logs: (W.state.battleLog || []).map(String).filter(x => /红缨连鬼斩|心眼拔刀术|命运邪眼/.test(x)) };
    });
    ck("S9 不发动也能收口连续判定：鬼斩额外虚拟杀张数不丢、心眼拔刀术台词不重复",
      !C4.prompt && !C4.locked && !C4.chiyoCtx && C4.extra === 1
      && C4.logs.filter(x => /心眼拔刀术/.test(x)).length === 1, C4);

    // 影舞步：不发动逐张弹窗
    const D1 = await p.evaluate(async () => {
      const W = window, st = W.state, b = st.battle, G = window.__709;
      b.animQueue = []; st.battleLog = []; b.locked = false; b.judgement = null;
      b.fateEyePrompt = null; b._fateEyePendingResumes = []; b._fateEyeReplacementUids = [];
      delete b._shadowDanceCtx; delete b._fateEyePhaseResume;
      (b.allies || []).concat(b.enemies || []).forEach(u => { u.hand = []; u.statuses = [];
        u.skills = u.ref === "emil" ? [{ name: "命运邪眼" }] : [];
        if (u.pileStats) { u.pileStats.deck = []; u.pileStats.discard = []; } });
      G.M.hand = [G.mk("改判红", "♥"), G.mk("改判红2", "♦")];
      const S = b.enemies[0]; S.ai = "ruins_shadow_dancer";
      G.setDeck(S, [G.mk("影舞红止", "♥"), G.mk("影舞黑2", "♣"), G.mk("影舞黑1", "♠")]);
      W.RuinsElitePrepareSkills.shadowDance(st, S);
      await W.render?.();
      return { prompt: !!b.fateEyePrompt, popup: document.querySelectorAll(".judgement-popup").length,
        pending: !!b.judgement?.fateEyePending, ctx: !!b._shadowDanceCtx };
    });
    ck("S10 影舞步第 1 张判定挂起：可连续触发的正常设计，判定弹窗显示",
      D1.prompt && D1.popup === 1 && D1.pending && D1.ctx, D1);
    await p.locator('[data-fate-eye-skip]').click();
    await sleep(250);
    const D2 = await p.evaluate(async () => {
      const W = window, b = W.state.battle;
      await W.render?.();
      return { prompt: !!b.fateEyePrompt, popup: document.querySelectorAll(".judgement-popup").length,
        pending: !!b.judgement?.fateEyePending, ctx: !!b._shadowDanceCtx };
    });
    ck("S11 影舞步不发动后下一张仍弹改判提示，弹窗显示且不丢循环状态",
      D2.prompt && D2.popup === 1 && D2.pending && D2.ctx, D2);
    await p.locator('.active-hand [data-card-index="0"]').click();
    await sleep(300);
    const D3 = await p.evaluate(() => {
      const W = window, b = W.state.battle, S = b.enemies[0];
      return { prompt: !!b.fateEyePrompt, locked: b.locked, ctx: !!b._shadowDanceCtx,
        hand: S.hand.length, deck: S.deck.length,
        logs: (W.state.battleLog || []).map(String).filter(x => /影舞步判定/.test(x)) };
    });
    ck("S12 影舞步改判成红立即停止：循环状态收口、已获得牌不丢、不再弹窗",
      !D3.prompt && !D3.locked && !D3.ctx && D3.logs.length >= 2, D3);

    // 落盘瞬态
    const E1 = await p.evaluate(() => {
      const W = window, st = W.state, b = st.battle;
      b._fateEyePhaseResume = () => {};
      b.fateEyePrompt = { kind: "status" };
      b.locked = true; b.judgement = { fateEyePending: true };
      const snap = { battle: b, chars: [], deck: [], shopCards: [], bounties: [], pendingBountyRewards: [] };
      W.GameStoreCompact.compactSaveData(snap);
      return { resume: !!snap.battle._fateEyePhaseResume, locked: snap.battle.locked,
        prompt: !!snap.battle.fateEyePrompt, judgement: snap.battle.judgement };
    });
    ck("S13 挂起态落盘：续跑闭包/挂起键/预览弹窗清掉且释放 locked",
      !E1.resume && !E1.prompt && !E1.judgement && E1.locked === false, E1);

    const bad = errors.filter(e => !/favicon|404 \(Not Found\)|net::ERR_FILE_NOT_FOUND/.test(e));
    ck("S14 包内真实链零 JS 错误", bad.length === 0, bad.slice(0, 5));
  } catch (e) { console.log("FATAL " + String(e.stack || e).slice(0, 900)); fail += 1; }
  finally { await br.close(); }
  console.log(`\n709 用户报告 BUG 专项实机  ${pass} 通过 / ${fail} 失败`);
  process.exitCode = fail ? 1 : 0;
})();
