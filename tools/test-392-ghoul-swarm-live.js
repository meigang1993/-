// 392 浏览器实机：群尸齐攻战报不虚报 / 技能载荷不误触发 / 既有技能不回归
// 真实 publish bundle + Chromium + BattleSetup.create 三人组（续算场景扩到四人）。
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
    && !!window.TenriGhoulSkills && !!window.TenriGhoulCore
    && !!window.EnemySkills && !!window.CardUtils, null, { timeout: 30000 });

  const R = await page.evaluate(async () => {
    let stage = "init";
    const W = window, out = {};
    try {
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

      let logs = [], virtual = [];
      const origAdd = W.BattleLog.add;
      W.BattleLog.add = function (s, t) { logs.push(String(t)); return origAdd.call(this, s, t); };
      const origVirtual = W.BattleSystem.useVirtualKill;
      W.BattleSystem.useVirtualKill = function (st, a, t, c) {
        virtual.push({ actor: a?.uid, target: t?.uid, name: c?.name,
          type: c?.type, swarm: !!c?._ghoulSwarmVirtual,
          targetHpBefore: t?.hp });
        return origVirtual.call(this, st, a, t, c);
      };
      const clear = () => { logs = []; virtual = []; };
      const swarmLogs = () => logs.filter(t => t.includes("群尸齐攻"));

      const pool = W.GameDataTenriInstituteEnemies || [];
      const gTpl = pool.find(e => e.id === "tenri_ghoul");
      const bTpl = pool.find(e => e.id === "tenri_merged_ghouls");
      const mk = (t, uid, name) => ({ ...t, uid, name, side: "enemy",
        hand: [], discard: [], statuses: [] });
      stage = "setup";
      await W.BattleSetup().create(state, "tenri_institute", null, {
        test: true, allyIds: ["ophelia"],
        enemies: [mk(gTpl, "g1", "无垢A"), mk(bTpl, "boss", "合成少女"),
          mk(gTpl, "g2", "无垢B"), mk(gTpl, "g3", "无垢C")],
        deck: W.GameData.baseDeck.slice(0, 40), isCurrent: () => true });
      const b = state.battle;
      const boss = b.enemies.find(u => u.uid === "boss")
        || b.enemies.find(u => u.ai === "tenri_merged_ghouls");
      const mates = b.enemies.filter(u => u !== boss);
      const ally = b.allies[0];
      // 保持 BattleSetup.create 的单我方阵容：额外塞一名存活我方会让响应链
      // 挂起（battle.locked），把「385 受击弹窗」误注入到每次虚拟杀结算之后。
      const reset = (allyHp) => {
        b.testRecovery = false;
        b.locked = false; b.reactionQueue = []; b.cardResumeQueue = [];
        b.ghoulSwarmResume = null; b.pendingVictory = false;
        b.pendingDefeat = false; b.victoryScreen = false; b.defeat = false;
        b.failedTriggered = false;
        b.phase = 4; b.activeUid = ally.uid;
        b.roundOrder = [boss.uid, ...mates.map(u => u.uid), ally.uid];
        b.roundIndex = 0; b.roundNo = 1;
        boss.hp = boss.maxHp || 440; boss.ghoulBodies = 5;
        W.TenriGhoulCore.badge(boss);
        delete boss.deathShown; delete boss.deathDiscarded;
        mates.forEach(u => { u.hp = u.maxHp || 180; });
        ally.maxHp = 500; ally.hp = allyHp; ally.block = 0;
        ally.noResponse = true; ally.hand = [];
        clear();
        return { name: "杀（普攻）", type: "slash", suit: "♠", scale: "attack" };
      };
      const play = (card) => {
        boss.hand = [card];
        return W.BattleSystem.useCard(state, boss, ally, card);
      };

      // ===== S1 正常三人组：每个存活队友各 1 张虚拟杀 =====
      stage = "S1";
      let card = reset(500);
      play(card);
      out.s1 = { virtual: virtual.slice(), logs: swarmLogs().slice(),
        allyHp: ally.hp, locked: !!b.locked };

      // ===== S2 目标被第一只打死：第二/三只不写「视为使用」战报 =====
      stage = "S2";
      card = reset(1);
      play(card);
      out.s2 = { virtual: virtual.slice(), logs: swarmLogs().slice(),
        allyHp: ally.hp, resume: b.ghoulSwarmResume || null };

      // ===== S3 技能伤害载荷不触发，且不污染原牌标记 =====
      stage = "S3";
      reset(500);
      const payload = { name: "魔王千影杀", type: "skill",
        _evaShadowSlash: true, skipDamageModify: true };
      play(payload);
      out.s3 = { virtual: virtual.slice(), logs: swarmLogs().slice(),
        swarmDoneOnPayload: !!payload._ghoulSwarmDone,
        allyHp: ally.hp };

      // ===== S4 转换杀（实体单体杀）仍触发，不回归 =====
      stage = "S4";
      reset(500);
      const converted = { name: "淫杀", type: "slash", suit: "♥",
        convertAs: "杀（普攻）", fromEntity: true };
      play(converted);
      out.s4 = { virtual: virtual.slice(), logs: swarmLogs().slice() };

      // ===== S5 群体载荷 prepareGroupKillTarget 不触发，不回归 =====
      stage = "S5";
      reset(500);
      const group = { name: "杀（普攻）", type: "slash", suit: "♠",
        targetUids: [ally.uid, "dummy"], nextTargetIndex: 0,
        allTargets: [ally.uid, "dummy"] };
      const prepared = W.EnemySkills?.prepareGroupKillTarget?.(state, boss, ally, group);
      out.s5 = { virtual: virtual.slice(), logs: swarmLogs().slice(),
        swarmDoneOnPrepared: !!prepared?._ghoulSwarmDone };

      // ===== S6 385 续算链：补跑中上一段打死目标，下一段不虚报 =====
      // 直接构造 385 挂起待续算状态，跳过主循环，专测续算链循环内的目标存活守卫。
      stage = "S6";
      card = reset(1);
      const pending6 = { actorUid: boss.uid, targetUid: ally.uid,
        mateUids: mates.slice(1).map(u => u.uid), card };
      b.ghoulSwarmResume = JSON.parse(JSON.stringify(pending6));
      clear();
      W.TenriGhoulSkills.resumeGhoulSwarm(state);
      out.s6 = { pendingBefore: pending6, virtual: virtual.slice(),
        logs: swarmLogs().slice(), allyHp: ally.hp,
        resumeAfter: b.ghoulSwarmResume || null };

      // ===== S7 385 正常挂起补跑：目标不死时剩余队友全补、标记清空 =====
      stage = "S7";
      card = reset(500);
      const pending7 = { actorUid: boss.uid, targetUid: ally.uid,
        mateUids: mates.slice(1).map(u => u.uid), card };
      b.ghoulSwarmResume = JSON.parse(JSON.stringify(pending7));
      clear();
      W.TenriGhoulSkills.resumeGhoulSwarm(state);
      out.s7 = { pendingBefore: pending7, virtual: virtual.slice(),
        logs: swarmLogs().slice(), allyHp: ally.hp,
        resumeAfter: b.ghoulSwarmResume || null };

      // ===== S8 六体女尸防死不回归 =====
      stage = "S8";
      reset(500);
      boss.hp = 1;
      W.BattleSystem.damage(state, boss, 99999, "审计", ally,
        { name: "审计", type: "skill", ignoreResponse: true,
          skipDamageModify: true, noIntentCost: true });
      out.s8 = { hp: boss.hp, bodies: boss.ghoulBodies,
        statuses: (boss.statuses || []).filter(s => /^女体/.test(s)),
        logs: logs.filter(t => t.includes("六体女尸")).slice(0, 2) };

      // ===== S9 尸鬼飞袭 0/2 倍不回归 =====
      stage = "S9";
      reset(500);
      const origSample = W.GameRandom.sample;
      let forced = 0;
      W.GameRandom.sample = (list, owner) => Array.isArray(list)
        && list.length === 3 && list[0] === 0 ? forced : origSample(list, owner);
      const flight = [];
      for (const v of [0, 2]) {
        forced = v; clear();
        ally.hp = 100;  // 单我方阵容，尸鬼飞袭自动指定该目标
        const before = ally.hp;
        W.TenriGhoulSkills.beginTurn(state, boss);
        flight.push({ forced: v, loss: before - ally.hp,
          logs: logs.filter(t => t.includes("尸鬼飞袭")).slice(0, 2) });
      }
      W.GameRandom.sample = origSample;
      out.s9 = flight;
      return out;
    } catch (e) {
      return { __stage: stage, __error: String(e.stack || e) };
    }
  });

  if (R.__error) {
    console.error("FATAL", R.__stage, R.__error);
    await browser.close();
    process.exit(1);
  }
  check("S1 正常三人组：3 名存活队友各 1 张虚拟杀、3 条战报、目标扣血",
    R.s1.virtual.length === 3 && R.s1.logs.length === 3
    && R.s1.allyHp < 500 && !R.s1.locked, R.s1);
  check("S2 目标被第一只打死：只结算 1 段、只写 1 条战报、无残留挂起",
    R.s2.virtual.length === 1 && R.s2.logs.length === 1
    && R.s2.allyHp === 0 && R.s2.resume === null, R.s2);
  check("S3 技能伤害载荷不触发群尸齐攻（仅载荷自身 1 段伤害）、原牌未被污染",
    R.s3.virtual.length === 0 && R.s3.logs.length === 0
    && R.s3.swarmDoneOnPayload === false && R.s3.allyHp > 400, R.s3);
  check("S4 实体转换杀【淫杀】仍触发（3 段 / 3 条战报）",
    R.s4.virtual.length === 3 && R.s4.logs.length === 3, R.s4);
  check("S5 群体载荷 prepareGroupKillTarget 不触发、不写标记",
    R.s5.virtual.length === 0 && R.s5.logs.length === 0
    && R.s5.swarmDoneOnPrepared === false, R.s5);
  check("S6 385 续算链中目标被打死：续算只 1 段 / 1 条战报、标记清空",
    R.s6.pendingBefore.mateUids?.length === 2
    && R.s6.virtual.length === 1 && R.s6.logs.length === 1
    && R.s6.allyHp === 0 && R.s6.resumeAfter === null, R.s6);
  check("S7 385 正常挂起补跑：剩余 2 名队友全补齐、标记清空",
    R.s7.pendingBefore.mateUids?.length === 2
    && R.s7.virtual.length === 2 && R.s7.logs.length === 2
    && R.s7.resumeAfter === null, R.s7);
  check("S8 六体女尸防死不回归（女体 5→4 / 回满血 / 徽章刷新）",
    R.s8.hp > 0 && R.s8.bodies === 4
    && R.s8.statuses.length === 1 && R.s8.statuses[0] === "女体4", R.s8);
  check("S9 尸鬼飞袭不回归（0 倍无事发生 / 2 倍造成伤害）",
    R.s9.length === 2 && R.s9[0].loss === 0
    && /0倍/.test(R.s9[0].logs.join(""))
    && R.s9[1].loss > 0 && /2倍攻击力/.test(R.s9[1].logs.join("")), R.s9);
  check("S10 全程零 JS 错误",
    errors.filter(t => !/favicon|ResizeObserver/.test(t)).length === 0,
    errors.filter(t => !/favicon|ResizeObserver/.test(t)).slice(0, 3));

  await browser.close();
  const fail = results.filter(r => !r.ok);
  results.forEach(r => console.log(`  ${r.ok ? "OK" : "FAIL"} ${r.name}${r.detail ? " — " + JSON.stringify(r.detail) : ""}`));
  console.log(`392 群尸齐攻 · 实机  通过 ${results.length - fail.length} / ${results.length}`);
  if (fail.length) process.exit(1);
})().catch(e => { console.error("FATAL", e.stack); process.exit(1); });
