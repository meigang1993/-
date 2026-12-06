// 390 浏览器实机：魔王千影杀每轮一次 + 群尸齐攻虚拟杀属性口径
// 真实 publish bundle + Chromium + 真实 BattleSetup.create / useCard / 结算模块。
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
    && !!window.TenriEvaSkills && !!window.TenriGhoulCore
    && !!window.BattleDamageAttributes && !!window.DungeonEnemyGroups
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

    let logs = [], resolved = [], dmgCalls = 0;
    const origAdd = W.BattleLog.add;
    W.BattleLog.add = function (s, t) { logs.push(String(t)); return origAdd.call(this, s, t); };
    const origResolve = W.BattleDamageAttributes.resolve;
    W.BattleDamageAttributes.resolve = function (card, source, actor) {
      const result = origResolve.call(this, card, source, actor);
      resolved.push({ source, actor: actor?.uid || "", actorName: actor?.name || "",
        types: result.slice(),
        card: { name: card?.name, virtual: !!card?.virtual,
          generatedBySkill: card?.generatedBySkill || null,
          pleasure: card?.pleasure === true,
          damageTypes: Array.isArray(card?.damageTypes)
            ? card.damageTypes.slice() : null } });
      return result;
    };
    const clear = () => { logs = []; resolved = []; dmgCalls = 0; };
    const countLog = key => logs.filter(t => t.includes(key)).length;

    // ============ A 千影杀：3 轮，每轮主回合 1 次 ============
    const evaTpl = (W.GameDataTenriInstituteEnemies || [])
      .find(e => e.id === "tenri_eva");
    await W.BattleSetup().create(state, "tenri_institute", null, {
      test: true, allyIds: ["ophelia"],
      enemies: [{ ...evaTpl, hp: 800, maxHp: 800 }],
      deck: W.GameData.baseDeck.slice(0, 40), isCurrent: () => true });
    const b = state.battle, eva = b.enemies[0], ally = b.allies[0];
    eva.stats.speed = 99; ally.stats.speed = 1;
    b.roundOrder = [eva.uid, ally.uid]; b.roundIndex = 0; b.roundNo = 1;
    b.phase = 4; b.activeUid = ally.uid;
    delete b.tenriEvaExtraTurnUid; delete b.tenriEvaExtraRoundNo;
    delete eva.evaExtraRoundNo; delete eva.evaSlashThisTurn;
    delete eva.evaShadowRoundNo;
    eva.statuses = []; ally.statuses = [];
    const H = W.BattleRuntimeHelpers(), S = W.TenriEvaSkills;
    const api = { damage: () => { dmgCalls += 1; return { hpLoss: 0 }; }, draw: () => 0 };
    clear();
    const chain = [];
    for (let step = 0; step < 9; step += 1) {
      const unit = H.nextRoundUnit(b);
      if (!unit) break;
      b.activeUid = unit.uid;
      W.BattleTurnState.resetBeginTurn(unit, b, 2);
      const isExtra = b.tenriEvaExtraTurnUid === unit.uid
        && b.tenriEvaExtraRoundNo === b.roundNo;
      if (unit === eva) S.afterCardPlayed(state, eva, ally,
        { name: "杀（普攻）", type: "slash", suit: "♠" });
      const shadowBefore = countLog("发动魔王千影杀");
      S.endTurn(state, unit, api);
      chain.push({ step, uid: unit.uid, roundNo: b.roundNo, isExtra,
        shadowAdded: countLog("发动魔王千影杀") - shadowBefore });
    }
    const perRound = {};
    chain.filter(c => c.uid === eva.uid).forEach(c => {
      perRound[c.roundNo] = (perRound[c.roundNo] || 0) + c.shadowAdded;
    });
    out.eva = {
      chain, perRound,
      shadowTotal: countLog("发动魔王千影杀"),
      extraTotal: countLog("发动斯安威斯坦"),
      evaTurns: chain.filter(c => c.uid === eva.uid).length,
      allyTurns: chain.filter(c => c.uid === ally.uid).length,
      extraTurnsShadow: chain.filter(c => c.isExtra && c.shadowAdded > 0).length,
      lastMark: b.tenriEvaExtraTurnUid || null,
      dmgCalls,
    };

    // 主回合没出杀 → 不发动；额外回合出杀 → 也不发动，且不累积到下一轮
    const s0 = { battleLog: [], battle: {
      allies: [ally], enemies: [eva], roundOrder: [eva.uid, ally.uid],
      roundIndex: 1, roundNo: 7, phase: 6, activeUid: eva.uid,
      played: [], shownPlayed: [], animQueue: [],
    } };
    delete eva.evaExtraRoundNo; delete eva.evaShadowRoundNo;
    delete s0.battle.tenriEvaExtraTurnUid; delete s0.battle.tenriEvaExtraRoundNo;
    eva.evaSlashThisTurn = 0;
    clear();
    S.endTurn(s0, eva, api); // 主回合 0 杀
    const noKillShadow = countLog("发动魔王千影杀");
    S.afterCardPlayed(s0, eva, ally,
      { name: "杀（普攻）", type: "slash", suit: "♠" });
    S.endTurn(s0, eva, api); // 额外回合 1 杀
    out.eva.edge = {
      noKillShadow, extraTurnShadow: countLog("发动魔王千影杀") - noKillShadow,
      slashLeft: eva.evaSlashThisTurn || 0,
    };

    // 389 存档检查点回归（连续插入式额外回合仍稳定）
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
    const SV = W.BattleSaveCheckpointValidation;
    out.save = {
      duplicate: SV?.stable?.(mkSave([eva.uid, eva.uid, ally.uid])),
      interleaved: SV?.stable?.(mkSave([eva.uid, ally.uid, eva.uid])),
    };

    // ============ B 群尸齐攻虚拟杀的快乐属性特效 ============
    const run = { missionId: "tenri_institute", difficultyId: "normal" };
    const g3 = W.DungeonEnemyGroups.fromIds(run, "boss",
      ["tenri_ghoul", "tenri_merged_ghouls", "tenri_ghoul"], state);
    delete state.battle;
    await W.BattleSetup().create(state, "tenri_institute", null, {
      enemies: g3, test: true, allyIds: ["ophelia"], isCurrent: () => true });
    const b3 = state.battle;
    const boss = (b3?.enemies || []).find(e => e.ai === "tenri_merged_ghouls"
      || e.id === "tenri_merged_ghouls");
    const mates = (b3?.enemies || []).filter(e => e !== boss);
    const a3 = b3?.allies?.[0];
    const reset = relicNames => {
      b3.turn = 1; b3.phase = 4; b3.activeUid = boss.uid; b3.locked = false;
      b3.roundNo = 1; b3.roundIndex = 0; b3.animQueue = [];
      [boss, ...mates, ...(b3.allies || [])].forEach(u => {
        u.hp = u.maxHp = 500; u.block = 0; u.hand = [];
        u.intent = 9; u.stats = { ...(u.stats || {}), attack: 44, magic: 40 };
        u.visualHp = u.hp; u.statuses = []; u.battleRelics = [];
        u.ghoulBodies = undefined; u.noResponse = false;
      });
      boss.battleRelics = relicNames.slice();
      boss.ghoulBodies = 5;
      W.TenriGhoulCore.badge(boss);
      clear();
    };
    const slash = () => W.CardUtils.fromEntity("杀（普攻）",
      { suit: "♠", virtual: false });
    const virtualOf = r => r.filter(x => x.card.virtual
      && x.card.generatedBySkill === "群尸齐攻");
    const mainOf = r => r.filter(x => !x.card.virtual
      && !x.card.generatedBySkill);

    reset([]);
    W.BattleSystem.useCard(state, boss, a3, slash());
    out.swarmNoRelic = { resolved: resolved.slice(), allyHp: a3.hp,
      swarmLogs: logs.filter(t => /群尸齐攻触发/.test(t)).length };

    reset(["尸女鬼淫手"]);
    const mainCard = slash();
    W.BattleSystem.useCard(state, boss, a3, mainCard);
    out.swarmWithRelic = { resolved: resolved.slice(), allyHp: a3.hp,
      swarmLogs: logs.filter(t => /群尸齐攻触发/.test(t)).length,
      mainCardAfter: { pleasure: mainCard.pleasure === true,
        damageTypes: Array.isArray(mainCard.damageTypes)
          ? mainCard.damageTypes.slice() : null } };

    // 【淫杀】同名虚拟杀：牌名兜底会让所有同名杀都判快乐（记录，不作对错断言）
    reset([]);
    const pleasureKill = W.CardUtils.fromEntity("淫杀",
      { suit: "♥", virtual: false });
    W.BattleSystem.useCard(state, boss, a3, pleasureKill);
    out.swarmPleasureKill = { resolved: resolved.slice(),
      swarmLogs: logs.filter(t => /群尸齐攻触发/.test(t)).length };
    return out;
  });

  // ---------- 千影杀断言 ----------
  const E = R.eva;
  check("S1 3 轮：每轮恰好发动 1 次【魔王千影杀】（旧口径为每轮 2 次 / 共 6 次）",
    Object.keys(E.perRound).length === 3
    && Object.values(E.perRound).every(n => n === 1)
    && E.shadowTotal === 3, { perRound: E.perRound, shadowTotal: E.shadowTotal });
  check("S2 额外回合结束阶段不再发动千影杀",
    E.extraTurnsShadow === 0, { extraTurnsShadow: E.extraTurnsShadow });
  check("S3 斯安威斯坦额外回合仍每轮 1 次、夏娃 6 回合 / 我方 3 回合",
    E.extraTotal === 3 && E.evaTurns === 6 && E.allyTurns === 3,
    { extraTotal: E.extraTotal, evaTurns: E.evaTurns, allyTurns: E.allyTurns });
  check("S4 主回合 0 杀不发动；额外回合出杀也不发动且不累积到下一轮",
    E.edge.noKillShadow === 0 && E.edge.extraTurnShadow === 0
    && E.edge.slashLeft === 0, E.edge);
  check("S5 轮次结束无残留标记",
    E.lastMark === null, { lastMark: E.lastMark });
  check("S6 389 存档检查点未回归（连续插入稳定 / 交错重复仍拒）",
    R.save.duplicate === true && R.save.interleaved === false, R.save);

  // ---------- 群尸齐攻断言 ----------
  const virtualNo = (r = R.swarmNoRelic).resolved.filter(x => x.card.virtual
    && x.card.generatedBySkill === "群尸齐攻");
  const virtualYes = R.swarmWithRelic.resolved.filter(x => x.card.virtual
    && x.card.generatedBySkill === "群尸齐攻");
  const mainYes = R.swarmWithRelic.resolved.filter(x => !x.card.virtual
    && !x.card.generatedBySkill);
  check("S7 群尸齐攻真实触发 2 张虚拟杀（不佩戴 / 佩戴鬼淫手均如此）",
    virtualNo.length === 2 && virtualYes.length === 2
    && R.swarmNoRelic.swarmLogs === 2 && R.swarmWithRelic.swarmLogs === 2,
    { no: virtualNo.length, yes: virtualYes.length });
  check("S8 不佩戴鬼淫手：虚拟杀与主杀全部物理",
    R.swarmNoRelic.resolved.length === 3
    && R.swarmNoRelic.resolved.every(x => x.types.join(",") === "physical"),
    R.swarmNoRelic.resolved.map(x => x.types));
  check("S9 佩戴鬼淫手：两张虚拟杀仍全部物理、不带 pleasure/damageTypes",
    virtualYes.every(x => x.types.join(",") === "physical"
      && !x.card.pleasure
      && !(x.card.damageTypes || []).includes("pleasure")),
    virtualYes.map(x => ({ types: x.types, card: x.card })));
  check("S10 最后落下带快乐特效的是 BOSS 自己的实体主杀（鬼淫手锁定技，设计内）",
    mainYes.length === 1 && mainYes[0].types.includes("pleasure")
    && mainYes[0].actorName === "被合体的食尸鬼少女们"
    && R.swarmWithRelic.mainCardAfter.pleasure === false,
    { main: mainYes[0], cardAfter: R.swarmWithRelic.mainCardAfter });
  check("S11 主杀结算后 348 快照恢复已清掉原牌的快乐注入（不污染共享牌堆）",
    R.swarmWithRelic.mainCardAfter.pleasure === false
    && R.swarmWithRelic.mainCardAfter.damageTypes === null,
    R.swarmWithRelic.mainCardAfter);
  check("S12 全程零 JS 错误", errors.filter(t => !/favicon|ResizeObserver/.test(t)).length === 0,
    errors.filter(t => !/favicon|ResizeObserver/.test(t)).slice(0, 3));

  await browser.close();
  const fail = results.filter(r => !r.ok);
  results.forEach(r => console.log(`  ${r.ok ? "OK" : "FAIL"} ${r.name}${r.detail ? " — " + JSON.stringify(r.detail) : ""}`));
  console.log(`390 千影杀每轮一次 + 群尸齐攻属性 · 实机  通过 ${results.length - fail.length} / ${results.length}`);
  if (fail.length) process.exit(1);
})().catch(e => { console.error("FATAL", e.stack); process.exit(1); });
