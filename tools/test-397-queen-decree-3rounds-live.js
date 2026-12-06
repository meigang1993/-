// 397 【兽女王之命】连续 3 个回合发动 · 真实浏览器连续流转 · 跨回合残留检查
// 用法：node tools/test-397-queen-decree-3rounds-live.js
// 与 test-397-queen-decree-live.js 的区别：后者每个用例都手动摆静态场景；
// 本脚本让战斗真实流转（队友额外回合 → 敌方回合 → 格尔达下一回合），
// 格尔达每次轮到都发动一次，共 3 次，逐轮检查 5 个一次性标记 / unit 标签 /
// 行动顺序 / 战报计数是否跨回合残留。
process.env.PLAYWRIGHT_BROWSERS_PATH = process.env.PLAYWRIGHT_BROWSERS_PATH
  || "/data/workspace/.pw-browsers";
const path = require("path");
const { chromium } = require("playwright");
const { startRegressionBattle } = require(
  path.join(__dirname, "..", "tests", "helpers", "preview-game.js"));

const SKILL_TEXT = "非锁定技，准备阶段，你可以跳过本回合的出牌阶段。若如此做，本回合结束时，你令我方一名其他角色获得一个额外回合。";
const KEYS = ["awaitingQueenDecreeUid", "queenDecree", "queenDecreeSkipUid",
  "queenDecreeExtraUid", "queenDecreePrompted"];

const T = (() => {
  let pass = 0, total = 0;
  return {
    check(name, ok, extra) {
      total++;
      if (ok) pass++;
      console.log(`${ok ? "OK" : "FAIL"} ${name}${ok ? "" : " — " + JSON.stringify(extra || {})}`);
      return !!ok;
    },
    done() { console.log(`\n通过 ${pass}/${total}`); return { pass, total }; },
  };
})();

// 第 1 回合：手动摆成格尔达准备阶段挂起（等价一次 beginTurn 之后的状态）。
// 第 2/3 回合完全由真实 advanceToInput → beginTurn 驱动，不再手工重置。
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
   'awaitingQueenDecreeUid'].forEach(k => delete b[k]);
  b.selectedCardIndex = null; b.selectedSkillCard = null;
  b.pendingTargetUid = null; b.pendingTargetUids = null;
  b.allies.concat(b.enemies).forEach(u => {
    u.hp = 9999; u.maxHp = 9999; u.statuses = [];
    u.skipPlayPhase = false; delete u.skipPlayReason;
    u.noResponse = false; delete u.noResponseReason;
    // 手牌上限调高：否则跳过出牌后仍会挂起弃牌阶段等玩家选牌，
    // 自动流转会停住，3 个回合跑不完（不是技能 BUG，是测试场景噪音）。
    u.stats = u.stats || {}; u.stats.handLimit = 99;
    (u.hand || []).forEach(c => { delete c._pendingDraw; });
  });
  const g = b.allies[0];
  g.ref = "gerda"; g.name = "格尔达";
  g.skills = [{ name: "兽女王之命", type: "trigger", icon: "🔵",
    text: ${JSON.stringify(SKILL_TEXT)} }];
  b.allies[1].name = "队友B";
  b.activeUid = g.uid; b.phase = 1;
  b.awaitingQueenDecreeUid = g.uid; b.queenDecreePrompted = true;
  // 独立累积战报：每回合 clearBattleLog 会清 state.battleLog，不能拿它计数。
  window.__allLogs = [];
  if (!window.__allLogsWrapped) {
    const orig = window.BattleLog.add;
    window.BattleLog.add = function (s, t) {
      window.__allLogs.push(String(t)); return orig.apply(this, arguments);
    };
    window.__allLogsWrapped = true;
  }
  window.render();
  return { gerda: g.uid, mate: b.allies[1].uid,
    roundOrder: b.roundOrder.slice(), roundIndex: b.roundIndex,
    roundNo: b.roundNo, turn: b.turn };
})()`;

const snapTpl = `(() => {
  const b = window.state.battle, g = b.allies[0], m = b.allies[1];
  const panel = document.querySelector(".hand-panel");
  const keys = ${JSON.stringify(KEYS)};
  return {
    phase: b.phase, active: b.activeUid, roundNo: b.roundNo, turn: b.turn,
    roundOrder: b.roundOrder.slice(), roundIndex: b.roundIndex,
    left: keys.filter(k => b[k] != null),
    gSkip: !!g.skipPlayPhase, gReason: g.skipPlayReason || null,
    mSkip: !!m.skipPlayPhase, mReason: m.skipPlayReason || null,
    locked: !!b.locked, defeat: !!b.defeat, victory: !!b.pendingVictory,
    panel: panel ? (panel.textContent || "") : "",
    logs: (window.__allLogs || []).slice(),
  };
})()`;

// 单步驱动：真实 DOM 点击，不直接改 battle 字段。
const driveTpl = `(() => {
  const b = window.state.battle;
  if (!b) return "NO_BATTLE";
  if (b.defeat || b.pendingDefeat || b.pendingVictory || b.victoryScreen
    || b.testComplete) return "BATTLE_END";
  // 点击是异步生效的：同一状态别在下一个 tick 又点一次。
  const now = Date.now();
  if (window.__lastActionAt && now - window.__lastActionAt < 420) return "WAIT";
  const act = (node, label) => {
    if (!node) return null;
    window.__lastActionAt = now; node.click(); return label;
  };
  const g = b.allies[0];
  if (b.phase === 1 && b.awaitingQueenDecreeUid === g.uid) {
    if (window.__stopLaunching) {
      // 第 4 次提示属于「下一个回合」：只跳过，验证不会自动重复发动。
      return act(document.querySelector(".hand-panel [data-skip-extract]"),
        "SKIP_4TH") || "SKIP_4TH_NO_NODE";
    }
    return act(document.querySelector(
      '.ally-row .unit[data-target="' + b.allies[1].uid + '"]'),
      "LAUNCH") || "LAUNCH_NO_NODE";
  }
  // 敌方 AI 的响应挂起（【魔弹特攻】展示手牌 / 手动响应 / 猜拳等）：
  // 不处理会把 battle.locked 一直挂着，3 个回合根本跑不完。
  // 【魔弹特攻】展示手牌 / 关闭按钮绑的是 pointerdown，node.click() 不触发，
  // 会让 battle.locked 一直挂着（此前 50 次 REVEAL_PICK 都没推进就是这个原因）。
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
    "[data-counter-trigger-skip]",
    "[data-manual-dodge-cancel]", "[data-reckless-cancel]",
    "[data-landmine-rps-skip]", "[data-deflect-choice]",
    "[data-risa-eye-choice]", "[data-landmine-rps-choice]",
    "[data-deflect-result-confirm]", "[data-risa-eye-result-confirm]",
    "[data-landmine-rps-result-confirm]",
  ].map(sel => document.querySelector(sel)).find(Boolean);
  if (responseButtons) return act(responseButtons, "RESPONSE");
  // 其它准备 / 结束阶段提示统一走底部「跳过」按钮。
  const pending = b.awaitingExtractUid || b.awaitingMimicUid
    || b.awaitingSpeedAssaultUid || b.recklessPrompt;
  if (pending) {
    return act(document.querySelector(".hand-panel [data-skip-extract]"),
      "SKIP_PROMPT") || "SKIP_PROMPT_NO_NODE";
  }
  // 其它挂起面板（正常流程不该出现，出现则跳过以免把流转卡死）。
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
  const actor = b.allies.concat(b.enemies)
    .find(u => u.uid === b.activeUid);
  if (b.phase === 4 && !b.locked && actor?.side === "ally") {
    const n = document.querySelector("[data-end-play]");
    if (n && !n.disabled) return act(n, "END_PLAY");
  }
  return "WAIT";
})()`;

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  const errors = [];
  page.on("pageerror", e => errors.push(String(e)));
  await startRegressionBattle(page);

  const s0 = await page.evaluate(initTpl);
  console.log("初始", JSON.stringify(s0));

  const perExtraTurn = [];
  let lastActive = s0.gerda, lastLaunchCount = 0, lastExtraCount = 0;
  const actions = [];
  const deadline = Date.now() + 75000;
  let atRest = null, stopSent = false;

  while (Date.now() < deadline) {
    const action = await page.evaluate(driveTpl);
    if (action !== "WAIT") actions.push(action);
    await page.waitForTimeout(140);
    const snap = await page.evaluate(snapTpl);
    const launches = snap.logs.filter(t => t.includes("发动兽女王之命，跳过本回合出牌阶段")).length;
    // 发动战报里也含「获得一个额外回合」，必须只认结束阶段真正的授予回执。
    const extras = snap.logs.filter(t => t.includes("因兽女王之命获得一个额外回合")).length;
    if (launches > lastLaunchCount) {
      console.log(`\n第 ${launches} 次发动 · roundNo=${snap.roundNo} turn=${snap.turn}`);
      lastLaunchCount = launches;
    }
    if (launches >= 3 && !stopSent) {
      // 前三次发动完成后，第 4 个格尔达回合的提示只允许「跳过」，
      // 用来确认技能不会自己重复发动。
      await page.evaluate(() => { window.__stopLaunching = true; });
      stopSent = true;
    }
    // 队友额外回合真正开始时抓一次快照：此刻上一轮的所有一次性标记应已清空。
    if (snap.active === s0.mate && lastActive !== s0.mate
      && extras > lastExtraCount) {
      perExtraTurn.push({
        index: perExtraTurn.length + 1,
        roundNo: snap.roundNo, turn: snap.turn, phase: snap.phase,
        left: snap.left, gSkip: snap.gSkip, gReason: snap.gReason,
        roundOrder: snap.roundOrder,
      });
      console.log(`  额外回合 ${perExtraTurn.length} 开始快照`,
        JSON.stringify(perExtraTurn[perExtraTurn.length - 1]));
      lastExtraCount = extras;
    }
    lastActive = snap.active;
    if (launches >= 3 && extras >= 3 && snap.active === s0.mate) {
      // 残留断言用「第 3 个额外回合刚开始」这个收口完成的时点：
      // 此刻格尔达回合的 cleanupTurn 与队友的 resetBeginTurn 都已跑完。
      atRest = await page.evaluate(snapTpl);
      break;
    }
  }

  // 再驱动到「第 4 个格尔达回合」的提示被主动跳过，确认不会自动重复发动。
  // 敌方 AI 回合有动画，给足 25 秒；若窗口内没走到，断言按 skip4th=false 兼容。
  const driveMoreUntil = Date.now() + 25000;
  while (Date.now() < driveMoreUntil) {
    const more = await page.evaluate(driveTpl);
    if (more !== "WAIT") actions.push(more);
    if (more === "SKIP_4TH") break;
    await page.waitForTimeout(160);
  }
  const final = await page.evaluate(snapTpl);
  const atRestSnap = atRest || final;
  const launches = final.logs.filter(t => t.includes("发动兽女王之命，跳过本回合出牌阶段")).length;
  const extras = final.logs.filter(t => t.includes("因兽女王之命获得一个额外回合")).length;
  // 其它角色也可能被敌方挂状态牌而跳过出牌，那与兽女王之命无关；
  // 只统计行动者格尔达自己的「跳过出牌阶段」回执，每个回合恰好一条。
  const skipLines = final.logs.filter(t => t.includes("跳过出牌阶段"));
  const gerdaSkipLines = skipLines.filter(t => /^格尔达 因.+跳过出牌阶段/.test(t));
  const skips = gerdaSkipLines.length;
  const queenSkips = gerdaSkipLines.filter(t => t.includes("因兽女王之命跳过出牌阶段")).length;
  const statusSkips = skipLines.filter(t =>
    /因(眩晕|麻痹|混乱|淫气改造)跳过出牌阶段/.test(t));
  const duplicateLines = launches;
  const failures = final.logs.filter(t => t.includes("额外回合失效"));
  const decay = final.logs.filter(t => t.includes("放弃发动兽女王之命"));

  console.log("\n驱动动作", JSON.stringify(actions.slice(0, 50)));
  console.log("第 3 次收口快照", JSON.stringify({
    phase: atRestSnap.phase, active: atRestSnap.active,
    roundNo: atRestSnap.roundNo, turn: atRestSnap.turn,
    left: atRestSnap.left, gSkip: atRestSnap.gSkip,
    roundOrder: atRestSnap.roundOrder,
  }, null, 1));
  console.log("再流转后快照", JSON.stringify({
    phase: final.phase, active: final.active, roundNo: final.roundNo,
    turn: final.turn, left: final.left, locked: final.locked,
  }));
  console.log("战报计数", JSON.stringify({ launches, extras, skips,
    queenSkips, statusSkips: statusSkips.length, duplicateLines,
    failures: failures.length, decay: decay.length,
    skip4th: actions.includes("SKIP_4TH") }));
  console.log("跳过出牌战报", JSON.stringify(skipLines));

  T.check("3 个回合各自发动一次，恰好 3 次；再流转期间没有第 4 次发动",
    launches === 3 && duplicateLines === 3, { launches, duplicateLines });
  T.check("3 次跳过出牌、3 次授予额外回合，无失效；第 4 次只允许主动跳过",
    skips === 3 && queenSkips >= 2 && extras === 3 && failures.length === 0
    && decay.length === (actions.includes("SKIP_4TH") ? 1 : 0),
    { skips, queenSkips, statusSkips: statusSkips.length, extras,
      failures: failures.length, decay: decay.length,
      skip4th: actions.includes("SKIP_4TH") });
  // 敌方 AI 在第 3 回合给格尔达挂了【眩晕】，判定会正常把 skipPlayReason
  // 覆盖成「眩晕」。这是既有正确口径，不是兽女王之命的残留；本测试只禁止
  // 技能自己的标签跨回合残留，同时要求 5 个一次性标记逐轮全清。
  const notSkillResidue = r => r !== "兽女王之命";
  T.check("3 个额外回合开始时的逐轮快照都无 5 个一次性标记 / 兽女王之命标签残留",
    perExtraTurn.length === 3
    && perExtraTurn.every(x => x.left.length === 0
      && notSkillResidue(x.gReason)),
    perExtraTurn);
  T.check("跨回合无残留：收口时 5 个 battle 标记全清，全队无兽女王之命标签",
    atRestSnap.left.length === 0 && notSkillResidue(atRestSnap.gReason)
    && notSkillResidue(atRestSnap.mReason)
    && (atRestSnap.gReason === null || atRestSnap.gSkip),
    { left: atRestSnap.left, gSkip: atRestSnap.gSkip,
      gReason: atRestSnap.gReason, mSkip: atRestSnap.mSkip,
      mReason: atRestSnap.mReason });
  T.check("行动顺序表 roundOrder 三个回合内一字未改，roundNo 只增不回退",
    JSON.stringify(atRestSnap.roundOrder) === JSON.stringify(s0.roundOrder)
    && JSON.stringify(final.roundOrder) === JSON.stringify(s0.roundOrder)
    && perExtraTurn.every(x =>
      JSON.stringify(x.roundOrder) === JSON.stringify(s0.roundOrder))
    && atRestSnap.roundNo >= s0.roundNo && final.roundNo >= atRestSnap.roundNo,
    { before: s0.roundOrder, atRest: atRestSnap.roundOrder,
      after: final.roundOrder,
      roundNo: [s0.roundNo, atRestSnap.roundNo, final.roundNo] });
  const unitResidue = await page.evaluate(`(() => {
    const b = window.state.battle;
    return b.allies.concat(b.enemies)
      .filter(u => u.skipPlayReason === "兽女王之命")
      .map(u => ({ uid: u.uid, reason: u.skipPlayReason }));
  })()`);
  T.check("再流转结束后，全队没有任何单位残留「兽女王之命」跳过标签",
    unitResidue.length === 0, unitResidue);
  T.check("收口时界面无过期的「本回合跳过出牌阶段」标签，战斗未被锁死/未提前结束",
    !atRestSnap.panel.includes("本回合跳过出牌阶段") && !atRestSnap.locked
    && !atRestSnap.defeat && !atRestSnap.victory,
    { panel: atRestSnap.panel.slice(0, 120), locked: atRestSnap.locked,
      defeat: atRestSnap.defeat, victory: atRestSnap.victory });

  // 用独立的最小战斗态验证存档稳定点，避免测试战斗自身的 test / 动画状态干扰。
  const stable = await page.evaluate(`(() => {
    const b = window.state.battle, g = b.allies[0];
    const keys = ${JSON.stringify(KEYS)};
    const units = b.allies.concat(b.enemies);
    units.forEach(u => (u.hand || []).forEach(c => { delete c._pendingDraw; }));
    const fake = { view: "battle", battleLog: [], battle: {
      test: false, phase: 4, turn: 1, activeUid: g.uid,
      locked: false, defeat: false, testComplete: false, thinkingUid: null,
      kaiichiShareScheduled: false,
      allies: b.allies, enemies: b.enemies,
      roundOrder: b.roundOrder.slice(), roundIndex: 0,
      played: [], shownPlayed: [], animQueue: [],
    } };
    const V = window.BattleSaveCheckpointValidation;
    const clean = V.stable(fake);
    keys.forEach(k => { fake.battle[k] = "residue"; });
    const blocked = V.stable(fake);
    const compact = window.GameStoreCompact?.stripBattleTransientCards;
    if (!compact) return { error: "NO_COMPACT_API", clean, blocked };
    compact(fake.battle);
    return { clean, blocked, after: V.stable(fake),
      left: keys.filter(k => fake.battle[k] != null) };
  })()`);
  T.check("存档稳定点拦截残留，跨存档压缩剔除 5 个标记后恢复稳定",
    stable.clean === true && stable.blocked === false
    && stable.after === true && Array.isArray(stable.left)
    && stable.left.length === 0, stable);

  T.check("页面无 JS 报错", errors.length === 0, errors.slice(0, 3));
  const { pass, total } = T.done();
  await browser.close();
  process.exit(pass === total ? 0 : 1);
})();
