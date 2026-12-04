// 371【群尸齐攻】人数矩阵实机：BOSS 方 1/2/3/4 人 × 玩家方 1/2/3/4 人。
// 真实 publish bundle + Chromium + 真实 BattleSetup.create / BattleSystem.useCard 链路。
// 覆盖：虚拟杀段数 = 存活队友数、每段飞牌动画事件（virtualPlay）、目标一致、
// 伤害按各队友攻击力分别结算、不递归、阵亡队友不计、时停禁用、
// BOSS 在玩家侧时取 allies 队友、台词/日志数量、淫气不扣、零 JS 错误。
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
  await page.waitForFunction(() => !!window.BattleSetup && !!window.BattleSystem
    && !!window.TenriGhoulCore && !!window.CardUtils
    && !!window.DungeonEnemyGroups && !!window.BattleDamageAttributes
    && !!window.BattleLog && !!window.BattleLines && !!window.GameRandom,
    null, { timeout: 30000 });

  const out = await page.evaluate(async () => {
    const W = window, R = {}, inner = [];
    const state = W.state;
    const SUITS = ["♠", "♥", "♣", "♦"];
    const ALLY_IDS = ["ophelia", "lokar", "manny", "angelica"];
    state.chars = (W.GameData.characters || []).map(c => ({ ...c }));
    state.deck = Array.from({ length: 160 }, (_, i) =>
      ({ name: "牌" + i, suit: SUITS[i % 4], type: "tactic", text: "" }));
    state.explore = null; state.view = "hall";
    state.log = []; state.battleLog = [];
    state.resources = { relics: [] };
    state.equipment = {}; state.testEquipment = {};
    state.testRelics = []; state.testCards = [];
    state.testBattleStarting = false; state.hallModal = null;
    state.settings = Object.assign({}, state.settings || {}, { manualResponse: false });
    W.GameAssets = Object.assign({}, W.GameAssets,
      { preloadBattle: () => Promise.resolve([]) });
    W.BattleEffects = Object.assign({}, W.BattleEffects, {
      whenIdle: () => Promise.resolve(true),
      play: async (s, commit) => {
        try { return commit?.(); }
        catch (e) { inner.push(String(e)); return false; }
      },
      recover: () => {},
    });
    W.BattleLines = Object.assign({}, W.BattleLines, { intro: () => 0 });
    W.BattleFX = Object.assign({}, W.BattleFX, { playBattleStart: () => {} });
    W.GameBGM = Object.assign({}, W.GameBGM,
      { unlock: () => {}, update: () => {}, playCurrent: () => {} });

    let logs = [], lines = [], resolved = [];
    const origAdd = W.BattleLog.add;
    W.BattleLog.add = function (s, t) {
      try { logs.push(String(t)); } catch (e) {}
      return origAdd.call(this, s, t);
    };
    const origSkill = W.BattleLines.skill;
    W.BattleLines.skill = function (s, u, n, t) {
      try { lines.push(String(n)); } catch (e) {}
      return origSkill.call(this, s, u, n, t);
    };
    const origResolve = W.BattleDamageAttributes.resolve;
    W.BattleDamageAttributes.resolve = function (card, source, actor) {
      const r = origResolve.call(this, card, source, actor);
      try { resolved.push({ source, types: r.slice(), actor: actor?.uid || "" }); }
      catch (e) {}
      return r;
    };
    const clear = () => { logs = []; lines = []; resolved = []; };
    const run = { missionId: "tenri_institute", difficultyId: "normal" };

    // ---------- 一次「队伍人数」场景 ----------
    async function scenario(foeN, allyN, opts = {}) {
      const foeIds = ["tenri_merged_ghouls"];
      for (let i = 1; i < foeN; i++) foeIds.push("tenri_ghoul");
      const allyIds = ALLY_IDS.slice(0, allyN);
      const group = W.DungeonEnemyGroups.fromIds(run, "boss", foeIds, state);
      delete state.battle;
      let createErr = null;
      try {
        await W.BattleSetup().create(state, "tenri_institute", null,
          { enemies: group, test: true, allyIds, isCurrent: () => true });
      } catch (e) { createErr = String(e.message || e); inner.push("create " + createErr); }
      const b = state.battle;
      const boss = (b?.enemies || []).find(e => e.ai === "tenri_merged_ghouls"
        || e.id === "tenri_merged_ghouls");
      const mates = (b?.enemies || []).filter(e => e !== boss);
      const allies = b?.allies || [];
      if (!boss || !allies.length) return { foeN, allyN, createErr, aborted: true };

      // 统一数值：BOSS 44 攻，队友 30 攻；玩家 3000 血承接全部段数。
      b.turn = 1; b.phase = 4; b.activeUid = boss.uid; b.locked = false;
      b.roundNo = 1; b.roundIndex = 0; b.animQueue = [];
      [boss, ...mates, ...allies].forEach((u, idx) => {
        u.hp = u.maxHp = u === boss ? 500 : 3000;
        u.block = 0; u.hand = []; u.intent = 9;
        u.stats = Object.assign({}, u.stats || {}, {
          attack: u === boss ? 44 : 30, magic: 40, speed: 50,
        });
        u.visualHp = u.hp; u.visualBlock = 0; u.statuses = [];
        u.battleRelics = []; u.noResponse = true; u.ghoulBodies = 5;
        u.ghoulBreastTurn = undefined; u.deathShown = undefined;
        u.__stopped = false;
      });
      W.TenriGhoulCore.badge(boss);
      // 夹具隔离：奥菲莉亚被动【为我护驾】在玩家方 >1 人时会挂起等玩家点选，
      // 截断整条伤害/飞牌链（实测 allyN>=2 时 loss=0、virtualPlay 只剩 2 条）。
      // 只把目标的 ref 改成普通值即可绕开该非锁定技，不影响群尸齐攻本身。
      if (allies[0]) allies[0].ref = "swarm-test-target";
      // 选项：阵亡队友 / 时停
      if (opts.deadMateIndex != null && mates[opts.deadMateIndex]) {
        mates[opts.deadMateIndex].hp = 0;
        mates[opts.deadMateIndex].visualHp = 0;
      }
      if (opts.stopBoss) boss.__stopped = true;
      const origStop = W.MieryulaTimeStop?.isSkillDisabled;
      if (W.MieryulaTimeStop) {
        W.MieryulaTimeStop.isSkillDisabled = u => !!u?.__stopped
          || !!origStop?.(u);
      }

      const target = allies[0];
      const beforeHp = target.hp, beforeIntent = boss.intent;
      const animBefore = (b.animQueue || []).length;
      clear();
      const slash = W.CardUtils.fromEntity("杀（普攻）",
        { suit: "♠", virtual: false });
      let err = null;
      try { W.BattleSystem.useCard(state, boss, target, slash); }
      catch (e) { err = String(e.message || e); inner.push("useCard " + err); }
      const newEvents = (b.animQueue || []).slice(animBefore);
      const swarmLogs = logs.filter(t => /群尸齐攻触发/.test(t));
      const virtualPlays = newEvents.filter(e => e.type === "virtualPlay");
      const virtualActors = virtualPlays.map(e => e.uid);
      const damageLogs = logs.filter(t => /群尸齐攻触发.*视为使用一张虚拟/.test(t));
      const mateIds = mates.filter(m => m.hp > 0).map(m => m.uid);
      const result = {
        foeN, allyN, opts, createErr: null, err,
        foes: b.enemies.length, allyCount: allies.length,
        mates: mates.length, aliveMates: mateIds.length,
        mateUids: mateIds,
        swarmLineCount: lines.filter(x => x === "群尸齐攻").length,
        swarmLogs: swarmLogs.length,
        damageLogs: damageLogs.length,
        virtualPlays: virtualPlays.length,
        virtualActors,
        // 只针对「主杀之外的」虚拟杀段：主杀本身由 BOSS 打出，是正常的 1 条飞牌。
        virtualAllFromMates: virtualPlays.filter(e => e.uid !== boss.uid)
          .every(e => mateIds.includes(e.uid)),
        virtualNoBoss: virtualPlays.filter(e => e.uid !== boss.uid)
          .every(e => e.uid !== boss.uid),
        bossPlay: virtualPlays.filter(e => e.uid === boss.uid).length,
        matePlays: virtualPlays.filter(e => mateIds.includes(e.uid)).length,
        virtualTargets: virtualPlays.map(e => e.targetUid || ""),
        virtualAllSameTarget: virtualPlays.every(e =>
          !e.targetUid || e.targetUid === target.uid),
        virtualCards: virtualPlays.map(e => ({
          name: e.card?.name || "", virtual: e.card?.virtual === true,
          swarmFlag: e.card?._ghoulSwarmVirtual === true,
        })),
        targetHpLoss: beforeHp - target.hp,
        bossIntent: boss.intent, intentUnchanged: boss.intent === beforeIntent,
        bossHp: boss.hp,
        resolved: resolved.length,
        noRecursion: !logs.some(t => /群尸齐攻触发.*群尸齐攻/.test(t)),
        logsSample: logs.slice(0, 6),
        newEventTypes: [...new Set(newEvents.map(e => e.type))],
      };
      if (W.MieryulaTimeStop && origStop)
        W.MieryulaTimeStop.isSkillDisabled = origStop;
      return result;
    }

    // ---------- A：4×4 人数矩阵 ----------
    const matrix = [];
    for (let foeN = 1; foeN <= 4; foeN++) {
      for (let allyN = 1; allyN <= 4; allyN++) {
        matrix.push(await scenario(foeN, allyN));
      }
    }
    R.matrix = matrix;

    // ---------- B：边界（阵亡队友 / 时停 / 全阵亡） ----------
    R.edges = {
      deadOne: await scenario(4, 2, { deadMateIndex: 0 }),
      stopBoss: await scenario(3, 2, { stopBoss: true }),
      singleNoMates: await scenario(1, 4),
    };

    // ---------- C：BOSS 在玩家侧（teamOf 取 allies） ----------
    {
      const group = W.DungeonEnemyGroups.fromIds(run, "boss",
        ["tenri_merged_ghouls"], state);
      delete state.battle;
      await W.BattleSetup().create(state, "tenri_institute", null,
        { enemies: [], test: true, allyIds: ["ophelia"], isCurrent: () => true });
      const b = state.battle;
      const foe = (b?.enemies || [])[0] || group[0];
      const boss = Object.assign({}, group[0], {
        uid: "ally-boss", side: "ally", ai: "tenri_merged_ghouls",
        id: "tenri_merged_ghouls", hp: 500, maxHp: 500,
        stats: { attack: 44, magic: 40, speed: 50 }, hand: [],
        intent: 9, ghoulBodies: 5, battleRelics: [], statuses: [],
        noResponse: true,
      });
      const mateA = Object.assign({}, boss, {
        uid: "ally-mate-a", ai: "tenri_ghoul", id: "tenri_ghoul",
        hp: 3000, maxHp: 3000, stats: { attack: 30, magic: 40, speed: 50 },
        ghoulBodies: 0,
      });
      const mateB = Object.assign({}, mateA, { uid: "ally-mate-b", hp: 3000 });
      const enemy = Object.assign({}, foe || {}, {
        uid: "foe-x", side: "enemy", hp: 3000, maxHp: 3000,
        hand: [], noResponse: true, block: 0, visualHp: 3000,
      });
      b.allies = [boss, mateA, mateB];
      b.enemies = [enemy];
      b.turn = 1; b.phase = 4; b.activeUid = boss.uid; b.locked = false;
      b.animQueue = [];
      W.TenriGhoulCore.badge(boss);
      const before = enemy.hp; clear();
      let errC = null;
      try {
        W.BattleSystem.useCard(state, boss, enemy,
          W.CardUtils.fromEntity("杀（普攻）", { suit: "♠", virtual: false }));
      } catch (e) { errC = String(e.message || e); inner.push("C " + errC); }
      const vps = (b.animQueue || []).filter(e => e.type === "virtualPlay");
      R.bossOnAllySide = {
        err: errC,
        virtualPlays: vps.length,
        actors: vps.map(e => e.uid),
        swarmLogs: logs.filter(t => /群尸齐攻触发/.test(t)).length,
        enemyHpLoss: before - enemy.hp,
        allyTeamSize: b.allies.length,
      };
    }

    R.innerErrors = inner;
    return R;
  });

  const T = [];
  const ck = (name, ok, detail) => T.push({ name, ok: !!ok, detail });
  const rows = out.matrix || [];
  const okRow = r => !r.aborted && !r.err && !r.createErr;

  ck("01 16 组人数矩阵全部创建成功、零抛错",
    rows.length === 16 && rows.every(okRow),
    rows.filter(r => !okRow(r)).slice(0, 3));
  ck("02 敌方 1/2/3/4 人 → 队友数 0/1/2/3，群尸齐攻虚拟杀段数严格等于存活队友数（与玩家方人数无关）",
    rows.every(r => r.aliveMates === r.foeN - 1
      && r.swarmLogs === r.aliveMates
      && r.matePlays === r.aliveMates),
    rows.filter(r => r.swarmLogs !== r.aliveMates
      || r.matePlays !== r.aliveMates).map(r => ({ n: [r.foeN, r.allyN],
      mates: r.aliveMates, logs: r.swarmLogs, mateVp: r.matePlays })));
  ck("03 单人（BOSS 独队）不触发群尸齐攻：0 段虚拟杀 / 0 台词 / 0 日志，但主杀本身仍有 1 条飞牌",
    rows.filter(r => r.foeN === 1).length === 4
    && rows.filter(r => r.foeN === 1).every(r => r.swarmLogs === 0
      && r.matePlays === 0 && r.swarmLineCount === 0
      && r.virtualPlays === 1 && r.bossPlay === 1),
    rows.filter(r => r.foeN === 1).map(r => ({ allyN: r.allyN,
      logs: r.swarmLogs, mateVp: r.matePlays, vp: r.virtualPlays,
      line: r.swarmLineCount })));
  ck("04 飞牌动画齐全：BOSS 主杀 1 条 + 每段群尸齐攻虚拟杀各 1 条 virtualPlay，虚拟杀发动者全是存活队友",
    rows.every(r => r.bossPlay === 1 && r.matePlays === r.aliveMates
      && r.virtualPlays === 1 + r.aliveMates
      && (r.aliveMates === 0 || r.virtualAllFromMates)),
    rows.filter(r => r.bossPlay !== 1 || r.matePlays !== r.aliveMates
      || (r.aliveMates > 0 && !r.virtualAllFromMates)).slice(0, 3));
  ck("05 虚拟杀不递归触发群尸齐攻（_ghoulSwarmVirtual 生效），动画快照里虚拟牌均为 virtual:true",
    rows.every(r => r.noRecursion
      && r.virtualCards.filter((c, i) => i > 0).every(c => c.virtual)
      && r.virtualCards[0]?.virtual === false),
    rows.filter(r => !r.noRecursion).slice(0, 2));
  ck("06 所有虚拟杀都指向同一个被指定的目标，不因玩家方 1~4 人而分散",
    rows.every(r => r.virtualAllSameTarget
      && r.virtualTargets.every(t => !t || t)),
    rows.filter(r => !r.virtualAllSameTarget).slice(0, 2));
  ck("07 伤害按队友数累加（44 + 30×N），目标确实掉血；淫气只扣主杀 1 点、虚拟杀不额外扣",
    rows.every(r => r.targetHpLoss > 0 && r.bossIntent === 8
      && r.targetHpLoss === 44 + 30 * r.aliveMates)
    && rows.filter(r => r.foeN === 4).every(r => r.targetHpLoss
      > rows.find(x => x.foeN === 1 && x.allyN === r.allyN).targetHpLoss),
    { samples: [1, 2, 3, 4].map(n => ({ foeN: n,
      loss: rows.find(r => r.foeN === n && r.allyN === 1)?.targetHpLoss,
      intent: rows.find(r => r.foeN === n && r.allyN === 1)?.bossIntent })) });
  ck("08 群尸齐攻台词只在有队友时出现（每人 1 次，不按目标数放大）",
    rows.every(r => r.swarmLineCount === (r.aliveMates > 0 ? 1 : 0)),
    rows.filter(r => r.swarmLineCount !== (r.aliveMates > 0 ? 1 : 0)).slice(0, 2));

  const E = out.edges || {};
  ck("09 4 人队里 1 名队友阵亡 → 只剩 2 段虚拟杀（阵亡者不计入）",
    E.deadOne?.aliveMates === 2 && E.deadOne?.swarmLogs === 2
    && E.deadOne?.matePlays === 2 && okRow(E.deadOne),
    E.deadOne && { mates: E.deadOne.aliveMates, logs: E.deadOne.swarmLogs,
      vp: E.deadOne.virtualPlays });
  ck("10 时停禁用：BOSS 被时停时群尸齐攻 0 段（主杀本身仍照常飞牌 1 条）",
    E.stopBoss?.swarmLogs === 0 && E.stopBoss?.matePlays === 0
    && E.stopBoss?.swarmLineCount === 0 && E.stopBoss?.virtualPlays === 1
    && okRow(E.stopBoss),
    E.stopBoss && { logs: E.stopBoss.swarmLogs, mateVp: E.stopBoss.matePlays,
      vp: E.stopBoss.virtualPlays });
  ck("11 BOSS 在玩家侧时 teamOf 取 allies：2 名友方队友各 1 段虚拟杀（共 3 条飞牌），敌方目标掉血",
    out.bossOnAllySide?.err === null
    && out.bossOnAllySide?.virtualPlays === 3
    && out.bossOnAllySide?.swarmLogs === 2
    && out.bossOnAllySide?.enemyHpLoss > 0,
    out.bossOnAllySide);
  ck("12 全程零 JS 错误（pageerror + 内层异常）",
    out.innerErrors?.length === 0 && errors.length === 0,
    { inner: out.innerErrors?.slice(0, 4), page: errors.slice(0, 3) });

  const failed = T.filter(x => !x.ok);
  console.log(`371 群尸齐攻人数矩阵实机  通过 ${T.length - failed.length} / ${T.length}`);
  failed.forEach(x => console.log(`  ❌ ${x.name} — ${JSON.stringify(x.detail).slice(0, 700)}`));
  console.log("  段数矩阵（行=敌方人数 1~4，列=玩家人数 1~4）：");
  for (let n = 1; n <= 4; n++) {
    console.log(`    敌方 ${n} 人: ${[1, 2, 3, 4].map(m =>
      rows.find(r => r.foeN === n && r.allyN === m)?.swarmLogs).join(" / ")}`);
  }
  if (process.env.SWARM_DEBUG) {
    console.log("  --- 诊断：virtualPlay 发动者 / 事件类型 / 日志 ---");
    rows.forEach(r => console.log(`  [${r.foeN},${r.allyN}] vp=${r.virtualPlays} actors=${JSON.stringify(r.virtualActors)} mates=${JSON.stringify(r.mateUids)} events=${JSON.stringify(r.newEventTypes)} loss=${r.targetHpLoss} intent=${r.bossIntent} logs=${JSON.stringify(r.logsSample)}`));
    console.log("  edges:", JSON.stringify(out.edges, null, 1).slice(0, 2000));
    console.log("  bossOnAllySide:", JSON.stringify(out.bossOnAllySide));
  }
  await browser.close();
  process.exit(failed.length ? 1 : 0);
})().catch(e => { console.error("LIVE_FAIL", e); process.exit(1); });
