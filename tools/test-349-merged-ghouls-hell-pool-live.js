// 349【被合体的食尸鬼少女们】英雄级怪物池 · 真实 publish bundle 实机。
// 用户要求「测试被合成少女怪物池英雄级，确认改动没有丢失」。
// 覆盖：hell 300% 缩放 / enemyRelics 自动挂载 / BOSS 池夏娃单人 vs 三人组二选一 /
// 普通节点 1~4 只 / 精英节点二选一 / 真实 BattleSetup.create 三人组 /
// 六体女尸 5 枚标记与防死回满血（英雄级 1320）/ 女体 N 专属徽章 /
// 群尸齐攻虚拟杀 / 尸鬼飞袭三档 / 两件掉落饰品在英雄级数值下生效 / 零 JS 错误。
// Node 侧另做「349 改动完整性复核」（文件在不在、8 只新值在不在、护栏绿不绿）。
process.env.PLAYWRIGHT_BROWSERS_PATH = process.env.PLAYWRIGHT_BROWSERS_PATH
  || "/data/workspace/repo/.playwright-browsers";
require("./repository-toolchain");
const fs = require("fs");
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
    && !!window.TenriGhoulCore && !!window.TenriGhoulCards
    && !!window.SakuraRisaSkills && !!window.RelicSystem
    && !!window.DungeonEnemyGroups && !!window.GameUIBattleUnitStatus
    && !!window.BattleDamageAttributes && !!window.CardUtils,
    null, { timeout: 30000 });

  const out = await page.evaluate(async () => {
    const W = window, R = {}, inner = [];
    const state = W.state;
    const SUITS = ["♠", "♥", "♣", "♦"];
    state.chars = (W.GameData.characters || []).map(c => ({ ...c }));
    state.party = ["ophelia"];
    state.deck = Array.from({ length: 120 }, (_, i) =>
      ({ name: "牌" + i, suit: SUITS[i % 4], type: "tactic", text: "" }));
    state.explore = null; state.view = "hall";
    state.log = []; state.battleLog = [];
    state.resources = { relics: [] };
    state.equipment = {}; state.testEquipment = {};
    state.testRelics = []; state.testCards = [];
    state.testBattleStarting = false; state.hallModal = null;
    state.settings = state.settings || {};
    state.settings.manualResponse = false;
    delete state.battle;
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
    const origLine = W.BattleLines.skill;
    W.BattleLines.skill = function (s, u, n, t) {
      try { lines.push(String(n)); } catch (e) {}
      return origLine.call(this, s, u, n, t);
    };
    const origResolve = W.BattleDamageAttributes.resolve;
    W.BattleDamageAttributes.resolve = function (card, source, actor) {
      const result = origResolve.call(this, card, source, actor);
      try { resolved.push({ source, types: result.slice() }); } catch (e) {}
      return result;
    };
    const clear = () => { logs = []; lines = []; resolved = []; };

    const run = { missionId: "tenri_institute", difficultyId: "hell" };
    const hell = W.GameData.difficulties.hell;
    // 349 普通级新值 × 300%（hp ceil、其余 round）。
    const HELL = {
      tenri_assault: [705, 108, 90, 132], tenri_guard: [810, 90, 87, 120],
      tenri_railgun: [600, 111, 102, 138], tenri_ghoul: [540, 126, 120, 144],
      tenri_jamin: [1890, 135, 126, 126], tenri_pakiki: [1620, 108, 132, 150],
      tenri_eva: [2400, 150, 114, 156], tenri_merged_ghouls: [1320, 111, 102, 156],
    };
    const statsOf = e => [e.hp, e.attack, e.magic, e.speed];
    const scaledOk = e => JSON.stringify(statsOf(e)) === JSON.stringify(HELL[e.id]);
    const LEGAL_BOSS = ids =>
      (ids.length === 1 && ids[0] === "tenri_eva")
      || (ids.length === 3 && ids[0] === "tenri_ghoul"
        && ids[1] === "tenri_merged_ghouls" && ids[2] === "tenri_ghoul");
    const LEGAL_ELITE = ids =>
      (ids.length === 1 && ids[0] === "tenri_jamin")
      || (ids.length === 3 && ids[0] === "tenri_guard"
        && ids[1] === "tenri_pakiki" && ids[2] === "tenri_assault");

    // ---------- A) hell 难度配置 ----------
    R.A = {
      name: hell?.name, attrText: hell?.attrText,
      enemyRelics: hell?.enemyRelics,
      boss: hell?.enemy?.boss, normal: hell?.enemy?.normal,
      elite: hell?.enemy?.elite,
      relicNames: W.RelicSystem.enemyRelics("tenri_merged_ghouls") || [],
      evaRelicNames: W.RelicSystem.enemyRelics("tenri_eva") || [],
    };

    // ---------- B) BOSS 池 120 次抽样 ----------
    const bossSamples = [];
    for (let i = 0; i < 120; i++) {
      const g = W.DungeonEnemyGroups.enemiesFor(run, "boss", state) || [];
      bossSamples.push({
        ids: g.map(e => e.id),
        legal: LEGAL_BOSS(g.map(e => e.id)),
        allScaled: g.every(scaledOk),
        labels: g.map(e => e.label || ""),
        bossRelics: g.filter(e => e.type === "boss")
          .map(e => ({ id: e.id, relics: (e.battleRelics || []).slice() })),
        normalRelics: g.filter(e => e.type === "normal")
          .map(e => ({ id: e.id, relics: (e.battleRelics || []).slice() })),
      });
    }
    R.B = {
      total: bossSamples.length,
      legal: bossSamples.filter(s => s.legal).length,
      solo: bossSamples.filter(s => s.ids.length === 1).length,
      trio: bossSamples.filter(s => s.ids.length === 3).length,
      allScaled: bossSamples.filter(s => s.allScaled).length,
      labelsOk: bossSamples.filter(s => s.legal && s.ids.length === 3
        && JSON.stringify(s.labels) === JSON.stringify(["A", "", "B"])).length,
      bossRelicsOk: bossSamples.filter(s => s.bossRelics.every(x =>
        x.relics.length === 2 && (x.id === "tenri_merged_ghouls"
          ? x.relics.includes("尸女乳房") && x.relics.includes("尸女鬼淫手")
          : x.relics.includes("迅捷螳螂刀") && x.relics.includes("魔王名器")))).length,
      normalNoRelics: bossSamples.filter(s => s.normalRelics.every(x =>
        (x.relics || []).length === 0)).length,
      bad: bossSamples.filter(s => !s.legal || !s.allScaled).slice(0, 3),
    };

    // ---------- C) 普通 / 精英节点 hell 抽样 ----------
    const normalSamples = [], eliteSamples = [];
    for (let i = 0; i < 40; i++) {
      const g = W.DungeonEnemyGroups.enemiesFor(run, "normal", state) || [];
      normalSamples.push({ ids: g.map(e => e.id), count: g.length,
        allScaled: g.every(scaledOk),
        allNormal: g.every(e => e.type === "normal"),
        relicsClean: g.every(e => (e.battleRelics || []).length === 0),
        labels: g.map(e => e.label || "") });
    }
    for (let i = 0; i < 40; i++) {
      const g = W.DungeonEnemyGroups.enemiesFor(run, "elite", state) || [];
      eliteSamples.push({ ids: g.map(e => e.id), legal: LEGAL_ELITE(g.map(e => e.id)),
        allScaled: g.every(scaledOk),
        eliteRelics: g.filter(e => e.type === "elite")
          .map(e => (e.battleRelics || []).slice()) });
    }
    R.C = {
      normal: { total: normalSamples.length,
        countOk: normalSamples.filter(s => s.count >= 1 && s.count <= 4).length,
        allNormal: normalSamples.filter(s => s.allNormal).length,
        allScaled: normalSamples.filter(s => s.allScaled).length,
        relicsClean: normalSamples.filter(s => s.relicsClean).length,
        ids: [...new Set(normalSamples.flatMap(s => s.ids))].sort() },
      elite: { total: eliteSamples.length,
        legal: eliteSamples.filter(s => s.legal).length,
        allScaled: eliteSamples.filter(s => s.allScaled).length,
        eliteRelicsOk: eliteSamples.filter(s => s.eliteRelics
          .every(x => x.length === 2)).length,
        variants: [...new Set(eliteSamples.map(s => s.ids.join(",")))] },
    };

    // ---------- D) fromIds 强制三人组 → 真实 BattleSetup.create ----------
    const group = W.DungeonEnemyGroups.fromIds(run, "boss",
      ["tenri_ghoul", "tenri_merged_ghouls", "tenri_ghoul"], state);
    let createErr = null;
    try {
      await W.BattleSetup().create(state, "tenri_institute", null,
        { enemies: group, test: true, allyIds: ["ophelia"], isCurrent: () => true });
    } catch (e) { createErr = String(e.message || e); }
    const b = state.battle;
    const boss = (b?.enemies || []).find(e => e.ai === "tenri_merged_ghouls"
      || e.ref === "tenri_merged_ghouls" || e.id === "tenri_merged_ghouls");
    const mates = (b?.enemies || []).filter(e => e !== boss);
    const ally = b?.allies?.[0];
    R.D = {
      createErr, enemies: b?.enemies?.length, allies: b?.allies?.length,
      bossFound: !!boss, alliesFound: !!ally,
      boss: boss && { id: boss.id, ref: boss.ref, type: boss.type,
        hp: boss.hp, maxHp: boss.maxHp,
        stats: { attack: boss.stats?.attack, magic: boss.stats?.magic,
          speed: boss.stats?.speed },
        battleRelics: (boss.battleRelics || []).slice(),
        skills: (boss.skills || []).map(s => s.name),
        hasEquipped: {
          breast: W.RelicSystem.hasEquipped(state, boss, "尸女乳房"),
          hand: W.RelicSystem.hasEquipped(state, boss, "尸女鬼淫手"),
        } },
      mates: mates.map(e => ({ id: e.id, label: e.label || "",
        hp: e.hp, maxHp: e.maxHp, attack: e.stats?.attack,
        relics: (e.battleRelics || []).slice() })),
      labels: (b?.enemies || []).map(e => e.label || ""),
    };
    if (!boss || !ally) { R.aborted = true; R.pageErrors = inner.length; return R; }

    const resetBoss = () => {
      [boss, ...mates, ...(b.allies || [])].forEach(u => {
        u.block = 0; u.hand = []; u.intent = 9;
        u.statuses = []; u.noResponse = false; u.visualHp = u.hp;
      });
      b.animQueue = []; b.locked = false; b.turn = 1; b.phase = 4;
      b.activeUid = boss.uid; b.roundNo = 1; b.roundIndex = 0;
      clear();
    };

    // ---------- E) 六体女尸：5 枚标记 / 女体N 徽章 / 5 次防死回满 1320 ----------
    resetBoss();
    boss.hp = boss.maxHp; boss.ghoulBodies = 5;
    W.TenriGhoulCore.badge(boss);
    // 真实工厂函数输出专属徽章 HTML（statusIcons 只依赖 U.esc）
    const U = { esc: s => String(s).replace(/[&<>"']/g,
      c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]) };
    const badgeHtml = W.GameUIBattleUnitStatus(U).statusIcons(boss);
    const badgeStatusAtStart = (boss.statuses || []).some(s => /^女体\d+$/.test(s));
    const deaths = [];
    for (let i = 0; i < 6; i++) {
      boss.hp = 0;
      const prevented = !!W.SakuraRisaSkills?.preventDeath?.(state, boss);
      deaths.push({ prevented, hp: boss.hp, left: boss.ghoulBodies,
        line: lines.includes("六体女尸") });
      clear();
    }
    R.E = { start: 5,
      badgeStatus: badgeStatusAtStart,
      badgeHtml: badgeHtml,
      hasClass: /status-icon ghoul-bodies/.test(badgeHtml),
      hasNumber: /女体5/.test(badgeHtml),
      deaths, maxHp: boss.maxHp };

    // ---------- F) 群尸齐攻：实体单体杀 → 两名队友各一张虚拟杀 ----------
    resetBoss();
    boss.hp = boss.maxHp; boss.ghoulBodies = 5;
    ally.hp = 3000; ally.maxHp = 3000; ally.hand = [];
    mates.forEach(m => { m.hp = m.maxHp; m.hand = []; });
    const slash = W.CardUtils.fromEntity("杀（普攻）", { suit: "♠", virtual: false });
    let swarmErr = null;
    try { W.BattleSystem.useCard(state, boss, ally, slash); }
    catch (e) { swarmErr = String(e.message || e); inner.push("F " + swarmErr); }
    R.F = { err: swarmErr,
      virtualLogs: logs.filter(t => /群尸齐攻触发/.test(t)).length,
      allyHpLoss: 3000 - ally.hp,
      line: lines.includes("群尸齐攻"),
      bossHp: boss.hp, intent: boss.intent };

    // ---------- G) 尸鬼飞袭：英雄级攻击 111 → 0 / 111 / 222 三档 ----------
    resetBoss();
    boss.hp = boss.maxHp; boss.ghoulBodies = 5;
    const raidAmounts = [];
    for (let i = 0; i < 40; i++) {
      ally.hp = 100; ally.maxHp = 3000; ally.hand = [];
      clear();
      W.TenriGhoulCore.beginTurn(state, boss);
      const m = logs.find(t => /尸鬼飞袭对.*造成(\d+)点伤害|无事发生（0倍）/.test(t));
      raidAmounts.push(/无事发生（0倍）/.test(m || "")
        ? 0 : Number((m || "").match(/造成(\d+)点伤害/)?.[1] || -1));
    }
    R.G = { amounts: [...new Set(raidAmounts)].sort((a, x) => a - x),
      min: Math.min(...raidAmounts), max: Math.max(...raidAmounts),
      line: lines.includes("尸鬼飞袭"), count: raidAmounts.length };

    // ---------- H) 两件掉落饰品在英雄级数值下生效 ----------
    resetBoss();
    boss.hp = 900; boss.maxHp = 1320;
    boss.hand = [{ name: "废料", type: "tactic", suit: "♠" }];
    let breastErr = null;
    try { W.TenriGhoulCards.useBreast(state, boss); }
    catch (e) { breastErr = String(e.message || e); inner.push("H " + breastErr); }
    const breast = { err: breastErr, hp: boss.hp, hand: boss.hand.length,
      expected: 900 + (boss.stats?.attack || 0) + (boss.stats?.magic || 0) };
    resetBoss();
    ally.hp = 3000; ally.maxHp = 3000; ally.hand = [];
    const ghostCard = W.CardUtils.fromEntity("杀（普攻）", { suit: "♠", virtual: false });
    let ghostErr = null;
    try { W.BattleSystem.useCard(state, boss, ally, ghostCard); }
    catch (e) { ghostErr = String(e.message || e); inner.push("H2 " + ghostErr); }
    R.H = {
      breast,
      ghost: { err: ghostErr,
        pleasure: resolved.some(x => x.types?.includes("pleasure")),
        physical: resolved.some(x => x.types?.includes("physical")),
        resolved: resolved.slice(),
        intent: boss.intent, allyHpLoss: 3000 - ally.hp },
      attack: boss.stats?.attack, magic: boss.stats?.magic,
    };

    R.pageErrors = inner.length;
    R.innerSample = inner.slice(0, 5);
    return R;
  });

  const T = [];
  const ck = (name, ok, detail) => T.push({ name, ok: !!ok, detail });

  ck("01 英雄级配置：300% 四项 / enemyRelics=true / 两件掉落饰品按 enemy 字段归被合体少女",
    out.A?.name === "英雄级" && out.A?.enemyRelics === true
    && /300%/.test(out.A?.attrText || "")
    && out.A?.boss?.hp === 300 && out.A?.boss?.power === 300
    && out.A?.boss?.speed === 300
    && out.A?.relicNames?.length === 2
    && ["尸女乳房", "尸女鬼淫手"].every(n => out.A.relicNames.includes(n)),
    out.A);
  ck("02 BOSS 池 120 次：只出两种合法组合、两种都出现、零池外 id",
    out.B?.total === 120 && out.B?.legal === 120
    && out.B?.solo >= 25 && out.B?.trio >= 25
    && out.B?.solo + out.B?.trio === 120,
    { total: out.B?.total, legal: out.B?.legal, solo: out.B?.solo, trio: out.B?.trio });
  ck("03 BOSS 池 120 次全部为 349 新值 ×300%（夏娃 2400/150/114/156、被合体少女 1320/111/102/156、无垢食尸鬼 540/126/120/144）",
    out.B?.allScaled === 120, { allScaled: out.B?.allScaled, bad: out.B?.bad });
  ck("04 三人组 A/B 编号、BOSS 自动挂两件饰品、普通怪不挂饰品",
    out.B?.labelsOk === out.B?.trio && out.B?.bossRelicsOk === 120
    && out.B?.normalNoRelics === 120,
    { labelsOk: out.B?.labelsOk, trio: out.B?.trio,
      bossRelicsOk: out.B?.bossRelicsOk, normalNoRelics: out.B?.normalNoRelics });
  ck("05 普通节点 40 次：1~4 只、全来自 4 只普通怪、300% 缩放、不挂饰品",
    out.C?.normal?.countOk === 40 && out.C?.normal?.allNormal === 40
    && out.C?.normal?.allScaled === 40 && out.C?.normal?.relicsClean === 40
    && JSON.stringify(out.C?.normal?.ids) === JSON.stringify(
      ["tenri_assault", "tenri_ghoul", "tenri_guard", "tenri_railgun"]),
    out.C?.normal);
  ck("06 精英节点 40 次：两种合法组合、300% 缩放、精英各挂 2 件饰品",
    out.C?.elite?.legal === 40 && out.C?.elite?.allScaled === 40
    && out.C?.elite?.eliteRelicsOk === 40
    && out.C?.elite?.variants?.length === 2,
    out.C?.elite);
  ck("07 fromIds 三人组 → 真实 BattleSetup.create：3 敌 1 友、A/空/B 标签、英雄级数值落到 unit",
    !out.D?.createErr && !out.aborted && out.D?.enemies === 3
    && out.D?.allies === 1 && out.D?.bossFound
    && out.D?.boss?.hp === 1320 && out.D?.boss?.maxHp === 1320
    && out.D?.boss?.stats?.attack === 111
    && out.D?.boss?.stats?.magic === 102
    && out.D?.boss?.stats?.speed === 156
    && out.D?.mates?.every(m => m.hp === 540 && m.attack === 126)
    && JSON.stringify(out.D?.labels) === JSON.stringify(["A", "", "B"]),
    out.D);
  ck("08 create 后两件饰品落到 battleRelics 且 hasEquipped 双真，三技能齐备",
    out.D?.boss?.battleRelics?.length === 2
    && out.D?.boss?.hasEquipped?.breast === true
    && out.D?.boss?.hasEquipped?.hand === true
    && ["六体女尸", "群尸齐攻", "尸鬼飞袭"].every(n =>
      (out.D?.boss?.skills || []).includes(n)),
    { relics: out.D?.boss?.battleRelics, equipped: out.D?.boss?.hasEquipped,
      skills: out.D?.boss?.skills });
  ck("09 六体女尸：开局 5 枚标记 + 女体5 专属徽章（ghoul-bodies 类 + 数字），5 次防死回满 1320、第 6 次真死",
    out.E?.badgeStatus === true && out.E?.hasClass === true
    && out.E?.hasNumber === true
    && out.E?.deaths?.slice(0, 5).every((x, i) => x.prevented
      && x.hp === 1320 && x.left === 4 - i)
    && out.E?.deaths?.[5]?.prevented === false,
    { badge: out.E?.badgeHtml?.slice(0, 220), deaths: out.E?.deaths });
  ck("10 群尸齐攻：真实 useCard 触发 2 条虚拟杀、目标掉血、零抛错",
    out.F?.err === null && out.F?.virtualLogs === 2
    && out.F?.allyHpLoss > 0,
    out.F);
  ck("11 尸鬼飞袭：英雄级攻击 111 → 0 / 111 / 222 三档齐全",
    JSON.stringify(out.G?.amounts) === JSON.stringify([0, 111, 222])
    && out.G?.count === 40,
    out.G);
  ck("12 两件饰品在英雄级生效：乳房弃 1 牌回 213（111+102）、鬼淫手快乐属性 + 免淫气",
    out.H?.breast?.err === null
    && out.H?.breast?.hp === out.H?.breast?.expected
    && out.H?.breast?.hp === 1113
    && out.H?.breast?.hand === 0
    && out.H?.ghost?.err === null
    && out.H?.ghost?.pleasure === true
    && out.H?.ghost?.intent === 9
    // 三人组 BOSS 用实体杀会触发【群尸齐攻】：主杀段纯快乐（鬼淫手），
    // 两名无垢食尸鬼队友各一段虚拟杀仍走物理，合计 111 + 126×2 = 363。
    && (out.H?.ghost?.resolved || []).some(x =>
      x.types?.includes("pleasure") && !x.types?.includes("physical"))
    && (out.H?.ghost?.resolved || []).filter(x =>
      x.types?.includes("physical")).length === 2
    && out.H?.ghost?.allyHpLoss === 363,
    { breast: out.H?.breast, ghost: { ...out.H?.ghost,
      resolved: out.H?.ghost?.resolved } });
  ck("13 全程零 JS 错误（pageerror + 内层异常均为 0）",
    out.pageErrors === 0 && errors.length === 0,
    { inner: out.pageErrors, sample: out.innerSample, errors: errors.slice(0, 3) });

  const failed = T.filter(x => !x.ok);
  console.log(`349 被合体少女 · 英雄级怪物池实机  通过 ${T.length - failed.length} / ${T.length}`);
  failed.forEach(x => console.log(`  ❌ ${x.name} — ${JSON.stringify(x.detail).slice(0, 600)}`));
  console.log(`  BOSS 池：夏娃单人 ${out.B?.solo} / 三人组 ${out.B?.trio}（120 次）`);
  console.log(`  精英组合：${JSON.stringify(out.C?.elite?.variants)}`);

  // ---------- Node 侧：349 改动完整性复核 ----------
  console.log("\n=== 349 改动完整性复核（文件系统层） ===");
  const files = [
    "tools/check-349-tenri-balance.js",
    "tools/test-349-ghoul-relic-conflicts-live.js",
    "tools/test-348-ghoul-bodies-badge-live.js",
    "tools/test-347-merged-ghouls-live.js",
    "/data/workspace/shot-ghoul-bodies-badge-counts.png",
    "/data/workspace/shot-ghoul-bodies-badge-unit.png",
  ];
  const missing = files.filter(f => !fs.existsSync(f));
  console.log(`  关键产物 ${files.length - missing.length}/${files.length} 在位` +
    (missing.length ? ` | 丢失: ${missing.join(", ")}` : " ✅"));
  const dataSrc = fs.readFileSync(path.join(ROOT,
    "src/original/data-tenri-institute-enemies.js"), "utf8");
  const bossSrc = fs.readFileSync(path.join(ROOT,
    "src/original/data-tenri-ghoul-content.js"), "utf8");
  const newVals = ["hp: 235, attack: 36", "hp: 270, attack: 30",
    "hp: 200, attack: 37", "hp: 180, attack: 42", "hp: 630, attack: 45",
    "hp: 540, attack: 36", "hp: 800, attack: 50"];
  const bossVal = "hp: 440, attack: 37, magic: 34, speed: 52";
  console.log(`  8 只新值 ${newVals.filter(v => dataSrc.includes(v)).length}/7 + BOSS ${bossSrc.includes(bossVal) ? "1/1" : "0/1"}`);
  const noticeSrc = fs.readFileSync(path.join(ROOT,
    "src/original/update-notice-recent.js"), "utf8");
  console.log(`  公告 ${noticeSrc.trim().split("\n").length} 行 / 含【628 四项复查 / 公告清理】${(noticeSrc.match(/title: "/g) || []).length === 1 ? "✅" : "❌"}`);
  console.log(`  研究所 ZIP ${fs.existsSync(path.join(ROOT, "天日国鹰7研究所.zip")) ? "仍在 ❌" : "已删 ✅"}`);

  await browser.close();
  const integrityOk = missing.length === 0
    && newVals.every(v => dataSrc.includes(v)) && bossSrc.includes(bossVal);
  process.exit(failed.length || !integrityOk ? 1 : 0);
})().catch(e => { console.error("LIVE_FAIL", e); process.exit(1); });
