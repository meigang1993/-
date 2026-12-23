// 594 魔王城入口回锁 + 艾恩链严格复查 · 真实 publish 浏览器实机（file://，不改产品代码）
// 验收：入口 devLocked 与 8 守卫 / 剧情完成不锁普雷希 / 573 误锁老档自动恢复 /
// 开放态锁与自动解锁链完好 / 三处真 BUG 修复 / 艾恩技能卡牌饰品复查 / 零 JS 错误。
process.env.PLAYWRIGHT_BROWSERS_PATH = process.env.PLAYWRIGHT_BROWSERS_PATH || "/data/workspace/.pw-browsers";
const path = require("path");
const { chromium } = require(require.resolve("playwright", { paths: [__dirname, "/data/workspace/repo"] }));
const HELP = require(path.join(__dirname, "..", "tests", "helpers", "preview-game.js"));
const R = [];
const ck = (n, ok, d) => { R.push([n, !!ok]); console.log(`${ok ? "OK" : "FAIL"} ${n}${d !== undefined ? " — " + JSON.stringify(d).slice(0, 400) : ""}`); };
(async () => {
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage({ viewport: { width: 1600, height: 1000 } });
  const errors = HELP.collectErrors(page);
  try {
    await HELP.startRegressionBattle(page);

    // 639 同步：历史实机仍验收 594 回锁期语义，纯内存临时回锁隔离
    // （639 开放态由 test-639-demon-castle-reopen-live.js 专项验收）。
    await page.evaluate(() => {
      const m = (window.GameData?.missions || []).find(x => x.id === "demon_castle");
      if (m) { m.devLocked = true; m.devHint = "未开发完成（怪物设计中）"; }
    });
    // ── A 入口回锁与锁链 ──
    const A = await page.evaluate(() => {
      const W = window, st = W.state, L = W.DemonCastlePreshiLock;
      const m = (W.GameData?.missions || []).find(x => x.id === "demon_castle");
      return { meta: document.querySelector('meta[name="game-build"]')?.content || "",
        devLocked: m?.devLocked, devHint: m?.devHint, requiresFlag: m?.requiresFlag,
        layers: m?.route?.layers, rest: m?.route?.rest?.[0], boss: m?.route?.boss?.[0],
        entryOpen: L.entryOpen(), manual: W.ButlerManualProgress.missions().some(x => x.id === "demon_castle"),
        api: ["entryOpen", "restoreWhileClosed", "lockOnOpen", "syncOpenState", "unlockAfterElite"]
          .every(k => typeof L[k] === "function") };
    });
    ck("A1 594 入口回锁：devLocked/devHint 在位、18 层与 requiresFlag 不动、不进手册、版本戳 596",
      A.devLocked === true && A.devHint === "未开发完成（怪物设计中）"
      && A.requiresFlag === "demonCastleUnlocked" && A.layers === 18 && A.rest === 17
      && A.boss === 18 && A.entryOpen === false && !A.manual && A.api
      && Number(A.meta.split("-")[1]) >= 691, A);
    // 出征面板真实点击：独立大厅页（回归战斗态下 team 模态不可达，属夹具口径）
    const hall = await browser.newPage({ viewport: { width: 1600, height: 1000 } });
    try {
      await HELP.openGame(hall);
      await HELP.startFreshGame(hall);
      await HELP.dismissOpeningStory(hall);
      await hall.evaluate(() => Promise.all([
        window.GameBundles.load("battle"), window.GameBundles.load("dungeon"),
        window.GameBundles.load("hall"),
      ]));
      await hall.locator("[data-open-modal='team']").first().click().catch(() => {});
      await hall.waitForTimeout(200);
      const UI = await hall.evaluate(() => {
        const st = window.state; st.flags = st.flags || {}; st.flags.demonCastleUnlocked = true;
        // 639 同步：独立大厅页同样纯内存临时回锁，保持 594 回锁 UI 断言语义。
        const m = (window.GameData?.missions || []).find(x => x.id === "demon_castle");
        if (m) { m.devLocked = true; m.devHint = "未开发完成（怪物设计中）"; }
        window.render?.();
        const cards = [...document.querySelectorAll(".team-dungeon")]
          .filter(e => e.textContent.includes("魔王城"));
        const btn = cards[0]?.querySelector("button[data-start]");
        return { cards: cards.length, text: cards[0]?.textContent || "", disabled: btn?.disabled };
      });
      ck("A2 594 回锁 UI：即使剧情标记已写，出征面板仍显示「未开发完成（怪物设计中）」且按钮禁用",
        UI.cards === 1 && UI.text.includes("未开发完成（怪物设计中）") && UI.disabled === true, UI);
    } finally { await hall.close(); }
    const B = await page.evaluate(async () => {
      const W = window, st = W.state, c = st.chars.find(x => x.id === "preshi");
      c.locked = false; c.level = 12; c.exp = 37;
      c.enhance = { maxHp: 2, attack: 3, magic: 1, speed: 0 };
      c.stats = { ...(c.stats || {}), maxHp: 160, attack: 20 }; c.hp = 120;
      st.flags.demonCastleUnlocked = false; st.flags.demonCastleUnlockSeen = false;
      delete st.flags.preshiDemonCastleLock; st.flags.demonCastleUnlockPending = true;
      // 462/573 既有口径：stats 由等级+强化派生，ServerCore.applyChars 会重算，
      // 「一字不动」锁的是 level / exp / enhance 三项，不是 stats 快照。
      const before = JSON.stringify({ level: c.level, exp: c.exp, enhance: c.enhance });
      const tpl = W.GameData.characters.find(x => x.id === "preshi");
      const ok = await W.ServerCore.call("unlockEvent", { id: "demon_castle" }, st);
      const after = st.chars.find(x => x.id === "preshi");
      const expected = W.CharacterEnhance.withBonus({ ...W.GameStore.baseStats(),
        ...W.CharacterProgression.statsAt(tpl, after.level) }, after);
      return { ok: !!ok?.ok, locked: !!after.locked, flag: !!st.flags.preshiDemonCastleLock,
        open: !!st.flags.demonCastleUnlocked, seen: !!st.flags.demonCastleUnlockSeen,
        pending: !!st.flags.demonCastleUnlockPending,
        same: before === JSON.stringify({ level: after.level, exp: after.exp, enhance: after.enhance }),
        statsDerived: JSON.stringify(after.stats) === JSON.stringify(expected) };
    });
    ck("A3 回锁期真实 ServerCore 剧情完成：只写标记、不锁普雷希、等级与属性强化一字不动",
      B.ok && !B.locked && !B.flag && B.open && B.seen && !B.pending
      && B.same && B.statsDerived, B);
    const C = await page.evaluate(() => {
      const W = window, st = W.state, L = W.DemonCastlePreshiLock;
      const c = st.chars.find(x => x.id === "preshi");
      c.locked = true; st.flags.preshiDemonCastleLock = true; c.hp = 10;
      const before = JSON.stringify({ level: c.level, exp: c.exp, enhance: c.enhance, stats: c.stats });
      const restored = L.syncOpenState(st);
      const after = { locked: c.locked, flag: !!st.flags.preshiDemonCastleLock, hp: c.hp,
        maxHp: c.stats.maxHp, same: before === JSON.stringify({ level: c.level, exp: c.exp,
          enhance: c.enhance, stats: c.stats }) };
      c.locked = true; st.flags.preshiDemonCastleLock = true;
      W.StoreUnlockMigrations.syncDemonCastlePreshiLock(st);
      const migration = { locked: c.locked, flag: !!st.flags.preshiDemonCastleLock };
      const again = L.syncOpenState(st);
      return { restored, after, migration, again };
    });
    ck("A4 573 开放期误锁老档：剧情同步与存档迁移两条路径自动恢复、回满 hp、等级强化保留、幂等",
      C.restored && !C.after.locked && !C.after.flag && C.after.hp === C.after.maxHp
      && C.after.same && !C.migration.locked && !C.migration.flag && C.again === false, C);
    const D = await page.evaluate(() => {
      const W = window, st = W.state, L = W.DemonCastlePreshiLock;
      const m = (W.GameData.missions || []).find(x => x.id === "demon_castle");
      const c = st.chars.find(x => x.id === "preshi");
      delete m.devLocked;
      const open = L.entryOpen(), lock = L.lockOnOpen(st);
      const locked = c.locked && !!st.flags.preshiDemonCastleLock;
      const unlocked = L.unlockAfterElite(st);
      const twice = L.unlockAfterElite(st);
      m.devLocked = true;
      return { open, lock, locked, unlocked, twice,
        clean: !c.locked && !st.flags.preshiDemonCastleLock, closed: !L.entryOpen() };
    });
    ck("A5 锁链确认无 BUG：模拟去 devLocked 后仍可暂时锁定、首次击败精英自动解锁且幂等；回锁后守卫复位",
      D.open && D.lock && D.locked && D.unlocked && D.twice === false && D.clean && D.closed, D);

    // ── B 艾恩 / 技能 / 卡牌 / 饰品真实战斗链 ──
    await page.evaluate(async () => {
      const W = window, st = W.state;
      (st.testEquipment ||= {}).preshi = [];
      await W.BattleSetup().create(st, "demon_castle", () => {},
        { test: true, enemies: [{ id: "demon_queen_ein", name: "魔后艾恩", hp: 1200,
          attack: 64, magic: 75, speed: 74 }], allyIds: ["preshi"] });
      const b = st.battle;
      b.phase = 4; b.activeUid = b.allies[0].uid; b.locked = false; b.animQueue = [];
      st.battleLog = [];
    });
    const E = await page.evaluate(() => {
      const W = window, st = W.state, b = st.battle, me = b.allies[0], en = b.enemies[0];
      const out = { skills: (en.skills || []).map(s => s.name) };
      // ① 牌标记清理后洗牌重抽仍生效
      const card = { name: "杀（普攻）", type: "slash", suit: "♠", virtual: false };
      const foe = { uid: "f0", side: "ally", hp: 100, tyrantBy: en.uid, tyrantMarks: 2 };
      b.allies.push(foe);
      const g1 = W.DemonCastleBossSkills.onSlashResolve(st, en, foe, card);
      W.BattleCardCleanup.clearPlayFlags(card);
      const cleaned = !card._einRepeatApplied && !card.gatlingRepeats;
      const g2 = W.DemonCastleBossSkills.onSlashResolve(st, en, foe, card);
      out.repeat = { g1, g2, cleaned };
      b.allies.splice(b.allies.indexOf(foe), 1);
      // ② 刺剑一条 discardBatch（hook push 避开 render/drain 消费）
      me.relics = ["魔后刺剑"]; me.battleRelics = ["魔后刺剑"];
      me.hand = [{ name: "愈魔瓶", type: "consume" }, { name: "物资补给", type: "consume" },
        { name: "闪", type: "response" }];
      me.intent = 0; me.usedQueenRapier = false;
      b.animQueue = []; const seen = [];
      const origPush = b.animQueue.push;
      b.animQueue.push = function (e) { seen.push([e.type, e.count, e.cards?.length]); return origPush.call(this, e); };
      const ok = W.DemonCastleBossCardEffects.queenRapier(st, me, { queenRapier: true }, {});
      out.rapier = { ok, seen, hand: me.hand.length, intent: me.intent, bonus: me.intentMaxBonus };
      b.animQueue.push = origPush;
      // ③ 宝石护甲伤害计入命中记录
      en.battleRelics = ["魔后宝石"]; en.relics = ["魔后宝石"]; b.einGemHits = {};
      W.EnemySkills.afterDamage(st, me, en,
        { name: "杀（普攻）", type: "slash", virtual: false }, 0, () => {}, me, null, 30);
      const hits = (b.einGemHits[me.uid] || []).length;
      const n0 = en.hand.length;
      W.DemonCastleBossSkills.endTurn(st, me);
      out.gem = { hits, drawnWithHit: en.hand.length - n0, cleared: !b.einGemHits[me.uid] };
      return out;
    });
    ck("B1 三处修复真实生效：牌标记清理后额外结算仍追加 / 刺剑一条 discardBatch(2 张) / 宝石护甲命中不白摸",
      E.repeat.g1 === 3 && E.repeat.g2 === 3 && E.repeat.cleaned
      && E.rapier.ok && E.rapier.seen.filter(x => x[0] === "discardBatch").length === 1
      && E.rapier.seen.find(x => x[0] === "discardBatch")?.[1] === 2
      && E.rapier.hand === 1 && E.rapier.intent === 3
      && E.gem.hits === 1 && E.gem.drawnWithHit === 0 && E.gem.cleared, E);
    const F = await page.evaluate(() => {
      const W = window, st = W.state, b = st.battle, me = b.allies[0], en = b.enemies[0];
      const out = {};
      // 暴虐叠加与改打清原
      const u = { uid: "u1", side: "ally", hp: 100 }, v = { uid: "u2", side: "ally", hp: 100 };
      b.allies = b.allies.filter(x => x.uid === me.uid).concat([u, v]);
      // 594 口径：可叠加指多次出牌，每次出牌用独立 card 对象。
      const mk = () => ({ name: "杀（普攻）", type: "slash", virtual: false });
      W.DemonCastleBossSkills.afterDamage(st, en, u, mk(), 10, () => {}, en);
      W.DemonCastleBossSkills.afterDamage(st, en, u, mk(), 10, () => {}, en);
      out.marks = W.DemonCastleBossSkills.marks(u, en);
      W.DemonCastleBossSkills.afterDamage(st, en, v, mk(), 10, () => {}, en);
      out.transfer = [W.DemonCastleBossSkills.marks(u, en), W.DemonCastleBossSkills.marks(v, en)];
      // 魔天剑制按可见手牌♠数
      en.hand = [{ name: "闪", type: "response", suit: "♠" },
        { name: "杀", type: "slash", suit: "♠", _pendingDraw: true }];
      const group = { name: "机枪扫杀", type: "slash", virtual: false, sweep: true };
      out.sword = W.DemonCastleBossSkills.onSlashResolve(st, en, null, group);
      // 回归魔眼同花色实体牌夺牌
      en.magicEyeSuit = "♠"; en.hand = []; me.hand = [{ name: "闪", type: "response", suit: "♥" }];
      b.animQueue = [];
      W.DemonCastleBossSkills.afterDamageTaken(st, me, en,
        { name: "杀（普攻）", type: "slash", suit: "♠", virtual: false }, 10);
      out.eye = { steals: b.animQueue.filter(e => e.type === "stealCard").length,
        hand: en.hand.length, meHand: me.hand.length,
        pending: en.hand.filter(c => c._pendingDraw).length };
      // 速杀真实结算
      const fast = { name: "速杀", type: "slash", speedKill: true, suit: "♠" };
      me.stats.speed = 80; en.stats.speed = 50; me.intent = 3;
      me.hand.push(fast); b.animQueue = []; st.battleLog = [];
      const hp0 = en.hp;
      W.BattleSystem.useCard(st, me, en, fast);
      out.speed = { hpLoss: hp0 - en.hp, intent: me.intent,
        log: (st.battleLog || []).join(" ").slice(0, 300) };
      // 专属 AI 三条逻辑（蓄力优先）
      en.hand = [{ name: "蓄力", charge: 1 }, { name: "杀（普攻）", type: "slash", suit: "♠" }];
      const move = W.DemonCastleBossAI.aiMove(st, en, [], [u], en.hand, () => true, {});
      out.ai = { charge: !!move?.card?.charge };
      return out;
    });
    ck("B2 艾恩三技能 / 卡牌 / 饰品复查：暴虐叠加与转移、魔天剑制、魔眼夺牌、速杀、专属 AI 全链正常",
      F.marks === 2 && F.transfer.join() === "0,1" && F.sword === 2
      && F.eye.steals === 1 && F.eye.hand === 1 && F.eye.meHand === 0 && F.eye.pending === 1
      && F.speed.intent === 2 && F.speed.log.includes("按速度值结算")
      && F.speed.log.includes("伤害翻倍") && F.ai.charge, F);
    // ── 用户特别问：暴虐标记有没有徽章 ──
    const G = await page.evaluate(() => {
      const W = window, st = W.state, b = st.battle, me = b.allies[0];
      // 用真实 afterDamage 施加标记（不是手工摆字段），再真实 render 读 DOM
      me.tyrantBy = undefined; me.tyrantMarks = undefined; me.hp = 100;
      const en = b.enemies[0];
      const slash = { name: "杀（普攻）", type: "slash", virtual: false };
      const slash2 = { name: "杀（普攻）", type: "slash", virtual: false };
      W.DemonCastleBossSkills.afterDamage(st, en, me, slash, 10, () => {}, en);
      W.DemonCastleBossSkills.afterDamage(st, en, me, slash, 10, () => {}, en); // 同段去重
      const once = W.DemonCastleBossSkills.marks(me, en);
      W.DemonCastleBossSkills.afterDamage(st, en, me, slash2, 10, () => {}, en); // 下次出牌
      W.render?.();
      const el = [...document.querySelectorAll(".status-icons .status-icon.tyrant-mark")][0];
      const before = { cls: el?.className || "", text: el?.textContent || "",
        title: el?.getAttribute("title") || "", marks: W.DemonCastleBossSkills.marks(me, en),
        once, display: el ? getComputedStyle(el).display : "",
        bg: el ? getComputedStyle(el).backgroundImage.slice(0, 60) : "" };
      // 死亡后徽章应消失（与 574 调教徽章同口径）
      me.hp = 0; W.render?.();
      const afterDeath = document.querySelectorAll(".status-icons .status-icon.tyrant-mark").length;
      me.hp = 100; W.render?.();
      return { before, afterDeath, restored: document.querySelectorAll(".status-icons .status-icon.tyrant-mark").length };
    });
    ck("C0 暴虐标记有专属徽章：头像旁「暴虐N」+ 完整悬停说明 + 暗红样式，阵亡后消失、复活重现；同段不重复叠",
      G.before.once === 1 && G.before.marks === 2 && G.before.cls.includes("tyrant-mark")
      && G.before.text === "暴虐2" && G.before.title.includes("暴虐标记×2")
      && G.before.title.includes("拉米亚暴虐")
      && G.before.title.includes("额外结算等同标记数的次数")
      && G.before.display !== "none" && G.before.bg.includes("gradient")
      && G.afterDeath === 0 && G.restored === 1, G);
    const H = await page.evaluate(() => {
      const W = window, st = W.state, en = st.battle.enemies[0];
      en.magicEyeSuit = undefined; en.usedMagicEye = false;
      const orig = W.BattleStatusCardTriggers.drawJudge;
      W.BattleStatusCardTriggers.drawJudge = () => ({ card: { name: "无花色判定" } });
      const used = W.DemonCastleBossCardEffects.resolve(st, en, null, { magicEye: true }, {});
      const blocked = { used, flag: !!en.usedMagicEye, suit: en.magicEyeSuit };
      W.BattleStatusCardTriggers.drawJudge = () => ({ card: { name: "判定", suit: "♠" } });
      const ok = W.DemonCastleBossCardEffects.resolve(st, en, null, { magicEye: true }, {});
      W.BattleStatusCardTriggers.drawJudge = orig;
      return { blocked, ok, suit: en.magicEyeSuit };
    });
    ck("C0b 回归魔眼无花色判定牌边界：不白耗限一次、不写 undefined 花色，正常判定仍可开眼",
      H.blocked.used === false && !H.blocked.flag && !H.blocked.suit
      && H.ok === true && H.suit === "♠", H);
    ck("C1 全程零 JS 错误", errors.length === 0, errors);
  } catch (e) {
    console.log("FATAL " + String(e.stack || e).slice(0, 1000));
    R.push(["FATAL", false]);
  } finally { await browser.close(); }
  const bad = R.filter(([, ok]) => !ok);
  console.log(`\n594 入口回锁与艾恩链复查实机  ${R.length - bad.length} / ${R.length}`);
  if (bad.length) process.exitCode = 1;
})();
