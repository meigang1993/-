// 624 玛薇卡技能/卡牌/饰品终轮复查 / 风属性专属音效 · 真实 publish 浏览器实机
// 口径：真实 fromIds(hell) 装配 + BattleSystem.useCard / damage / BattleAutoEnemy 等真实链，
// 不直调技能函数冒充实机；音效链抓真实 float 事件走 BattleDamageFX.impact 的唯一入口。
process.env.PLAYWRIGHT_BROWSERS_PATH = process.env.PLAYWRIGHT_BROWSERS_PATH || "/data/workspace/.pw-browsers";
const path = require("path");
const { chromium } = require(require.resolve("playwright", { paths: [__dirname, "/data/workspace/repo"] }));
const HELP = require(path.join(__dirname, "..", "tests", "helpers", "preview-game.js"));
const R = [];
const ck = (n, ok, d) => { R.push([n, !!ok]); console.log(`${ok ? "OK" : "FAIL"} ${n}${d !== undefined ? " — " + JSON.stringify(d).slice(0, 1200) : ""}`); };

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
        m.usedAlwenQueenMilk = false; m.statuses = []; m.intent = 2;
        b.floats = []; b.allies.forEach(u => { u.hp = 90000; u.maxHp = 90000;
          u.stats.maxHp = 90000; u.block = 0; u.hand = []; u.stats.attack = 40;
          u.stats.magic = 20; u.stats.speed = 30;
          delete u.maxHpLost; delete u.maxHpBase; delete u.deathShown; });
        m.hand = []; W.render?.();
      };
      W.__fxSpy = () => {
        const calls = [];
        const oi = W.BattleDamageFX.impact, os = W.BattleDamageAudio.sound,
          om = W.BattleAudio.magicHit, of = W.BattleAudio.floatSfx;
        W.BattleDamageFX.impact = e => { calls.push("impact:" + (e?.damageTypes || []).join("+"));
          return oi.call(W.BattleDamageFX, e); };
        W.BattleDamageAudio.sound = t => { calls.push("sound:" + t); return os.call(W.BattleDamageAudio, t); };
        W.BattleAudio.magicHit = () => { calls.push("magicHit"); return om.call(W.BattleAudio); };
        W.BattleAudio.floatSfx = k => { calls.push("floatSfx:" + k); return of.call(W.BattleAudio, k); };
        return { calls, off: () => { W.BattleDamageFX.impact = oi; W.BattleDamageAudio.sound = os;
          W.BattleAudio.magicHit = om; W.BattleAudio.floatSfx = of; } };
      };
      W.__milkCard = () => {
        const s = W.RelicSystem.skillsForNames(m.battleRelics || [])
          .find(x => x.name === "阿娜温女王母乳");
        return { ...(s?.card || {}), _skill: true, _relicSkill: true, skillName: "阿娜温女王母乳" };
      };
      W.__mkAuto = () => W.BattleAutoEnemy({ combat: W.BattleSystem,
        record: (s, t) => W.BattleLog.add(s, t), wait: async () => {},
        waitEffects: async () => {}, isCurrentState: () => true,
        reactionPending: () => !!(b.locked || b.reactionQueue?.length || b.counterTrigger),
        visibleHand: W.__Rt.visibleHand, realHand: W.__Rt.realHand,
        isKillCard: W.CardUtils.isKillCard,
        nextAnim: (() => { let i = 1; return () => "p" + i++; })() });
      W.__auto = (plays) => {
        const orig = b.animQueue.push;
        b.animQueue.push = function (...es) {
          const out = orig.apply(this, es);
          for (const e of es) if (e.type === "enemyPlay") {
            plays.push(e.card?.name); e.commit?.();
            const i = this.indexOf(e); if (i >= 0) this.splice(i, 1);
          }
          return out;
        };
        return async () => { await W.__mkAuto()(st, m, null, null); b.animQueue.push = orig; };
      };
      return { heroic: W.BattleAIHelpers.heroic(m), hp: m.maxHp,
        stats: { attack: m.stats.attack, magic: m.stats.magic, speed: m.stats.speed },
        relics: (m.battleRelics || []).slice(), skills: (m.skills || []).map(s => s.name),
        art: m.art, meta: document.querySelector('meta[name="game-build"]')?.content || "" };
    });

    // C1 英雄级装配 + 两张卡图
    const C1 = await page.evaluate(() => {
      const W = window;
      return { art: W.CardArt?.url?.("风杀"), art2: W.CardArt?.url?.("花妖秘药"),
        codex: (W.GameDataCards.cardCodex || []).filter(c => /风杀|花妖秘药/.test(c.name)).length,
        unlocks: W.GameDataCards.eliteUnlocks.four_general_mavica };
    });
    ck("C1 英雄级玛薇卡装配与卡图回归（2760/162/186/174、双饰品、三技能、两张专属卡图）",
      setup.heroic && setup.hp === 2760 && setup.stats.attack === 162
      && setup.relics.join() === "花妖王座,阿娜温女王母乳"
      && ["削命毒花", "飞叶快刀", "植物共体"].every(x => setup.skills.includes(x))
      && setup.art.includes("four-general-mavica.68a31a86.webp")
      && (C1.art || "").includes("card-art-wind-slash.c65a3a8b.webp")
      && (C1.art2 || "").includes("card-art-flower-elixir.7b632d47.webp")
      && C1.codex === 2 && C1.unlocks.join() === "风杀,花妖秘药", { setup, C1 });

    // C2 风属性专属音效：真实 damage 事件 → impact → sound("wind")；非 wind magic 仍 magicHit
    const C2 = await page.evaluate(() => {
      const W = window, st = W.state, b = W.__b, m = W.__m, T = W.__T;
      W.__base();
      // ① 飞叶快刀真实伤害链产生 float
      m.hand = [T("快刀牌", "♠")]; b.allies[0].hand = [];
      W.DemonCastleMavicaSkills.onEnemyTurnStart(st, b.allies[0]);
      const raidFloat = (b.floats || []).find(x => x.kind === "damage");
      const spy = W.__fxSpy();
      W.BattleDamageFX.impact(raidFloat);
      const raidCalls = spy.calls.slice();
      spy.calls.length = 0;
      // ② 非 wind 魔法伤害对照（620 之前既有口径，零回归）
      const magicFloat = { kind: "damage", value: 90, damageTypes: ["dark"],
        attackType: "magic", magicDamage: true };
      W.BattleDamageFX.impact(magicFloat);
      const magicCalls = spy.calls.slice();
      spy.calls.length = 0;
      // ③ 物理伤害对照
      W.BattleDamageFX.impact({ kind: "damage", value: 10,
        damageTypes: ["physical"], attackType: "physical" });
      const physCalls = spy.calls.slice();
      spy.off();
      return { raidFloat: { types: raidFloat?.damageTypes, attack: raidFloat?.attackType,
        magic: raidFloat?.magicDamage }, raidCalls, magicCalls, physCalls,
        logs: W.__logs().filter(x => /飞叶快刀/.test(x)) };
    });
    ck("C2 风属性专属音效接线：飞叶快刀真实 float 走 sound(wind) 不再 magicHit；非 wind 魔法/物理伤害零回归",
      C2.raidFloat?.types?.includes("wind") && C2.raidFloat.attack === "magic"
      && C2.raidCalls.includes("impact:wind") && C2.raidCalls.includes("sound:wind")
      && !C2.raidCalls.includes("magicHit")
      && C2.magicCalls.includes("magicHit") && !C2.magicCalls.includes("sound:wind")
      && C2.physCalls.includes("floatSfx:damage"), C2);

    // C3 风杀真实 useCard 链：速度结算 / 风属性 / 特效序列 / 削命毒花 / clearPlayFlags
    const C3 = await page.evaluate(() => {
      const W = window, st = W.state, b = W.__b, m = W.__m;
      W.__base();
      const card = { ...(W.GameDataCards.eliteCards.find(c => c.name === "风杀") || {}) };
      delete card.noIntentCost; card.ignoreResponse = false;
      m.hand = [card]; m.intent = 3;
      const v = b.allies[0]; v.hp = 50000; v.maxHp = 50000; v.stats.maxHp = 50000;
      const ok = W.BattleSystem.useCard(st, m, v, card);
      const floats = (b.floats || []).filter(x => x.kind === "damage");
      const spy = W.__fxSpy();
      W.BattleDamageFX.impact(floats[0]);
      const calls = spy.calls.slice(); spy.off();
      const before = { ign: card.ignoreResponse, tmp: card._tempIgnoreResponse };
      W.BattleCardCleanup.clearPlayFlags(card);
      return { ok, floats: floats.map(x => ({ types: x.damageTypes, attack: x.attackType,
          magic: x.magicDamage, value: x.value })), calls,
        lead: W.BattleDamageFX.leadTime(floats[0]),
        lost: v.maxHpLost, max: v.maxHp, before,
        after: { ign: card.ignoreResponse, tmp: card._tempIgnoreResponse },
        logs: W.__logs().slice(0, 8) };
    });
    ck("C3 风杀真实 useCard：风属性伤害 + 专属音效 + 风刃/magic 双特效序列 + 削命毒花削上限 + 临时标记清零",
      C3.floats[0]?.types?.includes("wind")
      && C3.calls.includes("sound:wind") && !C3.calls.includes("magicHit")
      && C3.lead > 70 && C3.lost > 0
      && C3.logs.some(x => /无法使用响应牌响应本次杀/.test(x))
      && C3.logs.some(x => /削命毒花把\d+点伤害改为削减/.test(x))
      && C3.logs.some(x => /使用♥风杀/.test(x))
      && !C3.after.ign && !C3.after.tmp, C3);

    // C4 花妖秘药玩家真实出牌链（选牌 → 死亡目标 → 确认）
    const C4 = await page.evaluate(() => {
      const W = window, st = W.state, b = W.__b;
      W.__base();
      const ally = b.allies[0], dead = b.allies[1];
      dead.hp = 0; dead.maxHp = 60000; dead.stats.maxHp = 60000;
      dead.stats.handLimit = 6; dead.hand = []; dead.deathShown = true;
      dead.statuses = ["待复活"];
      const elixir = { name: "花妖秘药", type: "consume", suit: "♥",
        flowerElixir: true, allyTarget: true, noIntentCost: true };
      ally.hand = [elixir]; b.activeUid = ally.uid;
      const sel = W.BattleSystem.selectCard(st, 0);
      const tgt = W.BattleSystem.chooseTarget(st, dead.uid);
      const played = W.BattleSystem.playSelectedCard(st);
      const canNoDead = (() => { dead.hp = 18000;
        return W.BattleSystem.canPlay(ally, { ...elixir }, b); })();
      return { sel, tgt, played, hp: dead.hp, hand: dead.hand.length,
        statuses: dead.statuses.slice(), handAfter: ally.hand.length, canNoDead,
        logs: W.__logs().slice(0, 6) };
    });
    ck("C4 花妖秘药玩家真实出牌链：选中死亡友方、复活 30% 补满 6 张、清待复活、无死者置灰",
      C4.sel && C4.tgt && C4.played && C4.hp === 18000 && C4.hand === 6
      && C4.statuses.length === 0 && C4.handAfter === 0 && !C4.canNoDead, C4);

    // C5 花妖王座真实 useCard：消耗牌改弃牌堆 + 摸 1
    const C5 = await page.evaluate(() => {
      const W = window, st = W.state, b = W.__b, m = W.__m;
      W.__base();
      const card = { name: "愈魔瓶", type: "consume", suit: "♥", noIntentCost: true };
      m.hand = [card];
      const draw = [], piles = [];
      const od = W.BattleSystem.draw, op = W.BattleCards.put;
      W.BattleSystem.draw = function (...a) { draw.push(a[1]); return od.apply(this, a); };
      W.BattleCards.put = function (...a) { piles.push(a[3]); return op.apply(this, a); };
      const ok = W.BattleSystem.useCard(st, m, m, card);
      W.BattleSystem.draw = od; W.BattleCards.put = op;
      const voidPile = W.DemonCastleMavicaSkills.redirectUsedConsumable(b, m,
        { name: "虚无牌", type: "consume", void: true }, "consumed");
      const zone = m.pileStats || m;
      const inDiscard = (zone.discard || []).some(c => c.name === "愈魔瓶");
      const inConsumed = (zone.consumed || []).some(c => c.name === "愈魔瓶");
      return { ok, draw, piles, voidPile, inDiscard, inConsumed,
        hand: m.hand.map(c => c.name),
        logs: W.__logs().slice(0, 6) };
    });
    ck("C5 花妖王座真实 useCard：消耗牌进弃牌堆并摸 1 张、虚无牌仍进消耗区（620 口径零回归）",
      C5.draw.includes(1) && C5.piles.length >= 1 && C5.inDiscard && !C5.inConsumed
      && C5.logs.some(x => /花妖王座触发，消耗牌改弃入弃牌堆并摸1张牌/.test(x))
      && C5.voidPile === "consumed", C5);

    // C6 削命毒花：群体杀不触发 / 护甲部分吸收按真实命中 / 上限归零死亡
    const C6 = await page.evaluate(() => {
      const W = window, st = W.state, b = W.__b, m = W.__m, K = W.__K;
      W.__base();
      const v = b.allies[0]; v.hp = 50000; v.maxHp = 50000; v.stats.maxHp = 50000;
      W.BattleSystem.damage(st, v, 240, "流星杀", m,
        K("流星杀", "♠", { sweep: true, allTargets: [v.uid], noIntentCost: true }));
      const sweep = { max: v.maxHp, lost: v.maxHpLost, hp: v.hp };
      W.__base();
      v.hp = 50000; v.maxHp = 50000; v.stats.maxHp = 50000; v.block = 100;
      W.BattleSystem.damage(st, v, 240, "杀（普攻）", m, K("杀（普攻）", "♥"));
      const partial = { max: v.maxHp, lost: v.maxHpLost,
        logs: W.__logs().filter(x => /削命毒花/.test(x)) };
      W.__base();
      v.hp = 200; v.maxHp = 200; v.stats.maxHp = 200;
      W.BattleSystem.damage(st, v, 480, "杀（普攻）", m, K("杀（普攻）", "♥"));
      const lethal = { hp: v.hp, max: v.maxHp,
        logs: W.__logs().filter(x => /生命最大值降至0|削减/.test(x)) };
      return { sweep, partial, lethal };
    });
    ck("C6 削命毒花三类边界：群体杀照常扣血不削上限、护甲部分吸收按 480 点削上限、上限归零即死",
      C6.sweep.max === 50000 && C6.sweep.lost === undefined && C6.sweep.hp < 50000
      && C6.partial.lost === 480 && C6.partial.max === 49520
      && C6.partial.logs.some(x => /把480点伤害改为削减/.test(x))
      && C6.lethal.max === 0 && C6.lethal.hp === 0, C6);

    // C7 阿娜温女王母乳：限一次 + 全队恢复 + 多队友植物共体叠加 + 时停守卫
    const C7 = await page.evaluate(async () => {
      const W = window, st = W.state, b = W.__b, m = W.__m, T = W.__T;
      W.__base();
      const mate = { uid: "e-mate", name: "精灵忍者", side: "enemy", hp: 1000,
        maxHp: 2000, stats: { maxHp: 2000, handLimit: 3 }, hand: [], block: 0,
        skills: [], battleRelics: [] };
      b.enemies.push(mate);
      m.hp = m.maxHp - 500;
      m.hand = [T("♥1", "♥"), T("♥2", "♥"), T("♥3", "♥")];
      const milk = W.DemonCastleMavicaSkills.alwenQueenMilk(st, m);
      const after = { milk, mHp: m.hp, mateHp: mate.hp, flag: !!m.usedAlwenQueenMilk,
        hand: m.hand.map(c => c.name),
        logs: W.__logs().filter(x => /母乳|植物共体/.test(x)) };
      const blocked = W.SkillOncePerTurn.blocked(m, W.__milkCard(), b);
      W.BattleTurnState.resetBeginTurn(m, b, 2);
      const cleared = !m.usedAlwenQueenMilk && !W.SkillOncePerTurn.blocked(m, W.__milkCard(), b);
      // 时停守卫：专用结算直调入口同样禁用
      const ots = W.MieryulaTimeStop;
      W.MieryulaTimeStop = { isSkillDisabled: () => true };
      m.hand = [T("♥1", "♥"), T("♥2", "♥")];
      const stopped = W.DemonCastleMavicaSkills.alwenQueenMilk(st, m);
      W.MieryulaTimeStop = ots;
      b.enemies.pop();
      return { after, blocked, cleared, stopped };
    });
    ck("C7 母乳全队恢复含多队友植物共体叠加、限一次置灰/清零、时停直调守卫",
      C7.after.milk && C7.after.mHp > 2260 && C7.after.mateHp > 1000
      && C7.after.flag && C7.after.logs.some(x => /植物共体触发/.test(x))
      && C7.blocked && C7.cleared && C7.stopped === false, C7);

    // C8 专属 AI：母乳优先 / 秘药优先 / 时停守卫 / 无对交回通用链
    const C8 = await page.evaluate(async () => {
      const W = window, st = W.state, b = W.__b, m = W.__m, T = W.__T;
      W.__base();
      const ctx = { canPlay: () => true };
      m.hp = m.maxHp - 500;
      m.hand = [T("♥1", "♥"), T("♥2", "♥")];
      const milk = W.DemonCastleMavicaAI.aiMove(st, m, b.enemies, b.allies, m.hand,
        () => true, ctx);
      const ots = W.MieryulaTimeStop;
      W.MieryulaTimeStop = { isSkillDisabled: () => true };
      const stopped = W.DemonCastleMavicaAI.aiMove(st, m, b.enemies, b.allies, m.hand,
        () => true, ctx);
      W.MieryulaTimeStop = ots;
      // 无同花色对：真实 choose + autoEnemy 零空转
      W.__base();
      m.hand = [T("♥1", "♥"), T("♠2", "♠"), W.__K("杀", "♠")];
      b.allies[0].hp = 40000;
      const choose = W.BattleAI.choose(b, m, W.BattleSystem.canPlay);
      const plays = [], run = W.__auto(plays);
      await run();
      return { milk: milk?.card?.name, milkTarget: milk?.target?.uid,
        stopped, choose: choose?.card?.name, plays: plays.slice(0, 10), playsN: plays.length };
    });
    ck("C8 专属 AI 母乳带合法 target / 时停休眠 / 无同花色对时通用 AI 正常出牌零空转",
      C8.milk === "阿娜温女王母乳" && !!C8.milkTarget && C8.stopped === null
      && !/阿娜温女王母乳/.test(C8.choose || "") && C8.playsN > 0 && C8.playsN < 48
      && !C8.plays.includes("阿娜温女王母乳"), C8);

    // C9 飞叶快刀：同名牌抵消 / 战斗锁定守卫 / 时停守卫
    const C9 = await page.evaluate(() => {
      const W = window, st = W.state, b = W.__b, m = W.__m, T = W.__T;
      W.__base();
      m.hand = [T("快刀牌", "♠")]; b.allies[0].hand = [T("快刀牌", "♥")];
      W.DemonCastleMavicaSkills.onEnemyTurnStart(st, b.allies[0]);
      const offset = { mHand: m.hand.length, aHand: b.allies[0].hand.length,
        logs: W.__logs().filter(x => /飞叶快刀/.test(x)) };
      W.__base();
      m.hand = [T("快刀牌", "♠")]; b.locked = true;
      W.DemonCastleMavicaSkills.onEnemyTurnStart(st, b.allies[0]);
      const locked = { mHand: m.hand.length, logs: W.__logs().length };
      W.__base();
      m.hand = [T("快刀牌", "♠")];
      const ots = W.MieryulaTimeStop;
      W.MieryulaTimeStop = { isSkillDisabled: () => true };
      W.DemonCastleMavicaSkills.onEnemyTurnStart(st, b.allies[0]);
      const stopped = { mHand: m.hand.length, logs: W.__logs().length };
      W.MieryulaTimeStop = ots;
      return { offset, locked, stopped };
    });
    ck("C9 飞叶快刀同名牌抵消 / b.locked 守卫 / 时停守卫三边界",
      C9.offset.mHand === 0 && C9.offset.aHand === 0
      && C9.offset.logs.some(x => /同名.*抵消飞叶快刀/.test(x))
      && C9.locked.mHand === 1 && C9.locked.logs === 0
      && C9.stopped.mHand === 1 && C9.stopped.logs === 0, C9);

    const bad = errors.filter(e => !/favicon|404 \(Not Found\)|net::ERR_FILE_NOT_FOUND/.test(e));
    ck("C10 零 JS 错误", bad.length === 0, bad.slice(0, 5));
    console.log(`\n624 玛薇卡终轮复查实机 ${R.filter(x => x[1]).length} / ${R.length}`);
    await br.close();
    process.exit(R.every(x => x[1]) ? 0 : 1);
  } catch (e) {
    console.error("FATAL", e);
    await br.close();
    process.exit(1);
  }
})();
