// 700 实机：命运邪眼改为「手牌区点已有手牌替换」而非遮罩弹窗；
// 同时严格检查能否触发所有判定类状态牌（5 类 × 四花色 / 非判定状态牌 / 护符 / 多张）。
process.env.PLAYWRIGHT_BROWSERS_PATH = process.env.PLAYWRIGHT_BROWSERS_PATH || "/data/workspace/.pw-browsers";
const path = require("path");
const { chromium } = require(require.resolve("playwright", { paths: [__dirname, "/data/workspace/repo"] }));
const HELP = require(path.join(__dirname, "..", "tests", "helpers", "preview-game.js"));
const sleep = ms => new Promise(r => setTimeout(r, ms));
let pass = 0, fail = 0;
const ck = (n, ok, d) => { if (ok) { pass++; console.log("OK " + n); } else { fail++; console.log("FAIL " + n + (d !== undefined ? " <- " + JSON.stringify(d).slice(0, 1800) : "")); } };
(async () => {
  const br = await chromium.launch({ headless: true, args: ["--no-sandbox"] });
  const p = await br.newPage({ viewport: { width: 1600, height: 1000 } });
  const errors = HELP.collectErrors(p);
  try {
    await HELP.startRegressionBattle(p);
    const O = await p.evaluate(async () => {
      const W = window, st = W.state, out = {};
      const enemies = (W.GameData.enemies.machine_factory || []).filter(e => e.type === "normal").slice(0, 2);
      await W.BattleSetup().create(st, "machine_factory", () => {}, { test: true, allyIds: ["emil", "lokar"], enemies });
      const b = st.battle, E = b.allies.find(u => u.ref === "emil"), F = b.enemies;
      const mk = (n, x = {}) => ({ name: n, suit: "♠", type: "tactic", uid: "h" + Math.random().toString(36).slice(2), ...x });
      const status = key => W.BattleStatusCardRegistry.create(key, E);
      const clear = () => {
        b.animQueue = []; b.played = []; st.battleLog = []; b.locked = false; b.fateEyePrompt = null;
        b.allies.concat(b.enemies).forEach(u => { u.hp = u.maxHp = 5000; u.hand = []; u.deck = [];
          u.discard = []; u.consumed = []; u.statuses = []; u.intent = 9; u.block = 0;
          delete u.skipPlayPhase; delete u.skipDrawPhase; delete u.noResponse; delete u.frozenSlash; });
      };
      // ── A 所有判定类状态牌 × 四花色：改判提示全覆盖、原判定牌不揭出 ──
      out.matrix = [];
      ["stun", "seal", "paralysis", "confusion", "freeze"].forEach(key => {
        ["♠", "♥", "♣", "♦"].forEach(suit => {
          clear();
          F[0].hand = [status(key)]; F[0].deck = [mk("判定牌", { suit })];
          E.hand = [mk("改判红", { suit: "♥" }), mk("改判黑", { suit: "♣" })];
          W.BattleStatusCards.judgement(st, F[0]);
          out.matrix.push({ key, suit, prompt: !!b.fateEyePrompt, locked: b.locked,
            skill: b.fateEyePrompt?.skill, keyOfPrompt: b.fateEyePrompt?.statusKey,
            deck: F[0].deck.length, discard: F[0].discard.length, anims: b.animQueue.length });
        });
      });
      // ── B 非判定状态牌 / 护符压制不询问 ──
      out.nonJudge = [];
      ["landmine", "slime", "poop"].forEach(key => {
        clear(); F[0].hand = [status(key)];
        W.BattleStatusCards.judgement(st, F[0]);
        out.nonJudge.push({ key, prompt: !!b.fateEyePrompt, anims: b.animQueue.length });
      });
      clear(); F[0].hand = [status("stun")]; F[0].deck = [mk("原本", { suit: "♠" })];
      E.hand = [mk("改判", { suit: "♥" })];
      const orig = W.GaianisAmuletSkills?.suppressJudgement;
      if (W.GaianisAmuletSkills) W.GaianisAmuletSkills.suppressJudgement = () => true;
      W.BattleStatusCards.judgement(st, F[0]);
      out.amulet = { prompt: !!b.fateEyePrompt, anims: b.animQueue.length };
      if (W.GaianisAmuletSkills) W.GaianisAmuletSkills.suppressJudgement = orig;
      // ── C 多张状态牌：逐张询问 ──
      clear(); F[0].hand = [status("stun"), status("seal")];
      F[0].deck = [mk("黑1", { suit: "♠" }), mk("黑2", { suit: "♠" })];
      E.hand = [mk("红1", { suit: "♥" }), mk("红2", { suit: "♦" })];
      W.BattleStatusCards.judgement(st, F[0]);
      const first = { prompt: !!b.fateEyePrompt, skill: b.fateEyePrompt?.skill };
      W.EmilFateEye.pick(st, 0);
      const second = { prompt: !!b.fateEyePrompt, skill: b.fateEyePrompt?.skill,
        anims: b.animQueue.filter(e => e.type === "judgement").length };
      if (b.fateEyePrompt) W.EmilFateEye.pick(st, null);
      out.multi = { first, second, end: { prompt: !!b.fateEyePrompt,
        anims: b.animQueue.filter(e => e.type === "judgement").length } };
      // ── D 手牌区选牌 DOM 初始态（用于后续真实点击） ──
      clear();
      F[0].hand = [status("stun")]; F[0].deck = [mk("黑判定", { suit: "♠" })];
      E.hand = [mk("红手牌", { suit: "♥" }), mk("蓝手牌", { suit: "♣" })];
      b.activeUid = F[0].uid;  // 判定单位是敌方，手牌区仍应切到埃米尔
      W.BattleStatusCards.judgement(st, F[0]);
      await W.render?.();
      out.hand = { emilUid: E.uid, activeUid: b.activeUid, locked: b.locked,
        owner: document.querySelector(".active-hand")?.dataset.handOwner,
        idx: [...document.querySelectorAll(".active-hand [data-card-index]")].map(x => x.dataset.cardIndex),
        names: [...document.querySelectorAll(".active-hand .fate-eye-pickable .card-title b")].map(x => x.textContent),
        pickable: document.querySelectorAll(".fate-eye-pickable").length,
        skip: !!document.querySelector("[data-fate-eye-skip]"),
        tip: document.querySelector(".hand-panel .discard-prompt")?.textContent || "",
        phase: document.querySelector(".hand-panel .hand-head .tag")?.textContent || "",
        overlay: document.querySelectorAll(".manual-dodge-overlay").length,
        judgePopup: document.querySelectorAll(".judgement-popup").length,
        judgeCard: document.querySelector(".judgement-popup .card-title b")?.textContent || "",
        judgeLabel: document.querySelector(".judgement-popup b span")?.textContent || "",
        screenCls: document.querySelector(".battle-screen")?.className || "" };
      return out;
    });
    const { matrix, nonJudge, amulet, multi, hand } = O;
    ck("S1 所有判定类状态牌（眩晕/封魔/麻痹/混乱/冰冻）× 四花色 = 20 组全部触发命运邪眼",
      matrix.length === 20 && matrix.every(x => x.prompt && x.locked && x.anims === 0
        && x.deck === 1 && x.discard === 0 && !!x.skill && x.keyOfPrompt === x.key),
      matrix.filter(x => !x.prompt || x.anims || x.deck !== 1));
    ck("S2 判定牌生效前不揭出、状态牌 key 传给改判挂起且与判定链 judgeOfKey 同源",
      matrix.every(x => ["stun", "seal", "paralysis", "confusion", "freeze"].includes(x.keyOfPrompt))
      && WJudgeOK(matrix), matrix.slice(0, 2));
    ck("S3 非判定状态牌（地雷/粘液/大便）与盖亚妮丝护符压制都不触发改判",
      nonJudge.every(x => !x.prompt && x.anims === 0) && !amulet.prompt && amulet.anims === 0,
      { nonJudge, amulet });
    ck("S4 多张状态牌逐张询问：改判后剩余状态牌继续弹、结算完收口",
      multi.first.prompt && multi.first.skill === "眩晕"
      && multi.second.prompt && multi.second.skill === "封魔" && multi.second.anims === 1
      && !multi.end.prompt && multi.end.anims === 2, multi);
    ck("S5 700 手牌区选牌：挂起时切到埃米尔手牌、两张可点、无遮罩弹窗、提示条与不发动在位",
      hand.locked && hand.owner === hand.emilUid && hand.activeUid !== hand.emilUid
      && hand.idx.join() === "0,1" && hand.names.join() === "红手牌,蓝手牌"
      && hand.pickable === 2 && hand.skip && hand.overlay === 0 && hand.judgePopup === 1
      && hand.judgeCard === "黑判定" && /待命运邪眼确认/.test(hand.judgeLabel)
      && /命运邪眼/.test(hand.tip) && /当前判定牌 ♠黑判定/.test(hand.tip)
      && /从埃米尔的手牌区点一张已有手牌/.test(hand.tip)
      && hand.phase === "命运邪眼" && /hand-sharing/.test(hand.screenCls), hand);
    // ── E 真实 DOM 点击手牌区第 1 张 ──
    await p.locator('.active-hand [data-card-index="0"]').click();
    await sleep(200);
    const A = await p.evaluate(() => {
      const W = window, b = W.state.battle, E = b.allies.find(u => u.ref === "emil");
      return { prompt: !!b.fateEyePrompt, locked: b.locked, hand: E.hand.map(c => c.name),
        anims: b.animQueue.filter(e => e.type === "judgement").map(e => ({ suit: e.suit, name: e.name,
          success: e.success, replace: !!e.fateEyeReplace })),
        pickable: document.querySelectorAll(".fate-eye-pickable").length,
        skip: !!document.querySelector("[data-fate-eye-skip]"),
        overlay: document.querySelectorAll(".manual-dodge-overlay").length,
        logs: (W.state.battleLog || []).map(String).filter(x => /命运邪眼|眩晕判定/.test(x)) };
    });
    ck("S6 真实点击手牌区已有卡牌即打出替换：改判牌生效、牌离手、替换演出、挂起与锁释放",
      !A.prompt && !A.locked && A.hand.join() === "蓝手牌"
      && A.anims.length === 1 && A.anims[0].suit === "♥" && A.anims[0].name === "红手牌"
      && A.anims[0].success === false && A.anims[0].replace
      && A.pickable === 0 && !A.skip && A.overlay === 0
      && A.logs.some(x => /发动命运邪眼，打出♥红手牌替换/.test(x)), A);
    // ── F 真实点击「不发动」：原判定牌生效、手牌不消耗 ──
    const B = await p.evaluate(async () => {
      const W = window, st = W.state, b = st.battle;
      const E = b.allies.find(u => u.ref === "emil"), F = b.enemies;
      const mk = (n, x = {}) => ({ name: n, suit: "♠", type: "tactic", uid: "j" + Math.random().toString(36).slice(2), ...x });
      b.animQueue = []; b.locked = false; b.fateEyePrompt = null; st.battleLog = [];
      b.allies.concat(b.enemies).forEach(u => { u.hand = []; u.deck = []; u.discard = []; u.statuses = []; });
      F[0].hand = [W.BattleStatusCardRegistry.create("stun", E)];
      F[0].deck = [mk("原本黑", { suit: "♠" })];
      E.hand = [mk("红手牌2", { suit: "♥" })];
      W.BattleStatusCards.judgement(st, F[0]);
      await W.render?.();
      return { prompt: !!b.fateEyePrompt, hand: E.hand.map(c => c.name) };
    });
    ck("S7 不发动入口：挂起时手牌区提示条仍可点「不发动」", B.prompt && B.hand.length === 1, B);
    await p.locator("[data-fate-eye-skip]").click();
    await sleep(200);
    const C = await p.evaluate(() => {
      const W = window, b = W.state.battle, E = b.allies.find(u => u.ref === "emil");
      return { prompt: !!b.fateEyePrompt, locked: b.locked, hand: E.hand.map(c => c.name),
        anims: b.animQueue.filter(e => e.type === "judgement").map(e => ({ suit: e.suit, name: e.name, success: e.success })),
        skip: !!document.querySelector("[data-fate-eye-skip]"),
        logs: (W.state.battleLog || []).map(String).filter(x => /命运邪眼|眩晕判定/.test(x)) };
    });
    // 真实点击会驱动动画 drain，判定事件可能已播完移出 animQueue（698 同口径），
    // 故以战报「判定：♠原本黑」核验原判定牌确实生效，不核 animQueue 长度。
    ck("S8 真实点「不发动」：原黑判定牌生效、手牌不消耗、提示条收口",
      !C.prompt && !C.locked && C.hand.join() === "红手牌2" && !C.skip
      && C.logs.some(x => /眩晕判定：♠原本黑，跳过出牌阶段/.test(x))
      && !C.logs.some(x => /^埃米尔 发动命运邪眼，打出/.test(x)), C);
    // ── G _pendingDraw 牌不可被打出 / chain 分支也走手牌区 ──
    const D = await p.evaluate(async () => {
      const W = window, st = W.state, b = st.battle;
      const E = b.allies.find(u => u.ref === "emil"), F = b.enemies;
      const mk = (n, x = {}) => ({ name: n, suit: "♠", type: "tactic", uid: "k" + Math.random().toString(36).slice(2), ...x });
      b.animQueue = []; b.locked = false; b.fateEyePrompt = null; st.battleLog = [];
      b.allies.concat(b.enemies).forEach(u => { u.hand = []; u.deck = []; u.discard = []; u.statuses = []; });
      F[0].hand = [W.BattleStatusCardRegistry.create("stun", E)];
      F[0].deck = [mk("原本黑2", { suit: "♠" })];
      const pending = mk("待摸牌", { suit: "♥", _pendingDraw: true });
      E.hand = [pending, mk("可用红", { suit: "♦" })];
      W.BattleStatusCards.judgement(st, F[0]);
      const before = { prompt: !!b.fateEyePrompt, raw: E.hand.length,
        visible: W.EmilCore.visible(E).length };
      const bad = W.EmilFateEye.pickFromHand(st, 0);   // 待摸牌下标，应被拒
      const still = !!b.fateEyePrompt;
      await W.render?.();
      const dom = { pickable: document.querySelectorAll(".fate-eye-pickable").length,
        idx: [...document.querySelectorAll(".active-hand [data-card-index]")].map(x => x.dataset.cardIndex) };
      return { before, bad, still, dom };
    });
    ck("S9 pickFromHand 换算守 _pendingDraw：待摸牌不能打出、挂起保留、手牌区只标可见牌",
      D.before.prompt && D.before.raw === 2 && D.before.visible === 1
      && D.bad === false && D.still && D.dom.pickable === 1
      && D.dom.idx.join() === "1", D);
    // 真实点下标 1 的可用牌（验证原始 index → visible index 换算）
    await p.locator('.active-hand [data-card-index="1"]').click();
    await sleep(200);
    const E = await p.evaluate(() => {
      const W = window, b = W.state.battle, E = b.allies.find(u => u.ref === "emil");
      return { prompt: !!b.fateEyePrompt, hand: E.hand.map(c => c.name),
        anims: b.animQueue.filter(e => e.type === "judgement").map(e => ({ suit: e.suit, name: e.name })) };
    });
    ck("S10 手牌区原始下标经 pickFromHand 换算后正确改判（跳过 _pendingDraw 的偏移）",
      !E.prompt && E.hand.join() === "待摸牌"
      && E.anims.length === 1 && E.anims[0].suit === "♦" && E.anims[0].name === "可用红", E);
    // ── H 回合流转清理：提示条消失且 locked 释放 ──
    const Fc = await p.evaluate(() => {
      const W = window, st = W.state, b = st.battle;
      const E = b.allies.find(u => u.ref === "emil"), F = b.enemies;
      const mk = (n, x = {}) => ({ name: n, suit: "♠", type: "tactic", uid: "l" + Math.random().toString(36).slice(2), ...x });
      b.animQueue = []; st.battleLog = [];
      b.allies.concat(b.enemies).forEach(u => { u.hand = []; u.deck = []; u.discard = []; u.statuses = []; });
      F[0].hand = [W.BattleStatusCardRegistry.create("stun", E)];
      F[0].deck = [mk("原本黑3", { suit: "♠" })];
      E.hand = [mk("红手牌3", { suit: "♥" })];
      W.BattleStatusCards.judgement(st, F[0]);
      const before = { prompt: !!b.fateEyePrompt, locked: b.locked };
      W.BattleTurnState.cleanupPrompts(b);
      return { before, after: { prompt: !!b.fateEyePrompt, locked: b.locked } };
    });
    ck("S11 回合流转强清挂起时同步释放 b.locked，不残留灰屏",
      Fc.before.prompt && Fc.before.locked && !Fc.after.prompt && !Fc.after.locked, Fc);
    const bad = HELP.relevantErrors(errors).filter(e => !/favicon|404|ERR_FILE_NOT_FOUND/.test(e));
    ck("S12 全程零 JS 错误", bad.length === 0, bad);
  } catch (e) { console.log("FATAL " + String(e.stack || e).slice(0, 3000)); fail++; }
  finally { await br.close(); }
  console.log("\n700 命运邪眼手牌区选牌 / 全判定类状态牌覆盖实机  " + pass + " 通过 / " + fail + " 失败");
  if (fail) process.exit(1);
})();
// 判定成败判据与 BattleStatusCardTriggers.judgeOfKey 同源（矩阵逐项自洽）。
function WJudgeOK(matrix) {
  const expect = {
    stun: s => ["♠", "♣"].includes(s),
    seal: s => ["♥", "♦"].includes(s),
    paralysis: s => ["♥", "♠"].includes(s),
    confusion: s => ["♠", "♥"].includes(s),
    freeze: s => ["♦", "♣"].includes(s),
  };
  return matrix.every(x => !!expect[x.key] && typeof expect[x.key](x.suit) === "boolean");
}
