// 314/315/316 帕琦琦三技能 / 两饰品浏览器实机矩阵（publish bundle 真实装配）。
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
  await page.waitForFunction(() => !!window.TenriPakikiSkills && !!window.BattleStatusCardTriggers
    && !!window.RelicSystem && !!window.CardUtils && !!window.GameDataTenriInstituteEnemies,
    null, { timeout: 30000 });
  const r = await page.evaluate(() => {
    const W = window, S = W.TenriPakikiSkills, R = {}, logs = [];
    W.BattleLog = { add: (s, t) => logs.push(t) };
    W.BattleLines = { skill: (s, u, n) => logs.push(`[台词]${n}`) };
    const mk = (uid, side, extra = {}) => Object.assign({ uid, side, name: uid, ref: uid,
      hp: 300, maxHp: 300, block: 0, intent: 2, gender: "female",
      stats: { attack: 40, magic: 52, speed: 30, maxHp: 300, bloodlust: 2, handLimit: 5,
        drawPerTurn: 2, initialDraw: 1 },
      hand: [], deck: [], discard: [], consumed: [], statuses: [], skills: [], battleRelics: [] }, extra);
    const st = (allies, enemies, extra = {}) => ({ log: [], battle: Object.assign({
      allies, enemies, turn: 1, phase: 4, activeUid: allies[0]?.uid, locked: false,
      animQueue: [], played: [], combo: 0 }, extra) });
    const pakiki = (uid = "p", extra = {}) => mk(uid, "enemy",
      Object.assign({ ref: "tenri_pakiki", id: "tenri_pakiki", ai: "tenri_pakiki",
        name: "帕琦琦", hp: 600, maxHp: 600,
        stats: { attack: 42, magic: 52, speed: 56, maxHp: 600, bloodlust: 2,
          handLimit: 3, drawPerTurn: 3, initialDraw: 2 } }, extra));
    const fourSuits = tag => ["♠", "♥", "♣", "♦"].map((x, i) =>
      ({ name: tag + i, suit: x, type: "tactic" }));
    // 01 数据表
    const tpl = W.GameDataTenriInstituteEnemies.find(e => e.id === "tenri_pakiki");
    R.data = { hp: tpl?.hp, magic: tpl?.magic, skills: (tpl?.skills || []).map(s => s.name),
      relics: Object.keys(W.GameDataFutureRelics || {}).filter(n =>
        ["淫技技师手套", "快乐玩具"].includes(n)) };
    // 02 快乐梦境
    {
      const p = pakiki(), a1 = mk("a1", "ally"), a2 = mk("a2", "ally");
      const s = st([a1, a2], [p], { activeUid: "p" }); W.state = s;
      p.hand = fourSuits("牌"); logs.length = 0;
      S.useSkillCard(s, p, p, { name: "快乐梦境", _skill: true, pakikiHappyDream: true });
      R.dream = { hand: p.hand.length, discard: p.discard.length,
        foes: [a1, a2].map(u => !!u.pakikiDream && u.statuses.includes("梦")),
        log: logs.some(t => /弃置4张不同花色/.test(t)) };
      // 03 同回合第二次有提示、跨回合可再发动
      logs.length = 0;
      S.useSkillCard(s, p, p, { name: "快乐梦境", _skill: true, pakikiHappyDream: true });
      const repeatLog = logs.some(t => /本出牌阶段已发动过/.test(t));
      a1.pakikiDream = null; p.hand = fourSuits("牌B"); s.battle.turn += 1;
      S.useSkillCard(s, p, p, { name: "快乐梦境", _skill: true, pakikiHappyDream: true });
      R.dreamOnce = { repeatLog, next: !!a1.pakikiDream, hand: p.hand.length };
    }
    // 04 红判 / 05 黑判 / 06 施加者阵亡
    {
      const p = pakiki();
      const red = mk("red", "ally", { deck: [{ name: "红判", suit: "♥" }],
        pakikiDream: { sourceUid: "p", sourceSide: "enemy", sourceName: "帕琦琦" }, statuses: ["梦"] });
      const black = mk("black", "ally", { deck: [{ name: "黑判", suit: "♠" }],
        pakikiDream: { sourceUid: "p", sourceSide: "enemy", sourceName: "帕琦琦" }, statuses: ["梦"] });
      const s = st([red, black], [p]); W.state = s;
      const hits = [];
      const dmg = { directDamage: (ss, t, amt) => hits.push({ t: t.uid, amt }) };
      S.prepare(s, red, dmg); S.prepare(s, black, dmg);
      R.judge = { hits, redSkip: !!red.skipPlayPhase, redReason: red.skipPlayReason,
        redDream: !!red.pakikiDream, blackDream: !!black.pakikiDream,
        blackStatus: black.statuses.includes("梦") };
      const dead = pakiki("dead", { hp: 0 });
      const orphan = mk("orphan", "ally", { deck: [{ name: "红判", suit: "♥" }],
        pakikiDream: { sourceUid: "dead", sourceName: "帕琦琦" }, statuses: ["梦"] });
      const s2 = st([orphan], [dead]); W.state = s2; logs.length = 0;
      let thrown = false;
      try { S.prepare(s2, orphan, { directDamage: () => { thrown = true; } }); } catch (e) { thrown = true; }
      R.orphan = { dream: !!orphan.pakikiDream, status: orphan.statuses.includes("梦"),
        thrown, log: logs.some(t => /离场而清除/.test(t)) };
    }
    // 07/08 「梦」无效化
    {
      const p = pakiki();
      const a = mk("a", "ally", { pakikiDream: { sourceUid: "p" }, statuses: ["梦"] });
      const s = st([a], [p]); W.state = s;
      R.intercept = {
        single: S.interceptCard(s, a, p, { name: "杀", type: "slash" }),
        sweepSelf: S.interceptCard(s, a, a, { name: "机枪扫杀", type: "slash", sweep: true, targetless: true }),
        sweepPakiki: S.interceptCard(s, a, p, { name: "机枪扫杀", type: "slash", sweep: true, targetless: true }),
        virtual: S.interceptCard(s, a, p, { name: "杀", type: "slash", virtual: true }),
        noTarget: S.interceptCard(s, a, null, { name: "魔王军入侵", type: "tactic", targetless: true, demonInvasion: true }),
        selfTactic: S.interceptCard(s, a, a, { name: "蓄力", type: "tactic", targetless: true, charge: 1 }),
      };
    }
    // 09/10/11/12 贪食之梦
    {
      const p = pakiki("p", { pakikiFood: true, statuses: ["食能"] });
      const e1 = mk("e1", "ally", { hand: [{ name: "1" }, { name: "2" }, { name: "3" }] });
      const e2 = mk("e2", "ally", { hand: [{ name: "4" }] });
      const s = st([e1, e2], [p]); W.state = s;
      S.battleStart(s);
      R.foodStart = { p: !!p.pakikiFood, status: p.statuses.includes("食能") };
      logs.length = 0;
      S.transferFood(s, p, "不存在的uid");
      R.foodIllegal = { e1: !!e1.pakikiFood, e2: !!e2.pakikiFood,
        p: !!p.pakikiFood, log: logs.some(t => /失败：目标不是存活/.test(t)) };
      s.battle.pakikiGluttonyPicker = { unitUid: "p", targets: [{ uid: "e1" }, { uid: "e2" }] };
      logs.length = 0;
      S.resolvePakikiGluttony(s, "不存在的uid");
      R.foodPanelIllegal = { e1: !!e1.pakikiFood, e2: !!e2.pakikiFood,
        log: logs.some(t => /失败：目标不是存活/.test(t)) };
      // 合法转移 → 该角色结束阶段被收集 → 标记回归
      s.battle.pakikiGluttonyPicker = { unitUid: "p", targets: [{ uid: "e1" }, { uid: "e2" }] };
      S.resolvePakikiGluttony(s, "e1");
      const moved = !!e1.pakikiFood;
      const card = e1.hand[0];
      S.collectFood(s, e1);
      R.foodCycle = { moved, gained: p.hand.includes(card), e1Hand: e1.hand.length,
        back: !!p.pakikiFood && !e1.pakikiFood, e1Status: e1.statuses.includes("食能") };
    }
    // 13/14 梦穴突袭
    {
      const p = pakiki();
      const a = mk("a", "ally", { hand: [{ name: "愈魔瓶", type: "consume", suit: "♥" }] });
      const s = st([a], [p]); W.state = s;
      const used = [];
      const res = S.interceptConsume(s, a, a, a.hand[0], {
        useVirtualKill: (ss, u, t, c) => { used.push({ name: c.name, pleasure: !!c.pleasureKill }); a.hp -= 10; },
      });
      R.raid = { res, used, consumed: a.consumed.length, hand: a.hand.length };
      const tactic = mk("t", "ally", { hand: [{ name: "蓄力", type: "tactic" }] });
      const s2 = st([tactic], [p]); W.state = s2;
      R.raidTactic = S.interceptConsume(s2, tactic, tactic, tactic.hand[0], { useVirtualKill: () => {} });
    }
    // 15 淫技技师手套
    {
      const g = mk("g", "enemy", { hand: [
        { name: "红杀", suit: "♥", type: "slash" }, { name: "黑杀", suit: "♠", type: "slash" }] });
      const foe = mk("foe", "ally");
      const s = st([foe], [g]); W.state = s;
      const uses = [];
      S.useSkillCard(s, g, foe, { name: "淫技技师手套", type: "tactic", pakikiGlove: true, _skill: true },
        { useCard: (ss, u, t, c) => uses.push({ name: c.name, free: !!c.noIntentCost,
          converted: !!c._entityConversion }) });
      const used = uses.length;
      logs.length = 0;
      S.useSkillCard(s, g, foe, { name: "淫技技师手套", type: "tactic", pakikiGlove: true, _skill: true },
        { useCard: () => {} });
      R.glove = { uses, repeatLog: logs.some(t => /本出牌阶段已发动过/.test(t)), used };
    }
    // 16 快乐玩具
    {
      const g = mk("g", "enemy");
      const glove = { name: "淫技技师手套", type: "tactic", pakikiGlove: true, _skill: true };
      const tactic = { name: "零头小利", type: "tactic", smallProfit: true };
      g.hand.push(glove, tactic);
      const s = st([], [g]); W.state = s;
      const orig = W.RelicSystem.hasEquipped;
      W.RelicSystem.hasEquipped = (ss, u, n) => n === "快乐玩具";
      S.beforeCardPlayed(s, g, glove); S.beforeCardPlayed(s, g, tactic);
      const mid = { gloveSafe: !!glove.pakikiGlove, converted: tactic.name === "淫杀",
        original: !!tactic._pakikiOriginal };
      S.revertCard(s, g, g, tactic);
      R.toy = { ...mid, reverted: tactic.name === "零头小利" && tactic.type === "tactic"
        && !!tactic.smallProfit && !tactic._pakikiOriginal };
      W.RelicSystem.hasEquipped = orig;
    }
    // 17/18 淫杀 + 敏感
    {
      const p = pakiki(), a = mk("a", "ally");
      const s = st([a], [p]); W.state = s;
      const hits = [];
      // 335：实体【淫杀】走统一伤害链，夹具补 damage stub（返回 hpLoss 驱动敏感门控）。
      const api = {
        damage: (ss, t, amt) => { hits.push(amt); return { hpLoss: amt }; },
        directDamage: (ss, t, amt) => { hits.push(amt); return { hpLoss: amt }; },
      };
      const card = { name: "淫杀", type: "slash", pleasureKill: true, suit: "♥" };
      S.useSkillCard(s, p, a, card, api);
      S.useSkillCard(s, p, a, card, api);
      const marked = a.pakikiSensitive;
      S.prepare(s, a, { directDamage: () => {} });
      const left1 = a.pakikiSensitive;
      S.prepare(s, a, { directDamage: () => {} });
      R.pleasure = { hits, marked, left1, left2: a.pakikiSensitive || 0,
        status: a.statuses.includes("敏感") };
    }
    // 19 零头小利回归
    {
      const a = mk("a", "ally", { deck: fourSuits("d").slice(0, 3) });
      const s = st([a], []); W.state = s;
      S.useSkillCard(s, a, a, { name: "零头小利", type: "tactic", smallProfit: true });
      const picker = s.battle.pakikiProfitPicker;
      const ok = S.resolvePakikiProfit(s, 0);
      R.profit = { shown: picker?.cards?.length, ok, hand: a.hand.length, discard: a.discard.length };
    }
    // 19/20/21/22 315 复查：食能标记阵亡生命周期（真实 BattleCombatDefeat）
    {
      const defeat = W.BattleCombatDefeat({ deps: {},
        allUnits: b => b.allies.concat(b.enemies),
        pendingFatalAnim: () => false, clearSelection: () => {} });
      // 20 持有者阵亡
      const p = pakiki("p", { pakikiFood: false });
      const a1 = mk("a1", "ally", { pakikiFood: true, statuses: ["食能"],
        hand: [{ name: "1" }, { name: "2" }] });
      const a2 = mk("a2", "ally");
      const s = st([a1, a2], [p]); W.state = s; logs.length = 0;
      a1.hp = 0;
      defeat.discardDeadHands(s, s.battle);
      R.foodDead = { deadFood: !!a1.pakikiFood, deadStatus: a1.statuses.includes("食能"),
        pakikiFood: !!p.pakikiFood, pakikiStatus: p.statuses.includes("食能"),
        log: logs.some(t => /转移回帕琦琦/.test(t)) };
      // 21 标记回归后还能再发动
      logs.length = 0;
      S.endTurn(s, p);
      R.foodDeadAfter = { a2Food: !!a2.pakikiFood,
        log: logs.some(t => /发动贪食之梦/.test(t)) };
      // 22 施术者阵亡
      const p2 = pakiki("p2", { hp: 0 });
      const b1 = mk("b1", "ally", { pakikiFood: true, statuses: ["食能"] });
      const s2 = st([b1], [p2]); W.state = s2; logs.length = 0;
      defeat.discardDeadHands(s2, s2.battle);
      R.ownerDead = { b1Food: !!b1.pakikiFood, b1Status: b1.statuses.includes("食能"),
        log: logs.some(t => /贪食之梦失效/.test(t)) };
      // 23 326 跳过效果取消后，旧残留字段不再被回合开始保留（真实 BattleTurnStart 跑两回合）
      const origPrepare = W.BattlePrepareSequence;
      W.BattlePrepareSequence = () => ({ resolve: (state, unit) => {
        if (state.battle.turn === 1) {
          unit.skipPlayPhase = true; unit.skipPlayReason = "快乐梦境";
          unit.pakikiDreamSkipTurn = state.battle.turn;
        }
        return true;
      } });
      W.BattlePreparePrompts = () => ({
        skipExtract: () => {}, resolveReckless: () => {}, triggerReckless: () => false,
        resolveJudgement: () => {}, queueRecklessPrompt: () => {}, autoReckless: () => {},
      });
      W.BattleStatusCards = { judgement: () => {} };
      W.CatherineSkills = { syncMagic: () => {} };
      W.NoaSideEffectSkills = { beginPlayPhase: () => true };
      W.NoaCharmSkills = { enterPlayPhase: () => true };
      W.SakuraRisaSkills = {}; W.RuinsEnemySkills = {}; W.MieryulaTimeStop = {};
      W.UICommon = { skillsOf: () => [] };
      const unit = mk("u", "ally");
      const b = { turn: 1, roundNo: 1, activeUid: "u", phase: 1, allies: [unit], enemies: [],
        roundOrder: ["u"], roundIndex: 0, locked: false, awaitingExtractUid: null,
        awaitingMimicUid: null, awaitingSpeedAssaultUid: null, animQueue: [] };
      const flowState = { battle: b }; W.state = flowState;
      const flow = W.BattleTurnStart({
        active: bb => bb.allies[0], allUnits: bb => bb.allies.concat(bb.enemies),
        combat: { checkDefeat: () => {}, checkEnd: () => {} }, draw: () => {},
        intentMax: () => 2, nextAnim: () => 0, nextRoundUnit: () => unit,
        tempAttack: () => 10, turnDrawCount: () => 2, record: () => {},
        waitEffects: async () => {}, getFinishTurn: () => () => true,
        advanceToInput: async () => {},
      });
      flow.continuePreparedTurn(flowState, unit);
      const turn1 = { skip: !!unit.skipPlayPhase, reason: unit.skipPlayReason || "" };
      b.turn += 1; delete b._startPhaseToken;
      flow.continuePreparedTurn(flowState, unit);
      const turn2 = { skip: !!unit.skipPlayPhase, reason: unit.skipPlayReason || "" };
      R.redSkipCrossTurn = { turn1, turn2, stampGone: unit.pakikiDreamSkipTurn === undefined };
      W.BattlePrepareSequence = origPrepare;
    }
    // 24 316：复活 → 再获食能 → 二次阵亡仍清算（真实 BattleCombatDefeat）
    {
      const defeat = W.BattleCombatDefeat({ deps: {},
        allUnits: b => b.allies.concat(b.enemies),
        pendingFatalAnim: () => false, clearSelection: () => {} });
      const p = pakiki("p", { pakikiFood: false });
      const mate = mk("mate", "ally", { hp: 200 });
      const g = mk("g", "ally", { ref: "tenri_ghoul", ai: "tenri_ghoul", name: "食尸鬼",
        pakikiFood: true, statuses: ["食能"], hand: [{ name: "1" }] });
      const s = st([g, mate], [p]); W.state = s;
      g.hp = 0; logs.length = 0;
      defeat.discardDeadHands(s, s.battle);
      const firstOk = !!p.pakikiFood && !g.pakikiFood;
      W.TenriInstituteCommon = W.TenriInstituteCommon || { isAi: () => true,
        stopped: () => false, lines: () => {}, log: (ss, t) => logs.push(t) };
      g.tenriRevivePending = true;
      W.TenriGhoulRevival?.beginTurn?.(s, g);
      const revived = { hp: g.hp, stored: !!g.storedDiscarded, guard: !!g.pakikiFoodDeadHandled };
      s.battle.pakikiGluttonyPicker = { unitUid: "p", targets: [{ uid: "g" }] };
      S.resolvePakikiGluttony(s, "g");
      const reGranted = !!g.pakikiFood;
      logs.length = 0; g.hp = 0; g.tenriRevivePending = false;
      defeat.discardDeadHands(s, s.battle);
      R.reviveSecond = { firstOk, revived, reGranted,
        pFood: !!p.pakikiFood, gFood: !!g.pakikiFood,
        gStatus: g.statuses.includes("食能"),
        log: logs.some(t => /转移回帕琦琦/.test(t)) };
      // 25 316：存档压缩 + JSON round-trip 保留全部标记字段
      const saveUnit = mk("sv", "ally", { pakikiFood: true,
        statuses: ["食能", "梦", "敏感"], pakikiSensitive: 2,
        pakikiDream: { sourceUid: "p", sourceName: "帕琦琦" },
        skipPlayPhase: true, skipPlayReason: "快乐梦境", pakikiDreamSkipTurn: 7,
        hand: [{ name: "h", type: "slash", suit: "♠" }] });
      const saveState = st([saveUnit], [p], { turn: 7 });
      let roundTrip = null, saveErr = null;
      try {
        const clone = JSON.parse(JSON.stringify(saveState));
        const compacted = W.GameStoreCompact.compactSaveData(
          W.GameStoreCompact.stripTemporaryCards(clone));
        const back = JSON.parse(JSON.stringify(compacted)).battle.allies[0];
        roundTrip = { food: !!back.pakikiFood, dream: !!back.pakikiDream,
          stamp: back.pakikiDreamSkipTurn, skip: !!back.skipPlayPhase,
          reason: back.skipPlayReason, sensitive: back.pakikiSensitive,
          statuses: back.statuses, hand: back.hand?.length };
      } catch (e) { saveErr = String(e); }
      R.saveRoundTrip = { roundTrip, saveErr };
    }
    R.errors = 0;
    return R;
  });
  await browser.close();
  const T = [], ck = (name, ok, detail) => T.push({ name, ok: !!ok, detail });
  ck("01 帕琦琦数据表 600/52、三技能、两饰品注册",
    r.data.hp === 600 && r.data.magic === 52
    && JSON.stringify(r.data.skills) === JSON.stringify(["快乐梦境", "贪食之梦", "梦穴突袭"])
    && r.data.relics.length === 2, r.data);
  ck("02 快乐梦境：弃 4 花色、全体敌方挂梦、战报正确",
    r.dream.hand === 0 && r.dream.discard === 4 && r.dream.foes.every(Boolean) && r.dream.log, r.dream);
  ck("03 限一次：同回合重复有提示，跨回合可再发动",
    r.dreamOnce.repeatLog && r.dreamOnce.next && r.dreamOnce.hand === 0, r.dreamOnce);
  ck("04 326 红判：魔力值快乐伤害、梦标记保留，不再跳过出牌阶段",
    r.judge.hits.some(h => h.t === "red" && h.amt === 52)
    && !r.judge.redSkip && !r.judge.redReason && r.judge.redDream, r.judge);
  ck("05 黑判：按目标攻击力反噬帕琦琦并清除梦标记",
    r.judge.hits.some(h => h.t === "p" && h.amt === 40)
    && !r.judge.blackDream && !r.judge.blackStatus, r.judge);
  ck("06 施加者阵亡：梦标记与 status 清除、不结算伤害",
    !r.orphan.dream && !r.orphan.status && !r.orphan.thrown && r.orphan.log, r.orphan);
  ck("07 「梦」无效化覆盖单体 / 群体 / 虚拟 / 无目标全体牌",
    r.intercept.single && r.intercept.sweepSelf && r.intercept.sweepPakiki
    && r.intercept.virtual && r.intercept.noTarget, r.intercept);
  ck("08 对自己用的非攻击战术牌不被误拦", !r.intercept.selfTactic, r.intercept);
  ck("09 战斗开始自动获得食能标记", r.foodStart.p && r.foodStart.status, r.foodStart);
  ck("10 core 层非法目标不 fallback 换人", !r.foodIllegal.e1 && !r.foodIllegal.e2
    && r.foodIllegal.p && r.foodIllegal.log, r.foodIllegal);
  ck("11 面板层非法目标按失败处理", !r.foodPanelIllegal.e1 && !r.foodPanelIllegal.e2
    && r.foodPanelIllegal.log, r.foodPanelIllegal);
  ck("12 食能完整闭环：合法转移 → 结束阶段收手牌 → 标记回归",
    r.foodCycle.moved && r.foodCycle.gained && r.foodCycle.e1Hand === 0
    && r.foodCycle.back && !r.foodCycle.e1Status, r.foodCycle);
  ck("13 梦穴突袭：实体消耗牌触发虚拟【淫杀】并无效化原牌",
    r.raid.res === true && r.raid.used.length === 1 && r.raid.used[0].name === "淫杀"
    && r.raid.used[0].pleasure && r.raid.consumed === 1 && r.raid.hand === 0, r.raid);
  ck("14 梦穴突袭不误触发战术牌", r.raidTactic === null || r.raidTactic === false, r.raidTactic);
  ck("15 淫技技师手套：红牌当淫杀、免淫气、限一次有提示",
    r.glove.used === 1 && r.glove.uses[0]?.name === "淫杀"
    && r.glove.uses[0]?.free && r.glove.uses[0]?.converted && r.glove.repeatLog, r.glove);
  ck("16 快乐玩具：不吞手套技能卡、转换牌离手还原",
    r.toy.gloveSafe && r.toy.converted && r.toy.original && r.toy.reverted, r.toy);
  ck("17 淫杀：魔力值快乐伤害 + 敏感后翻倍 + 2 回合计时",
    JSON.stringify(r.pleasure.hits) === JSON.stringify([52, 104])
    && r.pleasure.marked === 2 && r.pleasure.left1 === 1
    && r.pleasure.left2 === 0 && !r.pleasure.status, r.pleasure);
  ck("18 零头小利玩家 3 选 1 未退化",
    r.profit.shown === 3 && r.profit.ok && r.profit.hand === 1 && r.profit.discard === 2, r.profit);
  ck("19 315 食能持有者被打死：标记与徽章从尸体清除并立即转移回帕琦琦",
    !r.foodDead.deadFood && !r.foodDead.deadStatus
    && r.foodDead.pakikiFood && r.foodDead.pakikiStatus && r.foodDead.log, r.foodDead);
  ck("20 315 标记回归后贪食之梦可再次发动，不再本场永久失效",
    r.foodDeadAfter.a2Food && r.foodDeadAfter.log, r.foodDeadAfter);
  ck("21 315 施术者阵亡：全场食能清除，不留僵尸标记",
    !r.ownerDead.b1Food && !r.ownerDead.b1Status && r.ownerDead.log, r.ownerDead);
  ck("22 326 旧存档/外部残留的 skipPlayPhase 被回合开始无条件清掉，两回合都不跳过",
    !r.redSkipCrossTurn.turn1.skip && !r.redSkipCrossTurn.turn1.reason
    && !r.redSkipCrossTurn.turn2.skip && !r.redSkipCrossTurn.turn2.reason
    && r.redSkipCrossTurn.stampGone, r.redSkipCrossTurn);
  ck("23 316 复活→再获食能→二次阵亡仍清算回帕琦琦，尸体无残留、无持久守卫",
    r.reviveSecond.firstOk && r.reviveSecond.revived.hp > 0
    && !r.reviveSecond.revived.stored && !r.reviveSecond.revived.guard
    && r.reviveSecond.reGranted && r.reviveSecond.pFood
    && !r.reviveSecond.gFood && !r.reviveSecond.gStatus && r.reviveSecond.log,
    r.reviveSecond);
  ck("24 316 存档压缩 + JSON round-trip 兼容保留食能/梦/敏感/旧版红判回合戳字段",
    !!r.saveRoundTrip.roundTrip && !r.saveRoundTrip.saveErr
    && r.saveRoundTrip.roundTrip.food && r.saveRoundTrip.roundTrip.dream
    && r.saveRoundTrip.roundTrip.stamp === 7 && r.saveRoundTrip.roundTrip.skip
    && r.saveRoundTrip.roundTrip.reason === "快乐梦境"
    && r.saveRoundTrip.roundTrip.sensitive === 2
    && r.saveRoundTrip.roundTrip.statuses.length === 3
    && r.saveRoundTrip.roundTrip.hand === 1, r.saveRoundTrip);
  ck("25 全程零 JS 错误", errors.length === 0, errors.slice(0, 2).join(" | "));
  const failed = T.filter(x => !x.ok);
  console.log(`帕琦琦技能 / 饰品 · 314/315/316 实机矩阵  通过 ${T.length - failed.length} / ${T.length}`);
  failed.forEach(x => console.log(`  ❌ ${x.name}${x.detail !== undefined ? " — " + JSON.stringify(x.detail) : ""}`));
  process.exit(failed.length ? 1 : 0);
})().catch(e => { console.error("LIVE_FAIL", e); process.exit(1); });
