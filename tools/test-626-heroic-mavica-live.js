// 626 测试玛薇卡英雄级 · 真实 publish 浏览器「真实英雄级战斗」实机
// 用户「测试玛薇卡英雄级」。与 598 英雄级艾恩同款本质：不再直调 aiMove /
// 注入式结算，而是真实英雄级装配（hell elite fromIds）+ 真实 BattleAI.choose
// + 真实 BattleAutoEnemy 自动出牌循环 + 真实 BattleSystem.useCard 结算链；
// 手牌只是「发给 AI 什么牌」，决策、扣淫气、伤害、标记、饰品与技能发动全部走产品代码。
// 620/623/624/625 的夹具式实机只验了函数存在与直调结算，本轮补齐真实决策链：
// 母乳 / 秘药两段前置、623 单一真相源防空转、625 风杀闪抵消、花妖王座消耗牌
// 重定向、飞叶快刀真实回合开始链、削命毒花与植物共体的英雄级实际效果。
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
    // ── A：真实英雄级装配 ──
    const A = await page.evaluate(async () => {
      const W = window, st = W.state;
      (st.testEquipment ||= {}).preshi = [];
      const elite = W.DungeonEnemyGroups.fromIds(
        { missionId: "demon_castle", difficultyId: "hell" }, "elite", ["four_general_mavica"], st);
      await W.BattleSetup().create(st, "demon_castle", () => {},
        { test: true, enemies: elite, allyIds: ["preshi", "lokar", "manny"] });
      const b = st.battle, m = b.enemies[0];
      W.__b = b; W.__m = m; W.__Rt = W.BattleRuntimeHelpers();
      W.__K = (n, s = "♥", x = {}) => Object.assign({ name: n, suit: s,
        type: "slash", noIntentCost: true, ignoreResponse: true }, x);
      W.__T = (n, s = "♥", x = {}) => Object.assign({ name: n, suit: s, type: "tactic" }, x);
      W.__C = (n, s = "♥", x = {}) => Object.assign({ name: n, suit: s, type: "consume" }, x);
      W.__logs = () => (st.log || []).map(x => String(x.text || x));
      W.__reset = (hand, intent = 3) => {
        b.phase = 4; b.activeUid = m.uid; b.locked = false; b.animQueue = [];
        b.reactionQueue = null; b.counterTrigger = null; b.counterTriggerQueue = [];
        b.played = []; b.shownPlayed = []; st.log = []; m.hp = m.maxHp;
        m.usedAlwenQueenMilk = false; m.statuses = []; m.intent = intent;
        b.floats = []; delete b._startPhaseToken;
        b.allies.forEach(u => { u.hp = 90000; u.maxHp = 90000;
          u.stats.maxHp = 90000; u.block = 0; u.hand = [];
          u.stats.attack = 40; u.stats.magic = 20; u.stats.speed = 30;
          u.noResponse = false; delete u.maxHpLost; delete u.maxHpBase;
          delete u.deathShown; u.statuses = []; });
        m.hand = hand.slice();
        W.render?.();
      };
      // 真实 BattleAutoEnemy（598 同款）：hook animQueue.push 直接 commit enemyPlay，
      // choose / canPlay / useCard / checkEnd 全部产品代码。
      W.__runAuto = () => {
        let nextAnim = 1, steps = 0;
        const inst = W.BattleAutoEnemy({ combat: W.BattleSystem,
          record: (s, t) => W.BattleLog.add(s, t), wait: async () => {},
          waitEffects: async () => {}, isCurrentState: () => true,
          reactionPending: () => !!(b.locked || b.reactionQueue?.length || b.counterTrigger),
          isKillCard: W.CardUtils.isKillCard, nextAnim: () => nextAnim++ });
        const plays = [], origPush = b.animQueue.push;
        b.animQueue.push = function (...es) {
          const r = origPush.apply(this, es);
          for (const e of es) if (e.type === "enemyPlay" && e.commit) {
            steps++; plays.push({ card: e.card?.name, skill: !!e.card?._skill,
              target: e.targetUid, intentBefore: m.intent });
            e.commit(); plays[plays.length - 1].intentAfter = m.intent;
            const i = this.indexOf(e); if (i >= 0) this.splice(i, 1);
          }
          return r;
        };
        return inst(st, m, null, null).then(() => {
          b.animQueue.push = origPush;
          return { plays, steps, finalIntent: m.intent,
            hand: m.hand.map(c => c.name), used: !!m.usedAlwenQueenMilk,
            mHp: m.hp, hps: b.allies.map(u => u.hp),
            maxes: b.allies.map(u => u.maxHp),
            lost: b.allies.map(u => u.maxHpLost),
            logs: W.__logs().slice(0, 60), animLeft: b.animQueue.length,
            locked: b.locked,
            discard: (m.pileStats?.discard || []).map(c => c.name),
            consumed: (m.pileStats?.consumed || []).map(c => c.name) };
        });
      };
      W.render?.();
      const imgEls = [...document.querySelectorAll(".unit-art img")];
      await Promise.all(imgEls.map(x => x.complete ? null : new Promise(r => {
        x.onload = r; x.onerror = r; setTimeout(r, 3000);
      })));
      const imgs = imgEls.map(x => ({ src: x.getAttribute("src"), w: x.naturalWidth }));
      return {
        ids: elite.map(e => e.id), heroic: W.BattleAIHelpers.heroic(m),
        scale: { hp: m.maxHp, attack: m.stats.attack, magic: m.stats.magic,
          speed: m.stats.speed },
        skills: (m.skills || []).map(s => s.name), relics: (m.battleRelics || []).slice(),
        art: m.art, bgm: m.bgm, battleBgm: b.battleBgm,
        track: W.GameBGM.battleTrack(b.missionId, b.enemies),
        mImg: imgs.filter(x => /four-general-mavica/.test(x.src || "")),
        windArt: W.CardArt?.url?.({ name: "风杀", type: "slash" }),
        elixirArt: W.CardArt?.url?.({ name: "花妖秘药", type: "consume" }),
        chain: { autoEnemy: typeof W.BattleAutoEnemy, choose: typeof W.BattleAI.choose,
          canPlay: typeof W.BattleSystem.canPlay, useCard: typeof W.BattleSystem.useCard,
          aiMove: typeof W.DemonCastleMavicaAI?.aiMove },
      };
    });
    ck("A0 真实链装配：BattleAutoEnemy / BattleAI.choose / canPlay / useCard / 玛薇卡专属 aiMove 均为产品模块",
      Object.values(A.chain).every(x => x === "function"), A.chain);
    ck("A1 真实英雄级装配：hell elite 固定四大将玛薇卡、300% 属性（2760/162/186/174）、双饰品、三技能、heroic 判据",
      A.ids.join() === "four_general_mavica" && A.heroic === true
      && A.scale.hp === 2760 && A.scale.attack === 162
      && A.scale.magic === 186 && A.scale.speed === 174
      && A.relics.join() === "花妖王座,阿娜温女王母乳"
      && ["削命毒花", "飞叶快刀", "植物共体"].every(x => A.skills.includes(x)), A);
    ck("A2 英雄级立绘真实渲染 / 专属 BGM 落到 battleBgm 与 battleTrack / 两张 384×384 卡图",
      A.mImg.length === 1 && A.mImg[0].w > 0
      && A.bgm === "./assets/new-bgm/four-general-mavica.c2dec02f.ogg"
      && A.battleBgm === A.bgm && A.track === A.bgm
      && (A.windArt || "").includes("card-art-wind-slash.c65a3a8b.webp")
      && (A.elixirArt || "").includes("card-art-flower-elixir.7b632d47.webp"), A);

    // ── B：真实 BattleAutoEnemy 端到端（598 同款）──
    const B = await page.evaluate(async () => {
      const W = window, st = W.state, b = W.__b, m = W.__m;
      const K = W.__K, T = W.__T, reset = W.__reset, runAuto = W.__runAuto;
      const out = {};
      // B1 母乳：2 张同花色 + 不满血队友 → 专属 AI 抢在通用饰品技能位之前返回母乳卡
      reset([T("♥1", "♥"), T("♥2", "♥"), K("杀（普攻）", "♠")]);
      m.hp = m.maxHp - 500;
      const mate = { uid: "e-mate", side: "enemy", name: "精灵忍者", hp: 1000,
        maxHp: 2000, stats: { maxHp: 2000 }, hand: [], block: 0, skills: [],
        battleRelics: [], statuses: [], deck: [], discard: [] };
      b.enemies.push(mate);
      const mv = W.BattleAI.choose(b, m, W.BattleSystem.canPlay);
      out.choose = { card: mv?.card?.name, milk: !!mv?.card?.alwenQueenMilk,
        skill: !!mv?.card?._skill, target: mv?.target?.uid };
      out.milk = await runAuto();
      out.milk.mateHp = mate.hp;
      b.enemies.pop();
      // B2 秘药：死亡队友 → 复活 30%、补至手牌上限、王座改弃入弃牌堆并摸 1
      reset([{ name: "花妖秘药", type: "consume", suit: "♥",
        flowerElixir: true, allyTarget: true, noIntentCost: true },
        K("杀（普攻）", "♠")]);
      const dead = { uid: "e-mate", side: "enemy", name: "精灵忍者", hp: 1000,
        maxHp: 2000, stats: { maxHp: 2000, handLimit: 6 }, hand: [], block: 0,
        skills: [], battleRelics: [], statuses: [], discard: [], deathShown: true,
        deck: Array.from({ length: 10 }, (_, i) => ({ name: "补牌" + i,
          suit: "♠", type: "tactic" })) };
      b.enemies.push(dead); dead.hp = 0;
      const mv2 = W.BattleAI.choose(b, m, W.BattleSystem.canPlay);
      out.elixirChoose = { card: mv2?.card?.name, elixir: !!mv2?.card?.flowerElixir,
        target: mv2?.target?.uid };
      out.elixir = await runAuto();
      out.elixir.dead = { hp: dead.hp, hand: dead.hand.length,
        deathShown: dead.deathShown,
        pileDiscard: (dead.pileStats?.discard || []).length };
      b.enemies.pop();
      // B3 无同花色对：623 单一真相源 → 不返回发动不了的卡、零空转
      reset([T("♥1", "♥"), T("♠2", "♠"), K("杀（普攻）", "♣")]);
      m.hp = m.maxHp - 500;
      const mv3 = W.BattleAI.choose(b, m, W.BattleSystem.canPlay);
      out.noPair = await runAuto();
      out.noPairChoose = { card: mv3?.card?.name, milk: !!mv3?.card?.alwenQueenMilk };
      // B4 风杀真实打出：全员有闪 → 625 闪抵消；无闪 → 削命毒花按速度削上限
      out.wind = {};
      const wind = () => Object.assign({},
        W.GameDataCards.eliteCards.find(c => c.name === "风杀"),
        { noIntentCost: true });
      for (const mode of ["dodge", "hit", "deflect"]) {
        reset([wind(), K("杀（普攻）", "♠")]);
        b.allies.forEach(u => { u.hand = mode === "dodge"
          ? [{ name: "闪", type: "response", suit: "♥" },
            { name: "闪", type: "response", suit: "♦" }]
          : mode === "deflect"
            ? [{ name: "弹反", type: "response", suit: "♥", deflect: true }] : []; });
        const res = await runAuto();
        out.wind[mode] = { plays: res.plays, maxes: res.maxes, lost: res.lost,
          hands: b.allies.map(u => u.hand.map(c => c.name)),
          logs: res.logs.slice(0, 12), steps: res.steps };
      }
      // B5 花妖王座：真实消耗牌（生命之泉）被 AI 打出 → 改弃入弃牌堆 + 摸 1
      const spring = { name: "生命之泉", type: "consume", suit: "♥",
        healScale: "magic", teamHealPct: 0.3, targetless: true, noIntentCost: true };
      reset([spring, K("杀（普攻）", "♠")]);
      m.hp = Math.floor(m.maxHp * 0.4);
      out.throne = await runAuto();
      out.throne.throneLogs = out.throne.logs.filter(x => /花妖王座/.test(x));
      // B6 真实 beginTurn 链：飞叶快刀（无同名牌 / 有同名牌抵消）
      const Rt = W.__Rt;
      const TS = W.BattleTurnStart({ active: Rt.active, allUnits: Rt.allUnits,
        combat: W.BattleSystem, draw: (u, n, bt) => W.BattleSystem.draw(u, n, bt),
        intentMax: Rt.intentMax, nextAnim: (() => { let i = 1; return () => "q" + i++; })(),
        nextRoundUnit: Rt.nextRoundUnit, tempAttack: Rt.tempAttack,
        turnDrawCount: Rt.turnDrawCount, record: (s, t) => W.BattleLog.add(s, t),
        waitEffects: async () => {}, getFinishTurn: () => async () => {},
        advanceToInput: async () => {} });
      out.raid = {};
      for (const same of [false, true]) {
        reset([T("快刀牌", "♠")]);
        const ally = b.allies[0];
        ally.hand = same ? [T("快刀牌", "♥")] : [];
        b.turn = 7; b.activeUid = ally.uid;
        b.roundOrder = [ally.uid]; b.roundIndex = 0;
        const got = TS.beginTurn(st, ally);
        out.raid[same ? "same" : "hit"] = { gotUid: got?.uid, gotSide: got?.side,
          mHand: m.hand.length, allyHp: ally.hp,
          allyHand: ally.hand.map(c => c.name),
          phase: b.phase, token: b._startPhaseToken,
          logs: W.__logs().filter(x => /飞叶快刀|同名牌/.test(x)),
          floats: (b.floats || []).filter(x => x.kind === "damage")
            .map(x => x.damageTypes), };
      }
      // B7 母乳 + 植物共体联动（真实统一治疗链、多队友）
      reset([T("♥1", "♥"), T("♥2", "♥")]);
      const mate2 = { uid: "e-mate2", side: "enemy", name: "精灵忍者", hp: 1000,
        maxHp: 2000, stats: { maxHp: 2000 }, hand: [], block: 0, skills: [],
        battleRelics: [], statuses: [], deck: [], discard: [] };
      b.enemies.push(mate2); m.hp = m.maxHp - 500;
      const milkOk = W.DemonCastleMavicaSkills.alwenQueenMilk(st, m);
      out.symbiosis = { milkOk, mHp: m.hp, mateHp: mate2.hp,
        logs: W.__logs().filter(x => /母乳|植物共体/.test(x)) };
      b.enemies.pop();
      // B8 时停按技能归属方：真实 choose 不返回母乳 / 秘药专属卡
      reset([T("♥1", "♥"), T("♥2", "♥"),
        { name: "花妖秘药", type: "consume", suit: "♥", flowerElixir: true,
          allyTarget: true, noIntentCost: true }]);
      m.hp = m.maxHp - 500;
      const dead2 = { uid: "e-mate3", side: "enemy", hp: 0, maxHp: 2000,
        stats: { maxHp: 2000 }, hand: [], skills: [] };
      b.enemies.push(dead2);
      const old = W.MieryulaTimeStop;
      W.MieryulaTimeStop = { isSkillDisabled: () => true };
      const mv8 = W.BattleAI.choose(b, m, W.BattleSystem.canPlay);
      W.MieryulaTimeStop = old;
      out.stopped = { card: mv8?.card?.name,
        milk: !!mv8?.card?.alwenQueenMilk, elixir: !!mv8?.card?.flowerElixir };
      b.enemies.pop();
      return out;
    });

    ck("B1 真实 choose 抢在通用饰品技能位前返回母乳卡；autoEnemy 发动后弃 2 同花色、全队恢复 186、植物共体联动、限一次、通用链继续出杀削生命上限",
      B.choose.card === "阿娜温女王母乳" && B.choose.milk && B.choose.skill
      && B.milk.plays.some(p => p.card === "阿娜温女王母乳")
      && B.milk.plays.some(p => p.card === "杀（普攻）")
      && B.milk.used && B.milk.mHp === 2632 && B.milk.mateHp === 1186
      && B.milk.logs.some(x => /弃置2张♥同花色牌，我方全体恢复186点生命/.test(x))
      && B.milk.logs.some(x => /植物共体触发，随精灵忍者恢复186点生命/.test(x))
      && B.milk.logs.some(x => /削命毒花把\d+点伤害改为削减/.test(x))
      && B.milk.lost.some(x => x > 0)
      && B.milk.steps === 2 && !B.milk.locked, {
        choose: B.choose, plays: B.milk.plays, mHp: B.milk.mHp,
        mateHp: B.milk.mateHp, steps: B.milk.steps });
    ck("B2 真实 choose 返回花妖秘药；复活 30% 生命、补至手牌上限 6 张、王座改弃入弃牌堆并摸 1 张",
      B.elixirChoose.card === "花妖秘药" && B.elixirChoose.elixir
      && B.elixirChoose.target === "e-mate"
      && B.elixir.plays.some(p => p.card === "花妖秘药")
      && B.elixir.dead.hp === 600 && B.elixir.dead.hand === 6
      && B.elixir.dead.deathShown === undefined
      && B.elixir.logs.some(x => /补齐至手牌上限，摸6张牌/.test(x))
      && B.elixir.logs.some(x => /复活并恢复30%生命（600）/.test(x))
      && B.elixir.logs.some(x => /花妖王座触发，消耗牌改弃入弃牌堆并摸1张牌/.test(x)), {
        choose: B.elixirChoose, plays: B.elixir.plays, dead: B.elixir.dead,
        logs: B.elixir.logs.slice(0, 12) });
    ck("B3 623 单一真相源：无同花色对时 choose 不返回发动不了的母乳卡、autoEnemy 零空转（不撞 48 次上限）",
      B.noPairChoose.milk === false && /杀/.test(B.noPairChoose.card || "")
      && B.noPair.plays.length === 1 && B.noPair.steps === 1
      && !B.noPair.logs.some(x => /自动行动达到上限/.test(x))
      && !B.noPair.locked, { choose: B.noPairChoose, plays: B.noPair.plays,
        steps: B.noPair.steps });
    ck("B4 真实 autoEnemy 打出风杀：有闪→625 闪抵消伤害0不削上限；无闪→削命毒花按速度削 174；弹反类响应牌仍被封",
      B.wind.dodge.plays.some(p => p.card === "风杀")
      && B.wind.dodge.logs.some(x => /自动使用闪，抵消一次伤害/.test(x))
      && B.wind.dodge.logs.some(x => /无法使用响应牌响应本次杀/.test(x))
      && !B.wind.dodge.logs.some(x => /的风杀对.*造成\d+伤害/.test(x))
      && B.wind.hit.plays.some(p => p.card === "风杀")
      && B.wind.hit.lost.some(x => x >= 174)
      && B.wind.hit.logs.some(x => /风杀对.*造成(174|348)伤害/.test(x))
      && B.wind.hit.logs.some(x => /削命毒花把(174|348)点伤害改为削减/.test(x))
      && B.wind.deflect.plays.some(p => p.card === "风杀")
      && B.wind.deflect.hands.some(h => h.includes("弹反"))
      && B.wind.deflect.lost.some(x => x >= 174)
      && B.wind.deflect.logs.some(x => /风杀对.*造成(174|348)伤害/.test(x)), {
        dodge: B.wind.dodge.plays, hit: B.wind.hit.lost,
        deflect: B.wind.deflect.hands });
    ck("B5 真实消耗牌被 AI 打出：花妖王座触发、摸 1 张、不进消耗区、落持有者 pileStats.discard",
      B.throne.plays.some(p => p.card === "生命之泉")
      && B.throne.throneLogs.some(x => /消耗牌改弃入弃牌堆并摸1张牌/.test(x))
      && B.throne.consumed.length === 0
      && B.throne.discard.includes("生命之泉"), {
        plays: B.throne.plays, discard: B.throne.discard,
        consumed: B.throne.consumed, logs: B.throne.throneLogs });
    ck("B6 真实 beginTurn 链（非直调技能）：飞叶快刀弃 1 张；敌方无同名牌受 186 风属性伤害，有同名牌则抵消；624 wind 漂浮字类型",
      B.raid.hit.gotUid === "a0" && B.raid.hit.gotSide === "ally"
      && B.raid.hit.mHand === 0 && B.raid.hit.allyHp === 89814
      && B.raid.hit.logs.some(x => /发动飞叶快刀，弃置♠快刀牌/.test(x))
      && B.raid.hit.logs.some(x => /没有同名牌，飞叶快刀造成186点风属性伤害/.test(x))
      && B.raid.hit.logs.some(x => /飞叶快刀对普雷希造成186伤害/.test(x))
      && B.raid.hit.floats.some(t => (t || []).includes("wind"))
      && B.raid.same.allyHp === 90000
      && !B.raid.same.allyHand.includes("快刀牌")
      && B.raid.same.logs.some(x => /弃置同名.*快刀牌，抵消飞叶快刀/.test(x)), {
        hit: B.raid.hit, same: B.raid.same });
    ck("B7 母乳真实统一治疗链联动植物共体：多队友各回 186、玛薇卡自身 + 植物共体共回 372",
      B.symbiosis.milkOk && B.symbiosis.mHp === 2632
      && B.symbiosis.mateHp === 1186
      && B.symbiosis.logs.some(x => /发动阿娜温女王母乳/.test(x))
      && B.symbiosis.logs.some(x => /植物共体触发，随精灵忍者恢复186点生命/.test(x)),
      B.symbiosis);
    ck("B8 时停按技能归属方：真实 choose 不返回母乳 / 秘药专属卡",
      !B.stopped.milk && !B.stopped.elixir, B.stopped);
    const bad = errors.filter(e => !/favicon|404 \(Not Found\)|net::ERR_FILE_NOT_FOUND/.test(e));
    ck("E1 全程零 JS 错误", bad.length === 0, bad.slice(0, 5));
    console.log(`\n626 玛薇卡英雄级真实战斗实机 ${R.filter(x => x[1]).length} / ${R.length}`);
    await br.close();
    process.exit(R.every(x => x[1]) ? 0 : 1);
  } catch (e) {
    console.error("FATAL", e);
    await br.close();
    process.exit(1);
  }
})();
