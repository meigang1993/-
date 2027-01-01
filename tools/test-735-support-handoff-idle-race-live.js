// 735 专项实机：卡牌【支援】偶发「界面卡顿无响应」竞态复现与修复验证。
// 竞态：使用【支援】后进入 supportHandoff 挂起态，若此刻动画队列 drain 被锁界面阻断，
// BattleEffects.whenIdle() 永不 resolve；728 只给「挂起点目标」加了 skipBattleEffectsIdle，
// 支援的「手牌区选牌」「不交按钮」仍走 BattleActionGuard.runWhenIdle 默认等待 → 点击被吞。
// 用真实 publish 浏览器 + 真实 DOM 点击链，stub whenIdle 为永不 resolve 精确复现竞态；
// 对照组只撤销本轮 4 处修复（忽略两个支援入口的 skip），点队友的 728 修复保持不变。
process.env.PLAYWRIGHT_BROWSERS_PATH = process.env.PLAYWRIGHT_BROWSERS_PATH || "/data/workspace/.pw-browsers";
const path = require("path");
const { chromium } = require(require.resolve("playwright", { paths: [__dirname, "/data/workspace/repo"] }));
const HELP = require(path.join(__dirname, "..", "tests", "helpers", "preview-game.js"));
let pass = 0, fail = 0;
const ck = (n, ok, d) => { if (ok) { pass++; console.log("OK " + n); } else { fail++; console.log("FAIL " + n + (d !== undefined ? " ← " + JSON.stringify(d).slice(0, 5000) : "")); } };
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
    const run = async o => {
      const pg = await install();
      const r = await pg.evaluate(async opt => {
        const W = window, st = W.state, b = st.battle;
        const C = (name, extra) => ({ name, type: "tactic", suit: "♠", ...(extra || {}) });
        const mk = (uid, name, side, hand) => ({ uid, name, side, hp: 100, maxHp: 100,
          block: 0, hand: hand.slice(), discard: [], consumed: [], statuses: [],
          battleRelics: [], skills: [], intent: 3, ref: "", ai: "machine_grunt",
          stats: { attack: 20, magic: 10, bloodlust: 3, handLimit: 99 } });
        const shape = (arr, i, data) => { while (arr.length <= i) arr.push({});
          const u = arr[i]; for (const k of Object.keys(u)) delete u[k];
          return Object.assign(u, data); };
        // 回归战斗自带的其它单位可能留有【看破】，会随机抵消支援；截断到 2 友 1 敌。
        b.allies.length = 2; b.enemies.length = 1;
        b.locked = false; b.animQueue = []; b.played = []; b.shownPlayed = [];
        b.reactionQueue = null; b.counterTrigger = null; b.counterTriggerQueue = [];
        b.cardResumeQueue = null; b.krowRepeatResume = null; b.supportHandoff = null;
        b.supportCardIndex = null; b.selectedCardIndex = null; b.selectedSkillCard = null;
        b.pendingTargetUid = null; b.fateEyePrompt = null; b.chelseaPhantomHand = null;
        b.phase = 4; b.activeUid = "a0"; b.roundOrder = ["a0", "a1", "e0"];
        b.roundIndex = 0; b.pendingVictory = false; b.pendingDefeat = false;
        b.victoryScreen = false; b.defeat = false; b.testComplete = false;
        st.log = []; st.battleLog = [];
        const support = C("支援", { support: true, supportChoice: true,
          allyTarget: true, excludeSelf: true });
        const A0 = shape(b.allies, 0, mk("a0", "玩家", "ally",
          [support, C("闪"), C("杀"), C("看破")]));
        shape(b.allies, 1, mk("a1", "队友", "ally", []));
        shape(b.enemies, 0, mk("e0", "敌人", "enemy", []));
        b.allies.concat(b.enemies).forEach(u => {
          u.pileStats = u.pileStats || { deck: [], discard: [], consumed: [], shuffleCount: 0 };
          u.deck = u.pileStats.deck; u.discard = u.pileStats.discard;
          u.consumed = u.pileStats.consumed;
        });
        // ① 真实使用【支援】：selectCard → startSupportHandoff → useCard → supportHandoff
        W.BattleSystem.selectCard(st, 0);
        W.render();
        const hang = { handoff: !!b.supportHandoff,
          hand: A0.hand.map(c => c.name), prompt: !!document.querySelector("[data-support-handoff-skip]"),
          handNodes: document.querySelectorAll(".active-hand [data-card-index]").length };
        // ② 竞态：whenIdle 永不 resolve（挂起态 drain 被锁界面阻断的同构模拟）
        const realIdle = W.BattleEffects.whenIdle;
        if (opt.race) W.BattleEffects.whenIdle = () => new Promise(() => {});
        // 对照组：只撤销本轮两个支援入口的 skip，728 点队友修复不动
        if (opt.revert) {
          const orig = W.BattleActionGuard.runWhenIdle;
          W.BattleActionGuard.runWhenIdle = (label, task, options = {}) =>
            orig(label, task, /支援(选牌|交牌)失败/.test(label)
              ? { ...options, skipBattleEffectsIdle: false } : options);
        }
        // 点队友前必须先选中要交出的牌；本组用真实选牌结果索引，避免把
        // 「选牌入口」的竞态混进「点队友入口」的判据（728 修复对照需要）。
        if (opt.preselect) { b.supportCardIndex = 1; W.render(); }
        // ③ 真实 DOM 点击
        let clicked = "";
        if (opt.entry === "选牌") {
          const node = document.querySelectorAll(".active-hand [data-card-index]")[1];
          if (node) { node.click(); clicked = "选牌"; }
        } else if (opt.entry === "不交") {
          const btn = document.querySelector("[data-support-handoff-skip]");
          if (btn) { btn.click(); clicked = "不交"; }
        } else {
          const tgt = document.querySelector('[data-target="a1"]');
          if (tgt) { tgt.click(); clicked = "队友"; }
        }
        await new Promise(r => setTimeout(r, 450));
        W.render();
        const after = { handoff: !!b.supportHandoff, index: b.supportCardIndex,
          mateHand: b.allies[1].hand.map(c => c.name),
          log: (st.battleLog || []).map(String).join("|"),
          prompt: !!document.querySelector("[data-support-handoff-skip]"),
          locked: !!b.locked, phase: b.phase };
        W.BattleEffects.whenIdle = realIdle;
        W.BattleActionGuard.reset?.();
        return { hang, clicked, after };
      }, o);
      await pg.close();
      return r;
    };
    const cases = [];
    for (const entry of ["选牌", "不交", "队友"])
      for (const revert of [false, true])
        cases.push({ id: `${entry}/${revert ? "对照" : "修复"}`, entry, race: true,
          revert, preselect: entry === "队友" });
    cases.push({ id: "选牌/无竞态基线", entry: "选牌", race: false, revert: false });
    const R = {};
    for (const c of cases) R[c.id] = await run(c);
    const all = cases.map(c => ({ ...c, r: R[c.id] }));

    ck("S1 7 例真实 DOM 链：使用【支援】都进入 supportHandoff 挂起态、提示条与手牌区节点在位",
      all.every(x => x.r.hang.handoff && x.r.hang.prompt
        && x.r.hang.handNodes >= 3 && x.r.clicked === x.entry),
      all.map(x => ({ id: x.id, hang: x.r.hang, clicked: x.r.clicked })));

    ck("S2 修复组竞态下 3 个入口全部响应：选牌写入 supportCardIndex、不交清挂起、点队友交牌且清挂起",
      ["选牌", "不交", "队友"].every(entry => {
        const x = all.find(c => c.id === `${entry}/修复`);
        const a = x.r.after;
        return entry === "选牌" ? a.index === 1 && a.handoff
          : entry === "不交" ? !a.handoff && !a.prompt && /未交出手牌/.test(a.log)
            : !a.handoff && !a.prompt && a.mateHand.length === 1
              && /支援：.*将1张手牌交给/.test(a.log);
      }),
      ["选牌", "不交", "队友"].map(e => ({ id: `${e}/修复`,
        after: all.find(c => c.id === `${e}/修复`).r.after })));

    ck("S3 对照组精确复现旧 BUG：只撤销 4 处修复后，「选牌」「不交」点击被吞（whenIdle 永不 resolve），728 点队友仍响应",
      all.find(c => c.id === "选牌/对照").r.after.index === null
      && all.find(c => c.id === "选牌/对照").r.after.handoff
      && all.find(c => c.id === "不交/对照").r.after.handoff
      && all.find(c => c.id === "不交/对照").r.after.prompt
      && !/未交出手牌/.test(all.find(c => c.id === "不交/对照").r.after.log)
      && !all.find(c => c.id === "队友/对照").r.after.handoff
      && all.find(c => c.id === "队友/对照").r.after.mateHand.length === 1,
      all.filter(c => c.revert).map(c => ({ id: c.id, after: c.r.after })));

    ck("S4 无竞态基线仍正常：whenIdle 可 resolve 时选牌照常生效，修复未改变正常时序",
      all.find(c => c.id === "选牌/无竞态基线").r.after.index === 1,
      all.find(c => c.id === "选牌/无竞态基线").r.after);

    ck("S5 全程零 JS 错误",
      allErrors.flat().filter(e => !/favicon|net::ERR_FILE_NOT_FOUND/.test(e)).length === 0,
      allErrors.flat().slice(0, 6));
  } catch (e) { fail++; console.log("FATAL " + (e && e.stack || e)); }
  finally { await br.close(); }
  console.log(`\n735 支援挂起竞态复现与修复  ${pass} 通过 / ${fail} 失败`);
  process.exit(fail ? 1 : 0);
})();
