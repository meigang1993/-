// 397 浏览器实机：【兽女王之命】准备阶段发动 → 跳过出牌 → 回合结束 → 队友额外回合
// 真实 publish bundle + Chromium + 真实 DOM 点击 / BattleSystem / 结束阶段 / 行动顺序。
process.env.PLAYWRIGHT_BROWSERS_PATH = process.env.PLAYWRIGHT_BROWSERS_PATH
  || "/data/workspace/.pw-browsers";
const path = require("path");
const { chromium } = require("playwright");
const { startRegressionBattle } = require(
  path.join(__dirname, "..", "tests", "helpers", "preview-game.js"));

let pass = 0, total = 0;
const T = (name, ok, extra) => {
  total++;
  if (ok) pass++;
  console.log(`${ok ? "OK" : "FAIL"} ${name}${ok ? "" : " — " + JSON.stringify(extra || {})}`);
  return !!ok;
};
const SKILL_TEXT = "非锁定技，准备阶段，你可以跳过本回合的出牌阶段。若如此做，本回合结束时，你令我方一名其他角色获得一个额外回合。";
const LINE_TEXT = "我未来可是成为兽人女王啊，你不干，有的是奴隶干。";

// 把 allies[0] 摆成格尔达并挂起准备阶段提示；withComfort 控制结束阶段是否
// 再挂一次【萌虎慰劳】选人（验证「回合完全结束」才授予额外回合）。
const sceneTpl = (withComfort, extraSkills = []) => `(() => {
  const st = window.state, b = st.battle;
  b.animQueue = []; b.locked = false; b.thinkingUid = null;
  // 手动摆场景等价于一次 beginTurn：回合幂等 token 必须清掉，否则
  // continueStartPhase 会误判为「同回合重入」而不重算 skipPlayPhase。
  delete b._startPhaseToken;
  delete b.endPhaseStep; delete b.endPhaseUnitUid;
  delete b.prepareStep; delete b.prepareUnitUid;
  b.gerdaComfort = null; b.newMoonShare = null; b.kaiichiShare = null;
  b.millerShare = null; b.dimensionTransfer = null; b.opheliaGuard = null;
  b.selectedCardIndex = null; b.selectedSkillCard = null;
  b.pendingTargetUid = null; b.pendingTargetUids = null;
  b.awaitingExtractUid = null; b.awaitingMimicUid = null;
  b.awaitingSpeedAssaultUid = null;
  b.enemies.forEach(e => { e.hp = 100; e.maxHp = 100; });
  const g = b.allies[0];
  g.ref = "gerda"; g.name = "格尔达"; g.hp = 100; g.maxHp = 100;
  g.hand = []; g.skipPlayPhase = false; delete g.skipPlayReason; g.skills = [
    { name: "兽女王之命", type: "trigger", icon: "🔵", text: ${JSON.stringify(SKILL_TEXT)} }
    ${withComfort ? ', { name: "萌虎慰劳", type: "trigger", icon: "🔵", text: "非锁定技，结束阶段，你可以指定一名其他友方角色，你与该角色各摸2张牌。" }' : ""}
    ${extraSkills.length ? ", " + JSON.stringify(extraSkills).slice(1, -1) : ""}
  ];
  b.allies.slice(1).forEach(a => { a.hp = 100; a.maxHp = 100; a.hand = []; });
  b.activeUid = g.uid; b.phase = 1;
  b.awaitingQueenDecreeUid = g.uid;
  b.queenDecree = null; b.queenDecreeSkipUid = null; b.queenDecreeExtraUid = null;
  b.queenDecreePrompted = true;   // 等价真实 continuePreparedTurn 挂起时登记
  window.__qdLines = [];
  const orig = window.BattleLines.skill;
  if (!window.__qdWrapped) {
    window.BattleLines.skill = function (s, u, n, t) {
      window.__qdLines.push({ name: n, uid: u && u.uid, target: t && t.uid });
      return orig.apply(this, arguments);
    };
    window.__qdWrapped = true;
  }
  window.render();
  return { gerda: g.uid, mate: b.allies[1].uid,
    roundOrder: b.roundOrder.slice(), roundIndex: b.roundIndex, roundNo: b.roundNo };
})()`;

const domTpl = `(() => {
  const panel = document.querySelector(".hand-panel");
  const barText = panel ? (panel.textContent || "").trim() : "";
  const btn = [...document.querySelectorAll(".hand-panel button")]
    .filter(b => b.hasAttribute("data-skip-extract"))
    .map(b => (b.textContent || "").trim());
  const g = window.state.battle.activeUid;
  const ally = [...document.querySelectorAll(".ally-row .unit")]
    .map(n => ({ uid: n.dataset.target, sel: n.classList.contains("selectable-target") }));
  const enemy = [...document.querySelectorAll(".enemy-row .unit")]
    .map(n => n.classList.contains("selectable-target"));
  return { barText, buttons: btn, self: ally.find(a => a.uid === g),
    others: ally.filter(a => a.uid !== g), enemySel: enemy.some(Boolean) };
})()`;

const clickMateTpl = `(() => {
  const b = window.state.battle;
  const uid = b.allies[1].uid;
  const node = document.querySelector('.ally-row .unit[data-target="' + uid + '"]');
  if (!node) return "NO_NODE";
  node.click();
  return "OK";
})()`;

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  const errors = [];
  page.on("pageerror", err => errors.push(String(err)));
  await startRegressionBattle(page);

  console.log("\n【A】数据源与准备阶段提示条");
  const meta = await page.evaluate(() => ({
    line: window.BattleLineData.skillLines.gerda["兽女王之命"],
    skill: (window.GameData.characters.find(c => c.id === "gerda").skills
      .find(s => s.name === "兽女王之命") || {}).text,
  }));
  T("A1 台词逐字登记", meta.line === LINE_TEXT, meta.line);
  T("A2 角色表技能描述正确", meta.skill === SKILL_TEXT, meta.skill);
  const s0 = await page.evaluate(sceneTpl(false));
  const dom = await page.evaluate(domTpl);
  T("A3 底部提示条点名兽女王之命与额外回合",
    dom.barText.includes("兽女王之命") && dom.barText.includes("额外回合"), dom.barText);
  T("A4 跳过按钮文案正确",
    dom.buttons.some(t => t === "跳过兽女王之命"), dom.buttons);
  T("A5 只有我方其他角色被标为可选目标",
    dom.others.length > 0 && dom.others.every(a => a.sel)
    && dom.self && !dom.self.sel, { self: dom.self, others: dom.others });
  T("A6 敌方角色不可选", !dom.enemySel);

  console.log("\n【B】放弃发动：不登记额外回合、正常出牌");
  const skipped = await page.evaluate(() => {
    const btn = document.querySelector(".hand-panel [data-skip-extract]");
    if (!btn) return "NO_BTN";
    btn.click();
    return "OK";
  });
  await page.waitForTimeout(900);
  const afterSkip = await page.evaluate(() => {
    const b = window.state.battle;
    return { clicked: null, awaiting: b.awaitingQueenDecreeUid || null,
      decree: !!b.queenDecree, skip: !!b.queenDecreeSkipUid,
      phase: b.phase, active: b.activeUid };
  });
  T("B1 放弃后清掉提示、不登记额外回合，仍可正常出牌",
    skipped === "OK" && !afterSkip.awaiting && !afterSkip.decree && !afterSkip.skip
    && afterSkip.active === s0.gerda && afterSkip.phase === 4, { skipped, afterSkip });

  console.log("\n【C】发动：跳过出牌 → 回合结束 → 队友额外回合");
  const s1 = await page.evaluate(sceneTpl(false));
  const clicked = await page.evaluate(clickMateTpl);
  await page.waitForTimeout(1400);
  const after = await page.evaluate(() => {
    const b = window.state.battle;
    return { active: b.activeUid, phase: b.phase,
      roundOrder: b.roundOrder.slice(), roundIndex: b.roundIndex,
      roundNo: b.roundNo, decree: !!b.queenDecree,
      extra: !!b.queenDecreeExtraUid, lines: window.__qdLines.slice() };
  });
  T("C1 真实点击队友后行动权转移到被指定队友（获得额外回合）",
    clicked === "OK" && after.active === s1.mate, { clicked, after });
  T("C2 行动顺序表未被改写（roundOrder / roundIndex / roundNo 原样）",
    JSON.stringify(after.roundOrder) === JSON.stringify(s1.roundOrder)
    && after.roundIndex === s1.roundIndex && after.roundNo === s1.roundNo,
    { before: s1, after });
  T("C3 确认发动时播放台词并指向该队友",
    after.lines.some(x => x.name === "兽女王之命" && x.uid === s1.gerda
      && x.target === s1.mate), after.lines);
  T("C4 一次性标记已消费，回合不残留", !after.decree && !after.extra, after);

  console.log("\n【D】结束阶段挂起时，回合未完全结束不授予额外回合");
  const s2 = await page.evaluate(sceneTpl(true));
  await page.evaluate(clickMateTpl);
  await page.waitForFunction(() => !!window.state.battle.gerdaComfort,
    null, { timeout: 6000 }).catch(() => {});
  const pending = await page.evaluate(() => {
    const b = window.state.battle;
    return { comfort: !!b.gerdaComfort, locked: !!b.locked,
      extra: !!b.queenDecreeExtraUid, active: b.activeUid };
  });
  T("D1 【萌虎慰劳】选人挂起期间不授予额外回合",
    pending.comfort && !pending.extra && pending.active === s2.gerda, pending);
  const resolved = await page.evaluate(() => {
    if (!window.state.battle.gerdaComfort) return "NO_PROMPT";
    if (!window.BattleSystem.resolveGerdaComfort) return "NO_API";
    window.BattleSystem.resolveGerdaComfort(window.state, null, window.render);
    return "OK";
  });
  await page.waitForFunction(mate => window.state.battle.activeUid === mate,
    s2.mate, { timeout: 6000 }).catch(() => {});
  const afterComfort = await page.evaluate(() => ({
    active: window.state.battle.activeUid,
    extra: !!window.state.battle.queenDecreeExtraUid,
    comfort: !!window.state.battle.gerdaComfort,
  }));
  T("D2 挂起解决、回合真正结束后队友才获得额外回合",
    resolved === "OK" && !afterComfort.comfort && !afterComfort.extra
    && afterComfort.active === s2.mate, { resolved, afterComfort });

  console.log("\n【E】防重入：一次性提示标记 + 连续点击不重复发动");
  const s3 = await page.evaluate(sceneTpl(false));
  const guard0 = await page.evaluate(() => ({
    prompted: !!window.state.battle.queenDecreePrompted,
    awaiting: window.state.battle.awaitingQueenDecreeUid || null,
  }));
  T("E1 挂起时登记一次性提示标记",
    guard0.prompted && !!guard0.awaiting, guard0);
  await page.evaluate(clickMateTpl);
  await page.evaluate(clickMateTpl);
  await page.waitForTimeout(1400);
  const dup = await page.evaluate(() => {
    const b = window.state.battle;
    return { lines: window.__qdLines.filter(x => x.name === "兽女王之命").length,
      active: b.activeUid, decree: !!b.queenDecree,
      extra: !!b.queenDecreeExtraUid };
  });
  T("E2 连续点击队友只发动一次、只授予一个额外回合",
    dup.lines === 1 && !dup.decree && !dup.extra && dup.active === s3.mate, dup);

  console.log("\n【F】残留：完整流程 / 放弃 / 跨存档压缩后无一次性标记");
  const KEYS = ["awaitingQueenDecreeUid", "queenDecree", "queenDecreeSkipUid",
    "queenDecreeExtraUid", "queenDecreePrompted"];
  const residueTpl = `(() => {
    const b = window.state.battle, g = b.allies[0];
    const keys = ${JSON.stringify(KEYS)};
    const panel = document.querySelector(".hand-panel");
    return {
      left: keys.filter(k => b[k] != null),
      unitSkip: !!g.skipPlayPhase, unitReason: g.skipPlayReason || null,
      locked: !!b.locked,
      panel: panel ? (panel.textContent || "") : "",
    };
  })()`;
  const s4 = await page.evaluate(sceneTpl(false));
  await page.evaluate(clickMateTpl);
  await page.waitForFunction(mate => window.state.battle.activeUid === mate,
    s4.mate, { timeout: 6000 }).catch(() => {});
  const flowResidue = await page.evaluate(residueTpl);
  T("F1 发动→额外回合完整收口后 5 个标记全清、unit 跳过标签清掉、界面无过期标签",
    flowResidue.left.length === 0 && !flowResidue.unitSkip && !flowResidue.unitReason
    && !flowResidue.locked && !flowResidue.panel.includes("本回合跳过出牌阶段"),
    flowResidue);

  await page.evaluate(sceneTpl(false));
  await page.evaluate(() => {
    const btn = document.querySelector(".hand-panel [data-skip-extract]");
    if (btn) btn.click();
  });
  await page.waitForTimeout(700);
  const skipResidue = await page.evaluate(residueTpl);
  // queenDecreePrompted 是「本回合防二次弹窗」守卫，按设计要留到回合边界；
  // 其余 4 个一次性标记必须当场清空。
  T("F2 放弃发动后不授予额外回合、只留回合内防重入守卫",
    skipResidue.left.length === 1 && skipResidue.left[0] === "queenDecreePrompted"
    && !skipResidue.unitSkip && !skipResidue.panel.includes("本回合跳过出牌阶段"),
    skipResidue);
  const guardCleared = await page.evaluate(`(() => {
    const b = window.state.battle;
    window.BattleTurnState.resetBeginTurn(b.allies[0], b, 1);
    return !b.queenDecreePrompted;
  })()`);
  T("F2b 到下一次回合开始，防重入守卫清零", guardCleared);

  const compactResidue = await page.evaluate(`(() => {
    const b = window.state.battle;
    b.awaitingQueenDecreeUid = "residue"; b.queenDecree = { unitUid: "residue" };
    b.queenDecreeSkipUid = "residue"; b.queenDecreeExtraUid = { uid: "residue" };
    b.queenDecreePrompted = true;
    const compact = window.GameStoreCompact?.stripBattleTransientCards;
    if (!compact) return "NO_API";
    compact(b);
    return ${JSON.stringify(KEYS)}.filter(k => b[k] != null);
  })()`);
  T("F3 跨存档压缩把 5 个一次性标记全部剔除",
    Array.isArray(compactResidue) && compactResidue.length === 0, compactResidue);

  console.log("\n【G】与其它准备阶段技能并存：兽女王之命响应后不得吞掉后续询问");
  // F3 直接改 battle 字段后，前一场景残留的 advanceToInput 可能仍异步推进，
  // 会把新摆的 phase 1 覆盖成出牌阶段。先让异步收敛，再逐场景确认稳定。
  await page.waitForTimeout(1800);
  const settleScene = async tpl => {
    for (let i = 0; i < 4; i++) {
      const s = await page.evaluate(tpl);
      await page.waitForTimeout(260);
      const stable = await page.evaluate(`(() => {
        const b = window.state.battle;
        return b.phase === 1 && !!b.awaitingQueenDecreeUid
          && b.awaitingQueenDecreeUid === b.activeUid
          && !!document.querySelector(".hand-panel [data-skip-extract]");
      })()`);
      if (stable) return s;
    }
    return null;
  };
  const OTHER_SKILLS = [
    { name: "模仿之音", type: "trigger", icon: "🔵", text: "非锁定技，准备阶段。" },
    { name: "榨取精华", type: "trigger", icon: "🔵", text: "非锁定技，准备阶段。" },
    { name: "神速之袭", type: "trigger", icon: "🔵", text: "非锁定技，准备阶段。" },
  ];
  const clickSkipTpl = `(() => {
    const n = document.querySelector(".hand-panel [data-skip-extract]");
    if (!n) return "NO_NODE"; n.click(); return "OK";
  })()`;
  // 回合切换会清 state.battleLog，故独立累积一份，避免断言拿到半截日志。
  await page.evaluate(`(() => {
    window.__allLogs = [];
    if (!window.__allLogsWrapped) {
      const orig = window.BattleLog.add;
      window.BattleLog.add = function (s, t) {
        window.__allLogs.push(String(t)); return orig.apply(this, arguments);
      };
      window.__allLogsWrapped = true;
    }
  })()`);
  const clearLogsTpl = `(() => { window.__allLogs = []; })()`;
  const promptStateTpl = `(() => {
    const b = window.state.battle;
    const pending = !!(b.awaitingQueenDecreeUid || b.awaitingSpeedAssaultUid
      || b.awaitingMimicUid || b.awaitingExtractUid);
    const panel = document.querySelector(".hand-panel");
    return {
      has: pending && (b.phase === 1 || b.phase === 6),
      phase: b.phase, active: b.activeUid,
      panel: panel ? (panel.textContent || "").trim().slice(0, 100) : "",
      logs: (window.__allLogs || []).slice(),
    };
  })()`;

  // G1：放弃兽女王之命 → 神速之袭 → 模仿之音 → 榨取精华 → 出牌阶段
  const sG1 = await settleScene(sceneTpl(false, OTHER_SKILLS));
  await page.evaluate(clearLogsTpl);
  await page.evaluate(clickSkipTpl);
  const g1Seen = [];
  for (let i = 0; i < 6; i++) {
    await page.waitForTimeout(380);
    const st = await page.evaluate(promptStateTpl);
    g1Seen.push(st.panel);
    if (!st.has) break;
    await page.evaluate(clickSkipTpl);
  }
  await page.waitForTimeout(450);
  const g1 = await page.evaluate(promptStateTpl);
  const flatten = g1Seen.join("|");
  T("G1 放弃后依次询问神速之袭/模仿之音/榨取精华，最后正常出牌",
    flatten.includes("跳过神速之袭") && flatten.includes("跳过模仿")
    && flatten.includes("跳过榨取") && g1.phase === 4
    && g1.logs.some(t => t.includes("可以出牌")), { g1Seen, g1 });

  // G2：发动后同样不吞后续技能，且仍能跳过出牌并给队友额外回合
  const sG2 = await settleScene(sceneTpl(false, OTHER_SKILLS));
  await page.evaluate(clearLogsTpl);
  await page.evaluate(clickMateTpl);
  for (let i = 0; i < 9; i++) {
    await page.waitForTimeout(380);
    if (!(await page.evaluate(promptStateTpl)).has) break;
    await page.evaluate(clickSkipTpl);
  }
  // 结束阶段的【神速之袭】是异步挂起的（在出牌阶段收口之后），循环结束时
  // 可能刚出现；再补一次跳过，否则额外回合会一直压在 queenDecree 上。
  await page.waitForTimeout(600);
  if ((await page.evaluate(promptStateTpl)).has) {
    await page.evaluate(clickSkipTpl);
    await page.waitForTimeout(600);
  }
  await page.waitForFunction(mate => window.state.battle.activeUid === mate,
    sG2.mate, { timeout: 8000 }).catch(() => {});
  const g2 = await page.evaluate(promptStateTpl);
  T("G2 发动后其余技能仍逐个询问，最终跳过出牌且队友获额外回合",
    g2.active === sG2.mate
    && g2.logs.some(t => t.includes("可以发动神速之袭"))
    && g2.logs.some(t => t.includes("可以发动模仿之音"))
    && g2.logs.some(t => t.includes("可以发动榨取精华"))
    && g2.logs.some(t => t.includes("因兽女王之命跳过出牌阶段")), g2);

  console.log("\n【H】准备阶段饰品【妖刀村雨】与兽女王之命同回合无冲突");
  const relicSceneTpl = `(() => {
    const st = window.state, b = st.battle;
    b.animQueue = []; b.locked = false; b.thinkingUid = null;
    delete b._startPhaseToken; delete b.endPhaseStep; delete b.endPhaseUnitUid;
    ['gerdaComfort','newMoonShare','kaiichiShare','millerShare','dimensionTransfer',
     'opheliaGuard','cadicisResponsibility','recklessPrompt','reactionQueue',
     'queenDecree','queenDecreeSkipUid','queenDecreeExtraUid','queenDecreePrompted',
     'awaitingExtractUid','awaitingMimicUid','awaitingSpeedAssaultUid',
     'awaitingQueenDecreeUid'].forEach(k => delete b[k]);
    b.selectedCardIndex = null; b.selectedSkillCard = null;
    b.pendingTargetUid = null; b.pendingTargetUids = null;
    const g = b.allies[0];
    g.ref = "gerda"; g.name = "格尔达"; g.hp = 100; g.maxHp = 100;
    g.hand = []; g.battleRelics = ["妖刀村雨"];
    g.skipPlayPhase = false; delete g.skipPlayReason;
    g.skills = [{ name: "兽女王之命", type: "trigger", icon: "🔵",
      text: ${JSON.stringify(SKILL_TEXT)} }];
    b.allies.slice(1).forEach(a => { a.hp = 100; a.maxHp = 100; a.hand = []; });
    b.enemies.forEach(e => { e.hp = 100; e.maxHp = 100; });
    b.activeUid = g.uid; b.phase = 1;
    st.battleLog = []; window.__allLogs = [];
    const seq = window.BattlePrepareSequence({
      combat: { directDamage: () => {}, damage: () => {},
        checkDefeat: () => {}, checkEnd: () => {} },
      draw: () => [], intentMax: () => 1, nextAnim: () => 1,
      record: (s, t) => window.BattleLog.add(s, t),
      relicPrepare: (s, u) => window.BattleRelicTurns.prepare(s, u,
        (ss, uu, target) => window.BattleLog.add(ss,
          "村雨虚拟杀→" + target.name),
        (s, t) => window.BattleLog.add(s, t)),
    });
    b.prepareUnitUid = g.uid; b.prepareStep = 0;
    const first = seq.resolve(st, g);
    const countRelic = () => (st.battleLog || [])
      .filter(t => t.includes("妖刀村雨自动斩")).length;
    const firstCount = countRelic();
    // 等价恢复链重入：prepareUnitUid / prepareStep 已删，不得再跑一次饰品。
    const again = seq.resolve(st, g);
    b.awaitingQueenDecreeUid = g.uid; b.queenDecreePrompted = true;
    // 夹具用自定义 BattlePrepareSequence 同步 resolve，会留下 draining/animating
    // 残留；点击守卫据此拦下真实 DOM 点击。先收口动画态再点击（产品链无此问题）。
    window.BattleEffects?.restart?.(st);
    window.render();
    return { gerda: g.uid, mate: b.allies[1].uid,
      first, firstCount, again, afterAgain: countRelic() };
  })()`;
  const h0 = await settleScene(relicSceneTpl);
  T("H1 准备阶段饰品只触发一次，恢复链重入不重复、不吞兽女王之命提示",
    h0.first === true && h0.firstCount === 1 && h0.again === true
    && h0.afterAgain === 1, h0);
  await page.evaluate(clickMateTpl);
  await page.waitForFunction(mate => window.state.battle.activeUid === mate,
    h0.mate, { timeout: 8000 }).catch(() => {});
  const hEnd = await page.evaluate(promptStateTpl);
  T("H2 饰品与技能同回合：自动斩 + 发动日志都在，队友仍获额外回合",
    hEnd.active === h0.mate
    && hEnd.logs.some(t => t.includes("妖刀村雨自动斩"))
    && hEnd.logs.some(t => t.includes("发动兽女王之命")), hEnd);

  T("页面无 JS 报错", errors.length === 0, errors.slice(0, 3));
  console.log(`\n通过 ${pass}/${total}`);
  await browser.close();
  process.exit(pass === total ? 0 : 1);
})();
