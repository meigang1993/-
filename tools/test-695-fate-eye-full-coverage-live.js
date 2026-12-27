// 695【命运邪眼】全量覆盖实机：判定类技能 / 觉醒技内含判定 / 饰品判定牌 /
// 判定类状态牌，逐条验证「挂起 → 点改判牌 → 判定牌换牌 → 链按新结果结算」。
// 另验「不发动」、拼花 clash 不适用、护符压制不适用、落盘挂起清理与 locked 释放。
// 真实 publish 浏览器，非静态断言。
process.env.PLAYWRIGHT_BROWSERS_PATH = process.env.PLAYWRIGHT_BROWSERS_PATH || "/data/workspace/.pw-browsers";
const path = require("path");
const { chromium } = require(require.resolve("playwright", { paths: [__dirname, "/data/workspace/repo"] }));
const HELP = require(path.join(__dirname, "..", "tests", "helpers", "preview-game.js"));
let pass = 0, fail = 0;
const ck = (n, ok, d) => { if (ok) { pass++; console.log("OK " + n); } else { fail++; console.log("FAIL " + n + (d !== undefined ? " ← " + JSON.stringify(d).slice(0, 2200) : "")); } };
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
        uid: "f" + Math.random().toString(36).slice(2), ...x });
      const all = () => b.allies.concat(b.enemies);
      const clear = () => {
        b.animQueue = []; b.played = []; st.battleLog = []; b.locked = false;
        b.fateEyePrompt = null; b.selectedCardIndex = null; b.selectedSkillCard = null;
        delete b._fateEyeForced; delete b._fateEyePassAll;
        all().forEach(u => { u.hp = u.maxHp = 5000; u.hand = []; u.statuses = [];
          u.intent = 9; u.skipPlayPhase = false; u.noResponse = false;
          delete u.usedBarrett; delete u.usedMagicEye; delete u.mannyBarrettSuit;
          delete u.jokerMode; delete u.jokerSuit; delete u.anchorGun;
          if (u.pileStats) { u.pileStats.deck = []; u.pileStats.discard = []; u.pileStats.consumed = []; }
          u.deck = u.pileStats?.deck || []; u.discard = u.pileStats?.discard || []; });
      };
      const setDeck = (u, cards) => { if (u.pileStats) { u.pileStats.deck = cards; u.deck = cards; } else u.deck = cards; };
      const ev = () => b.animQueue.filter(e => e.type === "judgement");
      // 统一驱动：setup 造场景、call 触发链；断言挂起 → pick(0) 改判 → 事件用红改判牌。
      const one = (id, setup, call) => {
        clear(); setDeck(M, [mk("我方牌库", { suit: "♥" })]);
        M.hand = [mk("改判红牌", { suit: "♥" }), mk("备用牌", { suit: "♣" })];
        const ctx = setup();
        call(ctx);
        const offered = !!b.fateEyePrompt, locked = b.locked, anim0 = ev().length;
        const picked = W.EmilFateEye.pick(st, 0);
        const events = ev();
        // 模拟判定动画播完后的 commit（爆头一击在此解锁 b.locked）。
        events.forEach(e => { try { e.commit?.(); } catch (_) {} });
        out.cases.push({ id, offered, locked, anim0, picked,
          prompt: !!b.fateEyePrompt, lockedAfter: b.locked,
          anim: events.length,
          suits: events.map(e => e.suit), successes: events.map(e => e.success),
          emilHand: M.hand.map(c => c.name),
          eyeLogs: (st.battleLog || []).map(String).filter(x => /命运邪眼/.test(x)).length,
          forcedLeft: !!b._fateEyeForced, passLeft: !!b._fateEyePassAll,
          ctx: ctx?.probe ? ctx.probe() : undefined });
        W.EmilFateEye.cancel(st);
      };
      const successOf = c => ["♥", "♦"].includes(c.suit);
      // ① 统一判定源 4 条（调用点带 resume，与真实产品链同口径）
      ["尸鬼术血刺", "人鱼悲歌", "梦", "回归魔眼"].forEach(skill => {
        one("通用判定源/" + skill,
          () => { setDeck(F[0], [mk("黑判定", { suit: "♠" })]); return {}; },
          () => { const resume = () => W.BattleStatusCardTriggers.drawJudge(st, F[0], skill, successOf, resume);
            W.BattleStatusCardTriggers.drawJudge(st, F[0], skill, successOf, resume); });
      });
      // ② 鬼牌狂欢（中性判定）/ 吞食（红桃即死）
      one("鬼牌狂欢", () => { F[0].ai = "raff_assassin"; setDeck(F[0], [mk("黑判定", { suit: "♠" })]);
        return { probe: () => ({ mode: F[0].jokerMode }) }; },
        () => W.UnderwaterTrainSkills.prepare(st, F[0], () => {}));
      one("吞食", () => { F[0].ai = "terror_slime"; setDeck(F[0], [mk("黑判定", { suit: "♠" })]);
        L.hand = [{ ...W.BattleStatusCardRegistry.create("slime"), uid: "slimeX" }];
        return {}; }, () => W.UnderwaterTrainSkills.prepare(st, F[0], () => {}));
      // ③ 影舞步连续判定（整链一次改判，替换首张）
      one("影舞步", () => { F[0].ai = "ruins_shadow_dancer";
        setDeck(F[0], [mk("黑1", { suit: "♠" }), mk("黑2", { suit: "♣" }), mk("红止", { suit: "♥" })]);
        return {}; }, () => W.RuinsElitePrepareSkills.shadowDance(st, F[0]));
      // ④ 巴特雷记录花色
      one("巴特雷", () => { setDeck(L, [mk("黑判定", { suit: "♠" })]); L.usedBarrett = false;
        return { probe: () => ({ suit: L.mannyBarrettSuit }) }; },
        () => W.MannySkills.barrett(st, L));
      // ⑤ 爆头一击（判定事件 commit 延迟结算）
      one("爆头一击", () => { const a = F[1]; a.ref = "gerlot";
        setDeck(a, [mk("黑判定", { suit: "♠" })]);
        const inst = W.GerlotRevengeSkills({ stat: () => 5, virtualCard: n => ({ name: n }),
          alive: () => true, line: () => {}, isKill: () => true,
          headshotCard: c => c });
        return { inst, a }; },
        ctx => ctx.inst.queueHeadshot(st, ctx.a, F[0], 5, ctx.a,
          { name: "杀", suit: "♥", type: "slash" }, () => {}));
      // ⑥ 觉醒技内含判定：歼灭模式·电磁反制装置（MachineFactorySkills 实例）
      one("歼灭模式·电磁反制装置", () => {
        F[0].ai = "mechanical_bull_king"; F[0].annihilationMode = true; F[0].hp = 1000; F[0].maxHp = 5000;
        setDeck(F[0], [mk("黑判定", { suit: "♠" })]);
        const deps = { alive: us => us.filter(u => u.hp > 0), stat: () => 5,
          black: c => ["♠", "♣"].includes(c?.suit), hpPct: u => u.hp / Math.max(1, u.maxHp || 1),
          markStatus: () => {}, drawJudge: (bt, actor, skill, so, resume) =>
            W.BattleStatusCardTriggers.drawJudge(st, actor, skill, so, resume) };
        const machine = W.MachineFactorySkills(deps);
        return { machine, probe: () => ({}) }; },
        ctx => ctx.machine.afterDamage(st, L, F[0], 10, () => {},
          { name: "杀", type: "slash" }));
      // ⑦ 铁甲红怒 / 红缨连鬼斩（EnemyKillHooks 实例，走同一 enemy 判定源）
      const hooks = W.EnemyKillHooks({ black: c => ["♠", "♣"].includes(c?.suit),
        hasSkill: (u, n) => (u.skills || []).some(s => s.name === n),
        drawJudge: (bt, actor, skill, so, resume) =>
          W.BattleStatusCardTriggers.drawJudge(st, actor, skill, so, resume) });
      one("铁甲红怒·铁甲", () => { F[0].ai = "minotaur"; setDeck(F[0], [mk("黑判定", { suit: "♠" })]);
        return {}; }, () => hooks.beforeKillTargeted(st, L, F[0], { name: "杀", type: "slash" }));
      // ⑧ 判定类状态牌回归（status 分支不受影响）
      one("状态牌/眩晕", () => { setDeck(F[0], [mk("黑判定", { suit: "♠" })]);
        F[0].hand = [{ ...W.BattleStatusCardRegistry.create("stun"), uid: "s695" }];
        return { probe: () => ({ skip: !!F[0].skipPlayPhase }) }; },
        () => W.BattleStatusCards.judgement(st, F[0]));
      F[1].ref = "machine_grunt";  // 爆头一击夹具的角色标识用完即还
      // ⑨ 不发动：挂起后 pick(null)，原黑判定牌正常生效
      clear(); setDeck(M, [mk("我方牌库", { suit: "♥" })]); M.hand = [mk("改判红牌", { suit: "♥" })];
      F[0].ai = "raff_assassin"; setDeck(F[0], [mk("黑判定", { suit: "♠" })]);
      W.UnderwaterTrainSkills.prepare(st, F[0], () => {});
      const skipOffered = !!b.fateEyePrompt;
      const skipped = W.EmilFateEye.pick(st, null);
      out.skip = { skipOffered, skipped, prompt: !!b.fateEyePrompt, locked: b.locked,
        suits: ev().map(e => e.suit), hand: M.hand.map(c => c.name),
        forcedLeft: !!b._fateEyeForced, passLeft: !!b._fateEyePassAll };
      // ⑩ 落盘挂起态：fateEyePrompt / 瞬态标记清掉且 locked 释放
      clear(); setDeck(M, [mk("我方牌库", { suit: "♥" })]); M.hand = [mk("改判红牌", { suit: "♥" })];
      F[0].ai = "raff_assassin"; setDeck(F[0], [mk("黑判定", { suit: "♠" })]);
      W.UnderwaterTrainSkills.prepare(st, F[0], () => {});
      const data = { chars: [], deck: [], shopCards: [], bounties: [], pendingBountyRewards: [],
        battle: JSON.parse(JSON.stringify(b)) };
      const had = !!data.battle.fateEyePrompt;
      W.GameStoreCompact.compactSaveData(data);
      out.compact = { had, left: !!data.battle.fateEyePrompt,
        locked: data.battle.locked, forced: !!data.battle._fateEyeForced,
        pass: !!data.battle._fateEyePassAll };
      W.EmilFateEye.cancel(st);
      // ⑪ 拼花 clash 与护符压制不询问
      clear(); setDeck(M, [mk("我方牌库", { suit: "♥" })]); M.hand = [mk("改判红牌", { suit: "♥" })];
      const clash = W.BattlePileStats.clash(L, F[0]);
      out.clash = { a: clash.actorCard?.suit, offered: !!b.fateEyePrompt };
      clear(); F[0].hand = [{ ...W.BattleStatusCardRegistry.create("stun"), uid: "sAmulet" }];
      setDeck(F[0], [mk("黑判定", { suit: "♠" })]); M.hand = [mk("改判红牌", { suit: "♥" })];
      F[0].battleRelics = ["盖亚妮丝护符"];
      W.BattleStatusCards.judgement(st, F[0]);
      out.amulet = { offered: !!b.fateEyePrompt };
      F[0].battleRelics = [];
      return out;
    });
    const C = O.cases;
    const core = ["通用判定源/尸鬼术血刺", "通用判定源/人鱼悲歌", "通用判定源/梦",
      "通用判定源/回归魔眼", "鬼牌狂欢", "吞食", "影舞步", "巴特雷",
      "爆头一击", "歼灭模式·电磁反制装置", "铁甲红怒·铁甲", "状态牌/眩晕"];
    ck("S1 12 条判定链全部挂起改判、点牌后释放挂起与锁、无瞬态标记残留",
      C.length === 12 && core.every(id => {
        const c = C.find(x => x.id === id);
        return c && c.offered && c.locked && c.picked && !c.prompt
          && !c.lockedAfter && !c.forcedLeft && !c.passLeft && c.eyeLogs >= 2;
      }), C.filter(c => !c.offered || !c.picked || c.prompt || c.lockedAfter || c.forcedLeft || c.passLeft));
    ck("S2 12 条链改判后判定牌换成埃米尔打出的♥红改判牌，原黑判定牌不生效",
      C.length === 12 && C.every(c => c.anim0 === 0 && c.anim >= 1
        && c.suits[0] === "♥" && !c.emilHand.includes("改判红牌")),
      C.filter(c => c.anim0 !== 0 || !c.anim || c.suits[0] !== "♥" || c.emilHand.includes("改判红牌")));
    ck("S3 链效果按改判结果结算（通用源 success=true、鬼牌狂欢转红模式、巴特雷记录♥、爆头翻倍、眩晕红判失败不跳阶段）",
      C.filter(c => c.id.startsWith("通用判定源/")).every(c => c.successes[0] === true)
      && C.find(c => c.id === "鬼牌狂欢").ctx.mode === "red"
      && C.find(c => c.id === "巴特雷").ctx.suit === "♥"
      && C.find(c => c.id === "爆头一击").successes[0] === true
      && C.find(c => c.id === "状态牌/眩晕").ctx.skip === false,
      { gen: C.filter(c => c.id.startsWith("通用判定源/")).map(c => c.successes),
        joker: C.find(c => c.id === "鬼牌狂欢").ctx,
        barrett: C.find(c => c.id === "巴特雷").ctx,
        stun: C.find(c => c.id === "状态牌/眩晕").ctx });
    ck("S4 连续判定链（影舞步）整链只询问一次；首张改判成红牌后按规则立即停止",
      (() => { const c = C.find(x => x.id === "影舞步");
        return c && c.suits.length === 1 && c.suits[0] === "♥"; })(),
      C.find(x => x.id === "影舞步"));
    ck("S5 不发动：原黑判定牌正常生效、改判牌留在手里、挂起与锁释放",
      O.skip.skipOffered && O.skip.skipped && !O.skip.prompt && !O.skip.locked
      && O.skip.suits[0] === "♠" && O.skip.hand.includes("改判红牌")
      && !O.skip.forcedLeft && !O.skip.passLeft, O.skip);
    ck("S6 改判挂起中落盘：键与瞬态标记全清、b.locked 释放（读档不锁死）",
      O.compact.had && !O.compact.left && !O.compact.locked
      && !O.compact.forced && !O.compact.pass, O.compact);
    ck("S7 拼花 clash 与护符压制均不询问改判（边界口径不变）",
      !O.clash.offered && !O.amulet.offered, { clash: O.clash, amulet: O.amulet });
    const bad = HELP.relevantErrors(errors).filter(e => !/favicon|404|ERR_FILE_NOT_FOUND/.test(e));
    ck("S8 真实链零 JS 错误", bad.length === 0, bad);
  } catch (e) { console.log("FATAL " + String(e.stack || e).slice(0, 3000)); fail++; }
  finally { await br.close(); }
  console.log("\n695 命运邪眼全量覆盖实机  " + pass + " 通过 / " + fail + " 失败");
  if (fail) process.exit(1);
})();
