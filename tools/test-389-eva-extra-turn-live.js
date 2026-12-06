// 389 浏览器实机：夏娃【斯安威斯坦】额外回合
// 真实 publish bundle + Chromium，用真实模块与真实 BattleSetup 状态结构。
process.env.PLAYWRIGHT_BROWSERS_PATH = process.env.PLAYWRIGHT_BROWSERS_PATH
  || "/data/workspace/.pw-browsers";
const path = require("path");
const { chromium } = require("playwright");
const { openGame, startFreshGame, dismissOpeningStory, startRegressionBattle } = require(
  path.join(__dirname, "..", "tests", "helpers", "preview-game.js"));
const results = [];
const check = (name, ok, detail = "") => results.push({ name, ok: !!ok, detail });

(async () => {
  const browser = await chromium.launch({ headless: true, args: ["--no-sandbox"] });
  const page = await browser.newPage({ viewport: { width: 1600, height: 1000 } });
  const errors = [];
  page.on("pageerror", e => errors.push(e.message));
  page.on("console", m => { if (m.type() === "error") errors.push(m.text()); });
  await openGame(page);
  await startFreshGame(page);
  await dismissOpeningStory(page);
  await startRegressionBattle(page);

  const R = await page.evaluate(async () => {
    const W = window, out = {};
    const S = W.TenriEvaSkills, H = W.BattleRuntimeHelpers();
    const SV = W.BattleSaveCheckpointValidation;
    const evaTpl = (W.GameDataTenriInstituteEnemies || [])
      .find(e => e.id === "tenri_eva");
    out.modules = { evaSkills: !!S, helpers: !!H, saveValidation: !!SV,
      endPhase: !!W.BattleEndPhase, timeStop: !!W.MieryulaTimeStop, evaTpl: !!evaTpl };

    W.GameAssets.preloadBattle = async () => {};
    const st = W.state;
    await W.BattleSetup().create(st, "tenri_institute", () => {}, {
      test: true, allyIds: ["lokar"],
      enemies: [{ ...evaTpl, hp: 800, maxHp: 800 }],
      deck: W.GameData.baseDeck.slice(0, 40),
    });
    const b = st.battle, eva = b.enemies[0], ally = b.allies[0];
    eva.stats.speed = 99; ally.stats.speed = 1;
    b.roundOrder = [eva.uid, ally.uid]; b.roundIndex = 0; b.roundNo = 1;
    b.phase = 4; b.activeUid = ally.uid;
    delete b.tenriEvaExtraTurnUid; delete b.tenriEvaExtraRoundNo;
    delete eva.evaExtraRoundNo; delete eva.evaSlashThisTurn;
    eva.statuses = []; ally.statuses = [];
    st.battleLog = st.battleLog || [];
    const logs = () => (st.battleLog || []).map(String);
    const clearLog = () => { st.battleLog.length = 0; };
    let dmgCalls = 0;
    const api = { damage: () => { dmgCalls += 1; return { hpLoss: 0 }; }, draw: () => 0 };

    // ---------- A 正常 3 轮链：每轮恰好 1 次额外回合，不无限连锁 ----------
    clearLog(); dmgCalls = 0;
    const chain = [];
    for (let step = 0; step < 9; step += 1) {
      const unit = H.nextRoundUnit(b);
      if (!unit) break;
      b.activeUid = unit.uid;
      W.BattleTurnState.resetBeginTurn(unit, b, 2);
      if (unit === eva) S.afterCardPlayed(st, eva, ally,
        { name: "杀（普攻）", type: "slash", suit: "♠" });
      const before = logs().filter(t => t.includes("发动斯安威斯坦")).length;
      const shadowBefore = logs().filter(t => t.includes("发动魔王千影杀")).length;
      S.endTurn(st, unit, api);
      chain.push({ step, uid: unit.uid, roundNo: b.roundNo,
        order: b.roundOrder.slice(), mark: b.tenriEvaExtraTurnUid || null,
        extraRoundNo: b.tenriEvaExtraRoundNo || null,
        extraAdded: logs().filter(t => t.includes("发动斯安威斯坦")).length - before,
        shadowAdded: logs().filter(t => t.includes("发动魔王千影杀")).length - shadowBefore });
    }
    const perRound = {};
    chain.filter(c => c.uid === eva.uid).forEach(c => {
      perRound[c.roundNo] = (perRound[c.roundNo] || 0) + c.extraAdded;
    });
    out.normal = {
      chain, perRound,
      extraTotal: logs().filter(t => t.includes("发动斯安威斯坦")).length,
      shadowTotal: logs().filter(t => t.includes("发动魔王千影杀")).length,
      evaTurns: chain.filter(c => c.uid === eva.uid).length,
      allyTurns: chain.filter(c => c.uid === ally.uid).length,
      lastMark: b.tenriEvaExtraTurnUid || null,
    };

    // ---------- B 存档检查点（BUG 1 核心） ----------
    const blocking = ["selectedCardIndex", "selectedCostCardIndex", "selectedSkillCard",
      "selectedBagIndexes", "pendingTargetUid", "pendingTargetUids", "comboPartnerUid",
      "discardPick", "noaCharmDiscard", "handReveal", "mannyArmoryPicker",
      "wendyTutorPicker", "ailengDrillPicker", "catherineStealPicker",
      "cadicisResponsibility", "mieryulaBloodthirstPicker", "cadicisResponsibilityResume",
      "manualDodge", "manualDodgeResume", "manualCounter", "counterTrigger",
      "counterTriggerQueue", "recklessPrompt", "risaEyePrompt", "landmineRpsPrompt",
      "thunderHammer", "greenGatlingResume", "crazySlaughterResume", "ghoulSwarmResume",
      "demonInvasionResume", "groupHealResume", "comboAttackResume", "dimensionTransfer",
      "newMoonShare", "gerdaComfort", "millerShare", "kaiichiShare", "kaiichiShareQueue",
      "supportHandoff", "reactionQueue", "cardResumeQueue", "awaitingExtractUid",
      "awaitingMimicUid", "awaitingSpeedAssaultUid", "awaitingQueenDecreeUid",
      "queenDecree", "queenDecreeSkipUid", "queenDecreeExtraUid",
      "queenDecreePrompted", "prepareUnitUid", "endPhaseUnitUid",
      "pendingVictory", "pendingDefeat", "victoryScreen", "chiyoChain",
      "noaUltimateChain", "endPhaseStep"];
    const mkSave = order => {
      const s = { view: "battle", battleLog: [], battle: {
        ...b, test: false, phase: 4, activeUid: ally.uid, turn: 3,
        locked: false, defeat: false, testComplete: false, thinkingUid: null,
        kaiichiShareScheduled: false, played: [], shownPlayed: [], animQueue: [],
        roundOrder: order.slice(), roundIndex: Math.min(order.length, 2),
      } };
      blocking.forEach(k => delete s.battle[k]);
      return s;
    };
    const dup = [eva.uid, eva.uid, ally.uid];
    const clean = [eva.uid, ally.uid];
    const interleaved = [eva.uid, ally.uid, eva.uid];
    const unknown = [eva.uid, "ghost_uid", ally.uid];
    const bloated = Array.from({ length: 20 }, (_, i) => i % 2 ? ally.uid : eva.uid);
    out.save = {
      duplicate: { order: dup, stable: SV?.stable?.(mkSave(dup)) },
      clean: { order: clean, stable: SV?.stable?.(mkSave(clean)) },
      interleaved: { order: interleaved, stable: SV?.stable?.(mkSave(interleaved)) },
      unknown: { stable: SV?.stable?.(mkSave(unknown)) },
      bloated: { stable: SV?.stable?.(mkSave(bloated)) },
    };

    // ---------- C 时停不插入额外回合 ----------
    const mk = () => {
      const s = { battleLog: [], battle: {
        allies: [ally], enemies: [eva], roundOrder: [eva.uid, ally.uid],
        roundIndex: 1, roundNo: 5, phase: 6, activeUid: eva.uid,
        played: [], shownPlayed: [], animQueue: [],
      } };
      eva.statuses = []; delete eva.evaExtraRoundNo; eva.evaSlashThisTurn = 0;
      delete s.battle.tenriEvaExtraTurnUid; delete s.battle.tenriEvaExtraRoundNo;
      return s;
    };
    const endPhase = W.BattleEndPhase({
      allUnits: bb => (bb.allies || []).concat(bb.enemies || []),
      combat: { damage: api.damage, pushFloat: () => {} }, draw: () => 0,
    });
    let s = mk(); eva.statuses = ["时停"];
    const n0 = s.battle.roundOrder.length;
    endPhase.run(s, eva);
    out.timeStop = { orderBefore: n0, orderAfter: s.battle.roundOrder.length,
      inserted: s.battle.roundOrder.length > n0,
      mark: s.battle.tenriEvaExtraTurnUid || null };
    eva.statuses = [];

    // ---------- D 跨轮残留（BUG 2 核心） ----------
    s = mk();
    S.endTurn(s, eva, api); // 主回合插入额外回合 + 标记
    const stuck = s.battle.tenriEvaExtraTurnUid === eva.uid;
    // 额外回合被时停/阵亡跳过，标记残留到下一轮
    s.battle.roundNo = 6;
    const n1 = s.battle.roundOrder.length;
    clearLog();
    S.endTurn(s, eva, api);
    out.stuck = { inserted: stuck, orderBefore: n1,
      orderAfter: s.battle.roundOrder.length,
      nextRoundExtraGranted: s.battle.roundOrder.length > n1,
      markAfter: s.battle.tenriEvaExtraTurnUid || null,
      roundNoAfter: s.battle.tenriEvaExtraRoundNo || null };

    // 跨轮残留时主回合实体杀牌不应被误压
    const sOld = mk();
    S.endTurn(sOld, eva, api);
    sOld.battle.roundNo = 9; // 标记仍指向 roundNo 5
    out.stuck.suppressOnStale = !!S.suppressesResponse(sOld, eva,
      { name: "杀（普攻）", type: "slash", suit: "♠" });

    // ---------- E 不可响应判据 ----------
    const slash = { name: "杀（普攻）", type: "slash", suit: "♠" };
    const tactic = { name: "蓄力", type: "tactic", suit: "♣" };
    const s3 = mk();
    S.endTurn(s3, eva, api);
    out.suppress = {
      markSet: s3.battle.tenriEvaExtraTurnUid === eva.uid,
      entityKill: !!S.suppressesResponse(s3, eva, slash),
      tactic: !!S.suppressesResponse(s3, eva, tactic),
      otherActor: !!S.suppressesResponse(s3, ally, slash),
      afterClear: (() => { delete s3.battle.tenriEvaExtraTurnUid;
        return !!S.suppressesResponse(s3, eva, slash); })(),
    };

    // ---------- F 死亡中断：额外回合被跳过 ----------
    const s4 = mk();
    S.endTurn(s4, eva, api);
    const hp = eva.hp; eva.hp = 0;
    const seen = [];
    for (let i = 0; i < 4; i += 1) {
      const u = H.nextRoundUnit(s4.battle);
      if (!u) break;
      seen.push(u.uid);
    }
    eva.hp = hp;
    out.death = { seen, markLeft: s4.battle.tenriEvaExtraTurnUid || null };
    return out;
  });

  check("S1 真实模块全部装配", Object.values(R.modules).every(Boolean), R.modules);
  check("S2 正常 3 轮：每轮恰好 1 次额外回合、不无限连锁",
    Object.keys(R.normal.perRound).length === 3
    && Object.values(R.normal.perRound).every(n => n === 1)
    && R.normal.extraTotal === 3, R.normal.perRound);
  check("S3 正常 3 轮：夏娃 6 回合 / 我方 3 回合（主+额外各一次）",
    R.normal.evaTurns === 6 && R.normal.allyTurns === 3,
    { evaTurns: R.normal.evaTurns, allyTurns: R.normal.allyTurns });
  check("S4 轮次结束标记已清、无残留",
    R.normal.lastMark === null, { lastMark: R.normal.lastMark });
  check("S5 存档检查点：连续插入式额外回合的 roundOrder 判为稳定",
    R.save.duplicate.stable === true && R.save.clean.stable === true,
    { duplicate: R.save.duplicate.stable, clean: R.save.clean.stable });
  check("S6 交错重复 / 未知 uid / 数组膨胀仍被拒（放宽不过度）",
    R.save.interleaved.stable === false && R.save.unknown.stable === false
    && R.save.bloated.stable === false,
    { interleaved: R.save.interleaved.stable, unknown: R.save.unknown.stable,
      bloated: R.save.bloated.stable });
  check("S7 时停不插入额外回合（不生成标记）",
    R.timeStop.inserted === false && R.timeStop.mark === null, R.timeStop);
  check("S8 跨轮残留不再吞掉下一轮额外回合",
    R.stuck.inserted && R.stuck.nextRoundExtraGranted === true
    && R.stuck.markAfter === "e0", R.stuck);
  check("S9 跨轮残留不会误压主回合实体杀牌的响应",
    R.stuck.suppressOnStale === false,
    { suppressOnStale: R.stuck.suppressOnStale });
  check("S10 同轮额外回合：实体杀不可响应；战术牌 / 其它角色 / 标记清除后均可响应",
    R.suppress.markSet && R.suppress.entityKill === true
    && R.suppress.tactic === false && R.suppress.otherActor === false
    && R.suppress.afterClear === false, R.suppress);
  check("S11 额外回合插入后若夏娃阵亡，该额外回合被跳过（不会复活行动）",
    !R.death.seen.includes("e0"), R.death);
  check("S12 全程零 JS 错误",
    errors.filter(t => !/favicon|ResizeObserver/.test(t)).length === 0,
    errors.filter(t => !/favicon|ResizeObserver/.test(t)).slice(0, 3));

  await browser.close();
  const fail = results.filter(r => !r.ok);
  results.forEach(r => console.log(`  ${r.ok ? "OK" : "FAIL"} ${r.name}${r.detail ? " — " + JSON.stringify(r.detail) : ""}`));
  console.log(`389 夏娃额外回合 · 实机  通过 ${results.length - fail.length} / ${results.length}`);
  if (fail.length) process.exit(1);
})().catch(e => { console.error("FATAL", e.stack); process.exit(1); });
