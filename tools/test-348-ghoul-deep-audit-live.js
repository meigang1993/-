// 348【被合体的食尸鬼少女们】技能/饰品深度实机复查：跨重洗复用、玩家佩戴、
// 英雄级缩放、AI 决策、失败路径。真实 publish bundle + Chromium，非静态断言。
process.env.PLAYWRIGHT_BROWSERS_PATH = process.env.PLAYWRIGHT_BROWSERS_PATH
  || "/data/workspace/repo/.playwright-browsers";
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
    && !!window.TenriGhoulSkills && !!window.TenriGhoulAI
    && !!window.BattleDamageAttributes && !!window.RelicSystem
    && !!window.DungeonEnemyGroups, null, { timeout: 30000 });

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
      try {
        resolved.push({ source, actor: actor?.uid || "",
          types: result.slice(), cardPleasure: !!card?.pleasure,
          cardDamageTypes: Array.isArray(card?.damageTypes) ? card.damageTypes.slice() : null });
      } catch (e) {}
      return result;
    };
    const clear = () => { logs = []; resolved = []; };

    const run = { missionId: "tenri_institute", difficultyId: "normal" };
    const group = W.DungeonEnemyGroups.fromIds(run, "boss",
      ["tenri_ghoul", "tenri_merged_ghouls", "tenri_ghoul"], state);
    let createErr = null;
    try {
      await W.BattleSetup().create(state, "tenri_institute", null,
        { enemies: group, test: true, allyIds: ["ophelia"],
          isCurrent: () => true });
    } catch (e) { createErr = String(e.message || e); }
    R.createErr = createErr;
    const b = state.battle;
    const boss = (b?.enemies || []).find(e => e.ai === "tenri_merged_ghouls");
    const mates = (b?.enemies || []).filter(e => e !== boss);
    const ally = b?.allies?.[0];
    if (!boss || !ally) { R.aborted = true; return R; }
    const reset = () => {
      [boss, ...mates, ally].forEach(u => {
        u.hp = u.maxHp = 500; u.block = 0; u.hand = [];
        u.intent = 9; u.stats = { ...(u.stats || {}), attack: 44, magic: 40 };
        u.visualHp = u.hp;
      });
      boss.ghoulBodies = 5;
      W.TenriGhoulCore.badge(boss);
    };
    reset();

    // ---------- A) 群尸齐攻：同一张实体单体杀重洗回手后第二次使用 ----------
    const swarmOne = (card, tag) => {
      clear();
      boss.hp = boss.maxHp = 500; boss.intent = 9;
      ally.hp = ally.maxHp = 500; ally.hand = [];
      mates.forEach(m => { m.hp = m.maxHp = 500; m.hand = []; });
      let err = null;
      try { W.BattleSystem.useCard(state, boss, ally, card); }
      catch (e) { err = String(e.message || e); }
      return { tag, err,
        virtualLogs: logs.filter(t => /群尸齐攻触发.*视为使用一张虚拟/.test(t)).length,
        hpLoss: 500 - ally.hp, flag: card._ghoulSwarmDone === true,
        virtualFlag: card._ghoulSwarmVirtual === true };
    };
    const slash1 = W.CardUtils.fromEntity("毒杀", { suit: "♠", virtual: false });
    const first = swarmOne(slash1, "首次");
    // 模拟 BattlePileStats.reshuffle：discard→deck→hand 复用同一 card 对象
    boss.hand.push(slash1);
    const second = swarmOne(slash1, "重洗复用第二次");
    // 显式走一次真实出牌收尾的清标记（battle-card-resume-hooks 口径）
    const beforeClear = { flag: slash1._ghoulSwarmDone === true };
    W.BattleCardCleanup?.clearPlayFlags?.(slash1);
    const afterClear = { flag: slash1._ghoulSwarmDone === true,
      pleasure: slash1.pleasure === true,
      damageTypes: Array.isArray(slash1.damageTypes) ? slash1.damageTypes.slice() : null };
    const third = swarmOne(slash1, "手动 clearPlayFlags 后第三次");
    R.swarmReuse = { first, second, third, beforeClear, afterClear };

    // ---------- B) 尸女鬼淫手：玩家佩戴 → 快乐属性 + 用杀免淫气 ----------
    reset();
    ally.battleRelics = ["尸女鬼淫手"];
    clear();
    const pSlash = W.CardUtils.fromEntity("杀", { suit: "♠", virtual: false });
    const intentBefore = ally.intent;
    let pErr = null;
    try { W.BattleSystem.useCard(state, ally, mates[0], pSlash); }
    catch (e) { pErr = String(e.message || e); }
    const playerRelic = {
      equipped: !!W.RelicSystem.hasEquipped(state, ally, "尸女鬼淫手"),
      err: pErr, intentBefore, intentAfter: ally.intent,
      resolved: resolved.slice(),
      cardPleasure: pSlash.pleasure === true,
      cardDamageTypes: Array.isArray(pSlash.damageTypes) ? pSlash.damageTypes.slice() : null,
      logs: logs.slice(0, 6),
    };
    // B2) 卸下饰品后，同一张牌重洗回手再打：不应残留快乐属性
    ally.battleRelics = [];
    clear();
    ally.intent = 9; ally.hand.push(pSlash);
    mates[0].hp = mates[0].maxHp = 500; mates[0].hand = [];
    try { W.BattleSystem.useCard(state, ally, mates[0], pSlash); }
    catch (e) { inner.push("B2 " + String(e.message || e)); }
    const afterUnequip = {
      cardPleasure: pSlash.pleasure === true,
      cardDamageTypes: Array.isArray(pSlash.damageTypes) ? pSlash.damageTypes.slice() : null,
      resolved: resolved.slice(),
    };
    // B3) 另一名未佩戴角色拿这张重洗牌打：不应被污染成快乐属性
    clear();
    const outsider = mates[1] || mates[0];
    outsider.battleRelics = []; outsider.intent = 9; outsider.hand.push(pSlash);
    boss.hp = boss.maxHp = 500; boss.hand = [];
    try { W.BattleSystem.useCard(state, outsider, boss, pSlash); }
    catch (e) { inner.push("B3 " + String(e.message || e)); }
    const outsiderPlay = { actor: outsider.name, resolved: resolved.slice(),
      cardPleasure: pSlash.pleasure === true };
    R.playerRelic = { playerRelic, afterUnequip, outsiderPlay };
    ally.battleRelics = [];

    // ---------- C) 六体女尸：英雄级缩放 + 第 6 次真死 ----------
    let hell;
    try {
      const hrun = { missionId: "tenri_institute", difficultyId: "hell" };
      const hgroup = W.DungeonEnemyGroups.fromIds(hrun, "boss",
        ["tenri_ghoul", "tenri_merged_ghouls", "tenri_ghoul"], state);
      const s2 = Object.assign({}, state, { explore: null, view: "hall" });
      await W.BattleSetup().create(s2, "tenri_institute", null,
        { enemies: hgroup, test: true, allyIds: ["ophelia"], isCurrent: () => true });
      const hb = s2.battle;
      const hboss = (hb?.enemies || []).find(e => e.ai === "tenri_merged_ghouls");
      hell = { maxHp: hboss?.maxHp, hp: hboss?.hp,
        attack: hboss?.stats?.attack, bodies: hboss?.ghoulBodies,
        badge: (hboss?.statuses || []).some(x => /^女体\d*$/.test(x)) };
      if (hboss) {
        const deaths = [];
        const max = W.BattleHpValue?.maxHp?.(hboss) ?? hboss.maxHp;
        for (let i = 0; i < 6; i++) {
          hboss.hp = 0;
          const prevented = !!W.SakuraRisaSkills?.preventDeath?.(s2, hboss);
          deaths.push({ prevented, hp: hboss.hp, left: hboss.ghoulBodies,
            badge: (hboss.statuses || []).filter(x => /^女体\d*$/.test(x)).join(",") });
        }
        hell.deaths = deaths; hell.expectedMax = max;
      }
    } catch (e) { hell = { err: String(e.message || e) }; }
    R.hell = hell;

    // ---------- D) 尸鬼飞袭：英雄级攻击基数 / 时停禁用 ----------
    reset();
    boss.stats.attack = 132; boss.tempAttack = 0;
    const raidRolls = [];
    for (let i = 0; i < 24; i++) {
      clear();
      ally.hp = 100; ally.maxHp = 500; ally.hand = [];
      W.TenriGhoulCore.beginTurn(state, boss);
      const m = logs.find(t => /尸鬼飞袭对.*造成(\d+)点伤害|无事发生（0倍）/.test(t));
      raidRolls.push(m || "");
    }
    const amounts = raidRolls.map(t => Number(t.match(/造成(\d+)点伤害/)?.[1] || 0));
    R.raidHell = { unique: [...new Set(amounts)].sort((a, b) => a - b),
      has132: amounts.includes(132), has264: amounts.includes(264) };
    // 时停：stub 掉 isSkillDisabled
    const origStopped = W.MieryulaTimeStop?.isSkillDisabled;
    if (W.MieryulaTimeStop) W.MieryulaTimeStop.isSkillDisabled = () => true;
    clear();
    const stoppedRaid = !!W.TenriGhoulCore.beginTurn(state, boss);
    const stoppedDeath = (() => {
      boss.hp = 0; const left = boss.ghoulBodies;
      const prevented = !!W.SakuraRisaSkills?.preventDeath?.(state, boss);
      return { prevented, hp: boss.hp, left, before: left };
    })();
    if (W.MieryulaTimeStop && origStopped) W.MieryulaTimeStop.isSkillDisabled = origStopped;
    R.timeStop = { stoppedRaid, stoppedDeath };
    boss.stats.attack = 44;

    // ---------- E) 尸女乳房：失败路径 / 限一次 / AI 空转 ----------
    reset();
    clear();
    ally.hp = 200; ally.maxHp = 500; ally.hand = []; ally.intent = 9;
    const breast0 = W.TenriGhoulCards.useBreast(state, ally);
    const breastNoHand = { returned: breast0, turnMark: ally.ghoulBreastTurn,
      hp: ally.hp, logs: logs.slice(0, 4) };
    // AI：BOSS 装备乳房 + 受损 + 手里只有技能牌（不可弃）→ 是否返回乳房决策
    clear();
    boss.battleRelics = ["尸女乳房"];
    boss.hp = 200; boss.maxHp = 500;
    boss.hand = [{ name: "技能牌", type: "tactic", _skill: true }];
    const canPlay = () => true;
    const aiDecision = W.TenriGhoulAI.aiMove(state, boss, b.enemies, b.allies,
      boss.hand, canPlay, { slashTarget: () => ally, slashScore: () => 1 });
    let aiUseResult = null;
    if (aiDecision && aiDecision.card?.ghoulBreast) {
      const before = { hand: boss.hand.length, hp: boss.hp,
        turnMark: boss.ghoulBreastTurn };
      W.TenriGhoulCards.useBreast(state, boss);
      aiUseResult = { before, after: { hand: boss.hand.length, hp: boss.hp,
        turnMark: boss.ghoulBreastTurn }, logs: logs.slice(0, 4) };
    }
    boss.battleRelics = [];
    // 正常：有可弃牌 + 限一次
    ally.battleRelics = [];
    ally.hand = [{ name: "废料", type: "tactic", suit: "♠" }];
    ally.hp = 200; ally.maxHp = 500;
    const turn = state.battle.turn;
    W.TenriGhoulCards.useBreast(state, ally);
    const hp1 = ally.hp, hand1 = ally.hand.length;
    ally.hand = [{ name: "废料2", type: "tactic", suit: "♠" }];
    W.TenriGhoulCards.useBreast(state, ally);
    R.breast = { breastNoHand, aiDecision: aiDecision && { card: aiDecision.card?.name,
      ghoulBreast: !!aiDecision.card?.ghoulBreast }, aiUseResult,
      normal: { turn, hp1, hand1, hp2: ally.hp, hand2: ally.hand.length } };

    // ---------- F) 两件饰品同时佩戴 + 群尸齐攻虚拟杀属性 ----------
    reset();
    boss.battleRelics = ["尸女鬼淫手", "尸女乳房"];
    clear();
    const comboSlash = W.CardUtils.fromEntity("杀", { suit: "♥", virtual: false });
    try { W.BattleSystem.useCard(state, boss, ally, comboSlash); }
    catch (e) { inner.push("F " + String(e.message || e)); }
    R.combo = {
      virtualLogs: logs.filter(t => /群尸齐攻触发.*视为使用一张虚拟/.test(t)).length,
      resolved: resolved.slice(),
      bossIntent: boss.intent,
      comboPleasure: comboSlash.pleasure === true,
    };
    boss.battleRelics = [];

    R.pageErrors = inner.length;
    return R;
  });
  await browser.close();

  const T = [];
  const ck = (name, ok, detail) => T.push({ name, ok: !!ok, detail });
  const S = out.swarmReuse || {}, P = out.playerRelic || {},
        H = out.hell || {}, RH = out.raidHell || {}, TS = out.timeStop || {},
        BR = out.breast || {}, CB = out.combo || {};

  ck("01 真实三人组 BOSS 战创建成功", !out.createErr && !out.aborted, out.createErr);
  ck("02 群尸齐攻首次：两名队友各一张同名虚拟杀",
    S.first?.virtualLogs === 2 && S.first.hpLoss > 0, S.first);
  ck("03 群尸齐攻重洗复用：同一张杀第二次使用仍触发（无跨回合标记残留）",
    S.second?.virtualLogs === 2 && S.second.hpLoss > 0, S.second);
  ck("04 出牌收尾 clearPlayFlags 清掉 _ghoulSwarmDone / pleasure / damageTypes",
    S.afterClear?.flag === false && S.afterClear?.pleasure === false
    && (S.afterClear?.damageTypes || []).length === 0, S.afterClear);

  const pr = P.playerRelic || {};
  ck("05 玩家佩戴【尸女鬼淫手】：实体杀伤害视为快乐属性（不含物理）",
    pr.equipped === true && pr.resolved?.some(x =>
      x.types?.includes("pleasure") && !x.types?.includes("physical")), pr);
  ck("06 玩家佩戴【尸女鬼淫手】：使用【杀】不消耗淫气",
    pr.intentAfter === pr.intentBefore, pr);
  ck("07 卸下饰品后同一张牌重洗再打：不再残留快乐属性",
    P.afterUnequip?.cardPleasure === false
    && (P.afterUnequip?.resolved || []).every(x => !x.types?.includes("pleasure")),
    P.afterUnequip);
  ck("08 未佩戴角色拿到重洗牌：不被污染成快乐属性",
    P.outsiderPlay?.cardPleasure === false
    && (P.outsiderPlay?.resolved || []).every(x => !x.types?.includes("pleasure")),
    P.outsiderPlay);

  ck("09 六体女尸英雄级：5 枚标记 + 缩放后 maxHp 回满 + 第 6 次真死",
    H.bodies === 5 && H.badge === true
    && (H.deaths || []).slice(0, 5).every(d => d.prevented && d.hp === H.expectedMax)
    && H.deaths?.[5]?.prevented === false && H.deaths?.[5]?.hp === 0, H);
  ck("10 尸鬼飞袭英雄级：伤害按缩放后攻击力 132 / 264",
    RH.has132 === true && RH.has264 === true, RH);
  ck("11 时停：尸鬼飞袭与六体女尸均被禁用",
    TS.stoppedRaid === false && TS.stoppedDeath?.prevented === false, TS);

  ck("12 尸女乳房无可弃手牌：不回血、不消耗本阶段机会、日志说明失败",
    BR.breastNoHand?.hp === 200 && BR.breastNoHand?.turnMark === undefined
    && /没有可弃置的手牌/.test((BR.breastNoHand?.logs || []).join("")), BR.breastNoHand);
  ck("13 AI 不会在「只有不可弃技能牌」时空转乳房决策",
    !(BR.aiDecision?.ghoulBreast === true
      && BR.aiUseResult?.before?.hand === BR.aiUseResult?.after?.hand
      && BR.aiUseResult?.before?.hp === BR.aiUseResult?.after?.hp), BR.aiDecision);
  ck("14 尸女乳房正常：弃 1 手牌回攻+魔血、同阶段二次被拦",
    BR.normal?.hp1 === 200 + 84 && BR.normal?.hand1 === 0
    && BR.normal?.hp2 === BR.normal?.hp1 && BR.normal?.hand2 === 1, BR.normal);
  ck("15 两饰品组合：群尸齐攻仍触发、无 JS 错误",
    CB.virtualLogs === 2 && out.pageErrors === 0 && errors.length === 0,
    { combo: CB, inner: out.pageErrors, errors: errors.slice(0, 2) });

  const failed = T.filter(x => !x.ok);
  console.log(`348 被合体少女 技能/饰品 深度实机  通过 ${T.length - failed.length} / ${T.length}`);
  failed.forEach(x => console.log(`  ❌ ${x.name} — ${JSON.stringify(x.detail).slice(0, 420)}`));
  process.exit(failed.length ? 1 : 0);
})().catch(e => { console.error("LIVE_FAIL", e); process.exit(1); });
