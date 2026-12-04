// 320 再次测试帕琦琦英雄级：真实 publish bundle 装配 → 真实 BattleSetup.create 起一场
// hell 战斗 → 真实 BattleAI 决策 → 真实 useCard 结算 → 英雄级数值流入伤害 → 食能周期。
// 与既有 test-tenri-pakiki-relics-live.js 的差异：那份只验数据层/AI 选择，这份跑
// 真正构造出来的 battle 对象与真实战斗链路，重点确认 300% 缩放不只是面板数字。
//
// 关键夹具说明：publish/index.html 里 window.state 是「只读 getter + 不可配置」，
// 直接 W.state = xxx 会被静默吞掉，导致 BattleSetup.create 的 current() 守门
// 提前返回空战斗（317 探针踩过这个坑）。这里改用应用自己的 state 对象就地改字段。
const path = require("path");
const { chromium } = require("playwright");
const ROOT = path.resolve(__dirname, "..");
(async () => {
  const browser = await chromium.launch({ headless: true, args: ["--no-sandbox"] });
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  const errors = [];
  page.on("pageerror", e => errors.push(String(e)));
  await page.context().setOffline(true);
  await page.goto("file://" + path.join(ROOT, "publish/index.html"), { waitUntil: "domcontentloaded" });
  await page.waitForFunction(() => !!window.GameBundles && !!window.GameData, null, { timeout: 30000 });
  await page.evaluate(() => Promise.all([
    window.GameBundles.load("battle"), window.GameBundles.load("hall"),
    window.GameBundles.load("dungeon"),
  ]));
  await page.waitForFunction(() => !!window.BattleSetup && !!window.BattleSystem
    && !!window.BattleAI && !!window.TenriPakikiSkills && !!window.RelicSystem
    && !!window.DungeonEnemyGroups && !!window.UICommon && !!window.SkillOncePerTurn,
  null, { timeout: 30000 });

  const r = await page.evaluate(async () => {
    const W = window, out = {}, innerErrors = [];
    const S = W.TenriPakikiSkills;
    // ---- 夹具：用应用自己的 state（只读 getter），就地改字段 ----
    const state = W.state;
    const roster = W.GameData.characters || [];
    const first = roster[0];
    state.chars = roster.map(c => ({ ...c }));
    state.party = [first.id];
    const baseDeck = W.GameData.baseDeck || W.GameData.cards || [];
    const SUITS = ["♠", "♥", "♣", "♦"];
    // 保证牌堆够用，且花色齐全，便于快乐梦境/判定
    state.deck = Array.from({ length: 64 }, (_, i) =>
      ({ name: "牌" + i, suit: SUITS[i % 4], type: i % 3 === 0 ? "slash" : "tactic", text: "" }));
    state.explore = null;
    state.view = "hall";
    state.log = []; state.battleLog = [];
    state.resources = { relics: [] };
    state.equipment = {}; state.testEquipment = {};
    state.testRelics = []; state.testCards = [];
    state.testBattleStarting = false; state.hallModal = null;
    state.settings = state.settings || {};
    delete state.battle;
    // 素材预载离线化（GameAssets 可写，实测可覆盖）
    const origAssets = W.GameAssets;
    W.GameAssets = Object.assign({}, origAssets,
      { preloadBattle: () => Promise.resolve([]) });
    // 不驱动真实动画循环，避免离线环境挂起
    const origEffects = W.BattleEffects;
    W.BattleEffects = Object.assign({}, origEffects, {
      whenIdle: () => Promise.resolve(true),
      play: async (s, commit) => { try { return commit?.(); } catch (e) { innerErrors.push(String(e)); return false; } },
    });
    const origLines = W.BattleLines;
    W.BattleLines = Object.assign({}, origLines, { intro: () => 0 });
    const origFX = W.BattleFX;
    W.BattleFX = Object.assign({}, origFX, { playBattleStart: () => {} });
    const origBGM = W.GameBGM;
    W.GameBGM = Object.assign({}, origBGM, {
      unlock: () => {}, update: () => {}, playCurrent: () => {},
    });

    // ---------- A 真实英雄级战斗构造 ----------
    const run = { missionId: "tenri_institute", difficultyId: "hell" };
    const ids = ["tenri_guard", "tenri_pakiki", "tenri_assault"];
    const group = W.DungeonEnemyGroups.fromIds(run, "elite", ids, state);
    // enemiesFor 的精英节点是「杰明单挑 / 防爆队+帕琦琦+突击队」二选一随机，
    // 单次抽样不能作为断言；抽 40 次确认两种组合都出现且帕琦琦组带双饰品。
    const poolSamples = [];
    for (let i = 0; i < 40; i++) {
      const g = W.DungeonEnemyGroups.enemiesFor(run, "elite", state);
      poolSamples.push({ ids: (g || []).map(e => e.id),
        pakikiRelics: ((g || []).find(e => e.id === "tenri_pakiki") || {}).battleRelics || [] });
    }
    const poolGroup = poolSamples.find(x => x.ids.includes("tenri_pakiki")) || null;
    const hellDiff = W.GameData.difficulties.hell;
    let createErr = null, res = null;
    try {
      res = await W.BattleSetup().create(state, "tenri_institute", null,
        { enemies: group, test: true, allyIds: [first.id], isCurrent: () => true });
    } catch (e) { createErr = String(e); }
    const b = state.battle;
    const p = (b?.enemies || []).find(u => u.ref === "tenri_pakiki");
    const others = (b?.enemies || []).filter(u => u.ref !== "tenri_pakiki");
    out.A = {
      createErr, resOk: !!res && res.enemies?.length === 3,
      hell: { name: hellDiff?.name, enemyRelics: hellDiff?.enemyRelics,
        attrText: hellDiff?.attrText },
      groupIds: (group || []).map(e => e.id),
      poolIds: poolGroup?.ids || [],
      poolRelics: poolGroup?.pakikiRelics || [],
      poolBoth: poolSamples.some(x => x.ids.length === 1 && x.ids[0] === "tenri_jamin")
        && poolSamples.some(x => x.ids.includes("tenri_pakiki")),
      battleExists: !!b,
      allies: b?.allies?.length, enemies: b?.enemies?.length,
      p: p && { hp: p.hp, maxHp: p.maxHp, stats: {
        attack: p.stats.attack, magic: p.stats.magic, speed: p.stats.speed,
        maxHp: p.stats.maxHp, bloodlust: p.stats.bloodlust,
        handLimit: p.stats.handLimit, drawPerTurn: p.stats.drawPerTurn,
        initialDraw: p.stats.initialDraw },
        battleRelics: p.battleRelics, food: !!p.pakikiFood,
        statuses: p.statuses.slice(), type: p.type, ai: p.ai },
      others: others.map(u => ({ ref: u.ref, type: u.type,
        hp: u.maxHp, relics: u.battleRelics || [] })),
      battleBgm: b?.battleBgm,
      test: b?.test,
      foodLog: (state.log || []).filter(t => /食能|战斗开始时自动/.test(t)).slice(0, 3),
    };
    // 技能栏（英雄级专属：多出饰品主动技能）
    if (p) {
      const skills = W.UICommon.skillsOf(p);
      out.A.skills = skills.map(s => ({ name: s.name, type: s.type, source: s.source }));
      out.A.hasEquipped = {
        glove: W.RelicSystem.hasEquipped(state, p, "淫技技师手套"),
        toy: W.RelicSystem.hasEquipped(state, p, "快乐玩具"),
      };
    }

    // ---------- B 真实 AI 决策 + 真实 useCard 发动快乐梦境 ----------
    if (p && b) {
      b.turn = 1; b.phase = 4; b.activeUid = p.uid; b.locked = false;
      p.hand = ["♠", "♥", "♣", "♦"].map((suit, i) =>
        ({ name: "梦境素材" + i, suit, type: "tactic", text: "" }));
      (b.allies || []).forEach(a => { a.hp = a.maxHp; delete a.pakikiDream; });
      state.log = [];
      let aiMove = null, aiErr = null;
      try { aiMove = W.BattleAI.choose(b, p, W.BattleSystem.canPlay); }
      catch (e) { aiErr = String(e); }
      const handBefore = p.hand.length;
      let useErr = null, useReturn = null;
      try {
        useReturn = W.BattleSystem.useCard(state, p, aiMove?.target || p, aiMove?.card);
      } catch (e) { useErr = String(e); }
      const alliesDream = (b.allies || []).map(a => ({
        uid: a.uid, dream: !!a.pakikiDream, status: a.statuses.includes("梦") }));
      const dreamLog = (state.log || []).filter(t => /快乐梦境|梦/.test(t)).slice(0, 4);
      const onceSame = W.SkillOncePerTurn.blocked(p,
        { pakikiHappyDream: true, _skill: true }, b);
      const onceNext = W.SkillOncePerTurn.blocked(p,
        { pakikiHappyDream: true, _skill: true }, { ...b, turn: b.turn + 1 });
      // 318 回归：真实 useCard 守卫必须拿到 battle，否则 turn 号 SPECIAL 恒 true
      const skillBlockedFresh = W.RuinsEnemySkills.isSkillBlocked(
        { uid: "fresh", side: "enemy" },
        { pakikiHappyDream: true, _skill: true }, { turn: 1 });
      let second = null;
      try { second = W.BattleAI.choose(b, p, W.BattleSystem.canPlay); }
      catch (_) {}
      out.B = {
        aiErr, useErr, useReturn,
        move: aiMove && { name: aiMove.card?.name,
          dream: !!aiMove.card?.pakikiHappyDream,
          glove: !!aiMove.card?.pakikiGlove, target: aiMove.target?.uid },
        handBefore, handAfter: p.hand.length,
        usedHappyDreamTurn: p.usedHappyDreamTurn,
        alliesDream, dreamLog, onceSame, onceNext, skillBlockedFresh,
        second: second && { name: second.card?.name,
          dream: !!second.card?.pakikiHappyDream },
      };
    }

    // ---------- C 英雄级数值真正流入伤害（156 / 312 / 126） ----------
    {
      const mk = (uid, side, extra = {}) => Object.assign({ uid, side, name: uid,
        ref: uid, hp: 1800, maxHp: 1800, block: 0, intent: 2, gender: "female",
        stats: { attack: 126, magic: 156, speed: 168, maxHp: 1800,
          bloodlust: 2, handLimit: 3, drawPerTurn: 3, initialDraw: 2 },
        hand: [], deck: [], discard: [], consumed: [], statuses: [],
        battleRelics: [], pileStats: { deck: [], discard: [], consumed: [] } }, extra);
      const mkState = (allies, enemies, extra = {}) => ({ log: [],
        battle: Object.assign({ allies, enemies, turn: 7, phase: 1,
          activeUid: allies[0]?.uid, locked: false, animQueue: [],
          played: [], combo: 0, missionId: "tenri_institute" }, extra) });
      const hits = [];
      // 335：实体【淫杀】走统一伤害链，夹具两条路径都捕获并返回 hpLoss。
      const dmg = {
        damage: (st, target, amount, source, sourceUnit) => {
          hits.push({ target: target?.uid, amount, source, by: sourceUnit?.uid });
          return { hpLoss: amount };
        },
        directDamage: (st, target, amount, source, sourceUnit) => {
          hits.push({ target: target?.uid, amount, source, by: sourceUnit?.uid });
          return { hpLoss: amount };
        },
      };
      const origJudge = W.BattleStatusCardTriggers?.drawJudge;
      // 红判：英雄级魔力 156
      let redOut = null, blackOut = null;
      try {
        if (W.BattleStatusCardTriggers)
          W.BattleStatusCardTriggers.drawJudge = () =>
            ({ card: { suit: "♥", name: "红判" }, success: true });
        const hp = mk("hp", "enemy", { ref: "tenri_pakiki", name: "帕琦琦",
          battleRelics: ["淫技技师手套", "快乐玩具"] });
        const a = mk("a", "ally", { name: "玩家A",
          statuses: ["梦"], pakikiDream: { sourceUid: "hp", sourceName: "帕琦琦" } });
        const st = mkState([a], [hp]); W.state = st;
        hits.length = 0;
        S.prepare(st, a, dmg);
        redOut = { hits: hits.slice(), skip: a.skipPlayPhase,
          reason: a.skipPlayReason, stamp: a.pakikiDreamSkipTurn,
          dreamKept: !!a.pakikiDream };
        // 黑判：目标攻击力 126 反噬帕琦琦并清梦
        if (W.BattleStatusCardTriggers)
          W.BattleStatusCardTriggers.drawJudge = () =>
            ({ card: { suit: "♠", name: "黑判" }, success: true });
        const a2 = mk("a2", "ally", { name: "玩家B", statuses: ["梦"],
          pakikiDream: { sourceUid: "hp", sourceName: "帕琦琦" } });
        const st2 = mkState([a2], [hp]); W.state = st2;
        hits.length = 0;
        S.prepare(st2, a2, dmg);
        blackOut = { hits: hits.slice(), dreamCleared: !a2.pakikiDream,
          statusCleared: !a2.statuses.includes("梦") };
      } catch (e) { innerErrors.push("C:" + String(e)); }
      finally {
        if (origJudge && W.BattleStatusCardTriggers)
          W.BattleStatusCardTriggers.drawJudge = origJudge;
      }
      // 【淫杀】英雄级 156 → 敏感后 312
      let pleasure = null;
      try {
        const hp3 = mk("hp3", "enemy", { ref: "tenri_pakiki", name: "帕琦琦" });
        const t = mk("t", "ally", { name: "目标" });
        const st3 = mkState([t], [hp3]); W.state = st3;
        hits.length = 0;
        S.useSkillCard(st3, hp3, t, { name: "淫杀", pleasureKill: true }, dmg);
        const firstHit = hits.slice();
        S.useSkillCard(st3, hp3, t, { name: "淫杀", pleasureKill: true }, dmg);
        pleasure = { first: firstHit, second: hits.slice(firstHit.length),
          sensitive: t.pakikiSensitive, status: t.statuses.includes("敏感") };
      } catch (e) { innerErrors.push("C-pleasure:" + String(e)); }
      // 梦穴突袭：虚拟【淫杀】英雄级 156，造成伤害后原消耗牌无效
      let raid = null;
      try {
        const hp4 = mk("hp4", "enemy", { ref: "tenri_pakiki", name: "帕琦琦" });
        const foe = mk("foe", "ally", { name: "消耗牌使用者", hp: 900,
          hand: [{ name: "体力药剂", type: "consume" }] });
        const st4 = mkState([foe], [hp4]); W.state = st4;
        hits.length = 0;
        const consume = foe.hand[0];
        const voided = S.interceptConsume(st4, foe, hp4, consume, {
          useVirtualKill: (st, pakiki, actor, virtual) => {
            // 336：虚拟【淫杀】走统一伤害链，api 必须提供 damage（不止 directDamage）。
            const hit = (s, target, amount, source, by) => {
              target.hp -= amount;
              hits.push({ target: target.uid, amount, source,
                by: by?.uid, virtual: !!virtual?.virtual });
              return { hpLoss: amount };
            };
            S.useSkillCard(st, pakiki, actor, virtual,
              { damage: hit, directDamage: hit });
          },
        });
        raid = { voided, hits: hits.slice(),
          foeHp: foe.hp, consumed: foe.consumed?.length || 0,
          handLeft: foe.hand.length, sensitive: foe.pakikiSensitive };
      } catch (e) { innerErrors.push("C-raid:" + String(e)); }
      out.C = { red: redOut, black: blackOut, pleasure, raid };
    }

    // ---------- D 食能周期：起手 → 转移 → 收集 → 阵亡清算 → 复活二次阵亡 ----------
    {
      const mk = (uid, side, extra = {}) => Object.assign({ uid, side, name: uid,
        ref: uid, hp: 100, maxHp: 100, block: 0, intent: 2,
        stats: { attack: 126, magic: 156, speed: 168, maxHp: 100,
          bloodlust: 2, handLimit: 3 },
        hand: [], deck: [], discard: [], consumed: [], statuses: [],
        battleRelics: [], pileStats: { deck: [], discard: [], consumed: [] } }, extra);
      const mkState = (allies, enemies, extra = {}) => ({ log: [],
        battle: Object.assign({ allies, enemies, turn: 3, phase: 6,
          activeUid: allies[0]?.uid, locked: false, animQueue: [],
          played: [], combo: 0, missionId: "tenri_institute" }, extra) });
      let food = null, foodErr = null;
      try {
        const hp = mk("hp", "enemy", { ref: "tenri_pakiki", name: "帕琦琦" });
        const a = mk("a", "ally", { name: "玩家A", hand: [
          { name: "h1", suit: "♠" }, { name: "h2", suit: "♥" },
          { name: "h3", suit: "♣" }] });
        const st = mkState([a], [hp]); W.state = st;
        S.battleStart(st);
        const start = { hpFood: !!hp.pakikiFood, hpStatus: hp.statuses.includes("食能") };
        // AI 自动转移（endTurn 敌方分支）
        S.endTurn(st, hp);
        const transferred = { hpFood: !!hp.pakikiFood, aFood: !!a.pakikiFood,
          aStatus: a.statuses.includes("食能") };
        // 食能持有者结束阶段：收走全部手牌，标记回到帕琦琦
        const before = a.hand.length;
        S.collectFood(st, a);
        const collected = { hpFood: !!hp.pakikiFood, aFood: !!a.pakikiFood,
          aHand: a.hand.length, hpHands: hp.hand.length,
          hpStatus: hp.statuses.includes("食能"),
          aStatus: a.statuses.includes("食能"), before };
        // 再次转移后持有者阵亡 → 标记立即回帕琦琦，尸体无残留
        S.endTurn(st, hp);
        a.hp = 0;
        S.onUnitDead(st, a);
        const died = { hpFood: !!hp.pakikiFood, aFood: !!a.pakikiFood,
          aStatus: a.statuses.includes("食能") };
        // 复活后二次获食能再阵亡（316 回归点）
        a.hp = 100; a.tenriRevivePending = false;
        W.TenriGhoulRevival?.beginTurn?.(st, a);
        S.transferFood(st, hp, "a");
        a.hp = 0;
        S.onUnitDead(st, a);
        const died2 = { hpFood: !!hp.pakikiFood, aFood: !!a.pakikiFood,
          aStatus: a.statuses.includes("食能") };
        food = { start, transferred, collected, died, died2,
          logs: st.log.slice(0, 10) };
      } catch (e) { foodErr = String(e); }
      out.D = { food, foodErr };
    }

    // ---------- E 326 旧残留跳过字段清理（真实 BattleTurnStart 工厂） ----------
    {
      let skip = null, skipErr = null;
      try {
        const u = { uid: "u", side: "ally", name: "被梦者", hp: 100, maxHp: 100,
          stats: { attack: 40, magic: 40, maxHp: 100, bloodlust: 2,
            handLimit: 5, drawPerTurn: 2, initialDraw: 1 },
          hand: [], deck: [], discard: [], consumed: [], statuses: [],
          skipPlayPhase: true, skipPlayReason: "快乐梦境",
          pakikiDreamSkipTurn: 7 };
        const st = { log: [], settings: {}, battle: { turn: 7, allies: [u],
          enemies: [], phase: 1, locked: false, animQueue: [], played: [],
          combo: 0, activeUid: "u", roundOrder: ["u"], roundIndex: 0 } };
        W.state = st;
        const flow = W.BattleTurnStart({
          active: () => u, allUnits: () => [u], combat: { useCard: () => true },
          draw: () => {}, intentMax: () => 2, nextAnim: () => 0,
          nextRoundUnit: () => u, tempAttack: () => 0, turnDrawCount: () => 2,
          record: () => {}, waitEffects: async () => {},
          getFinishTurn: () => () => true, advanceToInput: async () => {},
        });
        const stampBefore = u.pakikiDreamSkipTurn;
        flow.continuePreparedTurn(st, u);
        const turn1 = { skip: u.skipPlayPhase, reason: u.skipPlayReason,
          stamp: u.pakikiDreamSkipTurn };
        st.battle.turn = 8;
        delete st.battle._startPhaseToken;
        flow.continuePreparedTurn(st, u);
        const turn2 = { skip: u.skipPlayPhase, reason: u.skipPlayReason,
          stamp: u.pakikiDreamSkipTurn };
        skip = { stampBefore, turn1, turn2 };
      } catch (e) { skipErr = String(e); }
      out.E = { skip, skipErr };
    }

    // ---- 还原全局 ----
    W.GameAssets = origAssets;
    W.BattleEffects = origEffects;
    W.BattleLines = origLines;
    W.BattleFX = origFX;
    W.GameBGM = origBGM;
    out.innerErrors = innerErrors;
    return out;
  });
  await browser.close();

  const T = [], ck = (name, ok, detail) => T.push({ name, ok: !!ok, detail });
  const A = r.A || {}, B = r.B || {}, C = r.C || {}, D = r.D || {}, E = r.E || {};
  // A 真实构造
  ck("01 hell 难度名「英雄级」/enemyRelics=true/300% 文案",
    A.hell?.name === "英雄级" && A.hell?.enemyRelics === true
    && /300%/.test(A.hell?.attrText || ""), A.hell);
  ck("02 真实 BattleSetup.create 成功起场：1 队友 + 3 敌人，零异常",
    !A.createErr && A.resOk && A.battleExists && A.allies >= 1
    && A.enemies === 3, { createErr: A.createErr, resOk: A.resOk,
      allies: A.allies, enemies: A.enemies });
  ck("03 英雄级帕琦琦 1620/108/132/150 + 淫气2/手牌3",
    A.p && A.p.hp === 1620 && A.p.maxHp === 1620
    && A.p.stats.attack === 108 && A.p.stats.magic === 132
    && A.p.stats.speed === 150 && A.p.stats.bloodlust === 2
    && A.p.stats.handLimit === 3, A.p);
  ck("04 真实战斗里帕琦琦携带两件饰品，普通怪不携带",
    JSON.stringify(A.p?.battleRelics) === JSON.stringify(["淫技技师手套", "快乐玩具"])
    && A.hasEquipped?.glove === true && A.hasEquipped?.toy === true
    && (A.others || []).every(o => (o.relics || []).length === 0),
    { relics: A.p?.battleRelics, has: A.hasEquipped, others: A.others });
  ck("05 精英组编成：40 次抽样两种组合都在，帕琦琦组带双饰品",
    JSON.stringify(A.groupIds) === JSON.stringify(["tenri_guard", "tenri_pakiki", "tenri_assault"])
    && A.poolBoth === true
    && JSON.stringify(A.poolIds) === JSON.stringify(A.groupIds)
    && JSON.stringify(A.poolRelics) === JSON.stringify(["淫技技师手套", "快乐玩具"]),
    { group: A.groupIds, pool: A.poolIds, poolBoth: A.poolBoth, poolRelics: A.poolRelics });
  ck("06 战斗开始自动挂食能 + 徽章 + 战报",
    A.p?.food === true && A.p?.statuses?.includes("食能")
    && (A.foodLog || []).some(t => /自动获得“食能”/.test(t)), A.foodLog);
  ck("07 BGM 取帕琦琦未压缩 ogg 轨道",
    /pakiki\.fc9e11ec\.ogg/.test(A.battleBgm || ""), A.battleBgm);
  ck("08 技能栏三条：快乐梦境 + 淫技技师手套(relic) + 快乐玩具",
    (A.skills || []).some(s => s.name === "快乐梦境")
    && (A.skills || []).some(s => s.name === "淫技技师手套" && s.source === "relic")
    && (A.skills || []).some(s => s.name === "快乐玩具"), A.skills);
  // B 真实 AI + 真实 useCard
  ck("09 真实 BattleAI.choose 首手是【快乐梦境】（英雄级不被手套挤掉）",
    !B.aiErr && B.move?.dream === true && B.move?.glove === false, B);
  ck("10 真实 useCard 发动：弃 4 花色、全体队友挂梦、限一次按 turn 登记",
    !B.useErr && B.useReturn !== false
    && B.handBefore === 4 && B.handAfter === 0
    && B.usedHappyDreamTurn === 1
    && (B.alliesDream || []).length >= 1
    && (B.alliesDream || []).every(x => x.dream && x.status)
    && (B.dreamLog || []).some(t => /弃置4张不同花色/.test(t))
    && B.onceSame === true && B.onceNext === false
    && B.skillBlockedFresh === false
    && B.second?.dream !== true, B);
  // C 英雄级伤害数值
  ck("11 326 「梦」红判 = 英雄级魔力 156 快乐伤害，不再跳过出牌、不再写回合戳",
    C.red?.hits?.length === 1 && C.red.hits[0].amount === 156
    && C.red.hits[0].by === "hp" && !C.red.skip
    && !C.red.reason && !C.red.stamp
    && C.red.dreamKept === true, C.red);
  ck("12 「梦」黑判 = 目标攻击力 126 反噬帕琦琦 + 清梦",
    C.black?.hits?.length === 1 && C.black.hits[0].amount === 126
    && C.black.hits[0].target === "hp" && C.black.dreamCleared === true
    && C.black.statusCleared === true, C.black);
  ck("13 【淫杀】英雄级 156 → 「敏感」后 312，标记持续 2 回合",
    C.pleasure?.first?.length === 1 && C.pleasure.first[0].amount === 156
    && C.pleasure?.second?.length === 1 && C.pleasure.second[0].amount === 312
    && C.pleasure?.sensitive === 2 && C.pleasure?.status === true, C.pleasure);
  ck("14 梦穴突袭虚拟【淫杀】= 156，造成伤害后消耗牌无效并进消耗堆",
    C.raid?.voided === true && C.raid?.hits?.length === 1
    && C.raid.hits[0].amount === 156 && C.raid.hits[0].virtual === true
    // 本段 C 用夹具注入英雄级魔力 156 测「梦穴突袭」虚拟杀，不是读数据表 349 新值；
    // 真实数据表口径另见 03（英雄级 1620/108/132/150），此夹具勿随平衡改动。
    && C.raid?.foeHp === 900 - 156 && C.raid?.consumed === 1
    && C.raid?.handLeft === 0 && C.raid?.sensitive === 2, C.raid);
  // D 食能周期
  ck("15 食能完整周期：起手 → 转移 → 收 3 张手牌 → 标记回帕琦琦",
    !D.foodErr && D.food?.start?.hpFood && D.food?.start?.hpStatus
    && D.food?.transferred?.aFood && !D.food?.transferred?.hpFood
    && D.food?.collected?.hpFood && !D.food?.collected?.aFood
    && D.food?.collected?.before === 3 && D.food?.collected?.aHand === 0
    && D.food?.collected?.hpHands === 3, D.food);
  ck("16 持有者阵亡 / 复活后二次阵亡：食能都立即回帕琦琦，尸体零残留",
    D.food?.died?.hpFood === true && D.food?.died?.aFood === false
    && D.food?.died?.aStatus === false
    && D.food?.died2?.hpFood === true && D.food?.died2?.aFood === false
    && D.food?.died2?.aStatus === false, { died: D.food?.died, died2: D.food?.died2 });
  // E 326 跳过取消
  ck("17 326 真实 BattleTurnStart：旧残留跳过与回合戳一律清掉，两回合都正常放行",
    !E.skipErr && E.skip?.stampBefore === 7
    && E.skip?.turn1?.skip === false
    && !E.skip?.turn1?.reason
    && E.skip?.turn1?.stamp === undefined
    && E.skip?.turn2?.skip === false && !E.skip?.turn2?.reason
    && E.skip?.turn2?.stamp === undefined, E);
  ck("18 全程零 JS 错误（页面 + 内部捕获）",
    errors.length === 0 && (r.innerErrors || []).length === 0,
    { page: errors.slice(0, 2), inner: (r.innerErrors || []).slice(0, 3) });

  const failed = T.filter(x => !x.ok);
  console.log(`帕琦琦英雄级 · 318 完整战斗复测  通过 ${T.length - failed.length} / ${T.length}`);
  failed.forEach(x => console.log(`  ❌ ${x.name}${x.detail !== undefined ? " — " + JSON.stringify(x.detail) : ""}`));
  process.exit(failed.length ? 1 : 0);
})().catch(e => { console.error("LIVE_FAIL", e); process.exit(1); });
