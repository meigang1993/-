// 391 浏览器实机：魔王千影杀「没用杀也发动」两条残留路径 + 技能载荷误计
// 真实 publish bundle + Chromium + 真实 BattleSetup.create / BattleEndPhase.run /
// BattleTurnState.resetBeginTurn / TenriEvaSkills 结算模块。
process.env.PLAYWRIGHT_BROWSERS_PATH = process.env.PLAYWRIGHT_BROWSERS_PATH
  || "/data/workspace/.pw-browsers";
const path = require("path");
const { chromium } = require("playwright");
const ROOT = path.resolve(__dirname, "..");
const results = [];
const check = (name, ok, detail = "") => results.push({ name, ok: !!ok, detail });

(async () => {
  const browser = await chromium.launch({ headless: true, args: ["--no-sandbox"] });
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  const errors = [];
  page.on("pageerror", e => errors.push(String(e)));
  await page.context().setOffline(true);
  await page.goto("file://" + path.join(ROOT, "publish", "index.html"),
    { waitUntil: "domcontentloaded" });
  await page.waitForFunction(() => !!window.GameBundles && !!window.GameData,
    null, { timeout: 30000 });
  await page.evaluate(() => Promise.all([
    window.GameBundles.load("battle"), window.GameBundles.load("hall"),
    window.GameBundles.load("dungeon"),
  ]));
  await page.waitForFunction(() => !!window.BattleSetup && !!window.BattleSystem
    && !!window.TenriEvaSkills && !!window.BattleTurnState
    && !!window.BattleEndPhase && !!window.TenriEvaCore
    && !!window.BattleSaveCheckpointValidation, null, { timeout: 30000 });

  const R = await page.evaluate(async () => {
    const W = window, out = {};
    const state = W.state;
    state.chars = (W.GameData.characters || []).map(c => ({ ...c }));
    state.party = ["ophelia"];
    state.deck = Array.from({ length: 120 }, (_, i) => ({
      name: "牌" + i, suit: ["♠", "♥", "♣", "♦"][i % 4], type: "tactic", text: "" }));
    state.explore = null; state.view = "hall";
    state.log = []; state.battleLog = [];
    state.resources = { relics: [] };
    state.equipment = {}; state.testEquipment = {};
    state.testRelics = []; state.testCards = [];
    state.testBattleStarting = false; state.hallModal = null;
    state.settings = state.settings || {}; state.settings.manualResponse = false;
    delete state.battle;
    W.GameAssets = Object.assign({}, W.GameAssets,
      { preloadBattle: () => Promise.resolve([]) });
    W.BattleEffects = Object.assign({}, W.BattleEffects, {
      whenIdle: () => Promise.resolve(true),
      play: async (s, commit) => { try { return commit?.(); } catch (e) { return false; } },
      recover: () => {},
    });
    W.BattleLines = Object.assign({}, W.BattleLines, { intro: () => 0 });
    W.BattleFX = Object.assign({}, W.BattleFX, { playBattleStart: () => {} });
    W.GameBGM = Object.assign({}, W.GameBGM,
      { unlock: () => {}, update: () => {}, playCurrent: () => {} });

    let logs = [], hookCalls = [], endTurnCalls = [];
    const origAdd = W.BattleLog.add;
    W.BattleLog.add = function (s, t) { logs.push(String(t)); return origAdd.call(this, s, t); };
    const origAfter = W.TenriEvaSkills.afterCardPlayed;
    W.TenriEvaSkills.afterCardPlayed = function (st, actor, target, card) {
      const before = actor?.evaSlashThisTurn || 0;
      const r = origAfter.call(this, st, actor, target, card);
      hookCalls.push({ name: card?.name, type: card?.type,
        shadowPayload: !!card?._evaShadowSlash, before,
        after: actor?.evaSlashThisTurn || 0 });
      return r;
    };
    const origEnd = W.TenriEvaSkills.endTurn;
    W.TenriEvaSkills.endTurn = function (st, unit, api) {
      const before = unit?.evaSlashThisTurn || 0;
      const shadowBefore = logs.filter(t => t.includes("发动魔王千影杀")).length;
      const r = origEnd.call(this, st, unit, api);
      endTurnCalls.push({ roundNo: st?.battle?.roundNo, before,
        after: unit?.evaSlashThisTurn || 0,
        shadowAdded: logs.filter(t => t.includes("发动魔王千影杀")).length - shadowBefore });
      return r;
    };
    const clear = () => { logs = []; hookCalls = []; endTurnCalls = []; };
    const shadowLogs = () => logs.filter(t => t.includes("发动魔王千影杀"));

    const evaTpl = (W.GameDataTenriInstituteEnemies || [])
      .find(e => e.id === "tenri_eva");
    await W.BattleSetup().create(state, "tenri_institute", null, {
      test: true, allyIds: ["ophelia"],
      enemies: [{ ...evaTpl, hp: 800, maxHp: 800 }],
      deck: W.GameData.baseDeck.slice(0, 40), isCurrent: () => true });
    const b = state.battle, eva = b.enemies[0], ally = b.allies[0];
    eva.stats.speed = 99; ally.stats.speed = 1;
    eva.statuses = []; ally.statuses = [];
    const S = W.TenriEvaSkills, TS = W.BattleTurnState;
    const api = { damage: () => ({ hpLoss: 0 }), draw: () => 0 };
    const slash = () => ({ name: "杀（普攻）", type: "slash", suit: "♠" });
    const reset = roundNo => {
      b.roundOrder = [eva.uid, ally.uid]; b.roundIndex = 0; b.roundNo = roundNo;
      b.phase = 4; b.activeUid = eva.uid; b.locked = false;
      delete b.tenriEvaExtraTurnUid; delete b.tenriEvaExtraRoundNo;
      delete b.endPhaseStep; delete b.endPhaseUnitUid;
      delete eva.evaExtraRoundNo; delete eva.evaShadowRoundNo;
      eva.evaSlashThisTurn = 0; eva.hp = 800;
      clear();
    };
    const begin = () => TS.resetBeginTurn(eva, b, 2);
    // 真实结束阶段（时停与否可控）
    const endPhase = () => W.BattleEndPhase({
      allUnits: () => [eva, ally],
      combat: { damage: api.damage, pushFloat: () => {} }, draw: () => 0,
    }).run(state, eva);

    // ===== S1 正常：主回合 1 杀发动，下一轮 0 杀不发动 =====
    reset(1);
    S.afterCardPlayed(state, eva, ally, slash());
    S.endTurn(state, eva, api);
    const s1Main = { ends: endTurnCalls.slice(), shadow: shadowLogs().length };
    begin(); b.roundNo = 2; delete eva.evaExtraRoundNo;
    clear();
    S.endTurn(state, eva, api);
    out.normal = { s1Main, s1Next: { ends: endTurnCalls.slice(), shadow: shadowLogs().length } };

    // ===== S2 时停：steps 全清空 → 计数残留 → 下一轮 0 杀不得发动 =====
    reset(3);
    S.afterCardPlayed(state, eva, ally, slash());
    const usedSlash = eva.evaSlashThisTurn || 0;
    const origStopped = W.MieryulaTimeStop?.isSkillDisabled;
    if (W.MieryulaTimeStop) W.MieryulaTimeStop.isSkillDisabled = () => true;
    let stoppedRc;
    try { stoppedRc = endPhase(); } catch (e) { stoppedRc = "ERR " + e.message; }
    if (W.MieryulaTimeStop) W.MieryulaTimeStop.isSkillDisabled = origStopped;
    const afterStopped = eva.evaSlashThisTurn || 0;
    begin(); b.roundNo = 4; delete eva.evaExtraRoundNo;
    const afterBegin = eva.evaSlashThisTurn || 0;
    clear();
    S.endTurn(state, eva, api);
    out.timeStop = { usedSlash, afterStopped, afterBegin, stoppedRc,
      shadowOnNext: shadowLogs().length, ends: endTurnCalls.slice() };

    // ===== S3 阵亡：endTurn 提前 return 不清零 → 下一轮 0 杀不得发动 =====
    reset(5);
    S.afterCardPlayed(state, eva, ally, slash());
    eva.hp = 0;
    S.endTurn(state, eva, api);
    const afterDeath = eva.evaSlashThisTurn || 0;
    eva.hp = 800;
    begin(); b.roundNo = 6; delete eva.evaExtraRoundNo;
    const afterBeginDeath = eva.evaSlashThisTurn || 0;
    clear();
    S.endTurn(state, eva, api);
    out.death = { afterDeath, afterBeginDeath,
      shadowOnNext: shadowLogs().length, ends: endTurnCalls.slice() };

    // ===== S4 额外回合被跳过：主回合计 1 杀，额外回合用杀但没走 endTurn =====
    reset(7);
    S.afterCardPlayed(state, eva, ally, slash());
    S.endTurn(state, eva, api);                 // 主回合发动 + 插入额外回合
    const extraInserted = !!b.tenriEvaExtraTurnUid;
    S.afterCardPlayed(state, eva, ally, slash()); // 额外回合又用 1 张杀，但没走到结束阶段
    const afterSkippedExtra = eva.evaSlashThisTurn || 0;
    begin(); b.roundNo = 8; delete eva.evaExtraRoundNo;
    const afterBeginExtra = eva.evaSlashThisTurn || 0;
    clear();
    S.endTurn(state, eva, api);
    out.skippedExtra = { extraInserted, afterSkippedExtra, afterBeginExtra,
      shadowOnNext: shadowLogs().length, ends: endTurnCalls.slice() };

    // ===== S5 技能载荷 / 真实牌计数口径 =====
    reset(9);
    const probes = [
      { name: "魔王千影杀", type: "skill", _evaShadowSlash: true, skipDamageModify: true },
      { name: "大乱杀", type: "slash", sweep: true },
      { name: "淫杀", type: "slash", pleasureKill: true },
      { name: "闪", type: "response" },
      { name: "杀（普攻）", type: "slash", suit: "♠" },
    ];
    const rows = [];
    for (const c of probes) {
      const before = eva.evaSlashThisTurn || 0;
      S.afterCardPlayed(state, eva, ally, { ...c });
      rows.push({ name: c.name, gain: (eva.evaSlashThisTurn || 0) - before });
    }
    out.payload = { rows, countAtEnd: eva.evaSlashThisTurn || 0 };

    // ===== S6 千影杀发动不自我计数 =====
    reset(10);
    S.afterCardPlayed(state, eva, ally, slash());
    const beforeShadow = eva.evaSlashThisTurn || 0;
    S.endTurn(state, eva, api);
    out.selfCount = { beforeShadow, afterShadow: eva.evaSlashThisTurn || 0,
      shadow: shadowLogs().length, hooks: hookCalls.slice() };

    // ===== S7 390 口径回归：3 轮每轮主回合恰好 1 次 =====
    reset(1);
    const H = W.BattleRuntimeHelpers();
    clear();
    const chain = [];
    for (let step = 0; step < 9; step += 1) {
      const unit = H.nextRoundUnit(b);
      if (!unit) break;
      b.activeUid = unit.uid;
      TS.resetBeginTurn(unit, b, 2);
      const isExtra = b.tenriEvaExtraTurnUid === unit.uid
        && b.tenriEvaExtraRoundNo === b.roundNo;
      if (unit === eva) S.afterCardPlayed(state, eva, ally, slash());
      const before = shadowLogs().length;
      S.endTurn(state, unit, api);
      chain.push({ step, uid: unit.uid, roundNo: b.roundNo, isExtra,
        shadowAdded: shadowLogs().length - before });
    }
    const perRound = {};
    chain.filter(c => c.uid === eva.uid).forEach(c => {
      perRound[c.roundNo] = (perRound[c.roundNo] || 0) + c.shadowAdded;
    });
    out.oncePerRound = { perRound, shadowTotal: shadowLogs().length,
      chain, extraTurnsShadow: chain.filter(c => c.isExtra && c.shadowAdded > 0).length };

    // ===== S8 389 存档检查点连续插入仍稳定 =====
    const blocking = ["selectedCardIndex", "selectedCostCardIndex", "selectedSkillCard",
      "selectedBagIndexes", "pendingTargetUid", "pendingTargetUids", "comboPartnerUid",
      "discardPick", "noaCharmDiscard", "handReveal", "ghoulSwarmResume",
      "reactionQueue", "cardResumeQueue", "awaitingExtractUid", "awaitingMimicUid",
      "awaitingSpeedAssaultUid", "awaitingQueenDecreeUid",
      "queenDecree", "queenDecreeSkipUid", "queenDecreeExtraUid",
      "queenDecreePrompted", "prepareUnitUid", "endPhaseUnitUid", "pendingVictory",
      "pendingDefeat", "victoryScreen", "endPhaseStep"];
    const mkSave = order => {
      const s = { view: "battle", battleLog: [], battle: {
        ...b, test: false, phase: 4, activeUid: ally.uid, turn: 3,
        locked: false, defeat: false, testComplete: false, thinkingUid: null,
        played: [], shownPlayed: [], animQueue: [],
        roundOrder: order.slice(), roundIndex: Math.min(order.length, 2),
      } };
      blocking.forEach(k => delete s.battle[k]);
      return s;
    };
    const SV = W.BattleSaveCheckpointValidation;
    out.save = { duplicate: SV?.stable?.(mkSave([eva.uid, eva.uid, ally.uid])),
      interleaved: SV?.stable?.(mkSave([eva.uid, ally.uid, eva.uid])) };
    return out;
  });

  const E = R;
  check("S1 正常对照：主回合 1 杀发动 1 次，下一轮 0 杀不发动",
    E.normal.s1Main.shadow === 1 && E.normal.s1Main.ends[0].shadowAdded === 1
    && E.normal.s1Next.shadow === 0, E.normal);
  const T = E.timeStop;
  check("S2 时停整段跳过结束阶段：计数残留但回合开始清零、下一轮 0 杀不发动",
    T.usedSlash === 1 && T.afterStopped === 1 && T.afterBegin === 0
    && T.shadowOnNext === 0 && T.stoppedRc === true, T);
  const D = E.death;
  check("S3 单位阵亡 endTurn 提前 return 不清零：回合开始清零、下一轮 0 杀不发动",
    D.afterDeath === 1 && D.afterBeginDeath === 0 && D.shadowOnNext === 0, D);
  const X = E.skippedExtra;
  check("S4 额外回合被跳过（389 场景）：残留不泄漏到下一轮",
    X.extraInserted === true && X.afterSkippedExtra === 1
    && X.afterBeginExtra === 0 && X.shadowOnNext === 0, X);
  const rows = E.payload.rows;
  check("S5 技能伤害载荷不再计入；真实杀牌 /【大乱杀】/【淫杀】仍计入，【闪】不计入",
    rows[0].gain === 0 && rows[1].gain === 1 && rows[2].gain === 1
    && rows[3].gain === 0 && rows[4].gain === 1
    && E.payload.countAtEnd === 3, E.payload);
  check("S6 千影杀发动不自我计数（用杀数清零、只发动 1 次）",
    E.selfCount.beforeShadow === 1 && E.selfCount.afterShadow === 0
    && E.selfCount.shadow === 1 && E.selfCount.hooks.length === 1, E.selfCount);
  const O = E.oncePerRound;
  check("S7 390 口径未回归：3 轮每轮主回合恰好 1 次、额外回合 0 次",
    Object.keys(O.perRound).length === 3
    && Object.values(O.perRound).every(n => n === 1)
    && O.shadowTotal === 3 && O.extraTurnsShadow === 0, O.perRound);
  check("S8 389 存档检查点未回归（连续插入稳定 / 交错重复仍拒）",
    E.save.duplicate === true && E.save.interleaved === false, E.save);
  check("S9 全程零 JS 错误",
    errors.filter(t => !/favicon|ResizeObserver/.test(t)).length === 0,
    errors.filter(t => !/favicon|ResizeObserver/.test(t)).slice(0, 3));

  await browser.close();
  const fail = results.filter(r => !r.ok);
  results.forEach(r => console.log(`  ${r.ok ? "OK" : "FAIL"} ${r.name}${r.detail ? " — " + JSON.stringify(r.detail) : ""}`));
  console.log(`391 千影杀残留 · 实机  通过 ${results.length - fail.length} / ${results.length}`);
  if (fail.length) process.exit(1);
})().catch(e => { console.error("FATAL", e.stack); process.exit(1); });
