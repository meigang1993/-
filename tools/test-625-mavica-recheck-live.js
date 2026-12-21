// 625 再次复查玛薇卡技能/卡牌/饰品 · 真实 publish 浏览器实机
// 本轮查出 1 处真 BUG：620【风杀】「速度大于目标不可响应」直接置 ignoreResponse，
// 把卡面/数据表/记忆承诺的「可以被【闪】抵消」一起封死（battle-damage-resolution
// 的 responseCards 被 ignoreResponse 整段清空），目标手里有闪也白挨伤害。
// 625 改置 speedNoResponse 临时标记：响应候选按 BattleDamage.responseRule 收窄到
// 【闪】，其它响应牌仍不可响应，战报与 clearPlayFlags 清理同源。
process.env.PLAYWRIGHT_BROWSERS_PATH = process.env.PLAYWRIGHT_BROWSERS_PATH || "/data/workspace/.pw-browsers";
const path = require("path");
const { chromium } = require(require.resolve("playwright", { paths: [__dirname, "/data/workspace/repo"] }));
const HELP = require(path.join(__dirname, "..", "tests", "helpers", "preview-game.js"));
const R = [];
const ck = (n, ok, d) => { R.push([n, !!ok]); console.log(`${ok ? "OK" : "FAIL"} ${n}${d !== undefined ? " — " + JSON.stringify(d).slice(0, 1400) : ""}`); };

(async () => {
  const br = await chromium.launch({ headless: true });
  const page = await br.newPage({ viewport: { width: 1600, height: 1000 } });
  const errors = HELP.collectErrors(page);
  try {
    await HELP.startRegressionBattle(page);
    const setup = await page.evaluate(async () => {
      const W = window, st = W.state;
      (st.testEquipment ||= {}).preshi = [];
      const elite = W.DungeonEnemyGroups.fromIds(
        { missionId: "demon_castle", difficultyId: "hell" }, "elite", ["four_general_mavica"], st);
      await W.BattleSetup().create(st, "demon_castle", () => {},
        { test: true, enemies: elite, allyIds: ["preshi", "lokar", "manny"] });
      const b = st.battle, m = b.enemies[0];
      W.__b = b; W.__m = m; W.__Rt = W.BattleRuntimeHelpers();
      W.__T = (n, s = "♥", x = {}) => Object.assign({ name: n, suit: s, type: "tactic" }, x);
      W.__K = (n, s = "♥", x = {}) => Object.assign({ name: n, suit: s, type: "slash",
        noIntentCost: true, ignoreResponse: true }, x);
      W.__logs = () => (st.log || []).map(x => String(x.text || x));
      W.__base = () => {
        b.phase = 4; b.activeUid = m.uid; b.locked = false; b.animQueue = [];
        b.reactionQueue = null; b.counterTrigger = null; b.counterTriggerQueue = [];
        b.played = []; b.shownPlayed = []; st.log = []; m.hp = m.maxHp;
        m.usedAlwenQueenMilk = false; m.statuses = []; m.intent = 3;
        b.floats = []; delete b._startPhaseToken;
        b.allies.forEach(u => { u.hp = 50000; u.maxHp = 50000;
          u.stats.maxHp = 50000; u.block = 0; u.hand = []; u.stats.attack = 40;
          u.stats.magic = 20; u.stats.speed = 30; u.noResponse = false;
          delete u.maxHpLost; delete u.maxHpBase; delete u.deathShown; });
        m.hand = []; W.render?.();
      };
      W.__wind = () => { const c = { ...(W.GameDataCards.eliteCards.find(x => x.name === "风杀") || {}) };
        delete c.noIntentCost; c.ignoreResponse = false; return c; };
      W.__milkCard = () => ({ name: "阿娜温女王母乳", type: "tactic",
        _skill: true, alwenQueenMilk: true, targetless: true, noIntentCost: true, icon: "⚔️" });
      W.__elixir = () => ({ name: "花妖秘药", type: "consume", suit: "♥",
        flowerElixir: true, allyTarget: true, noIntentCost: true });
      W.__stop = () => { const x = W.MieryulaTimeStop;
        W.MieryulaTimeStop = { isSkillDisabled: () => true }; return x; };
      W.__unstop = x => { W.MieryulaTimeStop = x; };
      return { heroic: W.BattleAIHelpers.heroic(m), hp: m.maxHp,
        stats: { attack: m.stats.attack, magic: m.stats.magic, speed: m.stats.speed },
        relics: (m.battleRelics || []).slice(), skills: (m.skills || []).map(s => s.name),
        art: m.art, meta: document.querySelector('meta[name="game-build"]')?.content || "" };
    });

    // C1 英雄级装配与卡图
    const C1 = await page.evaluate(() => {
      const W = window;
      return { art: W.CardArt?.url?.("风杀"), art2: W.CardArt?.url?.("花妖秘药"),
        codex: (W.GameDataCards.cardCodex || []).filter(c => /风杀|花妖秘药/.test(c.name)).length,
        unlocks: W.GameDataCards.eliteUnlocks.four_general_mavica,
        windText: W.GameDataCards.eliteCards.find(c => c.name === "风杀")?.text || "" };
    });
    ck("C1 英雄级装配/双饰品/三技能/两张卡图/风杀卡面「可以被【闪】抵消」",
      setup.heroic && setup.hp === 2760 && setup.stats.attack === 162
      && setup.relics.join() === "花妖王座,阿娜温女王母乳"
      && ["削命毒花", "飞叶快刀", "植物共体"].every(x => setup.skills.includes(x))
      && setup.art.includes("four-general-mavica.68a31a86.webp")
      && (C1.art || "").includes("card-art-wind-slash.c65a3a8b.webp")
      && (C1.art2 || "").includes("card-art-flower-elixir.7b632d47.webp")
      && C1.codex === 2 && C1.unlocks.join() === "风杀,花妖秘药"
      && /可以被【闪】抵消/.test(C1.windText), { setup, C1 });

    // C2 修复后：速度大于目标、目标有【闪】→ 自动抵消、伤害与削命毒花都不落地
    const C2 = await page.evaluate(() => {
      const W = window, st = W.state, b = W.__b, m = W.__m;
      W.__base();
      const card = W.__wind(), v = b.allies[0];
      m.hand = [card]; v.hand = [{ name: "闪", type: "response", suit: "♥" }];
      const blocks = W.DemonCastleMavicaSkills.blocksResponse(m, v, card);
      W.BattleSystem.useCard(st, m, v, card);
      return { blocks, max: v.maxHp, lost: v.maxHpLost, hp: v.hp,
        hand: v.hand.map(c => c.name), ignore: card.ignoreResponse,
        speedNoResponse: card.speedNoResponse,
        logs: W.__logs().slice(0, 8) };
    });
    ck("C2 625 真 BUG 修复：风杀速度大于目标仍可被【闪】抵消（伤害0/不削上限/战报保留不可响应）",
      C2.blocks && C2.max === 50000 && C2.lost === undefined && C2.hp === 50000
      && C2.hand.length === 0 && !C2.ignore
      && C2.logs.some(x => /自动使用闪，抵消一次伤害/.test(x))
      && C2.logs.some(x => /无法使用响应牌响应本次杀/.test(x))
      && !C2.logs.some(x => /削命毒花/.test(x)), C2);

    // C3 修复前对照：ignoreResponse 全封响应链，目标有闪也白挨伤害（旧行为反证）
    const C3 = await page.evaluate(() => {
      const W = window, st = W.state, b = W.__b, m = W.__m;
      W.__base();
      const card = W.__wind(); card.ignoreResponse = true; delete card.speedNoResponse;
      const v = b.allies[0];
      m.hand = [card]; v.hand = [{ name: "闪", type: "response", suit: "♥" }];
      W.BattleSystem.useCard(st, m, v, card);
      return { max: v.maxHp, lost: v.maxHpLost, hand: v.hand.map(c => c.name),
        logs: W.__logs().slice(0, 8) };
    });
    ck("C3 旧口径反证：ignoreResponse 会连【闪】抵消一起封、伤害与削命毒花落地（625 已不再走此路）",
      C3.max === 49652 && C3.lost === 348 && C3.hand.includes("闪")
      && C3.logs.some(x => /削命毒花把348点伤害改为削减/.test(x))
      && C3.logs.some(x => /无法使用响应牌响应本次杀/.test(x)), C3);

    // C4 「不可响应」仍成立：弹反等其它响应牌被收窄掉
    const C4 = await page.evaluate(() => {
      const W = window, st = W.state, b = W.__b, m = W.__m;
      W.__base();
      const card = W.__wind(), v = b.allies[0];
      m.hand = [card];
      v.hand = [{ name: "弹反", type: "response", suit: "♥", deflect: true }];
      W.BattleSystem.useCard(st, m, v, card);
      return { max: v.maxHp, hand: v.hand.map(c => c.name),
        canDodgeDeflect: W.CardUtils.canRespondTo({ singleKill: false },
          { name: "弹反", type: "response", deflect: true }),
        canDodgeFlash: W.CardUtils.canRespondTo({ singleKill: false },
          { name: "闪", type: "response" }),
        logs: W.__logs().slice(0, 8) };
    });
    ck("C4 响应候选收窄到【闪】：弹反类响应牌仍不可响应、伤害落地且写战报",
      C4.max === 49652 && C4.hand.includes("弹反")
      && !C4.canDodgeDeflect && C4.canDodgeFlash === true
      && C4.logs.some(x => /无法使用响应牌响应本次杀/.test(x)), C4);

    // C5 速度不大于目标：正常闪抵消、无「不可响应」战报
    const C5 = await page.evaluate(() => {
      const W = window, st = W.state, b = W.__b, m = W.__m;
      W.__base();
      const card = W.__wind(), v = b.allies[0];
      m.stats.speed = 20;
      m.hand = [card]; v.hand = [{ name: "闪", type: "response", suit: "♥" }];
      const blocks = W.DemonCastleMavicaSkills.blocksResponse(m, v, card);
      W.BattleSystem.useCard(st, m, v, card);
      const out = { blocks, max: v.maxHp, hand: v.hand.map(c => c.name),
        speedNoResponse: card.speedNoResponse, logs: W.__logs().slice(0, 8),
        mSpeed: m.stats.speed };
      m.stats.speed = 174;
      return out;
    });
    ck("C5 速度不大于目标时不置 speedNoResponse、闪正常抵消、不写不可响应战报",
      !C5.blocks && !C5.speedNoResponse && C5.max === 50000 && C5.hand.length === 0
      && C5.logs.some(x => /自动使用闪，抵消一次伤害/.test(x))
      && !C5.logs.some(x => /无法使用响应牌响应本次杀/.test(x)), C5);

    // C6 clearPlayFlags 清理新临时标记，洗牌重抽无残留
    const C6 = await page.evaluate(() => {
      const W = window, st = W.state, b = W.__b, m = W.__m;
      W.__base();
      const card = W.__wind(), v = b.allies[0];
      m.hand = [card]; v.hand = [];
      // clearPlayFlags 在出牌收尾统一时机已被调用过，故在调用瞬间抓标记。
      let before = null;
      const orig = W.BattleCardCleanup.clearPlayFlags;
      W.BattleCardCleanup.clearPlayFlags = c => {
        if (c === card && !before) before = { snr: c.speedNoResponse,
          tmp: c._tempSpeedNoResponse, ign: c.ignoreResponse };
        return orig(c);
      };
      W.BattleSystem.useCard(st, m, v, card);
      W.BattleCardCleanup.clearPlayFlags = orig;
      W.BattleCardCleanup.clearPlayFlags(card);
      return { before, after: { snr: card.speedNoResponse,
        tmp: card._tempSpeedNoResponse, ign: card.ignoreResponse },
        cleanCopy: W.CardUtils.clean(card) };
    });
    ck("C6 speedNoResponse 临时标记随 clearPlayFlags 与 CardUtils.clean 双重清理",
      !!C6.before.snr && !!C6.before.tmp && !C6.before.ign
      && !C6.after.snr && !C6.after.tmp
      && !("speedNoResponse" in (C6.cleanCopy || {})), C6);

    // C7 时停按技能归属方全矩阵
    const C7 = await page.evaluate(() => {
      const W = window, st = W.state, b = W.__b, m = W.__m, T = W.__T, K = W.__K;
      const out = {};
      W.__base(); const v = b.allies[0];
      const x1 = W.__stop(); W.BattleSystem.damage(st, v, 200, "杀（普攻）", m, K("杀（普攻）", "♥")); W.__unstop(x1);
      out.flower = { max: v.maxHp, lost: v.maxHpLost };
      W.__base(); m.hand = [T("快刀牌", "♠")];
      const x2 = W.__stop(); W.DemonCastleMavicaSkills.onEnemyTurnStart(st, b.allies[0]); W.__unstop(x2);
      out.raid = { hand: m.hand.length, logs: W.__logs().length };
      W.__base(); m.hp = m.maxHp - 500;
      const x3 = W.__stop(); W.BattleHpValue.applyHeal(b.allies[0], 100); W.__unstop(x3);
      out.symbiosis = { hp: m.hp, max: m.maxHp };
      W.__base(); const cons = { name: "愈魔瓶", type: "consume", suit: "♥", noIntentCost: true };
      m.hand = [cons];
      const x4 = W.__stop(); W.BattleSystem.useCard(st, m, m, cons); W.__unstop(x4);
      out.throne = { logs: W.__logs().filter(x => /花妖王座/.test(x)) };
      W.__base(); m.hp = m.maxHp - 500; m.hand = [T("♥1", "♥"), T("♥2", "♥")];
      const x5 = W.__stop(); out.milk = W.DemonCastleMavicaSkills.alwenQueenMilk(st, m); W.__unstop(x5);
      W.__base(); b.allies[1].hp = 0;
      const x6 = W.__stop(); out.elixir = W.DemonCastleMavicaSkills.flowerElixir(st, m,
        { uid: "e-mate", side: "enemy", name: "同伴", hp: 0, maxHp: 2000,
          stats: { maxHp: 2000 }, hand: [], statuses: [] }); W.__unstop(x6);
      return out;
    });
    ck("C7 时停六项守卫（削命毒花/飞叶快刀/植物共体/花妖王座/母乳/秘药）全部禁用",
      C7.flower.max === 50000 && C7.flower.lost === undefined
      && C7.raid.hand === 1 && C7.raid.logs === 0
      && C7.symbiosis.hp === 2260
      && C7.throne.logs.length === 0 && C7.milk === false && C7.elixir === false, C7);

    // C8 canPlay 置灰矩阵
    const C8 = await page.evaluate(() => {
      const W = window, b = W.__b, m = W.__m, T = W.__T;
      W.__base();
      const cp = (a, c) => W.BattleSystem.canPlay(a, c, b), out = {};
      out.noPair = cp(m, W.__milkCard());
      m.hand = [T("♥1", "♥"), T("♥2", "♥")]; out.pair = cp(m, W.__milkCard());
      m.usedAlwenQueenMilk = true; out.used = cp(m, W.__milkCard()); m.usedAlwenQueenMilk = false;
      out.elixirNoDead = cp(b.allies[0], W.__elixir());
      b.allies[1].hp = 0; out.elixirDead = cp(b.allies[0], W.__elixir());
      out.windSlash = cp(m, W.__wind());
      return out;
    });
    ck("C8 母乳/秘药/风杀置灰矩阵与 623 单一真相源一致",
      C8.noPair === false && C8.pair === true && C8.used === false
      && C8.elixirNoDead === false && C8.elixirDead === true && C8.windSlash === true, C8);

    // C9 削命毒花载荷矩阵 + 风属性音效（624 修复）回归
    const C9 = await page.evaluate(() => {
      const W = window, st = W.state, b = W.__b, m = W.__m, K = W.__K;
      const cases = {};
      const hit = (card, label) => { W.__base(); const v = b.allies[0];
        W.BattleSystem.damage(st, v, 200, card.name, m, card);
        cases[label] = { max: v.maxHp, lost: v.maxHpLost }; };
      hit(K("杀（普攻）", "♥"), "entity");
      hit(K("杀（普攻）", "♥", { virtual: true }), "virtual");
      hit({ name: "飞叶快刀", type: "skill", _skill: true, wind: true, magicDamage: true }, "skill");
      hit(K("流星杀", "♠", { sweep: true, allTargets: [b.allies[0].uid] }), "sweep");
      W.__base();
      const fx = [];
      const os = W.BattleDamageAudio.sound;
      W.BattleDamageAudio.sound = t => { fx.push(t); return os.call(W.BattleDamageAudio, t); };
      m.hand = [W.__T("快刀牌", "♠")]; b.allies[0].hand = [];
      W.DemonCastleMavicaSkills.onEnemyTurnStart(st, b.allies[0]);
      const float = (b.floats || []).find(x => x.kind === "damage");
      W.BattleDamageFX.impact(float);
      W.BattleDamageAudio.sound = os;
      return { cases, fx, floatTypes: float?.damageTypes,
        blocked: W.DemonCastleMavicaSkills.blocksResponse(
          { stats: { speed: 30 }, tempSpeed: 100 }, { stats: { speed: 90 } }, W.__wind()) };
    });
    ck("C9 削命毒花载荷矩阵 / 624 风属性音效 / 625 速度真相源（tempSpeed 幽灵已收敛）",
      C9.cases.entity.lost === 400 && C9.cases.virtual.lost === 200
      && C9.cases.skill.lost === undefined && C9.cases.sweep.lost === undefined
      && C9.fx.includes("wind") && C9.floatTypes?.includes("wind")
      && C9.blocked === false, C9);

    // C10 花妖秘药 / 花妖王座 / 母乳 / 飞叶快刀 真实链回归 + 零 JS 错误
    const C10 = await page.evaluate(() => {
      const W = window, st = W.state, b = W.__b, m = W.__m, T = W.__T;
      W.__base();
      const ally = b.allies[0], dead = b.allies[1];
      dead.hp = 0; dead.maxHp = 60000; dead.stats.maxHp = 60000;
      dead.stats.handLimit = 6; dead.deathShown = true; dead.statuses = ["待复活"];
      ally.hand = [W.__elixir()]; b.activeUid = ally.uid;
      const sel = W.BattleSystem.selectCard(st, 0), tgt = W.BattleSystem.chooseTarget(st, dead.uid);
      const played = W.BattleSystem.playSelectedCard(st);
      const elixir = { sel, tgt, played, hp: dead.hp, hand: dead.hand.length,
        statuses: dead.statuses.slice() };
      W.__base();
      const cons = { name: "愈魔瓶", type: "consume", suit: "♥", noIntentCost: true };
      m.hand = [cons];
      const draws = [], piles = [];
      const od = W.BattleSystem.draw, op = W.BattleCards.put;
      W.BattleSystem.draw = function (...a) { draws.push(a[1]); return od.apply(this, a); };
      W.BattleCards.put = function (...a) { piles.push(a[3]); return op.apply(this, a); };
      W.BattleSystem.useCard(st, m, m, cons);
      W.BattleSystem.draw = od; W.BattleCards.put = op;
      const throne = { draws, piles, logs: W.__logs().filter(x => /花妖王座/.test(x)) };
      W.__base();
      const mate = { uid: "e-mate", name: "精灵忍者", side: "enemy", hp: 1000,
        maxHp: 2000, stats: { maxHp: 2000 }, hand: [], block: 0, skills: [], battleRelics: [] };
      b.enemies.push(mate); m.hp = m.maxHp - 500;
      m.hand = [T("♥1", "♥"), T("♥2", "♥"), T("♥3", "♥")];
      const milk = W.DemonCastleMavicaSkills.alwenQueenMilk(st, m);
      const milkOut = { milk, mHp: m.hp, mateHp: mate.hp,
        logs: W.__logs().filter(x => /母乳|植物共体/.test(x)) };
      b.enemies.pop();
      W.__base();
      m.hand = [T("快刀牌", "♠")]; b.allies[0].hand = [T("快刀牌", "♥")];
      W.DemonCastleMavicaSkills.onEnemyTurnStart(st, b.allies[0]);
      const raid = { mHand: m.hand.length, aHand: b.allies[0].hand.length,
        logs: W.__logs().filter(x => /飞叶快刀/.test(x)) };
      return { elixir, throne, milkOut, raid };
    });
    ck("C10 秘药玩家链/王座重定向+摸牌/母乳多队友植物共体/飞叶快刀同名抵消全部回归",
      C10.elixir.sel && C10.elixir.tgt && C10.elixir.played
      && C10.elixir.hp === 18000 && C10.elixir.hand === 6 && C10.elixir.statuses.length === 0
      && C10.throne.draws.includes(1)
      && C10.throne.logs.some(x => /消耗牌改弃入弃牌堆并摸1张牌/.test(x))
      && C10.milkOut.milk && C10.milkOut.mHp > 2260 && C10.milkOut.mateHp > 1000
      && C10.milkOut.logs.some(x => /植物共体触发/.test(x))
      && C10.raid.mHand === 0 && C10.raid.aHand === 0
      && C10.raid.logs.some(x => /抵消飞叶快刀/.test(x)), C10);

    const bad = errors.filter(e => !/favicon|404 \(Not Found\)|net::ERR_FILE_NOT_FOUND/.test(e));
    ck("C11 零 JS 错误", bad.length === 0, bad.slice(0, 5));
    console.log(`\n625 玛薇卡再次复查实机 ${R.filter(x => x[1]).length} / ${R.length}`);
    await br.close();
    process.exit(R.every(x => x[1]) ? 0 : 1);
  } catch (e) {
    console.error("FATAL", e);
    await br.close();
    process.exit(1);
  }
})();
