// 347【被合体的食尸鬼少女们】浏览器实机：真实 publish bundle 装配 →
// 真实 BattleSetup.create 三人组 BOSS 战 → 三技能 / 两张牌 / 大便状态牌 /
// 两件饰品 / AI / 资源逐条验证，全程零 JS 错误。
process.env.PLAYWRIGHT_BROWSERS_PATH = process.env.PLAYWRIGHT_BROWSERS_PATH
  || "/data/workspace/repo/.playwright-browsers";
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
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
    && !!window.TenriGhoulSkills && !!window.TenriGhoulAI
    && !!window.DungeonEnemyGroups && !!window.RelicSystem,
    null, { timeout: 30000 });

  const out = await page.evaluate(async () => {
    const W = window, R = {}, inner = [];
    const state = W.state;
    const SUITS = ["♠", "♥", "♣", "♦"];
    state.chars = (W.GameData.characters || []).map(c => ({ ...c }));
    state.party = ["ophelia"];
    state.deck = Array.from({ length: 96 }, (_, i) =>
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
    W.BattleLines = Object.assign({}, W.BattleLines,
      { intro: () => 0 });
    W.BattleFX = Object.assign({}, W.BattleFX, { playBattleStart: () => {} });
    W.GameBGM = Object.assign({}, W.GameBGM,
      { unlock: () => {}, update: () => {}, playCurrent: () => {} });
    let logs = [], lines = [];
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
    const clearLogs = () => { logs = []; lines = []; };

    // ---------- 1) 数据 / 讨伐 / 管家手册 ----------
    const pool = W.GameData.enemies.tenri_institute || [];
    const ruins = W.GameData.enemies.ruins_sand_city || [];
    const boss = pool.find(e => e.id === "tenri_merged_ghouls");
    R.data = {
      poolLen: pool.length, ruinsLen: ruins.length,
      overlap: pool.filter(e => ruins.includes(e)).map(e => e.id),
      boss: boss && { type: boss.type, gender: boss.gender, hp: boss.hp,
        attack: boss.attack, magic: boss.magic, speed: boss.speed,
        bloodlust: boss.bloodlust, handLimit: boss.handLimit,
        drawPerTurn: boss.drawPerTurn, initialDraw: boss.initialDraw,
        skills: (boss.skills || []).map(s => s.name) },
      unlock: (W.GameDataCards.eliteUnlocks.tenri_merged_ghouls || []),
      relics: ["尸女乳房", "尸女鬼淫手"].map(n =>
        !!W.RelicSystem.data?.(n)?.enemy),
      hunt: !!W.BountyRewards?.hasHuntDrop?.("tenri_merged_ghouls"),
      manualBosses: (W.ButlerManualProgress?.enemiesOf?.(
        "tenri_institute", "boss") || []).map(e => e.id),
      codex: ["投掷粪球", "媚药"].every(n =>
        W.GameDataCards.cardCodex.some(c => c.name === n)),
      poopCss: !!document.createElement("div").classList,
    };
    // BOSS 池抽样：两组都出现，且三人组顺序严格
    const run = { missionId: "tenri_institute", difficultyId: "normal" };
    const seen = new Set();
    for (let i = 0; i < 60; i++) {
      const g = W.DungeonEnemyGroups.enemiesFor(run, "boss", state);
      seen.add(g.map(e => e.id).join(","));
    }
    R.poolSamples = [...seen].sort();

    // ---------- 2) 真实三人组 BOSS 战 ----------
    const group = W.DungeonEnemyGroups.fromIds(run, "boss",
      ["tenri_ghoul", "tenri_merged_ghouls", "tenri_ghoul"], state);
    let createErr = null;
    try {
      await W.BattleSetup().create(state, "tenri_institute", null,
        { enemies: group, test: true, allyIds: ["ophelia"],
          isCurrent: () => true });
    } catch (e) { createErr = String(e.message || e); }
    const b = state.battle;
    const foe = (b?.enemies || []).find(e => e.ai === "tenri_merged_ghouls");
    const mates = (b?.enemies || []).filter(e => e !== foe);
    const ally = b?.allies?.[0];
    R.createErr = createErr;
    R.battle = { enemies: b?.enemies?.length || 0,
      hasBoss: !!foe, mates: mates.length, hasAlly: !!ally };
    if (!foe || !ally) { R.aborted = true; return R; }
    [foe, ...mates, ally].forEach(u => {
      u.hp = u.maxHp = 500; u.block = 0; u.hand = [];
      u.intent = 9; u.stats = { ...(u.stats || {}), attack: 44, magic: 40 };
    });
    ally.hp = 300; ally.maxHp = 500;

    // ---------- 3) 六体女尸：5 枚标记 + 濒死消耗 5 次 + 第 6 次真死 ----------
    R.bodies = { start: foe.ghoulBodies,
      badge: (foe.statuses || []).some(s => /^女体\d*$/.test(s)) };
    const deaths = [];
    for (let i = 0; i < 6; i++) {
      clearLogs();
      foe.hp = 0;
      const prevented = !!W.SakuraRisaSkills?.preventDeath?.(state, foe);
      deaths.push({ prevented, hp: foe.hp, left: foe.ghoulBodies,
        line: lines.includes("六体女尸") });
    }
    R.deaths = deaths;

    // ---------- 4) 群尸齐攻：实体单体杀 → 两名队友各一张同名虚拟杀 ----------
    foe.hp = foe.maxHp = 500; foe.ghoulBodies = 5;
    foe.intent = 9; ally.hp = 300; ally.hand = [];
    mates.forEach(m => { m.hp = m.maxHp = 500; m.hand = []; });
    clearLogs();
    const slash = W.CardUtils.fromEntity("毒杀", { suit: "♠", virtual: false });
    let playErr = null;
    try { W.BattleSystem.useCard(state, foe, ally, slash); }
    catch (e) { playErr = String(e.message || e); }
    R.swarm = { err: playErr, line: lines.includes("群尸齐攻"),
      virtualLogs: logs.filter(t => /群尸齐攻触发.*视为使用一张虚拟毒杀/.test(t)).length,
      hpLoss: 300 - ally.hp, logs: logs.slice(0, 8) };

    // ---------- 5) 尸鬼飞袭：准备阶段三档 0/1/2 都出现，目标为最低血敌方 ----------
    const rolls = [];
    for (let i = 0; i < 40; i++) {
      const a2 = b.allies[0];
      a2.hp = 100; a2.maxHp = 500; a2.hand = [];
      clearLogs();
      W.TenriGhoulCore.beginTurn(state, foe);
      const m = logs.find(t => /尸鬼飞袭对.*造成(\d+)点伤害（(\d+)倍攻击力）/.test(t)
        || /无事发生（0倍）/.test(t));
      const mult = /无事发生（0倍）/.test(m || "") ? 0
        : Number((m || "").match(/（(\d+)倍攻击力）/)?.[1] || -1);
      rolls.push({ mult, target: /奥菲莉亚/.test(m || ""), line: lines.includes("尸鬼飞袭") });
      a2.hp = 300;
    }
    R.raid = { mults: [...new Set(rolls.map(x => x.mult))].sort(),
      allTargetLowest: rolls.every(x => x.target || x.mult === 0),
      allLine: rolls.every(x => x.line), calls: rolls.length };

    // ---------- 6) 投掷粪球 + 大便状态牌 ----------
    clearLogs();
    const dungTarget = mates[0];
    dungTarget.hp = dungTarget.maxHp = 500; dungTarget.hand = [];
    const dung = W.CardUtils.fromEntity("投掷粪球", { suit: "♥", virtual: false });
    W.BattleSystem.useCard(state, ally, dungTarget, dung);
    const poopCard = (dungTarget.hand || []).find(c => c.poop);
    const counted = poopCard
      ? W.GuestCharacterSkills.countsForLimit(dungTarget, poopCard) : null;
    const beforeHp = dungTarget.hp;
    if (poopCard) {
      dungTarget.hand.splice(dungTarget.hand.indexOf(poopCard), 1);
      W.BattleCards.put(state.battle, dungTarget, poopCard, "discard",
        { showDiscard: true });
    }
    R.poop = { hasCard: !!poopCard, name: poopCard?.name,
      counted, void: poopCard?.void, expires: poopCard?.statusExpiresEndTurn,
      hpLoss: beforeHp - dungTarget.hp,
      consumed: !(dungTarget.hand || []).includes(poopCard),
      inConsumed: (dungTarget.consumed || []).some(c => c.poop),
      triggered: !!poopCard?._poopTriggered, logs: logs.slice(0, 8) };

    // ---------- 7) 媚药：淫气上限 +1 ----------
    clearLogs();
    const cap0 = W.BattleRuntimeHelpers?.intentMax?.(ally)
      ?? (ally.stats?.bloodlust || 0) + (ally.intentMaxBonus || 0);
    const aph = W.CardUtils.fromEntity("媚药", { suit: "♦", virtual: false });
    W.BattleSystem.useCard(state, ally, ally, aph);
    const cap1 = W.BattleRuntimeHelpers?.intentMax?.(ally)
      ?? (ally.stats?.bloodlust || 0) + (ally.intentMaxBonus || 0);
    R.aphrodisiac = { bonus: ally.intentMaxBonus || 0, cap0, cap1,
      log: logs.some(t => /媚药.*淫气上限\+1/.test(t)) };

    // ---------- 8) 尸女乳房：弃 1 手牌 + 回血 + 限一次 ----------
    clearLogs();
    ally.hp = 100; ally.maxHp = 500;
    ally.hand = [{ name: "废料", type: "tactic", suit: "♠" }];
    const breast1 = W.TenriGhoulCards.useBreast(state, ally);
    const hp1 = ally.hp, hand1 = ally.hand.length;
    ally.hand = [{ name: "废料2", type: "tactic", suit: "♠" }];
    W.TenriGhoulCards.useBreast(state, ally);
    R.breast = { first: breast1, hp: hp1, handAfter: hand1,
      secondLimited: logs.filter(t => /已发动过/.test(t)).length === 1,
      healedLog: logs.some(t => /恢复.*点生命值/.test(t)) };

    // ---------- 9) 尸女鬼淫手：实体牌快乐属性 + 杀免淫气 ----------
    const origHas = W.RelicSystem.hasEquipped;
    W.RelicSystem.hasEquipped = (s, u, n) => n === "尸女鬼淫手" || !!origHas?.(s, u, n);
    const physical = W.CardUtils.fromEntity("杀（普攻）", { suit: "♠", virtual: false });
    W.TenriGhoulCards.beforeCardPlayed(state, ally, physical);
    const free = !!W.WithererSkills?.noIntentCost?.(ally, physical);
    const attrs = W.BattleDamageAttributes?.resolve?.(physical, "杀（普攻）", ally);
    W.RelicSystem.hasEquipped = origHas;
    R.hand = { pleasure: !!physical.pleasure,
      damageTypes: physical.damageTypes || [],
      noIntentCost: !!physical.noIntentCost, free,
      attrsPleasure: JSON.stringify(attrs || {}).includes("pleasure") };

    // ---------- 10) AI：优先蓄力 / 杀牌 ----------
    const ctx = { slashTarget: () => ally, slashScore: () => 1 };
    const aiKill = W.TenriGhoulAI.aiMove(state, foe, b.enemies, b.allies,
      [W.CardUtils.fromEntity("杀（普攻）", { suit: "♠", virtual: false })], () => true, ctx);
    R.ai = { hasMove: !!aiKill, card: aiKill?.card?.name || "" };

    R.errors = { inner };
    return R;
  });

  // 资源逐字节校验放在 Node 侧（浏览器上下文没有 fs）。401 起立绘是
  // lossless WebP（像素逐字节一致），大小 / SHA / RIFF 块按新清单校验。
  const webp = fs.readFileSync(path.join(ROOT,
    "publish/assets/tenri-enemies/merged-ghouls.8f413ed4.webp"));
  const ogg = fs.readFileSync(path.join(ROOT,
    "publish/assets/new-bgm/merged-ghouls.c9517ec8.ogg"));
  const repList = JSON.parse(fs.readFileSync(path.join(ROOT,
    "tools/replaced-arts-401.json"), "utf8"));
  const repEntry = repList.entries.find(e => e.new.endsWith(
    "merged-ghouls.8f413ed4.webp"));
  const assets = { webpBytes: webp.length, oggBytes: ogg.length,
    oggHead: ogg.slice(0, 4).toString(),
    riff: webp.slice(0, 4).toString(), webpTag: webp.slice(8, 12).toString(),
    hasVP8L: webp.includes(Buffer.from("VP8L")),
    sha256: crypto.createHash("sha256").update(webp).digest("hex"),
    entry: repEntry ? { newSize: repEntry.newSize, newSha256: repEntry.newSha256,
      pixelSame: repEntry.pixelSame, savedBytes: repList.savedBytes } : null };

  const results = [];
  const ck = (name, ok, detail = "") => results.push({ name, ok: !!ok, detail });
  const D = out.data || {}, B = out.battle || {};
  ck("01 研究所池 8 只 / 废墟沙城 9 只零重叠，新领主属性与三技能齐备",
    D.poolLen === 8 && D.ruinsLen === 9 && D.overlap?.length === 0
    && D.boss?.type === "boss" && D.boss?.gender === "female"
    && D.boss?.hp === 440 && D.boss?.attack === 37 && D.boss?.magic === 34
    && D.boss?.speed === 52 && D.boss?.bloodlust === 1
    && D.boss?.handLimit === 4 && D.boss?.drawPerTurn === 2
    && D.boss?.initialDraw === 2
    && JSON.stringify(D.boss?.skills) === JSON.stringify(
      ["六体女尸", "群尸齐攻", "尸鬼飞袭"]), D.boss);
  ck("02 两张牌 / 两件饰品 / 讨伐任务 / 管家手册 boss 列表自动纳入",
    D.codex && JSON.stringify(D.unlock) === JSON.stringify(["投掷粪球", "媚药"])
    && D.relics?.every(Boolean) && D.hunt
    && D.manualBosses?.includes("tenri_merged_ghouls"), D);
  ck("03 BOSS 池两组等概率且三人组顺序严格、无串池",
    out.poolSamples?.length === 2
    && out.poolSamples?.includes("tenri_eva")
    && out.poolSamples?.includes("tenri_ghoul,tenri_merged_ghouls,tenri_ghoul"),
    out.poolSamples);
  ck("04 真实三人组 BOSS 战构造成功",
    !out.createErr && !out.aborted && B.enemies === 3 && B.hasBoss
    && B.mates === 2 && B.hasAlly, { createErr: out.createErr, B });
  ck("05 六体女尸：开局 5 枚标记 + 头像徽章，濒死消耗 5 次回满血，第 6 次真死",
    out.bodies?.start === 5 && out.bodies?.badge
    && out.deaths?.slice(0, 5).every(x => x.prevented && x.hp === 500
      && x.line && x.left === 4 - out.deaths.indexOf(x))
    && out.deaths?.[5]?.prevented === false && out.deaths?.[5]?.hp === 0,
    { bodies: out.bodies, deaths: out.deaths });
  ck("06 群尸齐攻：实体单体杀触发，两名队友各打出一张同名虚拟杀",
    !out.swarm?.err && out.swarm?.line
    && out.swarm?.virtualLogs === 2 && out.swarm?.hpLoss > 0, out.swarm);
  ck("07 尸鬼飞袭：狼袭三档 0/1/2 全覆盖、目标为最低血敌方、台词齐备",
    JSON.stringify(out.raid?.mults) === JSON.stringify([0, 1, 2])
    && out.raid?.allTargetLowest && out.raid?.allLine
    && out.raid?.calls === 40, out.raid);
  ck("08 【大便】：占 1 点手牌上限、常驻不虚无、离手按施加者攻击力伤害并消耗",
    out.poop?.hasCard && out.poop?.name === "大便" && out.poop?.counted === true
    && out.poop?.void === false && out.poop?.expires === false
    && out.poop?.hpLoss > 0 && out.poop?.consumed
    && out.poop?.inConsumed && out.poop?.triggered, out.poop);
  ck("09 媚药：本场战斗淫气上限 +1",
    out.aphrodisiac?.bonus === 1 && out.aphrodisiac?.cap1
      === out.aphrodisiac?.cap0 + 1 && out.aphrodisiac?.log, out.aphrodisiac);
  ck("10 尸女乳房：弃 1 手牌 + 回血 + 出牌阶段限一次",
    out.breast?.first && out.breast?.hp > 100
    && out.breast?.handAfter === 0 && out.breast?.secondLimited
    && out.breast?.healedLog, out.breast);
  ck("11 尸女鬼淫手：实体牌快乐属性、杀牌 noIntentCost 且 canPlay 免淫气",
    out.hand?.pleasure && out.hand?.damageTypes?.includes("pleasure")
    && out.hand?.noIntentCost && out.hand?.free
    && out.hand?.attrsPleasure, out.hand);
  ck("12 AI 优先实体杀牌输出（触发群尸齐攻）",
    out.ai?.hasMove && out.ai?.card === "杀（普攻）", out.ai);
  ck("13 立绘 lossless WebP 像素无损 / 未压缩 BGM 原样落盘（RIFF+VP8L / OggS）",
    assets.webpBytes === 390526 && assets.oggBytes > 1000000
    && assets.oggHead === "OggS" && assets.riff === "RIFF"
    && assets.webpTag === "WEBP" && assets.hasVP8L
    && assets.sha256 === "8f413ed4d255b52042798064bbecfc3e8765f2430d35aa59d45e536b897c264c"
    && assets.entry?.newSize === 390526
    && assets.entry?.pixelSame === true
    && assets.entry?.savedBytes === 485917, assets);
  ck("14 全程零 JS 错误", errors.length === 0
    && (out.errors?.inner || []).length === 0,
    { page: errors.slice(0, 3), inner: out.errors?.inner });

  await browser.close();
  const failed = results.filter(x => !x.ok);
  console.log(`347 被合体的食尸鬼少女们 · 浏览器实机  通过 ${results.length - failed.length} / ${results.length}`);
  failed.forEach(x => console.log(`  ❌ ${x.name} — ${JSON.stringify(x.detail).slice(0, 900)}`));
  process.exit(failed.length ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
