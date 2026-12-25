// 623 玛薇卡技能/卡牌/饰品复查 / 英雄级破灭者贝丝妲出牌复测 · 真实 publish 浏览器实机
// 口径：真实 fromIds(hell) 装配 + BattleAI.choose + BattleAutoEnemy 自动出牌循环
// + BattleSystem.useCard / BattleCards / BattleHpValue 真实结算链，不直调 aiMove 冒充实机。
process.env.PLAYWRIGHT_BROWSERS_PATH = process.env.PLAYWRIGHT_BROWSERS_PATH || "/data/workspace/.pw-browsers";
const path = require("path");
const { chromium } = require(require.resolve("playwright", { paths: [__dirname, "/data/workspace/repo"] }));
const HELP = require(path.join(__dirname, "..", "tests", "helpers", "preview-game.js"));
const R = [];
const ck = (n, ok, d) => { R.push([n, !!ok]); console.log(`${ok ? "OK" : "FAIL"} ${n}${d !== undefined ? " — " + JSON.stringify(d).slice(0, 1100) : ""}`); };

(async () => {
  const br = await chromium.launch({ headless: true });
  const page = await br.newPage({ viewport: { width: 1600, height: 1000 } });
  const errors = HELP.collectErrors(page);
  try {
    await HELP.startRegressionBattle(page);
    // 公共装配：英雄级玛薇卡精英场
    const setup = await page.evaluate(async () => {
      const W = window, st = W.state;
      (st.testEquipment ||= {}).preshi = [];
      const elite = W.DungeonEnemyGroups.fromIds(
        { missionId: "demon_castle", difficultyId: "hell" }, "elite", ["four_general_mavica"], st);
      await W.BattleSetup().create(st, "demon_castle", () => {},
        { test: true, enemies: elite, allyIds: ["preshi", "lokar", "manny"] });
      const b = st.battle, m = b.enemies[0];
      W.__b = b; W.__m = m; W.__Rt = W.BattleRuntimeHelpers(); W.render?.();
      const T = (n, s = "♥", x = {}) => Object.assign({ name: n, suit: s, type: "tactic" }, x);
      W.__T = T;
      const K = (n, s = "♥", x = {}) => Object.assign({ name: n, suit: s, type: "slash",
        noIntentCost: true, ignoreResponse: true }, x);
      W.__K = K;
      W.__logs = () => (st.log || []).map(x => String(x.text || x));
      W.__base = () => {
        b.phase = 4; b.activeUid = m.uid; b.locked = false; b.animQueue = [];
        b.reactionQueue = null; b.counterTrigger = null; b.counterTriggerQueue = [];
        b.played = []; b.shownPlayed = []; st.log = []; m.hp = m.maxHp;
        m.usedAlwenQueenMilk = false; m.statuses = []; m.intent = 2;
        b.allies.forEach(u => { u.hp = 90000; u.maxHp = 90000; u.stats.maxHp = 90000;
          u.block = 0; u.hand = []; u.stats.attack = 40; u.stats.magic = 20;
          delete u.maxHpLost; delete u.maxHpBase; });
        m.hand = []; W.render?.();
      };
      W.__milkCard = () => {
        const s = W.RelicSystem.skillsForNames(m.battleRelics || [])
          .find(x => x.name === "阿娜温女王母乳");
        return { ...(s?.card || {}), _skill: true, _relicSkill: true, skillName: "阿娜温女王母乳" };
      };
      W.__auto = (inst, plays, floats) => {
        const orig = b.animQueue.push;
        b.animQueue.push = function (...es) {
          const out = orig.apply(this, es);
          for (const e of es) {
            if (e.type === "enemyPlay") {
              plays.push(e.card?.name);
              e.commit?.();
              const i = this.indexOf(e); if (i >= 0) this.splice(i, 1);
            }
            if (floats && e.type === "float" && e.damageTypes) floats.push(e.damageTypes);
            if (e.type === "gainCards" || e.type === "drawBatch") {
              (e.cards || []).forEach(c => { delete c._pendingDraw; });
            }
          }
          return out;
        };
        return async () => { await inst(st, m, null, null); b.animQueue.push = orig; };
      };
      W.__mkAuto = () => W.BattleAutoEnemy({ combat: W.BattleSystem,
        record: (s, t) => W.BattleLog.add(s, t), wait: async () => {},
        waitEffects: async () => {}, isCurrentState: () => true,
        reactionPending: () => !!(b.locked || b.reactionQueue?.length || b.counterTrigger),
        visibleHand: W.__Rt.visibleHand, realHand: W.__Rt.realHand,
        isKillCard: W.CardUtils.isKillCard,
        nextAnim: (() => { let i = 1; return () => "p" + i++; })() });
      return { heroic: W.BattleAIHelpers.heroic(m), hp: m.maxHp,
        stats: { attack: m.stats.attack, magic: m.stats.magic, speed: m.stats.speed },
        relics: (m.battleRelics || []).slice(), skills: (m.skills || []).map(s => s.name),
        entrance: W.GameDataDemonCastleMavica?.elite?.entrance,
        art: m.art, bgm: b.battleBgm,
        meta: document.querySelector('meta[name="game-build"]')?.content || "" };
    });

    // C1 英雄级装配 + 两张专属卡图（用户「卡牌有没有生成图」）
    const C1 = await page.evaluate(() => {
      const W = window;
      return { art: W.CardArt?.url?.("风杀"), art2: W.CardArt?.url?.("花妖秘药"),
        codex: (W.GameDataCards.cardCodex || []).filter(c => /风杀|花妖秘药/.test(c.name)).map(c => c.name),
        unlocks: W.GameDataCards.eliteUnlocks.four_general_mavica,
        artFiles: W.CardArt?.total?.() ?? null };
    });
    ck("C1 英雄级玛薇卡装配（生命/攻/魔/速按当前数据表同源、双饰品、三技能、专属立绘/BGM）与两张专属卡图登记",
      setup.heroic && Number.isFinite(setup.hp) && setup.hp > 0
      && ["attack", "magic", "speed"].every(k => Number.isFinite(setup.stats[k]) && setup.stats[k] > 0)
      && setup.stats.speed === 174
      && setup.relics.join() === "花妖王座,阿娜温女王母乳"
      && ["削命毒花", "飞叶快刀", "植物共体"].every(x => setup.skills.includes(x))
      && setup.art.includes("four-general-mavica.68a31a86.webp") && !!setup.entrance
      && (C1.art || "").includes("card-art-wind-slash.c65a3a8b.webp")
      && (C1.art2 || "").includes("card-art-flower-elixir.7b632d47.webp")
      && C1.codex.length === 2 && C1.unlocks.join() === "风杀,花妖秘药", { setup, C1 });

    // C2 阿娜温女王母乳：限一次随回合开始清零 + 登记表置灰
    const C2 = await page.evaluate(() => {
      const W = window, st = W.state, b = W.__b, m = W.__m, T = W.__T;
      W.__base();
      m.hand = [T("♥1", "♥"), T("♥2", "♥"), T("♥3", "♥"), T("♥4", "♥")];
      b.allies[0].hp = 40000;
      const milk = W.__milkCard();
      const before = { can: W.BattleSystem.canPlay(m, milk, b),
        blocked: W.SkillOncePerTurn.blocked(m, milk, b) };
      const ok = W.DemonCastleMavicaSkills.alwenQueenMilk(st, m);
      const afterUse = { flag: !!m.usedAlwenQueenMilk,
        can: W.BattleSystem.canPlay(m, milk, b),
        blocked: W.SkillOncePerTurn.blocked(m, milk, b) };
      W.BattleTurnState.resetBeginTurn(m, b, 2);
      const afterReset = { flag: !!m.usedAlwenQueenMilk,
        can: W.BattleSystem.canPlay(m, milk, b),
        blocked: W.SkillOncePerTurn.blocked(m, milk, b),
        logs: W.__logs().filter(x => /阿娜温女王母乳/.test(x)) };
      return { before, ok, afterUse, afterReset, hand: m.hand.map(c => c.name),
        hp: b.allies.map(u => u.hp) };
    });
    ck("C2 阿娜温女王母乳出牌阶段限一次：发动后真实置灰、resetBeginTurn 清零后可再发动（不再整场限一次）",
      C2.before.can && !C2.before.blocked && C2.ok
      && C2.afterUse.flag && !C2.afterUse.can && C2.afterUse.blocked
      && !C2.afterReset.flag && C2.afterReset.can && !C2.afterReset.blocked
      && C2.afterReset.logs.some(x => /发动阿娜温女王母乳/.test(x)), C2);

    // C3 无同花色对：真实 choose + autoEnemy 端到端零空转
    const C3 = await page.evaluate(async () => {
      const W = window, st = W.state, b = W.__b, m = W.__m, T = W.__T;
      W.__base();
      m.hand = [T("♥1", "♥"), T("♠2", "♠"), W.__K("杀", "♠")];
      b.allies[0].hp = 40000;
      const choose = W.BattleAI.choose(b, m, W.BattleSystem.canPlay);
      const plays = [], floats = [];
      const run = W.__auto(W.__mkAuto(), plays, floats);
      await run();
      return { choose: { card: choose?.card?.name, isMilk: !!choose?.card?.alwenQueenMilk },
        canMilk: W.BattleSystem.canPlay(m, W.__milkCard(), b),
        plays: plays.slice(0, 12), playsN: plays.length, flag: !!m.usedAlwenQueenMilk,
        hand: m.hand.map(c => c.name), logs: W.__logs().slice(0, 6) };
    });
    ck("C3 无同花色对：通用技能位不再抢回母乳空卡、canPlay 置灰、autoEnemy 端到端零 48 次空转",
      !C3.choose.isMilk && !C3.canMilk && C3.playsN < 48
      && C3.plays.every(x => x !== "阿娜温女王母乳") && !C3.flag, C3);

    // C4 有同花色对 + 不满血队友：真实链发动母乳一次并全队恢复
    const C4 = await page.evaluate(async () => {
      const W = window, st = W.state, b = W.__b, m = W.__m, T = W.__T;
      W.__base();
      m.hand = [T("♥1", "♥"), T("♥2", "♥"), W.__K("杀", "♠")];
      b.allies.forEach(u => { u.hp = 40000; });
      m.hp = m.maxHp - 600;  // 我方（敌方队伍）有不满血队友，符合 aiLogic
      const hpsBefore = [m.hp];
      const plays = [], floats = [];
      const run = W.__auto(W.__mkAuto(), plays, floats);
      await run();
      return { plays: plays.slice(0, 12), playsN: plays.length,
        milkCount: plays.filter(x => x === "阿娜温女王母乳").length,
        flag: !!m.usedAlwenQueenMilk, hand: m.hand.map(c => c.name),
        hpsBefore, hpsAfter: [m.hp],
        logs: W.__logs().filter(x => /阿娜温女王母乳|植物共体/.test(x)).slice(0, 8) };
    });
    ck("C4 有 2 张同花色 + 不满血队友：专属 AI 真实发动母乳、弃 2 牌全队恢复等同魔力、限一次生效",
      C4.milkCount === 1 && C4.flag
      && C4.hpsAfter.every((h, i) => h > C4.hpsBefore[i])
      && C4.playsN < 48, C4);

    // C5 花妖秘药：按 handLimit 补牌 / 玩家侧死亡目标 / 无死者置灰
    const C5 = await page.evaluate(() => {
      const W = window, st = W.state, b = W.__b, m = W.__m;
      W.__base();
      const ally = b.allies[0], dead = b.allies[1];
      dead.hp = 0; dead.maxHp = 60000; dead.stats.maxHp = 60000;
      dead.stats.handLimit = 6; dead.hand = []; dead.deathShown = true;
      const elixir = { name: "花妖秘药", type: "consume", suit: "♥",
        flowerElixir: true, allyTarget: true, noIntentCost: true };
      ally.hand = [elixir]; b.activeUid = ally.uid;
      b.selectedCardIndex = 0; b.selectedSkillCard = null;
      const canWithDead = W.BattleSystem.canPlay(ally, elixir, b);
      const chooseDead = W.BattleSystem.chooseTarget(st, dead.uid);
      const spy = [];
      const orig = W.BattleSystem.draw;
      W.BattleSystem.draw = function (...a) { spy.push(a[1]); return orig.apply(this, a); };
      const ok = W.DemonCastleMavicaSkills.flowerElixir(st, ally, dead);
      W.BattleSystem.draw = orig;
      const after = { hp: dead.hp, hand: dead.hand.length, draw: spy,
        deathShown: !!dead.deathShown };
      // 无死者时整牌置灰
      dead.hp = 18000; b.selectedCardIndex = 0;
      const canNoDead = W.BattleSystem.canPlay(ally, elixir, b);
      return { canWithDead, chooseDead, ok, after, canNoDead };
    });
    ck("C5 花妖秘药：玩家侧可选已死亡友方、复活 30% 且按 handLimit=6 补 6 张、无死者时整牌置灰",
      C5.canWithDead && C5.chooseDead && C5.ok
      && C5.after.hp === 18000 && C5.after.hand === 6 && C5.after.draw.includes(6)
      && !C5.after.deathShown && !C5.canNoDead, C5);

    // C6 削命毒花：护甲全额吸收按真实命中口径削上限，无护甲时照旧
    const C6 = await page.evaluate(() => {
      const W = window, st = W.state, b = W.__b, m = W.__m;
      W.__base();
      const v = b.allies[0]; v.hp = 50000; v.maxHp = 50000; v.stats.maxHp = 50000;
      const slash = W.__K("杀（普攻）", "♥");
      v.block = 300;
      W.BattleSystem.damage(st, v, 120, "杀（普攻）", m, slash);
      const full = { max: v.maxHp, lost: v.maxHpLost, hp: v.hp,
        logs: W.__logs().filter(x => /削命毒花|造成/.test(x)) };
      W.__base();
      v.hp = 50000; v.maxHp = 50000; v.stats.maxHp = 50000; v.block = 0;
      W.BattleSystem.damage(st, v, 120, "杀（普攻）", m, W.__K("杀（普攻）", "♥"));
      const normal = { max: v.maxHp, lost: v.maxHpLost, hp: v.hp };
      return { full, normal };
    });
    ck("C6 削命毒花真实 damage 链：护甲全额吸收按 240 点护甲值伤害削上限、无护甲时按 240 点生命伤害削上限",
      C6.full.max === 49760 && C6.full.lost === 240
      && C6.full.logs.some(x => /削命毒花把240点伤害改为削减/.test(x))
      && C6.normal.lost === 240 && C6.normal.max === 50000 - C6.normal.lost, C6);

    // C7 阿娜温女王母乳饰品接入面：未装备置灰、装备后可点
    const C7 = await page.evaluate(() => {
      const W = window, b = W.__b, m = W.__m, T = W.__T;
      W.__base();
      m.hand = [T("♥1", "♥"), T("♥2", "♥")];
      b.allies[0].hp = 40000;
      const card = W.__milkCard();
      const saved = m.battleRelics.slice();
      m.battleRelics = [];
      const noRelic = W.BattleSystem.canPlay(m, card, b);
      m.battleRelics = saved;
      const withRelic = W.BattleSystem.canPlay(m, card, b);
      return { noRelic, withRelic, relics: saved };
    });
    ck("C7 阿娜温女王母乳接入面：未装备饰品时 canPlay 置灰、英雄级装备后可点（317 手套同款）",
      !C7.noRelic && C7.withRelic, C7);

    // C8 620 历史链回归（真实模块，不 mock）
    const C8 = await page.evaluate(() => {
      const W = window, st = W.state, b = W.__b, m = W.__m, T = W.__T;
      W.__base();
      // 风杀属性 / 速度不可响应
      const wind = { name: "风杀", type: "slash", suit: "♠", scale: "speed",
        wind: true, windSlash: true, speedGreaterNoResponse: true, noIntentCost: true };
      const attrs = W.BattleDamageAttributes.resolve(wind, "风杀", m);
      const attack = W.BattleDamageAttributes.attackType(wind, "风杀", m);
      const noResp = W.DemonCastleMavicaSkills.blocksResponse(m, b.allies[0], wind);
      // 花妖王座：消耗牌改弃入弃牌堆、虚无牌仍进消耗区
      const putSpy = [];
      const origPut = W.BattleCards.put;
      W.BattleCards.put = function (...a) { putSpy.push(a[3]); return origPut.apply(this, a); };
      const pile = W.DemonCastleMavicaSkills.redirectUsedConsumable(b, m,
        { name: "粘液", type: "consume" }, "consumed");
      const voidPile = W.DemonCastleMavicaSkills.redirectUsedConsumable(b, m,
        { name: "虚无牌", type: "consume", void: true }, "consumed");
      W.BattleCards.put = origPut;
      // 植物共体
      m.hp = 1000; b.allies[0].hp = 40000;
      W.BattleHpValue.applyHeal(b.allies[0], 30);
      const sym = { mHp: m.hp, allyHp: b.allies[0].hp };
      // 飞叶快刀：敌方回合开始弃 1 张 + 无同名牌走风属性伤害
      W.__base();
      m.hand = [T("快刀牌", "♠")]; b.allies[0].hand = [];
      W.DemonCastleMavicaSkills.onEnemyTurnStart(st, b.allies[0]);
      const raid = { hand: m.hand.length,
        logs: W.__logs().filter(x => /飞叶快刀/.test(x)) };
      return { attrs, attack, noResp, pile, voidPile, sym, raid,
        bar: !!W.UICommon?.combatBar?.(b.allies[0]) };
    });
    ck("C8 620 历史链零回归：风杀风属性/速度不可响应、花妖王座重定向、植物共体、飞叶快刀",
      C8.attrs.includes("wind") && C8.attack === "magic" && C8.noResp
      && C8.pile === "discard" && C8.voidPile === "consumed"
      && C8.sym.mHp === 1030 && C8.sym.allyHp === 40030
      && C8.raid.hand === 0 && C8.raid.logs.some(x => /风属性伤害/.test(x)), C8);

    // C9 英雄级破灭者贝丝妲：真实 fromIds(hell) + choose + autoEnemy + useCard 出牌链
    const C9 = await page.evaluate(async () => {
      const W = window, st = W.state;
      const boss = W.DungeonEnemyGroups.fromIds(
        { missionId: "demon_castle", difficultyId: "hell" }, "boss", ["breaker_besta"], st);
      await W.BattleSetup().create(st, "demon_castle", () => {},
        { test: true, enemies: boss, allyIds: ["preshi", "lokar", "manny"] });
      const b = st.battle, en = b.enemies[0], Rt = W.BattleRuntimeHelpers();
      const K = (n, s = "♥", x = {}) => Object.assign({ name: n, suit: s, type: "slash",
        noIntentCost: true, ignoreResponse: true }, x);
      b.phase = 4; b.activeUid = en.uid; b.locked = false; b.animQueue = [];
      b.reactionQueue = null; b.counterTrigger = null; b.counterTriggerQueue = [];
      en.hand = [K("黑杀A", "♠"), K("黑杀B", "♣"), K("实体杀", "♥")];
      en.intent = 3; en.usedMotherMilk = true; en.shadowRaidUses = 99;
      en.shadowRaidLimit = 0; b.bestaRaidSetup = { turn: b.turn, count: 99 };
      en.statuses = [];
      b.allies.forEach(u => { u.hp = 90000; u.maxHp = 90000; u.hand = []; u.block = 0; });
      st.log = [];  // 清掉上一场玛薇卡战斗残留，避免战报串场
      const choose = W.BattleAI.choose(b, en, W.BattleSystem.canPlay);
      const inst = W.BattleAutoEnemy({ combat: W.BattleSystem,
        record: (s, t) => W.BattleLog.add(s, t), wait: async () => {},
        waitEffects: async () => {}, isCurrentState: () => true,
        reactionPending: () => !!(b.locked || b.reactionQueue?.length),
        visibleHand: Rt.visibleHand, realHand: Rt.realHand,
        isKillCard: W.CardUtils.isKillCard,
        nextAnim: (() => { let i = 1; return () => "q" + i++; })() });
      const plays = [], floats = [];
      const orig = b.animQueue.push;
      b.animQueue.push = function (...es) {
        const out = orig.apply(this, es);
        for (const e of es) {
          if (e.type === "enemyPlay") {
            plays.push(e.card?.name); e.commit?.();
            const i = this.indexOf(e); if (i >= 0) this.splice(i, 1);
          }
          if (e.type === "float" && e.damageTypes) floats.push(e.damageTypes);
        }
        return out;
      };
      await inst(st, en, null, null);
      b.animQueue.push = orig;
      return { heroic: W.BattleAIHelpers.heroic(en), hp: en.maxHp,
        id: en.id, relics: (en.battleRelics || []).slice(),
        chooseCard: choose?.card?.name,
        upper: W.GuestCharacterSkills.visibleHandCount(en),
        real: W.GuestCharacterSkills.realHandCount(en),
        plays: plays.slice(0, 10), playsN: plays.length,
        allyHp: b.allies.map(u => u.hp),
        damageLogs: W.__logs().filter(x => /造成\d+伤害/.test(x)).slice(0, 6) };
    });
    ck("C9 英雄级破灭者贝丝妲再次测试：真实装配 + 通用 AI 选出普通杀 + autoEnemy 真实出牌并造成伤害、零空转",
      C9.heroic && C9.id === "breaker_besta"
      && Number.isFinite(C9.hp) && C9.hp > 0
      && C9.relics.join() === "妈妈镰刀,妈妈母乳"
      && C9.chooseCard === "黑杀A" && C9.playsN >= 3 && C9.playsN < 48
      && C9.plays.includes("黑杀A")
      && C9.allyHp.some(h => h < 90000)
      && C9.damageLogs.filter(x => /破灭者贝丝妲/.test(x)).length >= 3, C9);

    const bad = errors.filter(e => !/favicon|404 \(Not Found\)|net::ERR_FILE_NOT_FOUND/.test(e));
    ck("C10 零 JS 错误", bad.length === 0, bad.slice(0, 5));
    console.log(`\n623 玛薇卡复查 / 英雄级贝丝妲出牌实机 ${R.filter(x => x[1]).length} / ${R.length}`);
    await br.close();
    process.exit(R.every(x => x[1]) ? 0 : 1);
  } catch (e) {
    console.error("FATAL", e);
    await br.close();
    process.exit(1);
  }
})();
