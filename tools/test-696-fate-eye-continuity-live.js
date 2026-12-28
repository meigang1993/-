// 696 专项：① 尸鬼术血刺 / 人鱼悲歌 / 电磁反制装置 / 铁甲红怒 / 连击 / 全体
// 触发命运邪眼的「断续」检查（挂起期不绕过改判、点牌后整链续跑）；
// ② 判定牌弹窗暂停显示 / 玩家选牌 / 判定牌显示与替换动画 的真实 DOM 验证。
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
      const W = window, st = W.state, out = { cases: [] };
      const enemies = (W.GameData.enemies.machine_factory || []).filter(e => e.type === "normal").slice(0, 3);
      await W.BattleSetup().create(st, "machine_factory", () => {}, { test: true,
        allyIds: ["emil", "chelsea", "lokar"], enemies });
      const b = st.battle;
      b.phase = 4; b.locked = false; b.animQueue = []; b.played = []; b.reactionQueue = null;
      const M = b.allies.find(u => u.ref === "emil"), L = b.allies.find(u => u.ref === "lokar"), F = b.enemies;
      const mk = (n, x = {}) => ({ name: n, suit: "♠", type: "tactic",
        uid: "c" + Math.random().toString(36).slice(2), ...x });
      const all = () => b.allies.concat(b.enemies);
      const clear = () => {
        b.animQueue = []; b.played = []; st.battleLog = []; b.locked = false;
        b.judgement = null; b.fateEyePrompt = null;
        delete b._fateEyeForced; delete b._fateEyePassAll; b._fateEyePendingResumes = [];
        all().forEach(u => { u.hp = u.maxHp = 5000; u.hand = []; u.statuses = [];
          u.intent = 9; u.skipPlayPhase = false; u.noResponse = false;
          delete u.usedBarrett; delete u.annihilationMode; delete u.pakikiDream;
          if (u.ai === "mechanical_bull_king" || u.ai === "four_general_kasim"
            || u.ai === "minotaur" || u.ai === "raff_assassin") u.ai = "machine_grunt";
          if (u.ref === "muzan") u.ref = "machine_grunt";
          // 埃米尔必须保留【命运邪眼】技能，否则 emilOf 找不到改判者。
          u.skills = u.ref === "emil" ? [{ name: "命运邪眼" }] : [];
          if (u.pileStats) { u.pileStats.deck = []; u.pileStats.discard = []; u.pileStats.consumed = []; }
          u.deck = u.pileStats?.deck || []; u.discard = u.pileStats?.discard || []; });
      };
      const setDeck = (u, cards) => { if (u.pileStats) { u.pileStats.deck = cards; u.deck = cards; } else u.deck = cards; };
      const ev = () => b.animQueue.filter(e => e.type === "judgement");
      const setupEye = () => { setDeck(M, [mk("我方牌库", { suit: "♥" })]);
        M.hand = [mk("改判红牌", { suit: "♥" }), mk("备用牌", { suit: "♣" })]; };
      const one = (id, setup, call) => {
        clear(); setupEye(); const ctx = setup();
        call(ctx);
        const hang = { prompt: !!b.fateEyePrompt, locked: b.locked,
          judgement: !!b.judgement, anim: ev().length, kind: b.fateEyePrompt?.kind };
        const picked = W.EmilFateEye.pick(st, 0);
        const after = { picked, prompt: !!b.fateEyePrompt, locked: b.locked,
          suits: ev().map(e => e.suit), anim: ev().length,
          forcedLeft: !!b._fateEyeForced, passLeft: !!b._fateEyePassAll,
          queue: (b._fateEyePendingResumes || []).length,
          eyeLogs: (st.battleLog || []).map(String).filter(x => /命运邪眼/.test(x)).length };
        out.cases.push({ id, hang, after });
        W.EmilFateEye.cancel(st);
      };
      // ① 尸鬼术血刺
      one("尸鬼术血刺", () => {
        const t = F[0]; t.ref = "muzan"; t.skills = [{ name: "尸鬼术血刺" }];
        setDeck(t, [mk("黑判定", { suit: "♠" })]); return {};
      }, () => W.MuzanSkills.afterDamage(st, L, F[0], { name: "杀", type: "slash", suit: "♥" }, 10, 0, {}));
      // ② 人鱼悲歌
      one("人鱼悲歌", () => {
        const k = F[1]; k.ai = "four_general_kasim"; k.skills = [{ name: "人鱼悲歌" }];
        setDeck(k, [mk("黑判定", { suit: "♠" })]); return {};
      }, () => W.DemonCastleKasimSkills.afterDamage(st, L, F[0],
        { name: "杀", type: "slash", suit: "♥" }, 10, 0, {}));
      // ③ 电磁反制装置（觉醒技内含判定）
      one("电磁反制装置", () => {
        const t = F[0]; t.ai = "mechanical_bull_king"; t.annihilationMode = true;
        t.hp = 1000; t.maxHp = 5000; setDeck(t, [mk("黑判定", { suit: "♠" })]);
        const deps = { alive: us => us.filter(u => u.hp > 0), stat: () => 5,
          black: c => ["♠", "♣"].includes(c?.suit), hpPct: u => u.hp / Math.max(1, u.maxHp || 1),
          markStatus: () => {}, drawJudge: (bt, actor, skill, so, resume) =>
            W.BattleStatusCardTriggers.drawJudge(st, actor, skill, so, resume) };
        return { machine: W.MachineFactorySkills(deps) };
      }, ctx => ctx.machine.afterDamage(st, L, F[0], 10, () => {}, { name: "杀", type: "slash", suit: "♥" }));
      // ④ 铁甲红怒
      const hooks = W.EnemyKillHooks({ black: c => ["♠", "♣"].includes(c?.suit),
        hasSkill: (u, n) => (u.skills || []).some(s => s.name === n),
        drawJudge: (bt, actor, skill, so, resume) =>
          W.BattleStatusCardTriggers.drawJudge(st, actor, skill, so, resume) });
      one("铁甲红怒·铁甲", () => {
        F[0].ai = "minotaur"; setDeck(F[0], [mk("黑判定", { suit: "♠" })]); return {};
      }, () => hooks.beforeKillTargeted(st, L, F[0], { name: "杀", type: "slash", suit: "♥" }));
      // ⑤ 受到连击：同一伤害链逐段 afterDamage；段1 挂起，段2 不得绕过改判
      clear(); setupEye();
      const T = W.BattleDamageTriggers({
        deps: { draw: () => 0, isKillCard: () => false, hasSkill: () => false },
        ctx: { hasSkill: () => false, pushFloat: () => {} },
        damage: () => 0, directDamage: () => 0,
      });
      const mz = F[0]; mz.ref = "muzan"; mz.skills = [{ name: "尸鬼术血刺" }];
      setDeck(mz, [mk("黑判定1", { suit: "♠" }), mk("黑判定2", { suit: "♣" })]);
      const slash = { name: "杀", type: "slash", suit: "♥" };
      T.afterDamage(st, L, mz, slash, 10, 0);
      const seg1 = { locked: b.locked, prompt: !!b.fateEyePrompt, anim: ev().length };
      T.afterDamage(st, L, mz, slash, 10, 0);  // 段2：挂起期继续
      const seg2 = { anim: ev().length, prompt: !!b.fateEyePrompt,
        locked: b.locked, queue: (b._fateEyePendingResumes || []).length };
      W.EmilFateEye.pick(st, 0);
      out.combo = { seg1, seg2, after: { anim: ev().length, suits: ev().map(e => e.suit),
        prompt: !!b.fateEyePrompt, locked: b.locked, queue: (b._fateEyePendingResumes || []).length } };
      W.EmilFateEye.cancel(st);
      // ⑥ 全体：3 个单位各自判定，只有第一个询问，其余排队等补跑
      clear(); setupEye();
      const so = c => ["♥", "♦"].includes(c.suit);
      F.forEach((u, i) => setDeck(u, [mk("全体黑判定" + i, { suit: "♠" })]));
      F.forEach((u, i) => {
        const resume = () => W.BattleStatusCardTriggers.drawJudge(st, u, "全体判定" + i, so, resume);
        W.BattleStatusCardTriggers.drawJudge(st, u, "全体判定" + i, so, resume);
      });
      const groupHang = { anim: ev().length, prompt: !!b.fateEyePrompt,
        queue: (b._fateEyePendingResumes || []).length };
      W.EmilFateEye.pick(st, 0);
      out.group = { hang: groupHang, after: { anim: ev().length,
        first: ev()[0]?.suit, rest: ev().slice(1).map(e => e.suit),
        prompt: !!b.fateEyePrompt, queue: (b._fateEyePendingResumes || []).length } };
      W.EmilFateEye.cancel(st);
      // ⑦ 挂起态落盘：队列（函数引用）不得写入存档
      clear(); setupEye();
      F[0].ai = "raff_assassin"; setDeck(F[0], [mk("黑判定", { suit: "♠" })]);
      W.UnderwaterTrainSkills.prepare(st, F[0], () => {});
      const resume2 = () => W.BattleStatusCardTriggers.drawJudge(st, F[1], "排队链", so, resume2);
      W.BattleStatusCardTriggers.drawJudge(st, F[1], "排队链", so, resume2);
      const queuedBefore = (b._fateEyePendingResumes || []).length;
      const data = { chars: [], deck: [], shopCards: [], bounties: [], pendingBountyRewards: [],
        battle: JSON.parse(JSON.stringify(b)) };
      W.GameStoreCompact.compactSaveData(data);
      out.compact = { queuedBefore, promptLeft: !!data.battle.fateEyePrompt,
        queueLeft: data.battle._fateEyePendingResumes, locked: data.battle.locked };
      W.EmilFateEye.cancel(st);
      return out;
    });
    const C = O.cases;
    // 702 口径：挂起时判定牌已翻开供玩家确认（battle.judgement 预览态），
    // 但尚未生效 —— 无判定事件推进动画链、success 未结算。
    ck("S1 4 条判定链（血刺/悲歌/电磁/铁甲）挂起时判定牌已展示待确认、但未生效、无判定事件",
      C.length === 4 && C.every(c => c.hang.prompt && c.hang.locked
        && c.hang.kind === "chain" && c.hang.judgement && c.hang.anim === 0), C.map(c => c.hang));
    ck("S2 4 条链点牌后整链续跑：判定牌换成♥改判牌、挂起/锁/瞬态全释放、无残留队列",
      C.every(c => c.after.picked && !c.after.prompt && !c.after.locked
        && c.after.anim === 1 && c.after.suits[0] === "♥"
        && !c.after.forcedLeft && !c.after.passLeft && c.after.queue === 0
        && c.after.eyeLogs >= 2), C.map(c => c.after));
    ck("S3 受到连击：段1 挂起后段2 不绕过改判、排队；点牌后排队的判定按 698 口径再询问一次",
      O.combo.seg1.prompt && O.combo.seg1.anim === 0
      && O.combo.seg2.anim === 0 && O.combo.seg2.queue === 1 && O.combo.seg2.prompt
      && O.combo.after.anim === 1 && O.combo.after.suits[0] === "♥"
      && O.combo.after.prompt && O.combo.after.locked && O.combo.after.queue === 0, O.combo);
    ck("S4 全体触发：挂起期 0 个判定偷偷结算、2 条链排队；点牌后首张为改判牌、其余链不绕过改判（排队等询问）",
      O.group.hang.anim === 0 && O.group.hang.queue === 2
      && O.group.after.anim === 1 && O.group.after.first === "♥"
      && O.group.after.rest.length === 0 && O.group.after.prompt
      && O.group.after.queue === 1, O.group);
    ck("S5 挂起态落盘：排队链（函数引用）不写入存档、挂起键清除且释放 locked",
      O.compact.queuedBefore === 1 && !O.compact.promptLeft
      && Array.isArray(O.compact.queueLeft) && O.compact.queueLeft.length === 0
      && !O.compact.locked, O.compact);
    // ─── DOM：挂起弹窗 / 判定牌暂停 / 玩家选牌 / 替换动画 ───
    const D = await p.evaluate(async () => {
      const W = window, st = W.state, b = st.battle;
      const M = b.allies.find(u => u.ref === "emil"), F = b.enemies;
      const mk = (n, x = {}) => ({ name: n, suit: "♠", type: "tactic",
        uid: "d" + Math.random().toString(36).slice(2), ...x });
      b.animQueue = []; b.played = []; st.battleLog = []; b.locked = false;
      b.judgement = null; b.fateEyePrompt = null; delete b._fateEyeForced;
      delete b._fateEyePassAll; b._fateEyePendingResumes = [];
      b.allies.concat(b.enemies).forEach(u => { u.hp = u.maxHp = 5000; u.hand = [];
        if (u.pileStats) { u.pileStats.deck = []; u.pileStats.discard = []; }
        u.deck = u.pileStats?.deck || []; u.discard = u.pileStats?.discard || []; });
      M.skills = [{ name: "命运邪眼" }];
      M.hand = [mk("改判红牌", { suit: "♥" })];
      F[0].ai = "raff_assassin";
      F[0].pileStats.deck = [mk("原黑判定", { suit: "♠" })]; F[0].deck = F[0].pileStats.deck;
      W.UnderwaterTrainSkills.prepare(st, F[0], () => {});
      W.render?.();
      return { prompt: !!b.fateEyePrompt, locked: b.locked, judgement: !!b.judgement,
        eyeOverlay: document.querySelectorAll(".manual-dodge-overlay").length,
        pickBtns: [...document.querySelectorAll(".active-hand .fate-eye-pickable .card-title b")].map(x => x.textContent),
        handOwner: document.querySelector(".active-hand")?.dataset.handOwner,
        skipBtn: document.querySelectorAll("[data-fate-eye-skip]").length,
        judgePopup: document.querySelectorAll(".judgement-popup").length };
    });
    ck("S6 702 触发命运邪眼挂起后：判定牌弹窗翻开原判定牌显示「待命运邪眼确认」供玩家确认（未生效）",
      D.prompt && D.locked && D.judgement && D.judgePopup === 1, D);
    ck("S7 700 是玩家在手牌区选已有卡牌替换：无遮罩弹窗、切到埃米尔手牌（♥改判红牌）并有「不发动」",
      D.eyeOverlay === 0 && D.pickBtns.length === 1 && D.pickBtns[0] === "改判红牌"
      && D.skipBtn === 1 && !!D.handOwner, D);
    await p.locator('.active-hand [data-card-index="0"]').click();
    await sleep(150);
    const A = await p.evaluate(() => {
      const W = window, st = W.state, b = st.battle;
      const evs = b.animQueue.filter(e => e.type === "judgement");
      return { prompt: !!b.fateEyePrompt, locked: b.locked,
        events: evs.map(e => ({ suit: e.suit, name: e.name, skill: e.skill })),
        judgePopup: document.querySelectorAll(".judgement-popup").length,
        replaceFx: document.querySelectorAll(".fate-eye-replace, .judge-replace, .judgement-replace").length,
        eyeOverlay: document.querySelectorAll(".manual-dodge-overlay").length };
    });
    ck("S8 真实点击手牌后：判定事件使用改判牌、命运弹窗关闭、判定弹窗在动画链前仍未提前显示",
      !A.prompt && !A.locked && A.eyeOverlay === 0 && A.events.length === 1
      && A.events[0].suit === "♥" && A.events[0].name === "改判红牌"
      && A.judgePopup === 0, A);
    const R = await p.evaluate(async () => {
      const W = window, st = W.state, b = st.battle;
      const ev = b.animQueue.find(e => e.type === "judgement");
      if (!ev) return { driven: false };
      b.animQueue.splice(b.animQueue.indexOf(ev), 1);
      const runner = W.BattleEffectEventRunner(W.BattleEffectHandlers);
      let shown = null;
      const poll = setInterval(() => {
        const el = document.querySelector(".judgement-popup");
        if (el) shown = { text: el.textContent, card: el.querySelector(".play-card")?.textContent || "" };
      }, 20);
      await runner.runEvent(st, ev, () => W.render?.(), () => {}, () => true);
      clearInterval(poll);
      return { driven: true, ev: { suit: ev.suit, name: ev.name }, shown,
        cleared: !b.judgement };
    });
    ck("S9 判定动画播放时弹窗显示的判定牌就是改判牌（无「原牌→改牌」替换动画，仅通用牌背翻开）",
      R.driven && R.ev.suit === "♥" && /改判红牌/.test(R.shown?.card || "")
      && A.replaceFx === 0 && R.cleared, { R, replaceFx: A.replaceFx });
    const bad = HELP.relevantErrors(errors).filter(e => !/favicon|404|ERR_FILE_NOT_FOUND/.test(e));
    ck("S10 真实链零 JS 错误", bad.length === 0, bad);
  } catch (e) { console.log("FATAL " + String(e.stack || e).slice(0, 3000)); fail++; }
  finally { await br.close(); }
  console.log("\n696 命运邪眼断续 / 判定弹窗专项实机  " + pass + " 通过 / " + fail + " 失败");
  if (fail) process.exit(1);
})();
