// 400 复查三 · 【兽女王之命】「把额外回合给其他角色」残留专项
// 真实 publish file:// 连续流转 2 轮，重点检查：被授予额外回合的队友身上 /
// battle 级五个一次性标记 / 格尔达的跳过标签 / 行动顺序 / 存档，是否残留。
process.env.PLAYWRIGHT_BROWSERS_PATH = process.env.PLAYWRIGHT_BROWSERS_PATH
  || "/data/workspace/.pw-browsers";
const path = require("path");
const { chromium } = require("playwright");
const ROOT = path.join(__dirname, "..");
const { dismissOpeningStory, collectErrors, startRegressionBattle } = require(
  path.join(ROOT, "tests", "helpers", "preview-game.js"));

const SKILL_TEXT = "非锁定技，准备阶段，你可以跳过本回合的出牌阶段。若如此做，本回合结束时，你令我方一名其他角色获得一个额外回合。";
const KEYS = ["awaitingQueenDecreeUid", "queenDecree", "queenDecreeSkipUid",
  "queenDecreeExtraUid", "queenDecreePrompted"];
let pass = 0, fail = 0;
const check = (name, ok, extra) => {
  if (ok) { pass += 1; console.log(`✅ ${name}`); }
  else { fail += 1; console.log(`❌ ${name}${extra !== undefined ? "  ← " + JSON.stringify(extra) : ""}`); }
};

const initTpl = `(() => {
  const st = window.state, b = st.battle;
  b.animQueue = []; b.locked = false; b.thinkingUid = null;
  delete b._startPhaseToken; delete b.endPhaseStep; delete b.endPhaseUnitUid;
  delete b.prepareStep; delete b.prepareUnitUid;
  ['gerdaComfort','newMoonShare','kaiichiShare','millerShare','dimensionTransfer',
   'opheliaGuard','cadicisResponsibility','recklessPrompt','supportHandoff',
   'reactionQueue','_reactionFlushing',
   'queenDecree','queenDecreeSkipUid','queenDecreeExtraUid','queenDecreePrompted',
   'awaitingExtractUid','awaitingMimicUid','awaitingSpeedAssaultUid',
   'awaitingQueenDecreeUid','romanRagePicker'].forEach(k => delete b[k]);
  b.selectedCardIndex = null; b.selectedSkillCard = null;
  b.pendingTargetUid = null; b.pendingTargetUids = null;
  b.allies.concat(b.enemies).forEach(u => {
    u.hp = 9999; u.maxHp = 9999; u.statuses = [];
    u.skipPlayPhase = false; delete u.skipPlayReason;
    u.noResponse = false; delete u.noResponseReason;
    // 手牌上限调高，跳过出牌后不会挂起弃牌阶段（测试场景噪音，非技能 BUG）。
    u.stats = u.stats || {}; u.stats.handLimit = 99;
    (u.hand || []).forEach(c => { delete c._pendingDraw; });
  });
  const g = b.allies[0];
  g.ref = "gerda"; g.name = "格尔达";
  g.skills = [{ name: "兽女王之命", type: "trigger", icon: "🔵",
    text: ${JSON.stringify(SKILL_TEXT)} }];
  const mate = b.allies[1];
  mate.ref = "other_hero"; mate.name = "队友B";
  // 确保队友身上没有任何 unit 级 decree/skip 残留（干净起点）
  Object.keys(mate).filter(k => /queen|decree/i.test(k)).forEach(k => delete mate[k]);
  b.activeUid = g.uid; b.phase = 1;
  b.awaitingQueenDecreeUid = g.uid; b.queenDecreePrompted = true;
  window.__allLogs = [];
  if (!window.__allLogsWrapped) {
    const orig = window.BattleLog.add;
    window.BattleLog.add = function (s, t) {
      window.__allLogs.push(String(t)); return orig.apply(this, arguments);
    };
    window.__allLogsWrapped = true;
  }
  window.render();
  return { gerda: g.uid, mate: mate.uid,
    roundOrder: b.roundOrder.slice(), roundNo: b.roundNo, turn: b.turn };
})()`;

const snapTpl = `(() => {
  const b = window.state.battle, g = b.allies[0], m = b.allies[1];
  const keys = ${JSON.stringify(KEYS)};
  // 只收「真值残留」：used*=false / null 是该角色正常状态，不是标签串过来。
  const unitResidue = u => Object.keys(u)
    .filter(k => /queen|decree|romanRage/i.test(k) && !!u[k])
    .map(k => k + "=" + String(u[k]));
  return {
    phase: b.phase, active: b.activeUid, roundNo: b.roundNo, turn: b.turn,
    roundOrder: b.roundOrder.slice(),
    left: keys.filter(k => b[k] != null),
    gSkip: !!g.skipPlayPhase, gReason: g.skipPlayReason || null,
    mSkip: !!m.skipPlayPhase, mReason: m.skipPlayReason || null,
    gUnitResidue: unitResidue(g), mUnitResidue: unitResidue(m),
    locked: !!b.locked,
    panel: (document.querySelector(".hand-panel")?.textContent || ""),
    logs: (window.__allLogs || []).slice(),
  };
})()`;

const driveTpl = `(() => {
  const b = window.state.battle;
  if (!b) return "NO_BATTLE";
  if (b.defeat || b.pendingDefeat || b.pendingVictory || b.victoryScreen
    || b.testComplete) return "BATTLE_END";
  const now = Date.now();
  if (window.__lastActionAt && now - window.__lastActionAt < 420) return "WAIT";
  const act = (node, label) => {
    if (!node) return null;
    window.__lastActionAt = now; node.click(); return label;
  };
  const g = b.allies[0];
  if (b.phase === 1 && b.awaitingQueenDecreeUid === g.uid) {
    if (window.__stopLaunching) {
      return act(document.querySelector(".hand-panel [data-skip-extract]"),
        "SKIP_EXTRA") || "SKIP_EXTRA_NO_NODE";
    }
    return act(document.querySelector(
      '.ally-row .unit[data-target="' + b.allies[1].uid + '"]'),
      "LAUNCH") || "LAUNCH_NO_NODE";
  }
  const revealPick = document.querySelector(
    "[data-hand-reveal-pick]:not([disabled])");
  if (revealPick) {
    window.__lastActionAt = now;
    revealPick.dispatchEvent(new PointerEvent("pointerdown",
      { bubbles: true, cancelable: true }));
    return "REVEAL_PICK";
  }
  const revealClose = document.querySelector("[data-hand-reveal-close]");
  if (revealClose) {
    window.__lastActionAt = now;
    revealClose.dispatchEvent(new PointerEvent("pointerdown",
      { bubbles: true, cancelable: true }));
    return "REVEAL_CLOSE";
  }
  const responseButtons = [
    "[data-counter-trigger-skip]", "[data-manual-dodge-cancel]",
    "[data-reckless-cancel]", "[data-landmine-rps-skip]", "[data-deflect-choice]",
    "[data-risa-eye-choice]", "[data-landmine-rps-choice]",
    "[data-deflect-result-confirm]", "[data-risa-eye-result-confirm]",
    "[data-landmine-rps-result-confirm]",
  ].map(sel => document.querySelector(sel)).find(Boolean);
  if (responseButtons) return act(responseButtons, "RESPONSE");
  const pending = b.awaitingExtractUid || b.awaitingMimicUid
    || b.awaitingSpeedAssaultUid || b.recklessPrompt;
  if (pending) {
    return act(document.querySelector(".hand-panel [data-skip-extract]"),
      "SKIP_PROMPT") || "SKIP_PROMPT_NO_NODE";
  }
  const other = ["[data-new-moon-skip]", "[data-kaiichi-share-skip]",
    "[data-cadicis-responsibility-skip]", "[data-dimension-transfer-skip]",
    "[data-support-handoff-skip]", "[data-aileng-drill-skip]",
    "[data-catherine-receiver-skip]", "[data-mieryula-skip]",
    "[data-gerda-comfort-skip]"]
    .map(sel => document.querySelector(sel)).find(Boolean);
  if (other) return act(other, "SKIP_OTHER");
  if (b.phase === 5) {
    const n = document.querySelector("[data-confirm-discard]");
    if (n && !n.disabled) return act(n, "CONFIRM_DISCARD");
  }
  const actor = b.allies.concat(b.enemies).find(u => u.uid === b.activeUid);
  if (b.phase === 4 && !b.locked && actor?.side === "ally") {
    const n = document.querySelector("[data-end-play]");
    if (n && !n.disabled) return act(n, "END_PLAY");
  }
  return "WAIT";
})()`;

(async () => {
  const browser = await chromium.launch({ headless: true, args: ["--no-sandbox"] });
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  const errors = collectErrors(page);
  try {
    await page.goto("file://" + path.join(ROOT, "publish", "index.html"));
    await page.locator("#view").waitFor({ state: "visible" });
    await page.locator("[data-start-game]").click();
    await dismissOpeningStory(page);
    await page.locator(".villa-hall").waitFor({ state: "visible" });
    await startRegressionBattle(page);

    const s0 = await page.evaluate(initTpl);
    console.log("初始 =", JSON.stringify(s0));
    const extraStarts = [];      // 队友额外回合开始快照
    const mateTurnSnaps = [];    // 队友回合进行中的所有快照
    let lastActive = s0.gerda, lastLaunchCount = 0, lastExtraCount = 0;
    let stopSent = false;
    const actions = [];
    const deadline = Date.now() + 75000;

    while (Date.now() < deadline) {
      const action = await page.evaluate(driveTpl);
      if (action !== "WAIT") actions.push(action);
      await page.waitForTimeout(140);
      const snap = await page.evaluate(snapTpl);
      const launches = snap.logs.filter(t => t.includes("发动兽女王之命，跳过本回合出牌阶段")).length;
      const extras = snap.logs.filter(t => t.includes("因兽女王之命获得一个额外回合")).length;
      if (launches >= 2 && !stopSent) {
        await page.evaluate(() => { window.__stopLaunching = true; });
        stopSent = true;
      }
      // 队友额外回合「真正开始」的瞬间
      if (snap.active === s0.mate && lastActive !== s0.mate
        && extras > lastExtraCount) {
        extraStarts.push(snap);
        console.log(`额外回合 ${extraStarts.length} 开始 =`, JSON.stringify({
          roundNo: snap.roundNo, turn: snap.turn, phase: snap.phase,
          left: snap.left, gSkip: snap.gSkip, gReason: snap.gReason,
          mSkip: snap.mSkip, mReason: snap.mReason,
          mUnitResidue: snap.mUnitResidue }));
        lastExtraCount = extras;
      }
      if (snap.active === s0.mate) mateTurnSnaps.push(snap);
      lastActive = snap.active;
      if (extras >= 2 && snap.active !== s0.mate
        && snap.roundNo > extraStarts[extraStarts.length - 1]?.roundNo) break;
    }

    console.log("actions =", JSON.stringify(actions.slice(0, 40)));
    check("A1 真实流转 2 次发动、2 次授予队友额外回合",
      extraStarts.length >= 2, { extraStarts: extraStarts.length,
        launches: actions.filter(a => a === "LAUNCH").length });

    check("A2 队友额外回合开始时：battle 级 5 个一次性标记全清",
      extraStarts.every(s => s.left.length === 0),
      extraStarts.map(s => s.left));

    check("A3 队友（其他角色）身上没有 skipPlayPhase / 兽女王之命标签 / decree 残留",
      extraStarts.every(s => !s.mSkip && s.mReason === null
        && s.mUnitResidue.length === 0)
      && mateTurnSnaps.every(s => !s.mSkip && s.mUnitResidue.length === 0),
      { starts: extraStarts.map(s => ({ mSkip: s.mSkip, mReason: s.mReason,
        mUnitResidue: s.mUnitResidue })),
        midTurnBad: mateTurnSnaps.filter(s => s.mSkip || s.mUnitResidue.length)
          .map(s => ({ turn: s.turn, mSkip: s.mSkip, mUnitResidue: s.mUnitResidue })) });

    check("A4 队友回合里手牌面板不显示「本回合跳过出牌阶段」（格尔达标签没串过来）",
      mateTurnSnaps.every(s => !s.panel.includes("本回合跳过出牌阶段")),
      mateTurnSnaps.filter(s => s.panel.includes("本回合跳过出牌阶段"))
        .slice(0, 3).map(s => ({ turn: s.turn, panel: s.panel.slice(0, 120) })));

    check("A5 格尔达的「跳过出牌」标记在她回合收口时清掉，不带进队友回合",
      extraStarts.every(s => !s.gSkip
        && s.gReason !== "兽女王之命"),
      extraStarts.map(s => ({ gSkip: s.gSkip, gReason: s.gReason,
        gUnitResidue: s.gUnitResidue })));

    check("A6 额外回合不插入 roundOrder，全链顺序一字未改",
      extraStarts.every(s => JSON.stringify(s.roundOrder)
        === JSON.stringify(s0.roundOrder))
      && mateTurnSnaps.every(s => JSON.stringify(s.roundOrder)
        === JSON.stringify(s0.roundOrder)),
      { s0: s0.roundOrder, sample: extraStarts.map(s => s.roundOrder) });

    // 存档压缩：5 个键 + romanRagePicker 全清
    const compact = await page.evaluate(`(() => {
      const W = window, b = W.state.battle;
      const keys = ${JSON.stringify(KEYS)};
      keys.forEach(k => { b[k] = k === "queenDecreeExtraUid"
        ? { uid: "x", name: "x" } : (k === "queenDecreePrompted" ? true : "x"); });
      b.romanRagePicker = { uid: "x", roundNo: 1 };
      const copy = JSON.parse(JSON.stringify(W.state));
      W.GameStoreCompact.compactSaveData(copy);
      const cb = copy.battle;
      return { left: keys.filter(k => cb[k] != null),
        roman: !!cb.romanRagePicker };
    })()`);
    console.log("B.compact =", JSON.stringify(compact));
    check("B1 存档压缩清掉兽女王之命 5 键与罗曼挂起面板，不跨存档残留",
      compact.left.length === 0 && compact.roman === false, compact);

    // 检查点稳定判据：这些键都应视为 blocking
    const checkpoint = await page.evaluate(`(() => {
      const W = window, b = W.state.battle;
      const keys = ${JSON.stringify(KEYS)};
      keys.forEach(k => { b[k] = k === "queenDecreeExtraUid"
        ? { uid: "x", name: "x" } : (k === "queenDecreePrompted" ? true : "x"); });
      b.locked = false; b.phase = 4; b.played = []; b.shownPlayed = [];
      b.animQueue = []; b.view = "battle";
      return { stable: !!W.BattleSaveCheckpointValidation?.stable?.(W.state) };
    })()`);
    console.log("C.checkpoint =", JSON.stringify(checkpoint));
    check("C1 稳定检查点把这些挂起键判为 blocking（不会写进存档）",
      checkpoint.stable === false, checkpoint);

    check("Z 全程零 JS 错误", errors.length === 0, errors.slice(0, 3));
  } finally { await browser.close(); }
  console.log(`\n400 · 兽女王之命给其他角色回合残留专项  通过 ${pass} / ${pass + fail}`);
  if (fail) process.exit(1);
})().catch(e => { console.error("FATAL", e.stack); process.exit(1); });
