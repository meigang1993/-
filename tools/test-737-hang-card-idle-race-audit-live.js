// 737 综合实机：其它「选牌 → 点目标 / 不交 / 放弃」挂起态卡牌与技能，是否同有
// 735【支援】那类「挂起态排队入口等 BattleEffects.whenIdle() 永不 resolve」竞态。
// 普查对象（真实 publish DOM 链）：次元转移、半魅魔血、新月之歌、收获分享、
// 指挥官责任、萌虎慰劳、血之狂暴、支援（735 基准）。
// 三组口径：修复组（默认 skip，记录 runWhenIdle 的 skip 实参）/ 对照+竞态
// （强制 skip=false 且 stub whenIdle 永不 resolve，模拟 737 修复前）/ 对照+无竞态。
process.env.PLAYWRIGHT_BROWSERS_PATH = process.env.PLAYWRIGHT_BROWSERS_PATH || "/data/workspace/.pw-browsers";
const path = require("path");
const { chromium } = require(require.resolve("playwright", { paths: [__dirname, "/data/workspace/repo"] }));
const HELP = require(path.join(__dirname, "..", "tests", "helpers", "preview-game.js"));
let pass = 0, fail = 0;
const ck = (n, ok, d) => { if (ok) { pass++; console.log("OK " + n); } else { fail++; console.log("FAIL " + n + (d !== undefined ? " ← " + JSON.stringify(d).slice(0, 6000) : "")); } };
(async () => {
  const br = await chromium.launch({ headless: true, args: ["--no-sandbox"] });
  const allErrors = [];
  try {
    const install = async () => {
      const pg = await br.newPage({ viewport: { width: 1600, height: 1000 } });
      allErrors.push(HELP.collectErrors(pg));
      await HELP.startRegressionBattle(pg);
      return pg;
    };
    const R = await (async () => {
      const pg = await install();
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
        const KEYS = ["supportHandoff", "dimensionTransfer", "kaiichiShare",
          "newMoonShare", "millerShare", "cadicisResponsibility", "gerdaComfort",
          "romanRagePicker", "opheliaGuard", "ailengDrillPicker",
          "catherineStealPicker", "chelseaPhantomHand", "fateEyePrompt",
          "noaCharmDiscard", "thunderHammer", "karunaBubble"];
        // 每个 case：挂起键 / 真实提示条按钮 / 响应判据（修复后应达成的可观测变化）
        const CASES = [
          { id: "次元转移", key: "dimensionTransfer",
            prompt: { mannyUid: "a0", unitUid: "e0", pickedIndex: null },
            entry: "card" },
          { id: "半魅魔血", key: "kaiichiShare",
            prompt: { unitUid: "a0", maxCount: 3 },
            entry: "skip", skip: "[data-kaiichi-share-skip]", expect: r => !r.key },
          { id: "新月之歌", key: "newMoonShare",
            prompt: { unitUid: "a0", count: 2, indexes: [] },
            entry: "skip", skip: "[data-new-moon-skip]",
            expect: r => !r.key && /不交出新月之歌/.test(r.log) },
          { id: "收获分享", key: "millerShare",
            prompt: { unitUid: "a0", count: 2, indexes: [], cards: [] },
            entry: "card", limit: 2, phase: 5, ref: "miller",
            skills: [{ name: "收获分享" }] },
          { id: "指挥官责任", key: "cadicisResponsibility",
            prompt: { cadicisUid: "a0", remaining: 1 },
            entry: "skip", skip: "[data-cadicis-responsibility-skip]",
            expect: r => !r.key && /指挥官责任本次不发动/.test(r.log) },
          { id: "萌虎慰劳", key: "gerdaComfort",
            prompt: { unitUid: "a0" },
            entry: "skip", skip: "[data-gerda-comfort-skip]",
            expect: r => !r.key && /放弃发动萌虎慰劳/.test(r.log) },
          { id: "血之狂暴", key: "romanRagePicker",
            prompt: { uid: "a0" },
            entry: "skip", skip: "[data-roman-rage-skip]",
            expect: r => !r.key && /放弃发动血之狂暴/.test(r.log) },
          { id: "支援(735基准)", key: "supportHandoff",
            prompt: { unitUid: "a0" },
            entry: "skip", skip: "[data-support-handoff-skip]",
            expect: r => !r.key && /未交出手牌/.test(r.log) },
        ];
        const MODES = ["修复组", "对照+竞态", "对照+无竞态"];
        const rounds = [];
        for (const mode of MODES) for (const c of CASES) {
          // 每轮彻底重置：2 友 1 敌、清空全部挂起键与动画/续跑队列。
          b.allies.length = 2; b.enemies.length = 1;
          b.locked = false; b.animQueue = []; b.played = []; b.shownPlayed = [];
          b.reactionQueue = null; b.counterTrigger = null; b.counterTriggerQueue = [];
          b.cardResumeQueue = null; b.krowRepeatResume = null;
          KEYS.forEach(k => { b[k] = null; });
          b.supportCardIndex = null; b.supportCardIndex = null;
          b.selectedCardIndex = null; b.selectedSkillCard = null;
          b.pendingTargetUid = null; b.phase = 4; b.activeUid = "a0";
          b.roundOrder = ["a0", "a1", "e0"]; b.roundIndex = 0;
          b.pendingVictory = false; b.pendingDefeat = false; b.victoryScreen = false;
          b.defeat = false; b.testComplete = false; st.log = []; st.battleLog = [];
          shape(b.allies, 0, mk("a0", "玩家", "ally", [C("闪"), C("杀"), C("看破")]));
          shape(b.allies, 1, mk("a1", "队友", "ally", []));
          shape(b.enemies, 0, mk("e0", "敌人", "enemy", []));
          b.allies.concat(b.enemies).forEach(u => {
            u.pileStats = u.pileStats || { deck: [], discard: [], consumed: [], shuffleCount: 0 };
            u.deck = u.pileStats.deck; u.discard = u.pileStats.discard;
            u.consumed = u.pileStats.consumed;
          });
          // 每轮深拷贝挂起态快照：选牌态会写回 prompt 内部字段，复用同一对象
          // 会把上一组选牌结果带进对照组，造成「点击被吞」误判。
          b[c.key] = JSON.parse(JSON.stringify(c.prompt));
          if (c.limit) b.allies[0].stats.handLimit = c.limit;
          if (c.phase) b.phase = c.phase;
          if (c.ref) b.allies[0].ref = c.ref;
          if (c.skills) b.allies[0].skills = c.skills;
          b.locked = true;
          // 738 后 waitEffects 改走 whenIdleSafe，上一轮 drain 可能与本轮重置交叠，
          // 残留 animQueue/draining 会让 responsibilityVisible 判提示不可见；
          // 夹具按「每轮独立战斗」口径显式清动画 runtime，再挂起渲染。
          W.BattleEffects.cancel?.(st);
          b.animQueue = [];
          W.BattleActionGuard.reset?.(); W.render();
          const hang = { key: !!b[c.key],
            tip: (document.querySelector(".discard-prompt")?.textContent || "").slice(0, 60),
            control: c.entry === "skip" ? !!document.querySelector(c.skip) : true,
            cards: document.querySelectorAll(".active-hand [data-card-index]").length };
          // 记录排队入口的 skip 实参，验证 737 默认语义覆盖到每个类似卡牌。
          const origRun = W.BattleActionGuard.runWhenIdle;
          const idleOpts = [];
          W.BattleActionGuard.runWhenIdle = (label, task, options = {}) => {
            idleOpts.push({ label, skip: !!options.skipBattleEffectsIdle });
            return origRun(label, task, options);
          };
          const realIdle = W.BattleEffects.whenIdle;
          if (mode !== "修复组") {
            // 对照组模拟修复前：挂起态排队入口仍等动画链空闲。
            W.BattleActionGuard.runWhenIdle = (label, task, options = {}) => {
              idleOpts.push({ label, skip: false });
              return origRun(label, task, { ...options, skipBattleEffectsIdle: false });
            };
          }
          if (mode === "对照+竞态") W.BattleEffects.whenIdle = () => new Promise(() => {});
          const node = c.entry === "skip"
            ? document.querySelector(c.skip)
            : document.querySelectorAll(".active-hand [data-card-index]")[0];
          const clicked = !!node;
          if (node) {
            if (c.key === "gerdaComfort") {
              node.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true }));
            } else node.click();
          }
          const waitMs = mode === "对照+无竞态" ? 650 : 320;
          for (let i = 0; i < Math.ceil(waitMs / 40); i++) {
            W.render(); await new Promise(res => setTimeout(res, 40));
          }
          W.render();
          const after = { key: !!b[c.key],
            tip: (document.querySelector(".discard-prompt")?.textContent || "").slice(0, 60),
            log: (st.battleLog || []).map(String).join("|"),
            cost: b.dimensionTransfer?.costIndex ?? null,
            millerPicked: b.millerShare?.indexes?.length ?? 0 };
          rounds.push({ mode, id: c.id, key: c.key, entry: c.entry,
            hang, clicked, idleOpts, after });
          W.BattleEffects.whenIdle = realIdle;
          W.BattleActionGuard.runWhenIdle = origRun;
          W.BattleActionGuard.reset?.();
        }
        return rounds;
      });
      await pg.close();
      return r;
    })();
    const CASES = [...new Set(R.map(x => x.id))];
    const by = (mode, id) => R.find(x => x.mode === mode && x.id === id);
    const expectOf = id => ({ "次元转移": r => /已选择黑色牌/.test(r.tip),
      "半魅魔血": r => !r.key,
      "新月之歌": r => !r.key && /不交出新月之歌/.test(r.log),
      "收获分享": r => r.millerPicked >= 1,
      "指挥官责任": r => !r.key && /指挥官责任本次不发动/.test(r.log),
      "萌虎慰劳": r => !r.key && /放弃发动萌虎慰劳/.test(r.log),
      "血之狂暴": r => !r.key && /放弃发动血之狂暴/.test(r.log),
      "支援(735基准)": r => !r.key && /未交出手牌/.test(r.log) })[id];

    ck("S1 8 类类似挂起态 × 3 组 = 24 轮真实 DOM 链：挂起键、提示条/控件与手牌区节点全都真实挂载",
      R.length === 24 && R.every(x => x.hang.key && x.hang.control && x.hang.cards >= 3
        && x.clicked && x.hang.tip.length > 0),
      R.filter(x => !x.hang.key || !x.hang.control || !x.clicked || !x.hang.tip)
        .map(x => ({ mode: x.mode, id: x.id, hang: x.hang, clicked: x.clicked })));

    ck("S2 修复组：8 个类似卡牌/技能挂起入口全部响应（选牌/不交/放弃），735 支援基准仍绿",
      CASES.every(id => expectOf(id)(by("修复组", id).after)),
      CASES.map(id => ({ id, after: by("修复组", id).after })));

    ck("S3 对照+竞态：8 个入口全部被吞，精确复现 737 修复前同类竞态 BUG（whenIdle 永不 resolve）",
      CASES.every(id => !expectOf(id)(by("对照+竞态", id).after)),
      CASES.map(id => ({ id, after: by("对照+竞态", id).after })));

    ck("S4 对照+无竞态：同样旧代码但动画链可空闲时全部响应，证明卡住是竞态命中才发作（偶发）",
      CASES.every(id => expectOf(id)(by("对照+无竞态", id).after)),
      CASES.map(id => ({ id, after: by("对照+无竞态", id).after })));

    ck("S5 运行时排队实参：修复组每次 runWhenIdle 都带 skipBattleEffectsIdle=true，对照组全为 false",
      R.filter(x => x.mode === "修复组").every(x => x.idleOpts.length > 0
        && x.idleOpts.every(o => o.skip))
      && R.filter(x => x.mode.startsWith("对照")).every(x => x.idleOpts.length > 0
        && x.idleOpts.every(o => !o.skip)),
      R.map(x => ({ mode: x.mode, id: x.id, idleOpts: x.idleOpts })));

    ck("S6 全程零 JS 错误",
      allErrors.flat().filter(e => !/favicon|net::ERR_FILE_NOT_FOUND/.test(e)).length === 0,
      allErrors.flat().slice(0, 6));
  } catch (e) { fail++; console.log("FATAL " + (e && e.stack || e)); }
  finally { await br.close(); }
  console.log(`\n737 类似卡牌挂起态竞态普查  ${pass} 通过 / ${fail} 失败`);
  process.exit(fail ? 1 : 0);
})();
