// 370 复查：研究所【讨伐任务 / 管家手册 / 剧情解锁】端到端实机。
// 真实 publish bundle + Chromium，覆盖：
//   A 讨伐任务生成池（未解锁 / 解锁后）、4 个研究所精英+首领是否有掉落、随机抽样命中；
//   B 接取赏金后 DungeonEvents.start 的强制节点组合（bossGroup / eliteGroup 是否与正常池一致）；
//   C 击败结算 BountySystem.completeBattle → 奖励入账，管家手册 recordBattle / recordClear /
//     分组分母 / ButlerManual.render 三个页签 HTML 是否含研究所；
//   D 剧情解锁链 triggerPending → complete → flag 写入 → 讨伐任务池纳入 → 入口 requiresFlag 满足。
// 用户问题：「检查讨伐任务和管家手册是否有研究所相关，能不能正常解锁」。
process.env.PLAYWRIGHT_BROWSERS_PATH = process.env.PLAYWRIGHT_BROWSERS_PATH
  || "/data/workspace/repo/.playwright-browsers";
require("./repository-toolchain");
const path = require("path");
const { chromium } = require("playwright");
const ROOT = path.resolve(__dirname, "..");

(async () => {
  const browser = await chromium.launch({ headless: true, args: ["--no-sandbox"] });
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  const errors = [];
  page.on("pageerror", e => errors.push(String(e)));
  await page.context().setOffline(true);
  await page.goto("file://" + path.join(ROOT, "publish/index.html"),
    { waitUntil: "domcontentloaded" });
  await page.waitForFunction(() => !!window.GameBundles && !!window.GameData,
    null, { timeout: 30000 });
  await page.evaluate(() => Promise.all([
    window.GameBundles.load("battle"), window.GameBundles.load("hall"),
    window.GameBundles.load("dungeon"),
  ]));
  await page.waitForFunction(() => !!window.BountyTaskGenerator && !!window.BountyRewards
    && !!window.BountyTasks && !!window.BountySystem && !!window.BountyRender
    && !!window.ButlerManual && !!window.ButlerManualProgress
    && !!window.DungeonEvents && !!window.DungeonEnemyGroups && !!window.DungeonMap
    && !!window.DungeonUnlocks && !!window.GameDataTenriInstitute
    && !!window.TenriInstituteUnlockEvents && !!window.ServerCore
    && !!window.GameRandom && !!window.UICommon,
    null, { timeout: 30000 });

  const out = await page.evaluate(async () => {
    const W = window, R = {}, inner = [];
    const state = W.state;
    const SUITS = ["♠", "♥", "♣", "♦"];
    const reset = (unlocked) => {
      state.chars = (W.GameData.characters || []).map(c => ({ ...c, locked: false }));
      state.party = ["ophelia", "lokar", "manny", "angelica"];
      state.deck = Array.from({ length: 120 }, (_, i) =>
        ({ name: "牌" + i, suit: SUITS[i % 4], type: "tactic", text: "" }));
      state.flags = Object.assign({}, state.flags || {}, {
        preshiUnlockSeen: true, mieryulaUnlockSeen: true,
        ruinsSandCityUnlocked: true, ruinsSandCityUnlockSeen: true,
        orcDungeonUnlocked: true, orcDungeonUnlockSeen: true,
      });
      delete state.flags.tenriInstituteUnlockPending;
      delete state.flags.tenriInstituteUnlockSeen;
      if (unlocked) state.flags.tenriInstituteUnlocked = true;
      else delete state.flags.tenriInstituteUnlocked;
      state.bounties = [];
      state.butlerFeats = [];
      state.defeatedElites = [];
      state.pendingBountyRewards = [];
      state.explore = null; state.view = "hall"; state.hallModal = null;
      state.log = []; state.battleLog = [];
      state.settings = Object.assign({}, state.settings || {}, { manualResponse: false });
      state.resources = Object.assign({}, state.resources || {}, { relics: [] });
      state.equipment = {}; state.testEquipment = {};
      state.testRelics = []; state.testCards = [];
      state.testBattleStarting = false;
      if (W.UnlockEventProgress?.fresh) state.unlockEvents = W.UnlockEventProgress.fresh();
      W.GameAssets = Object.assign({}, W.GameAssets,
        { preloadBattle: () => Promise.resolve([]) });
      W.GameBGM = Object.assign({}, W.GameBGM,
        { unlock: () => {}, update: () => {}, playCurrent: () => {} });
    };

    const POOL = W.GameData.enemies.tenri_institute || [];
    const poolIds = POOL.map(e => e.id);
    const HUNT_TARGETS = POOL.filter(e => ["elite", "boss"].includes(e.type));
    const NAMES = Object.fromEntries(POOL.map(e => [e.id, e.name]));
    const MISSIONS = (W.GameData.missions || []).filter(m => m.kind === "dungeon");
    const TENRI_MISSION = MISSIONS.find(m => m.id === "tenri_institute");

    // ---------- A 讨伐任务生成池 ----------
    reset(false);
    const genPool = unlocked => {
      const seen = {}, byMission = {};
      let err = null;
      try {
        for (let i = 0; i < 500; i++) {
          const t = W.BountyTasks.generate(state);
          if (!t) continue;
          const key = t.type === "hunt" ? t.targetId : "bond:" + t.charId;
          seen[key] = (seen[key] || 0) + 1;
          byMission[t.missionId] = (byMission[t.missionId] || 0) + 1;
        }
      } catch (e) { err = String(e.message || e); inner.push("A " + err); }
      return { seen, byMission, err };
    };
    const before = genPool(false);
    reset(true);
    const after = genPool(true);
    R.A = {
      targets: HUNT_TARGETS.map(e => ({ id: e.id, name: e.name, type: e.type,
        hasDrop: !!W.BountyRewards.hasHuntDrop(e.id) })),
      beforeTenri: before.byMission.tenri_institute || 0,
      beforeMissions: Object.keys(before.byMission).sort(),
      afterTenri: after.byMission.tenri_institute || 0,
      afterHitIds: HUNT_TARGETS.filter(e => after.seen[e.id]).map(e => e.id),
      err: before.err || after.err,
      totalMissions: MISSIONS.length,
      requiresFlag: TENRI_MISSION?.requiresFlag,
      devLocked: !!TENRI_MISSION?.devLocked,
      devHint: TENRI_MISSION?.devHint || "",
    };

    // ---------- B 赏金强制节点组合 ----------
    // 正常 BOSS / 精英组合集合（300 次随机抽样），作为「赏金路径应与正常路径一致」的基准。
    const normalCombos = { boss: new Set(), elite: new Set() };
    for (const type of ["boss", "elite"]) {
      for (let i = 0; i < 300; i++) {
        const g = W.DungeonEnemyGroups.enemiesFor(
          { missionId: "tenri_institute", difficultyId: "normal" }, type, state);
        normalCombos[type].add((g || []).map(e => e.id).join("+"));
      }
    }
    // 直接调 bossGroup / eliteGroup 监控静默回退：fixGroup 里
    // pool.find(id) || sample(pool, state) 只有在 ids 含池外 id 时才会
    // 用研究所池本身作 sample 参数，故用「list === POOL」精确判定。
    const origSample = W.GameRandom.sample;
    const direct = [];
    const directOk = {};
    for (const target of HUNT_TARGETS) {
      let fb = 0;
      W.GameRandom.sample = function (list, st) {
        if (list === POOL) fb++;
        return origSample.call(this, list, st);
      };
      let ids = [];
      try {
        const grp = target.type === "boss"
          ? W.DungeonEnemyGroups.bossGroup(POOL,
              W.GameData.difficulties.normal, [{ id: target.id }], state)
          : W.DungeonEnemyGroups.eliteGroup(POOL,
              W.GameData.difficulties.normal, target.id, state);
        ids = (grp || []).map(e => e.id);
      } catch (e) { inner.push("BD " + e.message); }
      W.GameRandom.sample = origSample;
      const key = ids.join("+");
      const want = {
        tenri_eva: "tenri_eva",
        tenri_merged_ghouls: "tenri_ghoul+tenri_merged_ghouls+tenri_ghoul",
        tenri_jamin: "tenri_jamin",
        tenri_pakiki: "tenri_guard+tenri_pakiki+tenri_assault",
      }[target.id];
      direct.push({ id: target.id, key, want, silentFallback: fb > 0 });
      directOk[target.id] = key === want && fb === 0;
    }
    const bountyCases = [];
    for (const target of HUNT_TARGETS) {
      reset(true);
      state.bounties = [{
        id: "b-" + target.id, type: "hunt", accepted: true, failed: false,
        missionId: "tenri_institute", targetId: target.id,
        targetName: target.name, targetType: target.type,
      }];
      let startErr = null;
      try { W.DungeonEvents.start(state, "tenri_institute", "normal"); }
      catch (e) { startErr = String(e.message || e); inner.push("B " + startErr); }
      const run = state.explore;
      const nodes = run ? W.DungeonMap.nodes(run) : [];
      const bossNode = nodes.find(n => n.type === "boss");
      const eliteNodeWithTarget = nodes.find(n => (n.enemies || []).some(e => e.id === target.id));
      const bossIds = (bossNode?.enemies || []).map(e => e.id);
      const hitIds = (eliteNodeWithTarget?.enemies || []).map(e => e.id);
      const allIds = nodes.flatMap(n => (n.enemies || []).map(e => e.id));
      const key = (target.type === "boss" ? bossIds : hitIds).join("+");
      bountyCases.push({
        id: target.id, type: target.type, startErr,
        key, bossIds, hitIds,
        bossBounty: bossNode?.bounty?.title || "",
        nodeBounty: eliteNodeWithTarget?.bounty?.title || "",
        inNormal: normalCombos[target.type].has(key),
        hasTarget: (target.type === "boss" ? bossIds : hitIds).includes(target.id),
        poolPure: hitIds.every(id => poolIds.includes(id))
          && bossIds.every(id => poolIds.includes(id))
          && allIds.every(id => poolIds.includes(id)),
        bossCount: bossIds.filter(id => POOL.find(e => e.id === id)?.type === "boss").length,
        layers: run?.layers?.length,
      });
    }
    R.B = { normalBoss: [...normalCombos.boss].sort(),
      normalElite: [...normalCombos.elite].sort(), cases: bountyCases,
      direct, directOk };

    // ---------- C 结算 + 管家手册 ----------
    const settlements = [];
    for (const target of HUNT_TARGETS) {
      reset(true);
      state.bounties = [{
        id: "c-" + target.id, type: "hunt", accepted: true, failed: false,
        missionId: "tenri_institute", targetId: target.id,
        targetName: target.name, targetType: target.type,
      }];
      let err = null;
      try {
        W.DungeonEvents.start(state, "tenri_institute", "normal");
        W.BountySystem.completeBattle(state,
          { defeatedEnemyIds: [target.id] }, state.explore);
      } catch (e) { err = String(e.message || e); inner.push("C " + err); }
      const pend = (state.pendingBountyRewards || [])
        .filter(x => x.targetId === target.id);
      settlements.push({ id: target.id, err,
        rewards: pend.length,
        rewardTypes: pend.map(x => x.reward?.type),
        oldGone: !(state.bounties || []).some(t => t.id === "c-" + target.id),
        title: pend[0]?.taskTitle || "" });
    }
    reset(true);
    const recBoss = W.ButlerManualProgress.recordBattle(state,
      ["tenri_eva", "tenri_merged_ghouls"], "normal");
    const recElite = W.ButlerManualProgress.recordBattle(state,
      ["tenri_jamin", "tenri_pakiki"], "normal");
    const recClear = W.ButlerManualProgress.recordClear(state, "tenri_institute", "normal");
    const feats = (state.butlerFeats || []).slice();
    const bg = W.ButlerManualProgress.bossGroups(state);
    const eg = W.ButlerManualProgress.eliteGroups(state);
    const ov = W.ButlerManualProgress.overall(state);
    const htmls = {};
    for (const tab of ["boss", "elite", "explore"]) {
      try {
        const s2 = Object.assign({}, state, { butlerTab: tab });
        htmls[tab] = W.ButlerManual.render(s2);
      } catch (e) { htmls[tab] = ""; inner.push("HTML " + e.message); }
    }
    R.C = {
      settlements, recBoss, recElite, recClear,
      feats: feats.filter(f => f.includes("tenri")),
      bossGroups: bg.map(g => ({ id: g.id, n: g.list.length,
        ids: g.list.map(x => x.id) })),
      eliteGroups: eg.map(g => ({ id: g.id, n: g.list.length,
        ids: g.list.map(x => x.id) })),
      overall: { boss: ov.boss, elite: ov.elite, explore: ov.explore,
        heroes: ov.heroes },
      html: {
        bossHasTenri: htmls.boss.includes("天日国鹰7研究所"),
        bossHasEva: htmls.boss.includes(NAMES.tenri_eva || "夏娃重刃"),
        bossHasGhoul: htmls.boss.includes(NAMES.tenri_merged_ghouls || "被合体的食尸鬼少女们"),
        eliteHasTenri: htmls.elite.includes("天日国鹰7研究所"),
        eliteHasJamin: htmls.elite.includes(NAMES.tenri_jamin || "杰明"),
        eliteHasPakiki: htmls.elite.includes(NAMES.tenri_pakiki || "帕琦琦"),
        exploreHasTenri: htmls.explore.includes("天日国鹰7研究所"),
        bossLen: htmls.boss.length, eliteLen: htmls.elite.length,
        exploreLen: htmls.explore.length,
      },
    };

    // ---------- D 剧情解锁链（函数级真实调用） ----------
    reset(false);
    Object.keys(state.flags || {}).forEach(k => {
      if (/UnlockPending$/i.test(k)) delete state.flags[k];
    });
    // 其余剧情标记置为已看，避免 render → triggerAll 抢占研究所弹窗
    //（真实玩家走到这一步时这些剧情早已看过；此处只清夹具噪声）。
    ["hoshinoFamilyUnlockSeen", "gerdaNurseryUnlocked", "hitwellUnlockSeen",
      "preshiUnlockSeen", "mieryulaUnlockSeen", "opheliaUnlockSeen",
      "bestaNurseryUnlocked", "ailengUnlockSeen", "underwaterTrainFirstClear",
      "underwaterTrainUnlocked", "underwaterTrainUnlockSeen",
      "orcDungeonUnlockSeen", "ruinsSandCityUnlockSeen", "abeKarunaUnlockSeen",
      "noaNurseryUnlocked", "thirdDefeatSeen", "firstDefeatSeen", "secondDefeatSeen",
      "millerUnlockSeen", "gerlotUnlockSeen", "cadicisUnlockSeen", "lukaUnlockSeen",
    ].forEach(k => { state.flags[k] = true; });
    // 老档恢复判据：flags 已看但 UnlockEventProgress 未登记时会补弹 firstDefeat 等，
    // 这里把除研究所外的历史剧情都登记为已完成，隔离出研究所解锁链本身。
    ["first_defeat", "second_defeat", "noa_nursery", "miller", "gerlot",
      "cadicis", "luka", "underwater_train", "orc_dungeon", "ruins_sand_city",
      "preshi", "mieryula", "abe_karuna", "hitwell", "hoshino_family",
      "besta_nursery", "gerda_nursery", "ace", "ophelia", "chiyo_recruit",
      "little_elrana",
    ].forEach(id => { state.unlockEvents.completed[id] = true; });
    state.butlerFeats = ["clear:ruins_sand_city@adventure"];
    const castReady = !!W.GameDataTenriInstitute?.unlockCastReady?.(state);
    let triggerErr = null, completeErr = null;
    try {
      // 真正的通关挂点写 pending + hallModal；triggerPending 只是回大厅补弹窗。
      W.triggerTenriInstituteUnlockEvent(state,
        { missionId: "ruins_sand_city", difficultyId: "adventure", complete: true });
      if (W.render) W.render();
    } catch (e) { triggerErr = String(e.message || e); inner.push("D1 " + triggerErr); }
    const afterTrigger = {
      pending: !!state.flags?.tenriInstituteUnlockPending,
      modal: state.hallModal,
      unlocked: !!state.flags?.tenriInstituteUnlocked,
    };
    let completeResult = null;
    try {
      completeResult = await W.completeTenriInstituteUnlockEvent?.(state);
    } catch (e) { completeErr = String(e.message || e); inner.push("D2 " + completeErr); }
    const afterComplete = {
      unlocked: !!state.flags?.tenriInstituteUnlocked,
      seen: !!state.flags?.tenriInstituteUnlockSeen,
      pending: !!state.flags?.tenriInstituteUnlockPending,
      modal: state.hallModal,
      completed: state.unlockEvents?.completed?.tenri_institute === true,
      log: (state.log || []).find(t => t.includes("剧情已解锁")) || "",
    };
    // 解锁后讨伐池再抽样一次，确认「能不能正常解锁」落到讨伐任务上。
    reset(true);
    const finalGen = genPool(true);
    R.D = { castReady, triggerErr, afterTrigger, completeErr,
      completeResult, afterComplete,
      finalTenri: finalGen.byMission.tenri_institute || 0,
      finalHitIds: HUNT_TARGETS.filter(e => finalGen.seen[e.id]).map(e => e.id),
      missionRequiresFlag: TENRI_MISSION?.requiresFlag,
      missionNoDevLock: !TENRI_MISSION?.devLocked && !TENRI_MISSION?.devHint,
    };
    R.innerErrors = inner;
    return R;
  });

  const T = [];
  const ck = (name, ok, detail) => T.push({ name, ok: !!ok, detail });

  ck("01 研究所 4 个精英/首领都有讨伐掉落（杰明 / 帕琦琦 / 夏娃 / 被合体少女）",
    out.A?.targets?.length === 4 && out.A.targets.every(x => x.hasDrop === true)
    && ["tenri_jamin", "tenri_pakiki", "tenri_eva", "tenri_merged_ghouls"]
      .every(id => out.A.targets.some(x => x.id === id)),
    out.A?.targets);
  ck("02 剧情未解锁时讨伐任务池不含研究所（requiresFlag 守卫生效）",
    out.A?.beforeTenri === 0 && !out.A?.beforeMissions?.includes("tenri_institute")
    && out.A?.requiresFlag === "tenriInstituteUnlocked",
    { before: out.A?.beforeTenri, missions: out.A?.beforeMissions,
      requiresFlag: out.A?.requiresFlag });
  ck("03 剧情解锁后讨伐任务池纳入研究所，500 次抽样 4 个目标全部能生成",
    out.A?.afterTenri > 0 && out.A?.afterHitIds?.length === 4
    && out.A?.err === null,
    { afterTenri: out.A?.afterTenri, hits: out.A?.afterHitIds, err: out.A?.err });
  ck("04 研究所入口无 devLocked / devHint，正式副本共 5 个",
    out.A?.devLocked === false && out.A?.devHint === ""
    && out.A?.totalMissions === 5,
    { devLocked: out.A?.devLocked, devHint: out.A?.devHint,
      total: out.A?.totalMissions });

  const cases = out.B?.cases || [];
  const bossCases = cases.filter(c => c.type === "boss");
  const eliteCases = cases.filter(c => c.type === "elite");
  ck("05 夏娃赏金 BOSS 节点 = 单人战，与正常 BOSS 组合一致、无静默回退",
    bossCases.some(c => c.id === "tenri_eva" && !c.startErr
      && c.key === "tenri_eva" && c.inNormal && c.hasTarget
      && c.bossCount === 1 && out.B?.directOk?.tenri_eva === true),
    bossCases.find(c => c.id === "tenri_eva"));
  ck("06 被合体少女赏金 BOSS 节点 = 无垢+被合体+无垢三人组，与正常组合一致、无静默回退",
    bossCases.some(c => c.id === "tenri_merged_ghouls" && !c.startErr
      && c.key === "tenri_ghoul+tenri_merged_ghouls+tenri_ghoul"
      && c.inNormal && c.hasTarget && c.bossCount === 1
      && out.B?.directOk?.tenri_merged_ghouls === true),
    bossCases.find(c => c.id === "tenri_merged_ghouls"));
  ck("07 两位领主赏金节点都标了讨伐标题且敌人全部来自研究所池",
    bossCases.length === 2 && bossCases.every(c =>
      c.poolPure && /讨伐/.test(c.bossBounty) && c.layers === 14),
    bossCases.map(c => ({ id: c.id, poolPure: c.poolPure,
      title: c.bossBounty, layers: c.layers })));
  ck("08 杰明赏金精英节点 = 单挑，与正常精英组合一致",
    eliteCases.some(c => c.id === "tenri_jamin" && !c.startErr
      && c.key === "tenri_jamin" && c.inNormal && c.hasTarget
      && out.B?.directOk?.tenri_jamin === true),
    eliteCases.find(c => c.id === "tenri_jamin"));
  ck("09 帕琦琦赏金精英节点 = 防爆队+帕琦琦+突击队，与正常精英组合一致",
    eliteCases.some(c => c.id === "tenri_pakiki" && !c.startErr
      && c.key === "tenri_guard+tenri_pakiki+tenri_assault"
      && c.inNormal && c.hasTarget
      && out.B?.directOk?.tenri_pakiki === true),
    eliteCases.find(c => c.id === "tenri_pakiki"));
  ck("10 四个赏金节点敌人 id 全部在研究所 8 只怪池内、无其它副本混入",
    cases.length === 4 && cases.every(c => c.poolPure)
    && Object.values(out.B?.directOk || {}).length === 4
    && Object.values(out.B?.directOk || {}).every(Boolean),
    { cases: cases.map(c => ({ id: c.id, poolPure: c.poolPure })),
      direct: out.B?.direct });

  ck("11 4 个目标击败后讨伐任务都能结算：奖励入账、旧任务移除、标题含目标名",
    (out.C?.settlements || []).length === 4
    && out.C.settlements.every(s => s.err === null && s.rewards === 1
      && s.oldGone && s.title.length > 0),
    out.C?.settlements);
  ck("12 管家手册能记录研究所 2 领主 + 2 精英 + 普通级通关",
    out.C?.recBoss === 2 && out.C?.recElite === 2 && out.C?.recClear === true
    && ["boss:tenri_eva@normal", "boss:tenri_merged_ghouls@normal",
      "elite:tenri_jamin@normal", "elite:tenri_pakiki@normal",
      "clear:tenri_institute@normal"].every(f =>
      (out.C?.feats || []).includes(f)),
    { recBoss: out.C?.recBoss, recElite: out.C?.recElite,
      recClear: out.C?.recClear, feats: out.C?.feats });
  ck("13 管家手册分组含研究所 2 领主 / 2 精英，总分母 10 首领 / 14 精英 / 26 探索 / 5 副本",
    (out.C?.bossGroups || []).some(g => g.id === "tenri_institute" && g.n === 2)
    && (out.C?.eliteGroups || []).some(g => g.id === "tenri_institute" && g.n === 2)
    && out.C?.overall?.boss?.total === 50 && out.C?.overall?.elite?.total === 70
    && out.C?.overall?.explore?.total === 26
    && (out.C?.bossGroups || []).length === 5,
    { bossGroups: out.C?.bossGroups, eliteGroups: out.C?.eliteGroups,
      overall: out.C?.overall });
  ck("14 真实 ButlerManual.render：讨伐/精英/探索三页签 HTML 都含研究所与新怪名",
    out.C?.html?.bossHasTenri && out.C?.html?.bossHasEva
    && out.C?.html?.bossHasGhoul && out.C?.html?.eliteHasTenri
    && out.C?.html?.eliteHasJamin && out.C?.html?.eliteHasPakiki
    && out.C?.html?.exploreHasTenri
    && out.C?.html?.bossLen > 100 && out.C?.html?.exploreLen > 100,
    out.C?.html);

  ck("15 剧情解锁前置判据成立（普雷希/米尔尤拉已解锁 + 废墟沙城冒险级通关记录）",
    out.D?.castReady === true, { castReady: out.D?.castReady });
  ck("16 通关链 triggerPending 写出 pending + 弹窗，且未提前写 Unlocked",
    out.D?.triggerErr === null && out.D?.afterTrigger?.pending === true
    && out.D?.afterTrigger?.modal === "tenriInstituteUnlock"
    && out.D?.afterTrigger?.unlocked === false,
    out.D?.afterTrigger);
  ck("17 完成按钮函数真实调用：写 Unlocked / Seen、清 Pending、关弹窗、登记进度、写日志",
    out.D?.completeErr === null && out.D?.afterComplete?.unlocked === true
    && out.D?.afterComplete?.seen === true
    && out.D?.afterComplete?.pending === false
    && out.D?.afterComplete?.modal === null
    && out.D?.afterComplete?.completed === true
    && /剧情已解锁/.test(out.D?.afterComplete?.log || ""),
    { err: out.D?.completeErr, after: out.D?.afterComplete });
  ck("18 解锁后讨伐任务池再次纳入研究所、4 个目标可生成，入口 requiresFlag 满足",
    out.D?.finalTenri > 0 && out.D?.finalHitIds?.length === 4
    && out.D?.missionRequiresFlag === "tenriInstituteUnlocked"
    && out.D?.missionNoDevLock === true,
    { finalTenri: out.D?.finalTenri, hits: out.D?.finalHitIds });
  ck("19 全程零 JS 错误（pageerror + 内层异常）",
    out.innerErrors?.length === 0 && errors.length === 0,
    { inner: out.innerErrors?.slice(0, 4), page: errors.slice(0, 3) });

  const failed = T.filter(x => !x.ok);
  console.log(`370 研究所讨伐任务 / 管家手册 / 解锁链路实机  通过 ${T.length - failed.length} / ${T.length}`);
  failed.forEach(x => console.log(`  ❌ ${x.name} — ${JSON.stringify(x.detail).slice(0, 700)}`));
  console.log(`  正常 BOSS 组合: ${JSON.stringify(out.B?.normalBoss)}`);
  console.log(`  正常精英组合: ${JSON.stringify(out.B?.normalElite)}`);
  console.log(`  赏金节点组合: ${JSON.stringify((out.B?.cases || []).map(c => ({ id: c.id, key: c.key })))}`);
  await browser.close();
  process.exit(failed.length ? 1 : 0);
})().catch(e => { console.error("LIVE_FAIL", e); process.exit(1); });
