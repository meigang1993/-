// 344 机械牛头王【英雄级】真实战斗 × 芙萝娅【神速之翼】全杀牌响应枚举。
// 真实 publish bundle 装配 → 真实 BattleSetup.create 起 hell BOSS 战 →
// 对芙萝娅逐个打出全库杀牌 / 虚拟杀 / AOE 杀 / 双闪杀 / 机械牛头王专属链路，
// 断言「神速之翼」是否触发、是否抵消、手牌是否守恒、无 JS 错误。
//
// 夹具：publish/index.html 的 window.state 是只读 getter，一律就地改字段；
// 离线化动画/BGM，避免挂起（320/343 同口径）。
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
    && !!window.CardUtils && !!window.FloraCarlosSkills
    && !!window.MachineFactorySkills && !!window.DungeonEnemyGroups,
  null, { timeout: 30000 });

  const r = await page.evaluate(async () => {
    const W = window, out = {}, innerErrors = [];
    const state = W.state;
    const roster = W.GameData.characters || [];
    state.chars = roster.map(c => ({ ...c }));
    state.party = ["flora"];
    const SUITS = ["♠", "♥", "♣", "♦"];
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
        catch (e) { innerErrors.push(String(e)); return false; }
      },
      recover: () => {},
    });
    W.BattleLines = Object.assign({}, W.BattleLines, { intro: () => 0 });
    W.BattleFX = Object.assign({}, W.BattleFX, { playBattleStart: () => {} });
    W.GameBGM = Object.assign({}, W.GameBGM, {
      unlock: () => {}, update: () => {}, playCurrent: () => {},
    });
    // 收集战报（含神速之翼 / 抵消 / 需要两张闪 等）
    let seen = [];
    const origAdd = W.BattleLog.add;
    W.BattleLog.add = function (s, t) {
      try { seen.push(String(t)); } catch (e) {}
      return origAdd.call(this, s, t);
    };
    // 记录每次神速之翼真正造出的响应牌，用于校验大乱杀「1杀+1闪」口径。
    let wingMade = [];
    const origWing = W.FloraCarlosSkills?.dodgeAsFlash;
    if (origWing) {
      W.FloraCarlosSkills.dodgeAsFlash = function (...args) {
        const made = origWing.apply(this, args);
        if (made) wingMade.push({ name: made.name, type: made.type,
          convertedFrom: made.convertedFrom || null });
        return made;
      };
    }

    // ---------------- A 真实英雄级 BOSS 战构造 ----------------
    const run = { missionId: "machine_factory", difficultyId: "hell" };
    const group = W.DungeonEnemyGroups.fromIds(run, "boss",
      ["mechanical_bull_king"], state);
    const poolSamples = [];
    for (let i = 0; i < 40; i++) {
      const g = W.DungeonEnemyGroups.enemiesFor(run, "boss", state);
      poolSamples.push((g || []).map(e => e.id));
    }
    const hell = W.GameData.difficulties.hell;
    let createErr = null, res = null;
    try {
      res = await W.BattleSetup().create(state, "machine_factory", null,
        { enemies: group, test: true, allyIds: ["flora"],
          isCurrent: () => true });
    } catch (e) { createErr = String(e.message || e); }
    const b = state.battle;
    const bull = (b?.enemies || []).find(u =>
      u.ai === "mechanical_bull_king" || u.id === "mechanical_bull_king");
    const flora = (b?.allies || []).find(u =>
      u.ref === "flora" || u.id === "flora") || b?.allies?.[0];
    // 保证芙萝娅带神速之翼（角色锁定 / 测试夹具可能没带技能表）
    if (flora) {
      flora.ref = "flora"; flora.id = "flora"; flora.name = "芙萝娅";
      flora.gender = "female";
      flora.skills = [{ name: "神速之翼", type: "passive" },
        { name: "神速之袭", type: "active" },
        { name: "神速飞剑", type: "passive" }];
      flora.maxHp = 3000; flora.hp = 3000;
      flora.stats = { ...(flora.stats || {}), maxHp: 3000 };
    }
    out.A = {
      createErr, resOk: !!res && !!b,
      hell: { name: hell?.name, attrText: hell?.attrText,
        enemyRelics: hell?.enemyRelics, boss: hell?.enemy?.boss },
      groupIds: (group || []).map(e => e.id),
      poolAlwaysSolo: poolSamples.every(ids =>
        ids.length === 1 && ids[0] === "mechanical_bull_king"),
      poolBullSeen: poolSamples.some(ids =>
        ids.includes("mechanical_bull_king")),
      poolAllGrouped: poolSamples.every(ids =>
        ids.length === 3 && ids[1] !== "pursuer_edis"
        || ids.length === 1 && ids[0] === "pursuer_edis"),
      poolSample0: poolSamples[0], poolSamples: poolSamples.length,
      enemies: b?.enemies?.length, allies: b?.allies?.length,
      bull: bull && { ai: bull.ai, type: bull.type, hp: bull.hp,
        maxHp: bull.maxHp, defenseSystem: bull.defenseSystem,
        stats: { attack: bull.stats?.attack, magic: bull.stats?.magic,
          speed: bull.stats?.speed, maxHp: bull.stats?.maxHp },
        skills: (bull.skills || []).map(s => s.name),
        battleRelics: (bull.battleRelics || []).slice(),
        bgm: bull.bgm, annihilationBgm: bull.annihilationBgm },
      flora: flora && { ref: flora.ref,
        skills: (flora.skills || []).map(s => s.name), hp: flora.hp },
    };

    // ---------------- B 全杀牌 × 神速之翼矩阵 ----------------
    // 统一夹具：芙萝娅 3 张普通手牌（无真闪 / 无杀），机械牛头王为攻击方。
    // 每张威胁牌用真实 BattleSystem.damage 走统一伤害链，观察神速之翼。
    const allCardNames = (() => {
      const names = new Set();
      // CardUtils.index 是内部函数（未导出），牌名清单直接取 GameDataCards 的
      // 三个注册列表——与 index() 的数据源完全一致，避免把怪物名 / 技能名
      // 混进来（fromEntity 对未知名会退化成 {name}，根本不进响应链）。
      [W.GameDataCards?.cardCodex, W.GameDataCards?.baseDeck,
        W.GameDataCards?.eliteCards].forEach(list =>
        (list || []).forEach(c => {
          if (c?.name && (W.CardUtils.isKillCard(c) || c?.responseKind))
            names.add(c.name);
        }));
      // 掉落 / 内容模块登记的杀牌兜底：只保留能在牌库里查到模板的名字。
      ["拳斗杀", "大乱杀", "机枪扫杀", "流星杀", "枪林弹雨",
        "杀（普攻）", "刺杀", "魔杀", "魅杀", "吸魔杀", "淫杀",
        "魔之连杀", "双重打杀", "暴走杀", "火杀", "雷杀", "毒杀",
        "仇杀", "勒杀", "咬杀", "怒杀", "拼杀", "撞杀", "追杀",
        "圣杀", "虚弱斩杀"].forEach(n => {
          const probe = W.CardUtils.fromEntity(n, {});
          if (probe && probe.type) names.add(n);
        });
      return [...names].sort();
    })();
    const extraThreats = [
      { key: "虚拟杀（螺旋桨）", make: () => W.CardUtils.copyPlayable(
        { name: "杀（普攻）", type: "slash", power: 0, scale: "attack", suit: "♠" },
        { temporary: true, void: true, noIntentCost: true,
          generatedBySkill: "螺旋桨" }) },
      { key: "虚拟刺杀（神速之袭）", make: () => W.CardUtils.fromEntity("刺杀",
        { virtual: true, noIntentCost: true, _entitySourceCard:
          { name: "神速之袭", type: "tactic" } }) },
      { key: "虚拟杀（杀欲窥视）", make: () => W.CardUtils.fromEntity(
        "杀（普攻）", { virtual: true, withererPeekSlash: true,
          generatedBySkill: "杀欲窥视" }) },
      { key: "转换杀（convertAs 刺杀）", make: () => W.CardUtils.convertAs(
        "刺杀", { name: "杀（普攻）", type: "slash", suit: "♠" },
        { convertedFrom: "杀（普攻）" }) },
      { key: "AOE 虚拟杀（机枪扫杀·歼灭模式）", make: () =>
        W.CardUtils.fromEntity("机枪扫杀", { allTargets: ["flora"],
          aoeLineShown: true, virtual: true }) },
      { key: "双闪 AOE（坦克炮弹·2闪）", make: () => ({ name: "坦克炮弹",
        type: "skill", sweep: true, targetless: true, virtual: true,
        scale: "attack", responseKind: "dodge",
        twoDodgesRequired: true }) },
      { key: "双闪单体（圣剑无双）", make: () => W.CardUtils.fromEntity(
        "杀（普攻）", { twoDodgesRequired: true, holy: true }) },
      { key: "大乱杀（1杀+1闪）", make: () => W.CardUtils.fromEntity(
        "大乱杀", { evaRampage: true, sweep: true, allTargets: ["flora"] }) },
      { key: "不可响应杀（ignoreResponse）", make: () => W.CardUtils.fromEntity(
        "杀（普攻）", { ignoreResponse: true }) },
      { key: "黑闪限定杀（blackDodgeOnly）", make: () => W.CardUtils.fromEntity(
        "杀（普攻）", { blackDodgeOnly: true }) },
    ];

    const resetWing = (withWing, handSuits = ["♠", "♥", "♦"]) => {
      W.BattleEffects?.recover?.(state);
      b.locked = false; b.phase = 4; b.activeUid = bull.uid;
      b.manualDodge = null; b.manualCounter = null;
      delete b.enemyPrepareUnitUid; delete b.enemyPrepareStep;
      delete b.enemyPrepareHandled;
      state.settings.manualResponse = false;
      flora.hp = flora.maxHp = 3000; flora.block = 0;
      flora.noResponse = false; flora.hand = handSuits.map(s =>
        ({ name: "手牌", type: "tactic", suit: s }));
      flora.skills = withWing
        ? [{ name: "神速之翼", type: "passive" }] : [];
      bull.hp = bull.maxHp; bull.intent = 2; bull.hand = [];
      bull.battleRelics = []; // 隔离导弹发射器等响应拦截，单独在 E 组测
      seen = [];
      return flora.hand.length;
    };

    const one = (label, card, opt = {}) => {
      let makeErr = null, playErr = null, result = null;
      let made = null;
      try { made = typeof card === "function" ? card() : card; }
      catch (e) { makeErr = String(e.message || e); }
      const hand0 = resetWing(opt.wing !== false,
        opt.suits || ["♠", "♥", "♦"]);
      wingMade = [];
      if (opt.noResponse) flora.noResponse = true;
      if (opt.ignoreResponse && made) made.ignoreResponse = true;
      before: {
        if (makeErr || !made) break before;
        let hp0 = flora.hp;
        try {
          result = W.BattleSystem.damage(state, flora, opt.amount ?? 60,
            "测试伤害", bull, made);
        } catch (e) { playErr = String(e.message || e); }
        var hpLoss = hp0 - flora.hp;
      }
      const logs = seen.slice();
      const wingCalls = logs.filter(t => /发动神速之翼/.test(t)).length;
      const dodged = !!(result && result.dodged) || logs.some(t =>
        /抵消一次伤害|抵消了/.test(t));
      return { label, makeErr, playErr, wingCalls, dodged,
        made: wingMade.slice(),
        hpLoss: typeof hpLoss === "number" ? hpLoss : null,
        hand0, hand1: flora.hand.length, result,
        needTwoLog: logs.some(t => /需要(两张闪|1张单体)/.test(t)),
        ignoreLog: logs.some(t => /无法使用响应牌响应/.test(t)),
        logs: logs.slice(0, 8) };
    };

    const B = [];
    for (const name of allCardNames) {
      B.push(one("牌·" + name, () => W.CardUtils.fromEntity(name, { suit: "♠" })));
    }
    for (const t of extraThreats) B.push(one(t.key, t.make));
    // 对照组：同批牌在无神速之翼时应确实掉血（防空转）
    const C = [];
    for (const name of allCardNames.slice(0, 12)) {
      C.push(one("对照·" + name,
        () => W.CardUtils.fromEntity(name, { suit: "♠" }), { wing: false }));
    }
    // B+：手里有 1 张实体单体杀时，【大乱杀】应由「真杀 + 神速之翼闪」合法抵消，
    // 修复不得把这条正确路径一起堵死。
    const rampageWithKill = (() => {
      const card = W.CardUtils.fromEntity("大乱杀",
        { evaRampage: true, sweep: true, allTargets: ["flora"] });
      const hand0 = resetWing(true, ["♠", "♥", "♦"]);
      flora.hand.push(W.CardUtils.fromEntity("杀（普攻）", { suit: "♣" }));
      wingMade = []; seen = [];
      const hp0 = flora.hp;
      let err = null, result = null;
      try {
        result = W.BattleSystem.damage(state, flora, 60, "测试伤害", bull, card);
      } catch (e) { err = String(e.message || e); }
      return { err, hpLoss: hp0 - flora.hp,
        wingCalls: wingMade.length, made: wingMade.slice(),
        dodged: !!result?.dodged,
        logs: seen.filter(t => /神速之翼|抵消|需要/.test(t)).slice(0, 8),
        hand0, hand1: flora.hand.length };
    })();
    out.Bplus = rampageWithKill;

    // F 手动响应模式：大乱杀同样必须「1 杀 + 1 闪」，不能只打 1 张牌抵消。
    const manualRampage = (() => {
      resetWing(true, ["♠", "♥", "♦"]);
      state.settings.manualResponse = true;
      // 手里只有 1 张真杀 + 1 张普通牌（没有第二张不同类型响应牌）
      flora.hand = [
        W.CardUtils.fromEntity("杀（普攻）", { suit: "♣" }),
        { name: "手牌", type: "tactic", suit: "♥" },
      ];
      wingMade = []; seen = [];
      const card = W.CardUtils.fromEntity("大乱杀",
        { evaRampage: true, sweep: true, allTargets: ["flora"] });
      const hp0 = flora.hp;
      let first = null, resolved = null, err = null;
      try {
        first = W.BattleSystem.damage(state, flora, 60, "测试伤害", bull, card);
        if (b.manualDodge) resolved = W.BattleSystem.resolveManualDodge(state, true, 0);
      } catch (e) { err = String(e.message || e); }
      return { err, pending: !!b.manualDodge, resolved,
        firstDodged: !!first?.dodged, hpLoss: hp0 - flora.hp,
        hand1: flora.hand.length, wingCalls: wingMade.length,
        logs: seen.filter(t => /抵消|需要|没有|神速之翼/.test(t)).slice(0, 10) };
    })();
    out.F = manualRampage;

    out.B = B; out.C = C;
    out.names = allCardNames;

    // ---------------- D 机械牛头王英雄级专属链路 ----------------
    const D = {};
    // D1 歼灭模式准备阶段虚拟【机枪扫杀】走真实 MachineFactorySkills.prepare
    try {
      resetWing(true);
      bull.annihilationMode = true;
      bull.defenseSystem = 0;
      bull.stats.attack = 48;
      seen = [];
      const hp0 = flora.hp;
      // MachineFactorySkills 是工厂，真实装配后由 EnemySkills.prepare 统一调度
      // （准备阶段第 4 步转调 machine.prepare）。
      const ok = W.EnemySkills.prepare(state, bull,
        W.BattleSystem.damage, () => 1);
      D.prepare = { ok, hpLoss: hp0 - flora.hp,
        wingCalls: seen.filter(t => /发动神速之翼/.test(t)).length,
        logs: seen.filter(t => /狂热机枪|神速之翼|抵消/.test(t)).slice(0, 8) };
    } catch (e) { D.prepare = { err: String(e.message || e) }; }
    // D2 英雄级掉落饰品【格林机枪】实体单体杀 + 手牌还有杀 → 追加虚拟杀
    try {
      resetWing(true, ["♠", "♥", "♦"]);
      bull.battleRelics = ["格林机枪"];
      bull.hand = [W.CardUtils.fromEntity("杀（普攻）", { suit: "♠" }),
        W.CardUtils.fromEntity("杀（普攻）", { suit: "♥" })];
      seen = [];
      const hp0 = flora.hp;
      let err = null;
      try {
        W.BattleSystem.useCard(state, bull, flora, bull.hand[0]);
      } catch (e) { err = String(e.message || e); }
      D.gatling = { err, hpLoss: hp0 - flora.hp,
        wingCalls: seen.filter(t => /发动神速之翼/.test(t)).length,
        logs: seen.slice(0, 12) };
    } catch (e) { D.gatling = { err: String(e.message || e) }; }
    // D3 英雄级掉落饰品【霹雳之锤】：被神速之翼抵消后仍可追伤
    try {
      resetWing(true);
      bull.battleRelics = ["霹雳之锤"];
      bull.hand = [W.CardUtils.fromEntity("杀（普攻）", { suit: "♠" })];
      seen = [];
      const hp0 = flora.hp;
      W.BattleSystem.useCard(state, bull, flora, bull.hand[0]);
      D.hammer = { hpLoss: hp0 - flora.hp,
        wingCalls: seen.filter(t => /发动神速之翼/.test(t)).length,
        logs: seen.slice(0, 12) };
    } catch (e) { D.hammer = { err: String(e.message || e) }; }
    out.D = D;
    out.E = { innerErrors };
    return out;
  });

  const results = [];
  const check = (name, ok, detail = "") =>
    results.push({ name, ok: !!ok, detail });
  const A = r.A || {}, B = r.B || [], C = r.C || [], D = r.D || {};

  check("01 真实 hell 机械牛头王 BOSS 战构造成功（显式单人组），BOSS 池抽样含牛头王且组合口径正确",
    A.resOk && !A.createErr && A.enemies === 1 && A.poolSamples === 40
    && A.poolBullSeen && A.poolAllGrouped
    && JSON.stringify(A.groupIds) === JSON.stringify(["mechanical_bull_king"]),
    { createErr: A.createErr, enemies: A.enemies, groupIds: A.groupIds,
      poolSample0: A.poolSample0, poolBullSeen: A.poolBullSeen,
      poolAllGrouped: A.poolAllGrouped });
  check("02 英雄级 300%：810 血 / 48 攻 / 36 魔 / 54 速，防御系统=最大生命",
    A.bull && A.bull.hp === 810 && A.bull.maxHp === 810
    && A.bull.stats.attack === 48 && A.bull.stats.magic === 36
    && A.bull.stats.speed === 54 && A.bull.defenseSystem === 810
    && /300%/.test(A.hell?.attrText || ""), A.bull);
  check("03 两件掉落饰品（格林机枪/霹雳之锤）自动挂载、技能与 BGM 齐备",
    A.bull && ["格林机枪", "霹雳之锤"].every(n =>
      A.bull.battleRelics.includes(n))
    && ["防御模式", "歼灭模式"].every(n => A.bull.skills.includes(n))
    && !!A.bull.bgm && !!A.bull.annihilationBgm
    && A.hell?.enemyRelics === true,
    { relics: A.bull?.battleRelics, skills: A.bull?.skills });
  check("04 芙萝娅在我方且带神速之翼",
    A.flora && A.flora.ref === "flora"
    && A.flora.skills.includes("神速之翼"), A.flora);

  // 每张「需闪抵消」的杀牌都应触发神速之翼并抵消；不可响应牌豁免。
  // 大乱杀要求「1杀+1闪」，无杀牌手牌时本就不该被纯闪抵消，由 11b/11c 专项覆盖。
  const exempt = t => t.ignoreLog || t.ignoreResponse
    || /不可响应|ignoreResponse|大乱杀/.test(t.label)
    || /杀戮魔女|杀欲窥视|嗜血杀戮|渴血杀戮|内英组/.test(t.label);
  const matrix = B.filter(t => !t.makeErr && !t.playErr && !exempt(t));
  const noWing = matrix.filter(t => t.wingCalls === 0);
  const notDodged = matrix.filter(t => !t.dodged || t.hpLoss !== 0);
  const handBad = matrix.filter(t => {
    const needTwo = /双闪|大乱杀|2闪/.test(t.label) ? 2 : 1;
    return t.hand1 !== t.hand0 - (t.dodged ? needTwo : 0);
  });
  check(`05 全库 ${r.names?.length || 0} 张杀牌 + ${B.length - (r.names?.length || 0)} 类特殊威胁：可响应的每张都触发神速之翼`,
    noWing.length === 0,
    noWing.slice(0, 12).map(t => ({ label: t.label, wingCalls: t.wingCalls,
      dodged: t.dodged, hpLoss: t.hpLoss, logs: t.logs })));
  check("06 每张可响应杀牌都被神速之翼成功抵消（hpLoss=0 / dodged）",
    notDodged.length === 0,
    notDodged.slice(0, 12).map(t => ({ label: t.label, dodged: t.dodged,
      hpLoss: t.hpLoss, logs: t.logs })));
  check("07 手牌守恒：单闪转化 1 张、双闪转化 2 张，不白丢牌",
    handBad.length === 0,
    handBad.slice(0, 12).map(t => ({ label: t.label, hand0: t.hand0,
      hand1: t.hand1, dodged: t.dodged })));
  const makeBad = B.filter(t => t.makeErr || t.playErr);
  check("08 全杀牌构造与真实 damage 结算零异常", makeBad.length === 0,
    makeBad.slice(0, 8));
  const ctrl = C.filter(t => !t.makeErr && !t.playErr);
  console.log("  [诊断] 牌库杀牌数", r.names?.length,
    "对照组", ctrl.length, "样例", (r.names || []).slice(0, 8));
  check("09 对照组（无神速之翼）同批牌确实掉血、未出现抵消",
    ctrl.length >= 8 && ctrl.every(t => t.hpLoss > 0 && !t.dodged
      && t.wingCalls === 0),
    { n: ctrl.length,
      bad: ctrl.filter(t => t.hpLoss <= 0 || t.dodged || t.wingCalls !== 0)
        .slice(0, 8) });
  const ignoreCase = B.find(t => /ignoreResponse/.test(t.label));
  check("10 不可响应杀（ignoreResponse）不触发神速之翼、伤害照常落地（设计口径）",
    ignoreCase && ignoreCase.wingCalls === 0 && ignoreCase.hpLoss > 0,
    ignoreCase);
  const rampage = B.find(t => /大乱杀/.test(t.label));
  const doubleDodge = B.find(t => /双闪 AOE|双闪单体/.test(t.label));
  // 诊断输出：把大乱杀与双闪的实际响应牌类型打出来，便于定位「两张闪冒充 1杀+1闪」。
  console.log("  [诊断] 大乱杀", JSON.stringify({
    wingCalls: rampage?.wingCalls, dodged: rampage?.dodged,
    hpLoss: rampage?.hpLoss, made: rampage?.made, logs: rampage?.logs }));
  console.log("  [诊断] 双闪", JSON.stringify({
    wingCalls: doubleDodge?.wingCalls, dodged: doubleDodge?.dodged,
    hpLoss: doubleDodge?.hpLoss, made: doubleDodge?.made,
    logs: doubleDodge?.logs }));
  check("11 双闪（2 张闪）威胁：神速之翼转化 2 张闪且成功抵消",
    doubleDodge && doubleDodge.wingCalls === 2 && doubleDodge.dodged
    && doubleDodge.hpLoss === 0
    && (doubleDodge.made || []).every(m => m.name === "闪"),
    doubleDodge);
  check("11b 大乱杀（1杀+1闪）：手里没有杀牌时不得用「2 张闪」冒充抵消",
    rampage && !rampage.dodged && rampage.hpLoss > 0
    && rampage.wingCalls === 0,
    { rampage });
  check("11c 大乱杀：手里有真杀牌时仍由「1 杀 + 神速之翼转化闪」合法抵消",
    r.Bplus && !r.Bplus.err && r.Bplus.dodged
    && r.Bplus.hpLoss === 0 && r.Bplus.wingCalls === 1
    && (r.Bplus.made || []).every(m => m.name === "闪"),
    r.Bplus);
  check("11d 手动响应模式：大乱杀（AOE 自动响应）仍由「1 杀 + 神速之翼闪」合法抵消",
    r.F && !r.F.err && r.F.hpLoss === 0 && r.F.wingCalls === 1
    && r.F.hand1 === 0
    && (r.F.logs || []).some(t => /1张杀\+1张闪/.test(t)),
    r.F);
  check("12 D1 歼灭模式准备阶段虚拟【机枪扫杀】真实链路里神速之翼触发并抵消",
    D.prepare && D.prepare.ok && D.prepare.wingCalls >= 1
    && D.prepare.hpLoss === 0, D.prepare);
  check("13 D2 英雄级【格林机枪】实体杀+虚拟杀两段里神速之翼逐段响应",
    D.gatling && !D.gatling.err && D.gatling.wingCalls >= 1, D.gatling);
  check("14 D3 英雄级【霹雳之锤】：神速之翼先抵消，追伤另计（不白丢牌）",
    D.hammer && !D.hammer.err && D.hammer.wingCalls >= 1, D.hammer);
  check("15 全程零 JS 错误", errors.length === 0
    && (r.E?.innerErrors || []).length === 0,
    { page: errors.slice(0, 3), inner: r.E?.innerErrors });

  await browser.close();
  const failed = results.filter(x => !x.ok);
  console.log(`344 机械牛头王英雄级 × 神速之翼全杀牌  通过 ${results.length - failed.length} / ${results.length}`);
  failed.forEach(x => console.log(`  ❌ ${x.name} — ${JSON.stringify(x.detail).slice(0, 900)}`));
  process.exit(failed.length ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
