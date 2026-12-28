// 705 实机：埃米尔完整解锁流程 + 解锁事件能否点击 + 点 X 是否也能解锁。
// 真实 publish 浏览器 DOM 点击，覆盖：击败魔后艾恩 → 回大厅自动排队 → 完成按钮 / X
// 等价开放兑换 → 防重 → 孕育殿堂真实花 100 精华唤醒 → 服务端绕过守卫 → 手册/羁绊。
process.env.PLAYWRIGHT_BROWSERS_PATH = process.env.PLAYWRIGHT_BROWSERS_PATH || "/data/workspace/.pw-browsers";
const path = require("path");
const { chromium } = require(require.resolve("playwright", { paths: [__dirname, "/data/workspace/repo"] }));
const HELP = require(path.join(__dirname, "..", "tests", "helpers", "preview-game.js"));
const sleep = ms => new Promise(r => setTimeout(r, ms));
let pass = 0, fail = 0;
const ck = (n, ok, d) => { if (ok) { pass++; console.log("OK " + n); } else { fail++; console.log("FAIL " + n + (d !== undefined ? " ← " + JSON.stringify(d).slice(0, 2200) : "")); } };
const MODAL = "emilAwakeningUnlock", BTN = "data-emil-awakening-unlock-complete";
(async () => {
  const br = await chromium.launch({ headless: true, args: ["--no-sandbox"] });
  const p = await br.newPage({ viewport: { width: 1600, height: 1000 } });
  const errors = HELP.collectErrors(p);
  try {
    await HELP.startRegressionBattle(p);
    const reset = () => p.evaluate(() => {
      const s = window.state;
      s.chars.forEach(c => { c.locked = !(c.id === "lokar" || c.id === "besta_doll"); });
      // 既有「别墅重逢」链记为已完成，避免 triggerAll 先弹别的剧情（678 同款）。
      s.flags = { lukaUnlockSeen: true }; s.defeatedElites = [];
      s.unlockEvents = { version: 2, completed: {} };
      s.bounties = []; s.pendingBountyRewards = []; s.butlerManual = false;
      s.party = ["lokar", "besta_doll"]; s.adv = null; s.hallModal = null;
      s.battle = null; s.explore = null; s.view = "hall"; s.resources.essence = 200;
      s.codexFlashId = null;
      window.render?.();
    });
    const snapshot = () => p.evaluate(() => {
      const s = window.state, c = s.chars.find(x => x.id === "emil");
      return { modal: s.hallModal, locked: c?.locked,
        seen: !!s.flags?.emilUnlockSeen, nursery: !!s.flags?.emilNurseryUnlocked,
        pending: !!s.flags?.emilUnlockPending,
        completed: !!s.unlockEvents?.completed?.emil_awakening,
        log: s.log?.[0] || "" };
    });

    // ── A. 真实触发链：首次击败魔后艾恩 → 回大厅自动排队剧情 ──
    await reset(); await sleep(150);
    const A = await p.evaluate(() => {
      const s = window.state, W = window;
      // 通关结算挂点：只置 pending，不抢已有弹窗
      const run = { complete: true, activeParty: [...s.party], defeatedElites: ["demon_queen_ein"] };
      // 通关结算时首杀已入 defeatedElites，再走 finish 挂点只置 pending。
      s.defeatedElites.push("demon_queen_ein");
      const clearOk = W.EmilUnlockEvents.triggerClear(s, run);
      const pendingAfterClear = !!s.flags.emilUnlockPending;
      // 回大厅 render 由 triggerAll / triggerPending 链式补弹
      window.render?.();
      return { clearOk, pendingAfterClear, modal: s.hallModal,
        pending: !!s.flags.emilUnlockPending,
        seen: !!s.flags.emilUnlockSeen,
        locked: s.chars.find(c => c.id === "emil")?.locked };
    });
    ck("S1 击败魔后艾恩后 triggerClear 置 pending，回大厅 render 自动排 emilAwakeningUnlock（不手设弹窗）",
      A.clearOk && A.pendingAfterClear && A.modal === MODAL
      && A.pending && !A.seen && A.locked === true, A);
    const dlg = p.locator(".villa-modal .adv-event");
    const DOM = { title: await dlg.locator("h2").textContent().catch(() => ""),
      speaker: await dlg.locator(".adv-name").textContent().catch(() => ""),
      x: await p.locator(".villa-modal .info-close[data-close-modal]").count(),
      lines: await dlg.locator(".adv-line, .adv-text").count() };
    ck("S2 解锁事件弹窗真实渲染：标题/说话人艾尔拉娜/X 按钮齐全",
      DOM.title.includes("恶魔觉醒者来访") && DOM.speaker.includes("艾尔拉娜")
      && DOM.x === 1, DOM);

    // ── B. 完成按钮 / 点 X 两模式逐项对比 ──
    const R = {};
    for (const mode of ["button", "close"]) {
      await reset();
      await p.evaluate(({ modal }) => {
        const s = window.state;
        s.defeatedElites.push("demon_queen_ein"); s.flags.emilUnlockPending = true;
        s.hallModal = modal; window.render?.();
      }, { modal: MODAL });
      if (mode === "button") {
        const skip = p.locator("[data-adv-skip]");
        if (await skip.count()) await skip.click();
        const b = p.locator(`[${BTN}]`);
        R[mode] = { btn: await b.count() };
        if (await b.count()) await b.click(); else R[mode].err = "完成按钮未渲染";
      } else {
        const x = p.locator(".villa-modal .info-close[data-close-modal]");
        R[mode] = { x: await x.count() };
        if (await x.count()) await x.click(); else R[mode].err = "X 未渲染";
      }
      await sleep(420);
      Object.assign(R[mode], await snapshot());
    }
    const good = r => r.modal === null && r.completed && r.seen && r.nursery
      && !r.pending && r.locked === true && /孕育殿堂/.test(r.log);
    ck("S3 完成按钮可点击：写剧情进度/兑换资格、清 pending 与弹窗，但不直接入队",
      good(R.button) && R.button.btn === 1, R.button);
    ck("S4 点 X 关闭与完成按钮等价，结果逐项一致（同开放 100 精华兑换）",
      good(R.close) && R.close.x === 1
      && ["modal", "locked", "seen", "nursery", "pending", "completed"]
        .every(k => R.close[k] === R.button[k]), R);
    const repeat = await p.evaluate(() => { const s = window.state;
      s.view = "hall"; s.hallModal = null; window.render?.();
      return { modal: s.hallModal, pending: !!s.flags.emilUnlockPending }; });
    ck("S5 点 X 完成后 render 不重弹（656 四处登记纪律生效）",
      repeat.modal === null && !repeat.pending, repeat);

    // ── C. 孕育殿堂真实点击花 100 精华唤醒 ──
    const N = await p.evaluate(() => {
      const s = window.state;
      s.resources.essence = 200; s.view = "nursery"; window.render?.();
      const btn = document.querySelector('[data-unlock="emil"]');
      return { has: !!btn, disabled: btn?.disabled,
        cost: s.chars.find(c => c.id === "emil")?.unlockCost,
        flag: s.chars.find(c => c.id === "emil")?.unlockFlag };
    });
    ck("S6 剧情开放后孕育殿堂出现 100 精华唤醒按钮（可点、unlockFlag 同源）",
      N.has && !N.disabled && N.cost === 100 && N.flag === "emilNurseryUnlocked", N);
    await p.locator('[data-unlock="emil"]').click();
    await sleep(380);
    const N2 = await p.evaluate(() => {
      const s = window.state, c = s.chars.find(x => x.id === "emil");
      return { locked: c?.locked, essence: s.resources.essence };
    });
    ck("S7 真实点击唤醒扣 100 精华并解锁埃米尔（X 路径结果同样可达）",
      N2.locked === false && N2.essence === 100, N2);

    // ── D. 服务端纵深守卫：未开放时不能绕过剧情直接兑换 ──
    const block = await p.evaluate(async () => {
      const W = window, s = W.state;
      s.flags = {}; s.chars.find(c => c.id === "emil").locked = true;
      s.resources.essence = 200;
      const r = await W.ServerCore.call("unlockChar", { id: "emil" }, s);
      return { changed: r?.changed, ok: r?.ok,
        locked: s.chars.find(c => c.id === "emil").locked,
        essence: s.resources.essence };
    });
    ck("S8 服务端通用 unlockFlag 守卫：剧情未开放时拒绝绕过兑换（678 修复口径）",
      !block.changed && block.locked === true && block.essence === 200, block);

    // ── E. 管家手册与羁绊任务池含埃米尔（686 回归） ──
    const M = await p.evaluate(() => {
      const W = window, s = W.state, T = W.BountyTasks;
      s.chars.find(c => c.id === "emil").locked = false;
      const list = W.ButlerManualProgress?.heroList?.(s) || [];
      const G = W.BountyTaskGenerator({ prepareTask: T.prepareTask });
      const seen = new Set(); const invalid = [];
      for (let i = 0; i < 400; i++) {
        const t = T.generate(s, { hunt: new Set(), bond: new Set() });
        if (t?.type === "bond") { seen.add(t.charId); if (!G.isUnlockedBond(s, t)) invalid.push(t.charId); }
      }
      return { total: W.GameData.characters.length,
        list: list.length, emil: !!list.find(h => h.id === "emil"),
        taskIds: [...seen], invalid };
    });
    ck("S9 管家手册分母 42 含埃米尔；羁绊任务池动态覆盖且 isUnlockedBond 有效",
      M.total === 42 && M.list === 42 && M.emil
      && M.taskIds.includes("emil") && M.invalid.length === 0, M);
    const bad = HELP.relevantErrors(errors);
    ck("S10 全流程零 JS 错误", bad.length === 0, bad);
  } catch (e) { console.log("FATAL " + String(e.stack || e).slice(0, 2400)); fail++; }
  finally { await br.close(); }
  console.log("\n705 埃米尔解锁流程 / 事件点击与 X 等价实机  " + pass + " 通过 / " + fail + " 失败");
  if (fail) process.exit(1);
})();
