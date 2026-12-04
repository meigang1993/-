// 373 目标线全量覆盖实机：技能 / 卡牌 / 饰品 / 自动发动技能。
// 真实 publish bundle + Chromium + 真实 BattleSetup.create / BattleTargetLine。
//
// 334 期只覆盖了「技能卡（useCard）+ 虚拟牌（directDamage）」两条挂点；
// 337~349 新增的准备/结束阶段、标记判定、状态触发类「自动发动」技能没有技能卡
// 对象，伤害载荷只是 type:"skill" 的纯结算对象，两处挂点都够不到。本轮补
// BattleTargetLine.mark 并在 23 处独立发动接线，这里逐项验证。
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
    && !!window.BattleTargetLine && !!window.CharacterSkillAccess
    && !!window.RelicSystem && !!window.GameDataCards && !!window.CardUtils
    && !!window.TenriGhoulCore && !!window.TenriPakikiCombat
    && !!window.TenriJaminCombat && !!window.TenriEvaSkillEffects
    && !!window.NoaSideEffectSkills && !!window.AbeMikeSkills
    && !!window.MachineFactorySkills && !!window.OrcDroneSkills
    && !!window.RuinsEliteSkills && !!window.CadicisHeavyFire
    && !!window.HitwellSkills && !!window.EnemySkills
    && !!window.RuinsGruntSkills && !!window.TenriJaminCore
    && !!window.TenriPakikiCore && !!window.MieryulaSkills
    && !!window.BattleEffectPlay,
    null, { timeout: 30000 });

  const out = await page.evaluate(async () => {
    const W = window, R = {}, inner = [];
    const state = W.state;
    const SUITS = ["♠", "♥", "♣", "♦"];
    state.chars = (W.GameData.characters || []).map(c => ({ ...c }));
    state.party = ["ophelia"];
    state.deck = Array.from({ length: 240 }, (_, i) => ({
      name: "牌" + i, suit: SUITS[i % 4], type: "tactic", text: "" }));
    state.explore = null; state.view = "hall"; state.log = []; state.battleLog = [];
    state.resources = { relics: [] }; state.equipment = {};
    state.testEquipment = {}; state.testRelics = []; state.testCards = [];
    state.testBattleStarting = false; state.hallModal = null;
    state.settings = Object.assign({}, state.settings || {}, { manualResponse: false });
    delete state.battle;
    W.GameAssets = Object.assign({}, W.GameAssets, { preloadBattle: () => Promise.resolve([]) });
    W.BattleEffects = Object.assign({}, W.BattleEffects, {
      whenIdle: () => Promise.resolve(true),
      play: async (s, commit) => { try { return commit?.(); } catch (e) { inner.push(String(e)); return false; } },
      recover: () => {},
    });
    W.BattleLines = Object.assign({}, W.BattleLines, { intro: () => 0 });
    W.BattleFX = Object.assign({}, W.BattleFX, { playBattleStart: () => {} });
    W.GameBGM = Object.assign({}, W.GameBGM,
      { unlock: () => {}, update: () => {}, playCurrent: () => {} });
    const group = W.DungeonEnemyGroups.fromIds(
      { missionId: "tenri_institute", difficultyId: "normal" }, "boss",
      ["tenri_merged_ghouls"], state);
    await W.BattleSetup().create(state, "tenri_institute", null,
      { enemies: group, test: true, allyIds: ["ophelia"], isCurrent: () => true });
    const b = state.battle, u = b.enemies[0], t = b.allies[0];
    const extraFoe = () => {
      const x = { uid: "e2", side: "enemy", hp: 800, maxHp: 800,
        name: "测试敌2", stats: { attack: 30, magic: 30, speed: 40 },
        hand: [], statuses: [], block: 0, visualHp: 800, noResponse: true };
      b.enemies.push(x); return x;
    };
    const extraAlly = (gender = "male") => {
      const x = { uid: "a2", side: "ally", hp: 800, maxHp: 800,
        name: "测试友2", gender, stats: { attack: 30, magic: 30, speed: 40 },
        hand: [], statuses: [], block: 0, visualHp: 800, noResponse: true };
      b.allies.push(x); return x;
    };
    const reset = (setup) => {
      b.enemies = [u]; b.allies = [t];
      b.animQueue = []; b.played = []; b.locked = false; b.turn = 3; b.phase = 4;
      b.activeUid = u.uid; b.pendingTargetUid = null;
      [u, t].forEach((x, i) => {
        x.uid = i === 0 ? "e0" : "a0";
        x.side = i === 0 ? "enemy" : "ally";
        x.name = i === 0 ? "测试敌" : "测试友";
        x.hp = x.maxHp = 3000; x.intent = 9; x.block = 0; x.hand = [];
        x.stats = Object.assign({}, x.stats || {}, { attack: 44, magic: 40, speed: 50 });
        x.visualHp = x.hp; x.statuses = []; x.battleRelics = [];
        x.noResponse = true; x.__stopped = false; x.ref = "test-unit";
        x.gender = "female"; x.skills = [];
        x.pileStats = { discard: [], consumed: [], deck: [] };
        x.discard = x.pileStats.discard; x.consumed = x.pileStats.consumed;
        x.evaSlashThisTurn = 0; x.jaminRay = null; x.anchorGun = null;
        x.droneCountdown = null; x.pakikiDream = null; x.pakikiSensitive = 0;
        x.hoshinoSuitSet = []; x.hoshinoMissionCards = 0;
      });
      t.ref = "diag-target";
      W.GameRandom.sample = arr => (Array.isArray(arr) && arr.length ? arr[0] : null);
      W.BattleStatusCardTriggers = W.BattleStatusCardTriggers || {};
      W.BattleStatusCardTriggers.drawJudge = null;
      if (W.MieryulaTimeStop) W.MieryulaTimeStop.isSkillDisabled = x => !!x?.__stopped;
      if (setup) setup();
    };
    const lines = () => (b.animQueue || []).filter(e => e.type === "targetLine")
      .map(e => ({ uid: e.uid, targetUid: e.targetUid,
        targetUids: e.targetUids || null, cardName: e.cardName,
        enemyLine: e.enemyLine }));
    const LINE_EVENTS = () => (b.animQueue || []).filter(e =>
      ["targetLine", "virtualPlay", "enemyPlay", "response"].includes(e.type))
      .map(e => e.type + ":" + (e.card?.name || e.cardName || ""));

    // ================= A 全量枚举：技能 / 卡牌 / 饰品判据 =================
    const T = W.BattleTargetLine;

    // A1 玩家主动技能卡：按 battle-combat-targeting.js 口径构造
    const defs = W.CharacterSkillAccess.definitions || [];
    R.skills = defs.map(d => {
      reset();
      const card = { name: d.name, type: "tactic", _skill: true,
        _relicSkill: false, skillName: d.name, noIntentCost: true };
      const ok = T.record(state, u, t, card);
      return { name: d.name, target: d.target, ok, line: lines().length };
    });
    // A2 AI 技能卡：按 battle-ai-skill-moves.js 口径构造（含饰品主动技能）
    R.aiSkills = defs.map(d => {
      reset();
      const card = { name: d.name, type: "tactic", _skill: true,
        _relicSkill: true, skillName: d.name, noIntentCost: true };
      const ok = T.record(state, u, t, card);
      return { name: d.name, ok };
    });

    // A3 全卡牌：实体牌由飞牌链画线，群体牌 groupTargetUids 返回存活敌方
    const G = W.GameDataCards || {};
    const allCards = [].concat(G.baseDeck || [], G.eliteCards || []);
    const byType = {};
    allCards.forEach(c => { byType[c.type] = (byType[c.type] || 0) + 1; });
    const groupNames = allCards.filter(c => c.sweep || c.allTargets
      || c.targetless || c.aoeLineShown || c.demonInvasion || c.hybridAttack)
      .map(c => c.name);
    reset();
    const groupUids = W.BattleEffectPlay.groupTargetUids(u,
      { sweep: true, name: "机枪扫杀", type: "slash" }, null, b, b.enemies);
    R.cards = {
      total: allCards.length, byType,
      groupNames: [...new Set(groupNames)].slice(0, 14),
      allyTarget: [...new Set(allCards.filter(c => c.allyTarget).map(c => c.name))],
      groupUids,
      runtimeSkill: W.CardArt.isSkill({ name: "测试技能", type: "tactic",
        _skill: true, skillName: "测试技能" }),
      runtimeEntity: W.CardArt.isSkill({ name: "杀（普攻）", type: "slash" }),
    };

    // A4 全饰品：active 走技能卡 _relicSkill，其余依附主牌 / 虚拟牌链
    const relics = W.RelicSystem.all(state) || [];
    const active = relics.filter(r => r.skillType === "active");
    R.relics = {
      total: relics.length, active: active.map(r => r.name),
      activeAllLine: active.every(r => {
        reset();
        return T.record(state, u, t, { name: r.name, type: "tactic",
          _skill: true, _relicSkill: true, skillName: r.name });
      }),
    };

    // A5 mark 判据矩阵
    {
      reset();
      const one = T.mark(state, u, t, "测试单体");
      const oneLine = lines()[0];
      reset();
      const f2 = extraFoe();
      const many = T.mark(state, u, [t, f2], "测试群体");
      const manyLine = lines()[0];
      reset();
      const self = T.mark(state, u, u, "测试自我");
      reset();
      t.hp = 0;
      const dead = T.mark(state, u, t, "测试阵亡");
      reset();
      const first = T.mark(state, u, t, "测试去重");
      const second = T.mark(state, u, t, "测试去重");
      const dedup = lines().length;
      reset();
      const enemyLine = T.mark(state, t, u, "测试敌方线");
      R.mark = { one, oneLine, many, manyLine, self, dead,
        first, second, dedup, enemyLine,
        enemyLineFlag: lines()[0]?.enemyLine };
    }

    // ================= B 自动发动技能真实触发 =================
    const auto = [];
    const A = (name, fn) => {
      reset(fn.setup);
      let err = null;
      try { fn.fire(); } catch (e) { err = String(e.message || e); inner.push(name + " " + err); }
      auto.push({ name, err, lines: lines(), events: LINE_EVENTS() });
    };
    const dmg = (s, target, amount, source, actor, card) =>
      W.BattleSystem.damage(s, target, amount, source, actor, card);
    const ddmg = (s, target, amount, source, actor, delay, card) =>
      (W.BattleSystem.damage?.directDamage || W.BattleSystem.damage)(
        s, target, amount, source, actor, delay, card);

    // 1 尸鬼飞袭：准备阶段自动指定最低血敌方（强制 2 倍）
    A("尸鬼飞袭", {
      setup: () => { u.ai = "tenri_merged_ghouls"; u.id = "tenri_merged_ghouls";
        u.ghoulBodies = 5; W.GameRandom.sample = arr => arr[arr.length - 1]; },
      fire: () => W.TenriGhoulCore.beginTurn(state, u),
    });
    // 2 快乐梦境·红判：帕琦琦 → 被标记者
    A("快乐梦境·红判", {
      setup: () => {
        u.ai = "tenri_pakiki"; u.id = "tenri_pakiki";
        t.pakikiDream = { sourceUid: u.uid, sourceName: u.name };
        W.BattleStatusCardTriggers.drawJudge = () => ({ card: { suit: "♥", name: "红判" } });
      },
      fire: () => W.TenriPakikiCombat.prepare(state, t, { directDamage: ddmg }),
    });
    // 3 快乐梦境·黑判：被标记者 → 帕琦琦（反向）
    A("快乐梦境·黑判", {
      setup: () => {
        u.ai = "tenri_pakiki"; u.id = "tenri_pakiki";
        t.pakikiDream = { sourceUid: u.uid, sourceName: u.name };
        W.BattleStatusCardTriggers.drawJudge = () => ({ card: { suit: "♠", name: "黑判" } });
      },
      fire: () => W.TenriPakikiCombat.prepare(state, t, { directDamage: ddmg }),
    });
    // 4 卫星射线标记雷伤
    A("卫星射线·雷伤", {
      setup: () => {
        u.ai = "tenri_jamin"; u.id = "tenri_jamin";
        t.jaminRay = { sourceUid: u.uid, sourceName: u.name,
          sourceSide: "enemy", attack: 44 };
      },
      fire: () => W.TenriJaminCombat.prepare(state, t, { directDamage: ddmg }),
    });
    // 5 火龙火箭筒齐射（2 张存储杀 → 全体敌方）
    A("火龙火箭筒·齐射", {
      setup: () => {
        u.ai = "tenri_jamin"; u.id = "tenri_jamin"; extraAlly();
        W.BattleCharacterCardStorage = Object.assign({}, W.BattleCharacterCardStorage,
          { take: () => [{ card: { name: "杀（普攻）", type: "slash" }, source: "火龙火箭筒" },
            { card: { name: "杀（普攻）", type: "slash" }, source: "火龙火箭筒" }] });
      },
      fire: () => W.TenriJaminCombat.prepare(state, u, { directDamage: ddmg }),
    });
    // 6 魔王千影杀（全体敌方）
    A("魔王千影杀", {
      setup: () => { u.ai = "tenri_eva"; u.id = "tenri_eva";
        u.evaSlashThisTurn = 2; extraAlly(); },
      fire: () => W.TenriEvaSkillEffects.endTurn(state, u, { damage: dmg }),
    });
    // 7 淫气改造（我方其他男性）
    A("淫气改造", {
      setup: () => { u.ai = "noa"; u.id = "noa"; u.ref = "noa";
        u.skills = [{ name: "淫气改造", type: "passive" }];
        u.side = "ally"; b.allies = [u, t]; b.enemies = [];
        t.gender = "male"; t.ref = "diag-target";
        const m = extraAlly("male"); m.ref = "diag-male"; },
      fire: () => W.NoaSideEffectSkills.endTurn(state, u, { damage: dmg }),
    });
    // 8 星光拔刀斩（准备阶段对全体我方）
    A("星光拔刀斩", {
      setup: () => { u.ai = "abe_mike"; u.id = "abe_mike";
        u.hand = [{ name: "展示牌", type: "tactic", suit: "♠" }];
        W.GameRandom.sample = arr => arr[0]; },
      fire: () => W.AbeMikeSkills.prepare(state, u, dmg),
    });
    // 9 自爆倒计时（全体我方）
    A("自爆倒计时", {
      setup: () => { u.ai = "suicide_drone"; u.id = "suicide_drone";
        u.droneCountdown = 0; extraAlly(); },
      fire: () => W.OrcDungeonSkills.endTurn(state, u, dmg),
    });
    // 10 恐怖巨锤（全体我方拼花）
    A("恐怖巨锤", {
      setup: () => { u.ai = "mechanical_bull_king"; u.annihilationMode = true;
        u.hammerUsed = false; u.hp = 1000; extraAlly(); },
      fire: () => W.EnemySkills.useHammer(state, u, dmg),
    });
    // 11 潜影背刺（最低血我方）
    A("潜影背刺", {
      fire: () => W.RuinsEliteSkills.useBackstab(state, u, t, dmg),
    });
    // 12 重火力支援（全体敌方）
    A("重火力支援", {
      setup: () => { extraFoe(); },
      fire: () => W.CadicisHeavyFire.heavyFire(state, t,
        { name: "杀（普攻）", type: "slash", hybridAttack: true },
        { damage: dmg }),
    });
    // 13 心血之咒（对伤害来源）
    A("心血之咒", {
      setup: () => { t.ref = "hitwell"; t.id = "hitwell";
        t.skills = [{ name: "心血之咒", type: "passive" }];
        t.stats.attack = 44; u.hand = []; },
      fire: () => W.HitwellSkills.resolveHeartbloodCurse(state, u.uid, t.uid,
        { directDamage: ddmg, damage: dmg }),
    });
    // 14 巨蛋演出（集齐四花色 → 全体敌方）
    A("巨蛋演出", {
      setup: () => { t.side = "ally"; u.side = "enemy";
        t.ref = "hoshino_yi"; t.hoshinoSuitSet = ["♠", "♥", "♣"];
        t.hoshinoMissionCards = 20; t.hoshinoMissionResult = "success";
        extraFoe(); },
      fire: () => W.HoshinoYiSkills.afterCardPlayed(state, t, u,
        { name: "牌", type: "tactic", suit: "♦" },
        { damage: dmg, draw: () => [] }),
    });
    // 15 穿透锚枪（指定标记目标）
    A("穿透锚枪", {
      setup: () => { u.ai = "shark_pirate_crew"; u.id = "shark_pirate_crew";
        u.anchorGun = { uid: t.uid, amount: 30 }; },
      fire: () => W.UnderwaterTrainSkills?.prepare?.(state, u, dmg),
    });
    // 16 爱之鞭挞（拼花成功）
    A("爱之鞭挞", {
      setup: () => { u.ai = "succubus"; u.id = "succubus";
        u.hand = [{ name: "红牌", type: "tactic", suit: "♥" }];
        b.enemyPrepareUnitUid = u.uid; b.enemyPrepareStep = 0;
        b.enemyPrepareHandled = false;
        W.BattlePileStats.clash = () => ({ actorCard: { suit: "♥" },
          targetCard: { suit: "♥" }, success: true }); },
      fire: () => W.EnemySkills.prepare(state, u, dmg),
    });
    // 17 坦克炮弹·发射：准备阶段独立发动，全体我方；载荷 type:"skill" 走 damage 主链
    A("坦克炮弹·发射", {
      setup: () => { u.ai = "ruins_tank"; u.id = "ruins_tank";
        u.ruinsTankShellReady = true; extraAlly(); },
      fire: () => W.RuinsGruntSkills.tankPrepare(state, u, dmg),
    });
    // 18 离子导弹·发射：技能卡 target=self（record 拒绝自我目标），内部全体雷伤；
    //     missileCard() 不带 skillLike 字段，directDamage 挂点判据挡掉
    A("离子导弹·发射", {
      setup: () => { u.ai = "tenri_jamin"; u.id = "tenri_jamin";
        u.jaminCharge = 4; extraAlly(); },
      fire: () => W.TenriJaminCore.useSkillCard(state, u, u,
        { name: "离子导弹", jaminMissile: true },
        { damage: { directDamage: ddmg } }),
    });
    // 19 贪食之梦：转移「食能」标记，纯标记效果无伤害载荷；玩家面板与 AI 共用 transferFood
    A("贪食之梦", {
      setup: () => { u.ref = "tenri_pakiki"; u.id = "tenri_pakiki";
        u.ai = "tenri_pakiki"; u.pakikiFood = true;
        t.hand = [{ name: "手牌1", type: "tactic" }]; extraAlly(); },
      fire: () => W.TenriPakikiCore.transferFood(state, u, null),
    });
    // 20 神奇怀表：技能卡 target=self（record 拒绝自我目标），内部对全体敌方施加时停
    A("神奇怀表", {
      setup: () => { t.ref = "mieryula"; t.id = "mieryula";
        t.usedMieryulaTimeStop = false; extraFoe();
        W.GameBGM.suspend = () => {}; W.GameBGM.resume = () => {}; },
      fire: () => W.MieryulaSkills.handleSpecialCard(state, t, t,
        { name: "神奇怀表", mieryulaTimeStop: true }, {}, {}),
    });
    R.auto = auto;
    R.innerErrors = inner;
    return R;
  });

  const T = [];
  const ck = (name, ok, detail) => T.push({ name, ok: !!ok, detail });
  const skills = out.skills || [], aiSkills = out.aiSkills || [], auto = out.auto || [];

  ck("01 29 个玩家主动指定目标技能卡（CharacterSkillAccess 全量）record 全部命中并产生 targetLine",
    skills.length === 30 && skills.every(x => x.ok && x.line === 1),
    skills.filter(x => !x.ok || x.line !== 1).slice(0, 4));
  ck("02 29 个 AI / 饰品主动技能卡（_skill + _relicSkill + skillName 口径）record 全部命中",
    aiSkills.length === 30 && aiSkills.every(x => x.ok),
    aiSkills.filter(x => !x.ok).slice(0, 4));
  ck("03 全卡牌清单 282 张：技能牌运行时判据不飞牌、实体牌飞牌，群体牌 groupTargetUids 返回存活敌方",
    (out.cards?.total || 0) > 250
    && out.cards?.runtimeSkill === true && out.cards?.runtimeEntity === false
    && (out.cards?.groupUids || []).length > 0
    && (out.cards?.allyTarget || []).length > 0,
    out.cards);
  ck("04 全饰品 48 件：9 件主动饰品技能卡走 _relicSkill 口径全部命中目标线",
    (out.relics?.total || 0) >= 46 && (out.relics?.active || []).length >= 8
    && out.relics?.activeAllLine === true,
    out.relics);
  ck("05 mark 判据：单体 1 条 / 群体多条 / 自我与阵亡不画 / 同发动去重 / 敌方线标 enemyLine",
    out.mark?.one === true && out.mark?.oneLine?.targetUid === "a0"
    && out.mark?.many === true && (out.mark?.manyLine?.targetUids || []).length === 2
    && out.mark?.self === false && out.mark?.dead === false
    && out.mark?.first === true && out.mark?.second === false
    && out.mark?.dedup === 1 && out.mark?.oneLine?.enemyLine === true
    && out.mark?.enemyLineFlag === false,
    out.mark);
  ck("06 20 个自动发动技能真实触发全部零抛错",
    auto.length === 20 && auto.every(x => x.err === null),
    auto.filter(x => x.err).map(x => ({ n: x.name, e: x.err })));
  ck("07 20 个自动发动技能全部补上目标线（含 373 复查补的 4 处）",
    auto.length === 20 && auto.every(x => x.lines.length === 1),
    auto.filter(x => x.lines.length !== 1).map(x => ({ n: x.name,
      lines: x.lines.length, events: x.events })));
  ck("07b 20 个自动发动场景零重复画线（mark 与 334 两处挂点不叠加）",
    auto.length === 20 && auto.every(x => x.lines.length === 1),
    auto.filter(x => x.lines.length > 1).map(x => ({ n: x.name, lines: x.lines })));
  ck("08 群体自动技能一次画多条（齐射 / 千影杀 / 自爆 / 巨锤 / 重火力 / 淫气改造）",
    ["火龙火箭筒·齐射", "魔王千影杀", "自爆倒计时", "恐怖巨锤",
      "重火力支援", "淫气改造", "坦克炮弹·发射", "离子导弹·发射",
      "神奇怀表"].every(n => {
        const x = auto.find(a => a.name === n);
        return x && (x.lines[0]?.targetUids?.length >= 2 || x.lines.length >= 2);
      }),
    ["火龙火箭筒·齐射", "魔王千影杀", "自爆倒计时", "恐怖巨锤",
      "重火力支援", "淫气改造", "坦克炮弹·发射", "离子导弹·发射",
      "神奇怀表"].map(n => ({ n,
        uids: auto.find(a => a.name === n)?.lines[0]?.targetUids })));
  ck("09 全程零 JS 错误（pageerror + 内层异常）",
    (out.innerErrors?.length || 0) === 0 && errors.length === 0,
    { inner: out.innerErrors?.slice(0, 4), page: errors.slice(0, 3) });

  const failed = T.filter(x => !x.ok);
  console.log(`373 目标线全量覆盖（技能 / 卡牌 / 饰品 / 自动发动）实机  通过 ${T.length - failed.length} / ${T.length}`);
  failed.forEach(x => console.log(`  ❌ ${x.name} — ${JSON.stringify(x.detail).slice(0, 900)}`));
  console.log(`  技能卡 ${skills.length} 个 / AI 技能卡 ${aiSkills.length} 个 / 卡牌 ${out.cards?.total} 张 / 饰品 ${out.relics?.total} 件`);
  console.log("  自动技能目标线：");
  auto.forEach(x => console.log(`    ${x.lines.length ? "✅" : "❌"} ${x.name}: ${JSON.stringify(x.lines.slice(0, 1))}`));
  await browser.close();
  process.exit(failed.length ? 1 : 0);
})().catch(e => { console.error("LIVE_FAIL", e); process.exit(1); });
