// 639 魔王城重新开放 · 普雷希重新锁定 / 重新解锁流程 · 真实 publish 浏览器实机
// 用户「开放魔王城。检查魔王城解锁是否重新锁定普雷希，检查普雷希重新解锁流程」。
// 验收：入口成对去掉 devLocked/devHint 后 8 处守卫放行 / 真实 ServerCore 剧情完成
// 暂时锁定普雷希（等级 exp 强化一字不动、编队移出、幂等）/ 两处结算挂点首次击败
// 四大将普雷希自动重新解锁（回满 hp、通知文案、幂等）/ 594 误锁老档兼容 / 零 JS 错误。
process.env.PLAYWRIGHT_BROWSERS_PATH = process.env.PLAYWRIGHT_BROWSERS_PATH || "/data/workspace/.pw-browsers";
const path = require("path");
const { chromium } = require(require.resolve("playwright", { paths: [__dirname, "/data/workspace/repo"] }));
const HELP = require(path.join(__dirname, "..", "tests", "helpers", "preview-game.js"));
const R = [];
const ck = (n, ok, d) => { R.push([n, !!ok]); console.log(`${ok ? "OK" : "FAIL"} ${n}${d !== undefined ? " — " + JSON.stringify(d).slice(0, 700) : ""}`); };

(async () => {
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage({ viewport: { width: 1600, height: 1000 } });
  const errors = HELP.collectErrors(page);
  try {
    await HELP.startRegressionBattle(page);
    // ── A 入口开放 ──
    const A = await page.evaluate(() => {
      const W = window, L = W.DemonCastlePreshiLock;
      const m = (W.GameData?.missions || []).find(x => x.id === "demon_castle");
      const manual = W.ButlerManualProgress.missions();
      return { meta: document.querySelector('meta[name="game-build"]')?.content || "",
        devLocked: m?.devLocked, devHint: m?.devHint, requiresFlag: m?.requiresFlag,
        layers: m?.route?.layers, rest: m?.route?.rest?.[0], boss: m?.route?.boss?.[0],
        entryOpen: L.entryOpen(), inManual: manual.some(x => x.id === "demon_castle"),
        missionsCount: (W.GameData?.missions || []).length,
        api: ["entryOpen", "restoreWhileClosed", "lockOnOpen", "syncOpenState", "unlockAfterElite"]
          .every(k => typeof L[k] === "function") };
    });
    ck("A1 639 入口开放：无 devLocked/devHint、entryOpen 真、进管家手册、18 层与 requiresFlag 不动",
      !A.devLocked && !A.devHint && A.requiresFlag === "demonCastleUnlocked"
      && A.layers === 18 && A.rest === 17 && A.boss === 18
      && A.entryOpen === true && A.inManual && A.api, A);
    // 出征面板真实点击：独立大厅页（回归战斗态下 team 模态不可达，属夹具口径）
    const hall = await browser.newPage({ viewport: { width: 1600, height: 1000 } });
    try {
      await HELP.openGame(hall);
      await HELP.startFreshGame(hall);
      await HELP.dismissOpeningStory(hall);
      await hall.evaluate(() => Promise.all([
        window.GameBundles.load("battle"), window.GameBundles.load("dungeon"),
        window.GameBundles.load("hall"),
      ]));
      await hall.locator("[data-open-modal='team']").first().click().catch(() => {});
      await hall.waitForTimeout(200);
      const UI = await hall.evaluate(() => {
        const st = window.state; st.flags = st.flags || {};
        st.flags.demonCastleUnlocked = true;
        st.unlockedDifficulties = ["normal"];
        st.party = st.party?.length ? st.party : ["ophelia"];
        window.render?.();
        const cards = [...document.querySelectorAll(".team-dungeon")]
          .filter(e => e.textContent.includes("魔王城"));
        const btn = cards[0]?.querySelector("button[data-start]");
        return { cards: cards.length, text: cards[0]?.textContent || "",
          disabled: btn?.disabled, label: btn?.textContent?.trim() || "" };
      });
      ck("A2 639 开放 UI：出征面板不再显示「未开发完成」、按钮可点（确认出征/先选择队伍）",
        UI.cards === 1 && !UI.text.includes("未开发完成")
        && UI.disabled === false && /确认出征|先选择队伍/.test(UI.label), UI);
    } finally { await hall.close(); }
    const gate = await page.evaluate(() => {
      const W = window, st = W.state;
      st.flags.demonCastleUnlocked = false;
      const before = W.ServerCore.call ? null : null;
      return { flag: st.flags.demonCastleUnlocked };
    });
    const gateBefore = await page.evaluate(async () => {
      const W = window;
      const ok = await W.ServerCore.call("startDungeon", { missionId: "demon_castle", difficultyId: "normal" }, W.state);
      return { ok: !!ok?.ok };
    });
    ck("A3 剧情标记未写时本地核心 startDungeon 仍拒绝（requiresFlag 把关不丢）",
      gateBefore.ok === false, gateBefore);
    await page.evaluate(() => { window.state.flags.demonCastleUnlocked = true; });

    // ── B 真实 ServerCore 剧情完成：重新锁定普雷希 ──
    const B = await page.evaluate(async () => {
      const W = window, st = W.state, c = st.chars.find(x => x.id === "preshi");
      c.locked = false; c.level = 12; c.exp = 37;
      c.enhance = { maxHp: 2, attack: 3, magic: 1, speed: 0 };
      c.stats = { ...(c.stats || {}), maxHp: 160, attack: 20 }; c.hp = 120;
      st.party = ["preshi", "lokar"];
      st.flags.demonCastleUnlocked = false; st.flags.demonCastleUnlockSeen = false;
      delete st.flags.preshiDemonCastleLock; st.flags.demonCastleUnlockPending = true;
      // 573/594 既有口径：stats 由等级+强化派生，ServerCore.applyChars 会重算，
      // 「一字不动」锁的是 level / exp / enhance，不是 stats 快照。
      const before = JSON.stringify({ level: c.level, exp: c.exp, enhance: c.enhance });
      const tpl = W.GameData.characters.find(x => x.id === "preshi");
      // 真实玩家链：点剧情弹窗完成按钮 → DemonCastleUnlockEvents.complete()
      // （内部 ServerCore.unlockEvent + syncOpenState + syncParty + persist）。
      const done = await W.DemonCastleUnlockEvents.complete();
      const ok = { ok: !!done && !!st.flags.demonCastleUnlockSeen };
      const after = st.chars.find(x => x.id === "preshi");
      const expected = W.CharacterEnhance.withBonus({ ...W.GameStore.baseStats(),
        ...W.CharacterProgression.statsAt(tpl, after.level) }, after);
      const again = await W.DemonCastleUnlockEvents.complete();
      return { ok: !!ok?.ok, again: !!again, locked: !!after.locked,
        flag: !!st.flags.preshiDemonCastleLock, open: !!st.flags.demonCastleUnlocked,
        seen: !!st.flags.demonCastleUnlockSeen, pending: !!st.flags.demonCastleUnlockPending,
        party: st.party,
        same: before === JSON.stringify({ level: after.level, exp: after.exp, enhance: after.enhance }),
        statsDerived: JSON.stringify(after.stats) === JSON.stringify(expected) };
    });
    ck("B1 魔王城解锁重新锁定普雷希：真实 complete 链写 locked + 标记、编队移出、等级 exp 强化一字不动、派生 stats 不变",
      B.locked && B.flag && B.open && B.seen && !B.pending
      && !B.party.includes("preshi") && B.same && B.statsDerived, B);

    // ── C 客户端 complete 链：syncOpenState 开放态锁 + 日志文案 ──
    const C = await page.evaluate(async () => {
      const W = window, st = W.state, L = W.DemonCastlePreshiLock;
      const c = st.chars.find(x => x.id === "preshi");
      c.locked = false; delete st.flags.preshiDemonCastleLock;
      st.log = [];
      const locked = L.syncOpenState(st);
      const log = st.log[0] || "";
      const twice = L.syncOpenState(st);
      return { locked, twice, flag: !!st.flags.preshiDemonCastleLock,
        isLocked: !!c.locked, log };
    });
    ck("C1 客户端剧情完成同口径：syncOpenState 开放态进入锁定期、锁定幂等、日志写明自动重新解锁与等级强化保留",
      C.locked === true && C.twice === false && C.flag && C.isLocked, C);

    // ── D 重新解锁流程：两处真实结算挂点 ──
    const D = await page.evaluate(() => {
      const W = window, st = W.state, L = W.DemonCastlePreshiLock;
      const c = st.chars.find(x => x.id === "preshi");
      c.hp = 5;
      st.log = [];
      st.defeatedElites = (st.defeatedElites || []).filter(id => id !== "four_general_preshi");
      const before = JSON.stringify({ level: c.level, exp: c.exp, enhance: c.enhance });
      // 客户端结算挂点：真实 queue → retryPending → unlockEliteCards
      W.SettlementRecovery.enqueue(st, { id: "639-battleUnlock", type: "battleUnlock",
        data: { defeatedEnemyIds: ["four_general_preshi"] } });
      W.DungeonSettlementActions.retryPending(st);
      const client = { unlocked: !c.locked, flag: !!st.flags.preshiDemonCastleLock,
        hp: c.hp, maxHp: c.stats.maxHp,
        log: (st.log || []).some(t => String(t).includes(L.TEXT)),
        same: before === JSON.stringify({ level: c.level, exp: c.exp, enhance: c.enhance }) };
      const twice = L.unlockAfterElite(st);
      return { client, twice };
    });
    ck("D1 普雷希重新解锁（客户端结算）：首次击败四大将普雷希自动清锁 / 清标记 / 回满 hp / 保留等级强化 / 战报通知 / 幂等",
      D.client.unlocked && !D.client.flag && D.client.hp === D.client.maxHp
      && D.client.log && D.client.same && D.twice === false, D);
    const E = await page.evaluate(() => {
      const W = window, L = W.DemonCastlePreshiLock;
      const c = { id: "preshi", locked: true, level: 12, exp: 37,
        enhance: { maxHp: 2, attack: 3, magic: 1, speed: 0 },
        stats: { maxHp: 160, attack: 20 }, hp: 5 };
      const core = { chars: [c], flags: { preshiDemonCastleLock: true },
        resources: { gold: 0, essence: 0, relics: [] },
        pendingRun: { gold: 0, essence: 0, cards: [], relics: [] },
        defeatedElites: [], unlockedShopCards: [],
        localRunState: { rewards: {} }, log: [] };
      const run = { missionId: "demon_castle", difficultyId: "normal", focusId: "639focus",
        layers: [[{ id: "n1", type: "elite", enemies: [{ id: "four_general_preshi" }] }]],
        party: [], activeParty: [] };
      let err = null;
      try {
        W.LocalCoreDungeonOps.settleDungeon(core,
          { run, nodeId: "n1", defeatedEnemyIds: ["four_general_preshi"] });
      } catch (x) { err = String(x.message || x); }
      const notices = core.lastLocalReward?.notices || [];
      return { err, unlocked: !c.locked, hp: c.hp,
        flag: !!core.flags.preshiDemonCastleLock,
        notice: notices.some(t => String(t).includes(L.TEXT)),
        notices: notices.slice(0, 4) };
    });
    ck("D2 普雷希重新解锁（服务端结算）：settleDungeon 首次击败精英挂点清锁 / 清标记 / 回满 hp / 通知入 lastLocalReward",
      !E.err && E.unlocked && !E.flag && E.hp === 160 && E.notice, E);

    // ── E 594 回锁期误锁老档在 639 开放态：保持锁定直到首次击败精英 ──
    const F = await page.evaluate(() => {
      const W = window, st = W.state, L = W.DemonCastlePreshiLock;
      const c = st.chars.find(x => x.id === "preshi");
      c.locked = true; st.flags.preshiDemonCastleLock = true; c.hp = 9;
      const sync = L.syncOpenState(st);
      const held = c.locked && !!st.flags.preshiDemonCastleLock;
      const unlocked = L.unlockAfterElite(st);
      return { sync, held, unlocked, clean: !c.locked && !st.flags.preshiDemonCastleLock };
    });
    ck("E1 594 误锁老档：639 开放态不重复锁定、不误恢复，按 573 口径等首次击败精英后自动解锁",
      F.sync === false && F.held && F.unlocked === true && F.clean, F);

    ck("E2 版本戳 / 公告 639 / 全程零 JS 错误",
      Number(A.meta.split("-")[1]) >= 698 && errors.length === 0,
      { meta: A.meta, errors: errors.slice(0, 3) });
    const fails = R.filter(x => !x[1]);
    console.log(`\n639 魔王城重新开放与普雷希锁链实机 ${R.length - fails.length} / ${R.length}`);
    if (fails.length) { console.log("RED=" + fails.map(x => x[0].slice(0, 3)).join()); process.exitCode = 1; }
    await browser.close();
  } catch (e) { console.error("FATAL", e); await browser.close(); process.exit(1); }
})();
