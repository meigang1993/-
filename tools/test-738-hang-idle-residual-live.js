// 738 综合实机：737「类似卡牌挂起态竞态普查」的补漏轮 —— 两层残留。
// L1 同类漏：queueWallPrompt（尸鬼术血墙）是唯一没带 skipBattleEffectsIdle 的挂起排队入口。
// L2 同根因衍生：737 只修排队前等待，收口任务内部 `await BattleEffects.whenIdle?.()`
//    在动画队列卡住无人 drain 时仍会锁死 BattleActionGuard.running（后续点击全被吞）。
// 三组口径：738 修复+真实竞态 / 对照 737 状态+真实竞态 / 738 修复+无竞态基线。
// 真实竞态构造：animQueue 非空、drain 被阻断，whenIdle 按真实 isIdle 语义永不 resolve。
process.env.PLAYWRIGHT_BROWSERS_PATH = // 738 综合实机：737「类似卡牌挂起态竞态普查」的补漏轮 —— 两层残留。
// L1 同类漏：queueWallPrompt（尸鬼术血墙）是唯一没带 skipBattleEffectsIdle 的挂起排队入口。
// L2 同根因衍生：737 只修排队前等待，收口任务内部 `await BattleEffects.whenIdle?.()`
//    在动画队列卡住无人 drain 时仍会锁死 BattleActionGuard.running（后续点击全被吞）。
// 三组口径：738 修复+真实竞态 / 对照 737 状态+真实竞态 / 738 修复+无竞态基线。
// 真实竞态构造：animQueue 非空、drain 被阻断，whenIdle 按真实 isIdle 语义永不 resolve。
process.env.PLAYWRIGHT_BROWSERS_PATH || "/data/workspace/.pw-browsers";
const path = require("path");
const { chromium } = require(require.resolve("playwright", { paths: [__dirname, "/data/workspace/repo"] }));
const HELP = require(path.join(__dirname, "..", "tests", "helpers", "preview-game.js"));
(async () => {
  const br = await chromium.launch({ headless: true, args: ["--no-sandbox"] });
  const pg = await br.newPage({ viewport: { width: 1600, height: 1000 } });
  const errors = HELP.collectErrors(pg);
  try {
    await HELP.startRegressionBattle(pg);
    const r = await pg.evaluate(async () => {
      const W = window, st = W.state, b = st.battle;
      const C = (name, extra) => ({ name, type: "tactic", suit: "♠", ...(extra || {}) });
      const mk = (uid, name, side, hand) => ({ uid, name, side, hp: 100, maxHp: 100,
        block: 0, hand: hand.slice(), discard: [], consumed: [], statuses: [],
        battleRelics: [], skills: [], intent: 3, ref: "", ai: "machine_grunt",
        stats: { attack: 20, magic: 10, bloodlust: 3, handLimit: 99 } });
      const shape = (arr, i, data) => { while (arr.length <= i) arr.push({});
        const u = arr[i]; for (const k of Object.keys(u)) delete u[k];
        return Object.assign(u, data); };
      const KEYS = ["supportHandoff","dimensionTransfer","kaiichiShare","newMoonShare",
        "millerShare","cadicisResponsibility","gerdaComfort","romanRagePicker",
        "opheliaGuard","ailengDrillPicker","catherineStealPicker","chelseaPhantomHand",
        "fateEyePrompt","noaCharmDiscard","thunderHammer","karunaBubble","handReveal",
        "awaitingBloodWallUid","bloodWallPromptedUid","bloodWallActivatedUid"];
      const CASES = [
        { id: "半魅魔血", key: "kaiichiShare", prompt: { unitUid: "a0", maxCount: 3 },
          entry: "skip", skip: "[data-kaiichi-share-skip]", expect: r => !r.key },
        { id: "新月之歌", key: "newMoonShare", prompt: { unitUid: "a0", count: 2, indexes: [] },
          entry: "skip", skip: "[data-new-moon-skip]", expect: r => !r.key && /不交出新月之歌/.test(r.log) },
        { id: "指挥官责任", key: "cadicisResponsibility", prompt: { cadicisUid: "a0", remaining: 1 },
          entry: "skip", skip: "[data-cadicis-responsibility-skip]", expect: r => !r.key && /指挥官责任本次不发动/.test(r.log) },
        { id: "萌虎慰劳", key: "gerdaComfort", prompt: { unitUid: "a0" },
          entry: "skip", skip: "[data-gerda-comfort-skip]", expect: r => !r.key && /放弃发动萌虎慰劳/.test(r.log) },
        { id: "血之狂暴", key: "romanRagePicker", prompt: { uid: "a0" },
          entry: "skip", skip: "[data-roman-rage-skip]", expect: r => !r.key && /放弃发动血之狂暴/.test(r.log) },
        { id: "支援", key: "supportHandoff", prompt: { unitUid: "a0" },
          entry: "skip", skip: "[data-support-handoff-skip]", expect: r => !r.key && /未交出手牌/.test(r.log) },
        { id: "血墙跳过", key: "awaitingBloodWallUid", prompt: "a0", phase: 1,
          entry: "skip", skip: "[data-muzan-wall-skip]", expect: r => !r.key },
        { id: "借刀杀人选牌", key: "handReveal",
          prompt: { mode: "borrowSlashChoice", actorUid: "a0", targetUid: "e0",
            attackTargetUid: "e0", validIndexes: [0] },
          entry: "card", expect: r => !r.key },
      ];
      const out = [];
      for (const mode of ["738修复", "对照737", "738无竞态"]) for (const c of CASES) {
        b.allies.length = 2; b.enemies.length = 1;
        b.locked = false; b.animQueue = []; b.played = []; b.shownPlayed = [];
        b.reactionQueue = null; b.counterTrigger = null; b.counterTriggerQueue = [];
        b.cardResumeQueue = null; b.krowRepeatResume = null;
        KEYS.forEach(k => { b[k] = null; });
        b.supportCardIndex = null; b.selectedCardIndex = null; b.selectedSkillCard = null;
        b.pendingTargetUid = null; b.phase = c.phase || 4; b.activeUid = "a0";
        b.roundOrder = ["a0","a1","e0"]; b.roundIndex = 0;
        b.pendingVictory = false; b.pendingDefeat = false; b.victoryScreen = false;
        b.defeat = false; b.testComplete = false; st.log = []; st.battleLog = [];
        shape(b.allies, 0, mk("a0","玩家","ally",[{ name: "杀（普攻）", type: "slash", suit: "♠", scale: 1 },
          C("闪"), C("看破")]));
        shape(b.allies, 1, mk("a1","队友","ally",[]));
        shape(b.enemies, 0, mk("e0","敌人","enemy",[]));
        b.allies.concat(b.enemies).forEach(u => {
          u.pileStats = u.pileStats || { deck: [], discard: [], consumed: [], shuffleCount: 0 };
          u.deck = u.pileStats.deck; u.discard = u.pileStats.discard; u.consumed = u.pileStats.consumed;
        });
        b[c.key] = typeof c.prompt === "object" ? JSON.parse(JSON.stringify(c.prompt)) : c.prompt;
        // handReveal 挂起态真实会置 locked；血墙不置 locked（靠 awaiting 键停止推进）
        b.locked = c.key === "handReveal";
        W.BattleActionGuard.reset?.(); W.render();
        const hang = { key: !!b[c.key], locked: !!b.locked,
          tip: (document.querySelector(".discard-prompt")?.textContent||"").slice(0,40),
          control: c.entry === "skip" ? !!document.querySelector(c.skip) : true };
        // 真实竞态构造：动画队列非空、动画链没在 drain（挂起态锁界面阻断），
        // BattleEffects.whenIdle() 因 isIdle() 为 false 永不 resolve。
        const realIdle = W.BattleEffects.whenIdle;
        const origRun = W.BattleActionGuard.runWhenIdle;
        const origSafe = W.BattleActionGuard.whenIdleSafe;
        if (mode === "对照737") {
          W.BattleActionGuard.runWhenIdle = (label, task, options = {}) =>
            origRun(label, task, { ...options, skipBattleEffectsIdle: false });
          W.BattleActionGuard.whenIdleSafe = () => W.BattleEffects.whenIdle();
        }
        if (mode !== "738无竞态") {
          b.animQueue.push({ type: "noopRaceProbe" });
          W.BattleEffects.drain = () => {};
          W.BattleEffects.whenIdle = () => (b.animQueue?.length
            && !W.BattleEffects.animating && !W.BattleEffects.draining
            ? new Promise(() => {}) : realIdle());
        }
        const node = c.entry === "skip" ? document.querySelector(c.skip)
          : document.querySelectorAll(".active-hand [data-card-index]")[0];
        if (node) { if (c.key === "gerdaComfort") node.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true })); else node.click(); }
        await new Promise(res => setTimeout(res, 350));
        W.render();
        const after = { key: !!b[c.key], locked: !!b.locked,
          log: (st.battleLog||[]).map(String).join("|").slice(0,180),
          tip: (document.querySelector(".discard-prompt")?.textContent||"").slice(0,40) };
        // 探针：guard 的 running 是否卡住（再排一个简单 action 看能否执行）
        let guardProbe = "idle";
        try {
          const probe = await Promise.race([
            W.BattleActionGuard.run("探针", () => { guardProbe = "ran"; return true; }),
            new Promise(res => setTimeout(() => res("timeout"), 400)),
          ]);
          if (probe === "timeout") guardProbe = "stuck";
        } catch (_) { guardProbe = "err"; }
        out.push({ id: c.id, mode, hang, after, guardProbe });
        W.BattleEffects.whenIdle = realIdle;
        W.BattleActionGuard.runWhenIdle = origRun;
        W.BattleActionGuard.whenIdleSafe = origSafe;
        W.BattleActionGuard.reset?.();
      }
      return out;
    });
    const modes = ["738修复", "对照737", "738无竞态"];
    const CORE = ["半魅魔血", "新月之歌", "萌虎慰劳", "血之狂暴", "支援", "血墙跳过"];
    const GUARDED = ["指挥官责任", "借刀杀人选牌"];
    const by = (mode, id) => r.find(x => x.mode === mode && x.id === id);
    const responded = x => x.after.key === false && x.guardProbe === "ran";
    let pass = 0, fail = 0;
    const ck = (n, ok, d) => { if (ok) { pass++; console.log("OK " + n); }
      else { fail++; console.log("FAIL " + n + (d !== undefined ? " ← " + JSON.stringify(d).slice(0, 5000) : "")); } };
    ck("S1 3 组 × 8 挂起态 = 24 轮真实 DOM 链：挂起键、提示条/控件与手牌区节点全都真实挂载",
      r.length === 24 && r.every(x => x.hang.key && x.hang.control),
      r.filter(x => !x.hang.key || !x.hang.control).map(x => ({ mode: x.mode, id: x.id, hang: x.hang })));
    ck("S2 738 修复组 + 真实竞态：6 个明确入口全部响应，action guard 全程不卡住",
      CORE.every(id => responded(by("738修复", id))),
      CORE.map(id => ({ id, ...by("738修复", id).after, guard: by("738修复", id).guardProbe })));
    ck("S3 对照 737 状态 + 真实竞态：6 个入口全被吞，精确复现 L1/L2 两层残留",
      CORE.every(id => by("对照737", id).after.key === true),
      CORE.map(id => ({ id, ...by("对照737", id).after })));
    ck("S4 738 无竞态基线：6 个入口 + 2 个守卫态（指挥官责任 / 借刀杀人选牌）全正常，guard 不卡",
      [...CORE, "指挥官责任"].every(id => responded(by("738无竞态", id)))
      && by("738无竞态", "借刀杀人选牌").guardProbe === "ran",
      [...CORE, ...GUARDED].map(id => ({ id, ...by("738无竞态", id).after,
        guard: by("738无竞态", id).guardProbe })));
    ck("S5 竞态下 2 个守卫态按设计不误清挂起、但 action guard 不卡（提示可见性/手牌区 owner 守卫口径）",
      GUARDED.every(id => ["738修复", "对照737"].every(mode => by(mode, id).guardProbe === "ran"
        && by(mode, id).after.key === true)),
      GUARDED.flatMap(id => modes.map(mode => ({ mode, id,
        after: by(mode, id).after, guard: by(mode, id).guardProbe }))));
    ck("S6 全程零 JS 错误",
      errors.filter(e => !/favicon|net::ERR_FILE_NOT_FOUND/.test(e)).length === 0,
      errors.slice(0, 6));
    console.log(`\n738 挂起态竞态补漏（血墙排队入口 + 收口任务内部等待）  ${pass} 通过 / ${fail} 失败`);
    if (fail) process.exitCode = 1;
  } catch (e) { console.log("FATAL " + (e && e.stack || e)); process.exitCode = 1; }
  finally { await br.close(); }
})();
