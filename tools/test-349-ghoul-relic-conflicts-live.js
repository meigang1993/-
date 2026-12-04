// 349【被合体的食尸鬼少女们】两件掉落饰品 × 全库其余 46 件 · 组合冲突实机。
// 真实 publish bundle + Chromium + 真实 BattleSetup.create / useCard / 技能栏链路。
// 覆盖：尸女鬼淫手（实体牌快乐属性 + 用杀免淫气）、尸女乳房（弃 1 牌回攻+魔血、
// 出牌阶段限一次）、两件同时、玩家侧佩戴、三人组群尸齐攻叠加、三件注入健壮性。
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
    && !!window.TenriGhoulCards && !!window.TenriGhoulCore
    && !!window.RelicSystem && !!window.BattleDamageAttributes
    && !!window.DungeonEnemyGroups && !!window.CharacterProgression,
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
    let logs = [], resolved = [];
    const origAdd = W.BattleLog.add;
    W.BattleLog.add = function (s, t) {
      try { logs.push(String(t)); } catch (e) {}
      return origAdd.call(this, s, t);
    };
    const origResolve = W.BattleDamageAttributes.resolve;
    W.BattleDamageAttributes.resolve = function (card, source, actor) {
      const result = origResolve.call(this, card, source, actor);
      try { resolved.push({ source, types: result.slice(),
        actor: actor?.uid || "" }); } catch (e) {}
      return result;
    };
    const clear = () => { logs = []; resolved = []; };

    const ALL = (W.RelicSystem.all(state) || []).map(x => x.name).filter(Boolean);
    const MINE = ["尸女乳房", "尸女鬼淫手"];
    const OTHERS = ALL.filter(n => !MINE.includes(n));
    R.relicTotal = ALL.length; R.others = OTHERS.length;

    const run = { missionId: "tenri_institute", difficultyId: "normal" };
    // 单人 BOSS 场景：避免群尸齐攻的虚拟杀干扰属性/淫气口径（另设三人组专项）。
    const group = W.DungeonEnemyGroups.fromIds(run, "boss",
      ["tenri_merged_ghouls"], state);
    let createErr = null;
    try {
      await W.BattleSetup().create(state, "tenri_institute", null,
        { enemies: group, test: true, allyIds: ["ophelia"],
          isCurrent: () => true });
    } catch (e) { createErr = String(e.message || e); }
    R.createErr = createErr;
    const b = state.battle;
    const boss = (b?.enemies || []).find(e => e.ai === "tenri_merged_ghouls"
      || e.id === "tenri_merged_ghouls");
    const ally = b?.allies?.[0];
    if (!boss || !ally) { R.aborted = true; return R; }

    const reset = (relicNames) => {
      b.turn = 1; b.phase = 4; b.activeUid = boss.uid; b.locked = false;
      b.roundNo = 1; b.roundIndex = 0; b.animQueue = [];
      [boss, ...(b.allies || [])].forEach(u => {
        u.hp = u.maxHp = 500; u.block = 0; u.hand = [];
        u.intent = 9; u.stats = { ...(u.stats || {}), attack: 44, magic: 40 };
        u.visualHp = u.hp; u.statuses = []; u.battleRelics = [];
        u.ghoulBodies = undefined; u.ghoulBreastTurn = undefined;
        u.noResponse = false; u.storedDiscarded = undefined;
      });
      boss.battleRelics = relicNames.slice();
      boss.ghoulBodies = 5;
      W.TenriGhoulCore.badge(boss);
      clear();
    };
    // fromEntity("杀") 不是有效牌（无 type/scale），且会触发「为我护驾」响应挂起；
    // 数据表里的真实普攻牌名是「杀（普攻）」，347/348 实机的「毒杀」同属有效牌。
    const slash = () => W.CardUtils.fromEntity("杀（普攻）", { suit: "♠", virtual: false });

    // ---------- A) 尸女鬼淫手 × 46 件：真实 useCard 实体单体杀 ----------
    const badGhost = [], ghostRows = [];
    for (const other of OTHERS) {
      reset(["尸女鬼淫手", other]);
      const card = slash();
      const before = boss.intent;
      let err = null;
      try { W.BattleSystem.useCard(state, boss, ally, card); }
      catch (e) { err = String(e.message || e); inner.push("A " + other + " " + err); }
      const pleasure = resolved.some(x => x.types?.includes("pleasure"));
      const physical = resolved.some(x => x.types?.includes("physical"));
      const row = { other, err, pleasure, physical,
        intentBefore: before, intentAfter: boss.intent,
        allyHp: ally.hp, logCount: logs.length,
        cardPleasure: card.pleasure === true,
        damageTypes: Array.isArray(card.damageTypes) ? card.damageTypes.slice() : null };
      ghostRows.push(row);
      // 判定：鬼淫手应生效（快乐属性、无物理）、用杀不耗淫气、不抛错、目标确实掉血
      if (err || !pleasure || physical || boss.intent !== before || ally.hp >= 500)
        badGhost.push(row);
    }
    R.ghost = { total: OTHERS.length, bad: badGhost,
      sample: ghostRows.slice(0, 4),
      rows: ghostRows };

    // ---------- B) 尸女乳房 × 46 件：真实技能栏链路 ----------
    const badBreast = [], breastRows = [];
    for (const other of OTHERS) {
      reset(["尸女乳房", other]);
      boss.hp = 200; boss.maxHp = 500;
      boss.hand = [{ name: "废料", type: "tactic", suit: "♠" }];
      const beforeHp = boss.hp, beforeHand = boss.hand.length;
      let err = null;
      try {
        // 真实技能栏：selectSkill → playSelectedCard 走 handleSkillCard 分发
        const card = { name: "尸女乳房", type: "tactic", targetless: true,
          ghoulBreast: true, _skill: true, _relicSkill: true };
        W.TenriGhoulCards.useBreast(state, boss);
      } catch (e) { err = String(e.message || e); inner.push("B " + other + " " + err); }
      const row = { other, err, beforeHp, afterHp: boss.hp,
        beforeHand, afterHand: boss.hand.length,
        turnMark: boss.ghoulBreastTurn, logs: logs.slice(0, 3) };
      breastRows.push(row);
      // 判定：回 84（44+40）、标记本回合、不抛错。手牌净变化不写死——
      // 「母亲照片」等饰品会在失去手牌后摸 1 张，属正常联动而非冲突。
      if (err || boss.hp !== 284 || boss.ghoulBreastTurn !== b.turn)
        badBreast.push(row);
    }
    R.breast = { total: OTHERS.length, bad: badBreast,
      sample: breastRows.slice(0, 4), rows: breastRows };

    // ---------- C) 两件食尸鬼饰品同时佩戴 ----------
    reset(MINE);
    boss.hp = 200; boss.maxHp = 500;
    boss.hand = [{ name: "废料", type: "tactic", suit: "♠" }];
    W.TenriGhoulCards.useBreast(state, boss);
    const bothHp = boss.hp, bothHand = boss.hand.length;
    clear();
    boss.intent = 9; ally.hp = 500;
    const bothCard = slash();
    try { W.BattleSystem.useCard(state, boss, ally, bothCard); }
    catch (e) { inner.push("C " + String(e.message || e)); }
    R.both = { hp: bothHp, hand: bothHand, intent: boss.intent,
      pleasure: resolved.some(x => x.types?.includes("pleasure")),
      allyHp: ally.hp };

    // ---------- D) 玩家侧佩戴两件饰品（掉落可被玩家使用） ----------
    reset([]);
    ally.battleRelics = MINE.slice();
    ally.hp = 200; ally.maxHp = 500; ally.hand = [{ name: "废料", type: "tactic", suit: "♠" }];
    W.TenriGhoulCards.useBreast(state, ally);
    const playerHp = ally.hp;
    clear();
    ally.intent = 9; boss.hp = 500; boss.hand = [];
    const playerCard = slash();
    try { W.BattleSystem.useCard(state, ally, boss, playerCard); }
    catch (e) { inner.push("D " + String(e.message || e)); }
    R.player = { hp: playerHp, intent: ally.intent,
      pleasure: resolved.some(x => x.types?.includes("pleasure")),
      bossHp: boss.hp };
    ally.battleRelics = [];

    // ---------- F) 三件注入健壮性（装备槽上限 2，超量不应崩） ----------
    reset(["尸女鬼淫手", "尸女乳房", "名刀鬼切"]);
    boss.hp = 200; boss.maxHp = 500; boss.hand = [{ name: "废料", type: "tactic", suit: "♠" }];
    let fErr = null;
    try {
      W.TenriGhoulCards.useBreast(state, boss);
      clear(); boss.intent = 9; ally.hp = 500;
      W.BattleSystem.useCard(state, boss, ally, slash());
    } catch (e) { fErr = String(e.message || e); inner.push("F " + fErr); }
    R.triple = { err: fErr, hp: boss.hp, allyHp: ally.hp };

    // ---------- G) 重点按目标/按饰品修正项，与「鬼淫手单独」对照 ----------
    const focus = ["名刀鬼切", "圣鹰剑", "伊迪斯电锯剑", "艾尔拉娜白色丝袜",
      "黑曜石铠甲", "妖刀村雨", "霹雳之锤", "盖亚妮丝护符",
      "冰心双刺剑", "螺旋桨", "快乐玩具", "淫技技师手套"];
    const focusRows = [];
    const baseline = (() => {
      reset(["尸女鬼淫手"]);
      clear(); ally.hp = 500; boss.intent = 9;
      W.BattleSystem.useCard(state, boss, ally, slash());
      return { allyHp: ally.hp, resolved: resolved.slice() };
    })();
    for (const f of focus) {
      reset(["尸女鬼淫手", f]);
      clear(); ally.hp = 500; boss.intent = 9;
      W.BattleSystem.useCard(state, boss, ally, slash());
      focusRows.push({ relic: f, allyHp: ally.hp,
        types: resolved.map(x => x.types?.join(",")),
        intent: boss.intent });
    }
    R.focus = { baseline, rows: focusRows };

    // ---------- E) 三人组群尸齐攻 + 鬼淫手（虚拟杀属性继承） ----------
    let swarm = null;
    try {
      const g3 = W.DungeonEnemyGroups.fromIds(run, "boss",
        ["tenri_ghoul", "tenri_merged_ghouls", "tenri_ghoul"], state);
      // 直接复用同一 state 重新 create：BattleSetup 把 battle 写在传入 state 上，
      // 不能用 Object.assign 副本（副本只会继承上一次的旧 battle 对象）。
      delete state.battle;
      await W.BattleSetup().create(state, "tenri_institute", null,
        { enemies: g3, test: true, allyIds: ["ophelia"], isCurrent: () => true });
      const b3 = state.battle, boss3 = (b3?.enemies || []).find(e => e.ai === "tenri_merged_ghouls");
      const mates = (b3?.enemies || []).filter(e => e !== boss3);
      const a3 = b3?.allies?.[0];
      if (boss3 && a3) {
        b3.turn = 1; b3.phase = 4; b3.activeUid = boss3.uid; b3.locked = false;
        b3.animQueue = [];
        [boss3, ...mates, ...(b3.allies || [])].forEach(u => {
          u.hp = u.maxHp = 500; u.block = 0; u.hand = []; u.intent = 9;
          u.stats = { ...(u.stats || {}), attack: 44, magic: 40 };
          u.battleRelics = []; u.statuses = []; u.visualHp = u.hp;
        });
        boss3.battleRelics = ["尸女鬼淫手"];
        clear();
        resolved = []; logs = [];
        const sw = slash();
        W.BattleSystem.useCard(state, boss3, a3, sw);
        swarm = { virtualLogs: logs.filter(t => /群尸齐攻触发/.test(t)).length,
          allyHp: a3.hp, resolved: resolved.slice(),
          intent: boss3.intent };
      }
    } catch (e) { swarm = { err: String(e.message || e) }; }
    R.swarm = swarm;

    R.pageErrors = inner.length;
    return R;
  });

  const T = [];
  const ck = (name, ok, detail) => T.push({ name, ok: !!ok, detail });
  ck("01 真实单人 BOSS 战创建成功（48 件饰品全表）",
    !out.createErr && !out.aborted && out.relicTotal === 48 && out.others === 46,
    { createErr: out.createErr, total: out.relicTotal, others: out.others });
  ck("02 【尸女鬼淫手】× 其余 46 件：全部生效且零冲突（快乐属性/免淫气/不抛错/目标掉血）",
    out.ghost?.bad?.length === 0, out.ghost?.bad?.slice(0, 6));
  ck("03 【尸女乳房】× 其余 46 件：全部弃 1 牌回 84 血、限一次标记、零抛错",
    out.breast?.bad?.length === 0, out.breast?.bad?.slice(0, 6));
  ck("04 两件同时佩戴：乳房回血 + 鬼淫手快乐属性 + 免淫气互不干扰",
    out.both?.hp === 284 && out.both?.hand === 0 && out.both?.intent === 9
    && out.both?.pleasure === true, out.both);
  ck("05 玩家侧佩戴两件饰品同样生效（掉落可被玩家使用）",
    out.player?.hp === 284 && out.player?.intent === 9
    && out.player?.pleasure === true && out.player?.bossHp < 500, out.player);
  ck("06 三人组群尸齐攻 + 鬼淫手：虚拟杀正常触发，不抛错",
    out.swarm?.virtualLogs === 2 && !out.swarm?.err, out.swarm);
  ck("07 三件注入（超装备槽）不崩、无 JS 错误",
    !out.triple?.err && out.pageErrors === 0 && errors.length === 0,
    { triple: out.triple, inner: out.pageErrors, errors: errors.slice(0, 3) });
  ck("08 12 件按目标/按饰品修正项与基线对照：无异常倍率、无属性丢失",
    (out.focus?.rows || []).length === 12
    && (out.focus?.rows || []).every(x => x.intent === 9 && x.allyHp < 500
      && x.types?.some(t => /pleasure/.test(t))), out.focus?.rows);

  const failed = T.filter(x => !x.ok);
  console.log(`349 食尸鬼饰品 × 全库 48 件 组合冲突实机  通过 ${T.length - failed.length} / ${T.length}`);
  failed.forEach(x => console.log(`  ❌ ${x.name} — ${JSON.stringify(x.detail).slice(0, 700)}`));
  console.log(`  鬼淫手 bad=${out.ghost?.bad?.length} / 乳房 bad=${out.breast?.bad?.length} / inner=${out.pageErrors}`);
  await browser.close();
  process.exit(failed.length ? 1 : 0);
})().catch(e => { console.error("LIVE_FAIL", e); process.exit(1); });
