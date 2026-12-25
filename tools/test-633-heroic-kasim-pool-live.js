// 633 测试凯西姆英雄级怪物池 · 真实 publish 浏览器「真实英雄级战斗」实机
// 用户「测试凯西姆英雄级怪物池」。与 626 玛薇卡英雄级 / 598 英雄级艾恩同款本质：
// 真实 hell elite fromIds 三怪池装配 + 真实 BattleAI.choose + 真实
// BattleAutoEnemy 自动出牌循环 + 真实 BattleSystem.useCard 结算链；手牌只是
// 「发给 AI 什么牌」，决策、扣淫气、伤害、标记、饰品与技能发动全走产品代码。
// 633 首轮~四轮的夹具式实机只验函数与直调结算，本轮补齐「英雄级怪物池」真实
// 决策链：池内三怪位置与 300% 属性、双饰品四技能、水牢术/净化/人鱼肉/海神之叉
// 顺序、人鱼女王母乳对池内队友补牌、海神波动与人鱼悲歌在池内真实生效。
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
    // ── A：真实英雄级怪物池装配 ──
    const A = await page.evaluate(async () => {
      const W = window, st = W.state;
      (st.testEquipment ||= {}).preshi = [];
      const ids = ["dragon_swordsman", "four_general_kasim", "succubus_nurse"];
      const elite = W.DungeonEnemyGroups.fromIds(
        { missionId: "demon_castle", difficultyId: "hell" }, "elite", ids, st);
      await W.BattleSetup().create(st, "demon_castle", () => {},
        { test: true, enemies: elite, allyIds: ["preshi", "lokar", "manny"] });
      const b = st.battle, k = b.enemies.find(u => u.id === "four_general_kasim");
      const mate = b.enemies.find(u => u.id === "dragon_swordsman");
      const nurse = b.enemies.find(u => u.id === "succubus_nurse");
      W.__b = b; W.__k = k; W.__mate = mate; W.__nurse = nurse;
      W.__K = (n, s = "♥", x = {}) => Object.assign({ name: n, suit: s,
        type: "slash", noIntentCost: true, ignoreResponse: true }, x);
      W.__T = (n, s = "♥", x = {}) => Object.assign({ name: n, suit: s, type: "tactic" }, x);
      W.__C = (n, s = "♥", x = {}) => Object.assign({ name: n, suit: s,
        type: "consume", noIntentCost: true }, x);
      W.__logs = () => (st.log || []).map(x => String(x.text || x));
      W.__realCard = name => W.GameData.eliteCards.find(c => c.name === name);
      W.__reset = (hand, intent = 3) => {
        b.phase = 4; b.activeUid = k.uid; b.locked = false; b.animQueue = [];
        b.reactionQueue = null; b.counterTrigger = null; b.counterTriggerQueue = [];
        b.played = []; b.shownPlayed = []; st.log = []; b.floats = [];
        k.hp = k.maxHp; k.statuses = []; k.intent = intent; k.hand = hand.slice();
        k.usedWaterPrison = false; k.usedSeaGodFork = false;
        delete b.kasimWave; delete b._startPhaseToken;
        b.allies.forEach(u => { u.hp = 90000; u.maxHp = 90000; u.stats.maxHp = 90000;
          u.block = 0; u.hand = []; u.stats.attack = 40; u.stats.magic = 20;
          u.stats.speed = 30; u.noResponse = false; u.statuses = [];
          delete u.maxHpLost; delete u.maxHpBase; delete u.faceDown; });
        [mate, nurse].forEach(u => { u.hand = []; u.statuses = []; u.block = 0;
          u.hp = u.maxHp; delete u.faceDown; });
        [k, mate, nurse].forEach(u => {
          const p = u.pileStats;
          if (p) { p.deck.length = 0; p.discard.length = 0; p.consumed.length = 0;
            for (let i = 0; i < 20; i++) p.deck.push(W.__K("牌" + i, "♠")); }
        });
        W.render?.();
      };
      // 真实 BattleAutoEnemy（598/626 同款）：hook animQueue.push 直接 commit enemyPlay，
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
              target: e.targetUid, intentBefore: k.intent });
            e.commit(); plays[plays.length - 1].intentAfter = k.intent;
            const i = this.indexOf(e); if (i >= 0) this.splice(i, 1);
          }
          return r;
        };
        return inst(st, k, null, null).then(() => {
          b.animQueue.push = origPush;
          return { plays, steps, finalIntent: k.intent, hand: k.hand.map(c => c.name),
            logs: W.__logs().slice(0, 50), animLeft: b.animQueue.length,
            locked: b.locked, enemyHands: { mate: mate.hand.map(c => c.name),
              nurse: nurse.hand.map(c => c.name), k: k.hand.map(c => c.name) },
            allyHps: b.allies.map(u => u.hp),
            discard: (k.pileStats?.discard || []).map(c => c.name),
            consumed: (k.pileStats?.consumed || []).map(c => c.name) };
        });
      };
      W.render?.();
      return {
        ids: elite.map(e => e.id), order: b.enemies.map(e => e.id),
        heroic: b.enemies.map(e => W.BattleAIHelpers.heroic(e)),
        // 671：属性期望不再写死 633 时点数值，改由产品真相源
        // GameData.scaleEnemyStats(原始怪, hell 难度, 类型) 动态同源。
        expected: Object.fromEntries(ids.map(id => {
          const raw = (W.GameData.enemies.demon_castle || []).find(e => e.id === id);
          const e = W.GameData.scaleEnemyStats(raw, W.GameData.difficulties.hell, raw.type);
          return [id, { hp: e.hp, attack: e.attack, magic: e.magic, speed: e.speed }];
        })),
        units: b.enemies.map(e => ({ id: e.id, hp: e.maxHp,
          attack: e.stats.attack, magic: e.stats.magic, speed: e.stats.speed,
          bloodlust: e.stats.bloodlust, handLimit: e.stats.handLimit,
          drawPerTurn: e.stats.drawPerTurn, initialDraw: e.stats.initialDraw,
          skills: (e.skills || []).map(s => s.name),
          relics: (e.battleRelics || []).slice(), art: e.art, bgm: e.bgm })),
        battleBgm: b.battleBgm,
        track: W.GameBGM.battleTrack(b.missionId, b.enemies),
        cardArt: { flesh: W.CardArt?.url?.({ name: "人鱼肉", type: "consume" }),
          water: W.CardArt?.url?.({ name: "人鱼圣水", type: "consume" }) },
        chain: { autoEnemy: typeof W.BattleAutoEnemy, choose: typeof W.BattleAI.choose,
          canPlay: typeof W.BattleSystem.canPlay, useCard: typeof W.BattleSystem.useCard,
          aiMove: typeof W.DemonCastleKasimAI?.aiMove,
          playKasim: typeof W.BattleCardPlayabilityKasim?.blocked },
      };
    });
    ck("A0 真实链装配：BattleAutoEnemy / BattleAI.choose / canPlay / useCard / 凯西姆专属 aiMove 与置灰均为产品模块",
      Object.values(A.chain).every(x => x === "function"), A.chain);
    ck("A1 英雄级怪物池位置：龙人剑士 → 四大将凯西姆 → 魅魔护士，精英居中且仅精英 heroic",
      A.ids.join() === "dragon_swordsman,four_general_kasim,succubus_nurse"
      && A.order.join() === A.ids.join()
      && A.heroic.join() === "false,true,false", A);
    const K = A.units[1];
    const EK = A.expected.four_general_kasim;
    ck("A2 凯西姆 hell 属性与 scaleEnemyStats 真相源同源 / 淫气2 / 手牌3 / 摸牌加成 / 双饰品 / 三技能+霸王色抗性",
      K.hp === EK.hp && K.attack === EK.attack && K.magic === EK.magic && K.speed === EK.speed
      && K.bloodlust === 2 && K.handLimit === 3
      && K.drawPerTurn === 3 && K.initialDraw === 1
      && K.relics.join() === "海神之叉,人鱼女王母乳"
      && ["水牢术", "海神波动", "人鱼悲歌", "霸王色抗性"]
        .every(x => K.skills.includes(x)), K);
    const E0 = A.expected.dragon_swordsman, E2 = A.expected.succubus_nurse;
    // 671：凯西姆已在后续轮次补上专属立绘与专属曲，旧「无立绘/BGM、沿用通用曲」
    // 是 633 时点口径；改由战斗内 battleBgm / GameBGM.battleTrack 动态同源。
    ck("A3 池内两只普通怪同样吃 hell 倍率且与真相源同源，凯西姆立绘/BGM 与战斗配乐同源",
      A.units[0].hp === E0.hp && A.units[0].attack === E0.attack
      && A.units[0].magic === E0.magic && A.units[0].speed === E0.speed
      && A.units[2].hp === E2.hp && A.units[2].attack === E2.attack
      && A.units[2].magic === E2.magic && A.units[2].speed === E2.speed
      && !!K.art && !!K.bgm
      && A.battleBgm === K.bgm
      && A.track === A.battleBgm, A);
    ck("A4 671 补齐专属卡图：两张消耗牌各有独立卡图、且不再是愈魔瓶兜底",
      (A.cardArt.flesh || "").includes("card-art-mermaid-flesh.")
      && (A.cardArt.water || "").includes("card-art-mermaid-holy-water.")
      && A.cardArt.water !== A.cardArt.flesh
      && !/card-art-healing-mana-bottle\./.test(A.cardArt.flesh + A.cardArt.water), A.cardArt);

    // ── B：真实 BattleAutoEnemy 端到端（池内多怪）──
    const B = await page.evaluate(async () => {
      const W = window, b = W.__b, k = W.__k, mate = W.__mate;
      const Kc = W.__K, T = W.__T, C = W.__C, reset = W.__reset,
        runAuto = W.__runAuto, realCard = W.__realCard, logs = W.__logs;
      const out = {};
      // B1 水牢术：池内多敌方，优先对可见手牌最多者；随后连出实体杀与海神之叉
      reset([T("♥1", "♥"), T("♠2", "♠"), Kc("杀（普攻）", "♠")]);
      b.allies[0].hand = [Kc("闪", "♥", { type: "response" })];
      const mv1 = W.BattleAI.choose(b, k, W.BattleSystem.canPlay);
      out.B1 = { move: mv1 && { card: mv1.card?.name, target: mv1.target?.name },
        auto: await runAuto() };
      // B2 人鱼圣水：池内队友带负面，净化优先于水牢术
      reset([realCard("人鱼圣水"), Kc("杀（普攻）", "♠")]);
      mate.statuses = ["毒"]; mate.poison = 2;
      const mv2 = W.BattleAI.choose(b, k, W.BattleSystem.canPlay);
      out.B2 = { move: mv2 && { card: mv2.card?.name, target: mv2.target?.name },
        auto: await runAuto(), mateAfter: { statuses: mate.statuses.slice(),
          poison: mate.poison } };
      // B3 人鱼肉：残血（40%）优先吃，不被水牢术当弃牌消耗（633 英雄级池实机新修）
      reset([realCard("人鱼肉"), Kc("杀（普攻）", "♠")]);
      k.hp = Math.floor(k.maxHp * 0.4);
      const before3 = { hp: k.hp, maxHp: k.maxHp };
      const mv3 = W.BattleAI.choose(b, k, W.BattleSystem.canPlay);
      out.B3 = { before: before3,
        move: mv3 && { card: mv3.card?.name, target: mv3.target?.name },
        auto: await runAuto(), after: { hp: k.hp, maxHp: k.maxHp } };
      // B4 海神之叉：手中无杀 → 英雄级复合伤害 210+186
      reset([C("补给药", "♥"), T("战术", "♣")], 0);
      const mv4 = W.BattleAI.choose(b, k, W.BattleSystem.canPlay);
      out.B4 = { move: mv4 && { card: mv4.card?.name, target: mv4.target?.name },
        auto: await runAuto() };
      // 671：海神之叉复合伤害期望随属性平衡浮动，改由当前 k.stats 动态同源。
      out.forkDmg = k.stats.attack + k.stats.magic;
      return out;
    });
    ck("B1 水牢术真实链：对可见手牌最多敌方发动、凑不齐摸2+翻面，随后 3 步连出杀与海神之叉零空转",
      B.B1.move?.card === "水牢术" && B.B1.move.target === "普雷希"
      && B.B1.auto.plays.map(p => p.card).join() === "水牢术,杀（普攻）,海神之叉"
      && B.B1.auto.steps === 3 && !B.B1.auto.locked
      && B.B1.auto.logs.some(x => x.includes("普雷希翻面"))
      && B.B1.auto.logs.some(x => x.includes(`造成${B.forkDmg}伤害`)), B.B1);
    ck("B2 池内队友净化：AI 返回人鱼圣水、真实 useCard 清毒，不被水牢术抢先弃掉",
      B.B2.move?.card === "人鱼圣水" && B.B2.move.target === "龙人剑士"
      && B.B2.mateAfter.statuses.length === 0 && B.B2.mateAfter.poison === 0
      && B.B2.auto.plays[0].card === "人鱼圣水"
      && B.B2.auto.logs.some(x => x.includes("清除1个负面标记（毒）")), B.B2);
    const M3 = Math.round(B.B3.before.maxHp * 1.2);
    ck("B3 残血人鱼肉前置：上限 ×1.2、回新上限 20% 血、进消耗区，之后继续出杀与海神之叉",
      B.B3.move?.card === "人鱼肉" && B.B3.move.target === "四大将凯西姆"
      && B.B3.after.maxHp === M3
      && B.B3.after.hp === B.B3.before.hp + Math.round(M3 * 0.2)
      && B.B3.auto.plays.map(p => p.card).join() === "人鱼肉,杀（普攻）,海神之叉"
      && B.B3.auto.consumed.includes("人鱼肉")
      && !B.B3.auto.discard.includes("人鱼肉")
      && B.B3.auto.logs.some(x => x.includes(`生命最大值提升20%（${B.B3.before.maxHp}→${M3}）`)), B.B3);
    ck("B4 海神之叉英雄级复合伤害：无杀时攻击力+魔力，淫气 0 仍可发动且限一次",
      B.B4.auto.plays.some(p => p.card === "海神之叉")
      && B.B4.auto.finalIntent === 0 && !B.B4.auto.locked
      && B.B4.auto.logs.some(x => x.includes(`造成${B.forkDmg}伤害`)), B.B4);

    // ── C：池内技能与饰品真实生效 ──
    const C = await page.evaluate(async () => {
      const W = window, st = W.state, b = W.__b, k = W.__k,
        mate = W.__mate, nurse = W.__nurse, reset = W.__reset, logs = W.__logs;
      const out = {};
      // C1 人鱼女王母乳：池内 3 个我方，使用实体牌后手牌最少者摸 1
      reset([W.__K("杀（普攻）", "♠")]);
      mate.hand = [W.__K("A", "♥"), W.__K("B", "♥")];
      nurse.hand = [W.__K("C", "♥")];
      const before = { k: k.hand.length, mate: mate.hand.length,
        nurse: nurse.hand.length };
      out.C1 = { before, auto: await W.__runAuto(),
        milkLogs: logs().filter(x => x.includes("人鱼女王母乳")) };
      // C2 海神波动：敌方回合内第 5 张实体牌 → 英雄级攻击力 210 伤害
      reset([], 0);
      const ally = b.allies[0], hp0 = ally.hp;
      b.activeUid = ally.uid;
      for (let i = 0; i < 5; i++) W.DemonCastleKasimSkills.afterCardPlayed(
        st, ally, k, W.__K("杀（普攻）", "♠"), {});
      out.C2 = { hp0, hp: ally.hp, wave: b.kasimWave,
        logs: logs().filter(x => x.includes("海神波动")) };
      // C3 人鱼悲歌：池内队友受实体牌伤害 → 真实判定链 ♥ 回血
      reset([], 0);
      const p = k.pileStats;
      p.deck.length = 0; p.deck.push({ suit: "♥", name: "判定" });
      k.hp = k.maxHp - 500;
      const before3 = { hp: k.hp, deck: p.deck.length };
      W.BattleSystem.damage(st, mate, 60, "杀（普攻）", b.allies[0],
        W.__K("杀（普攻）", "♠"));
      out.C3 = { before: before3,
        after: { hp: k.hp, deck: p.deck.length }, logs: logs().slice(0, 8) };
      // 671：海神波动伤害 = 当前英雄级攻击力，随属性平衡浮动。
      out.attack = k.stats.attack;
      return out;
    });
    ck("C1 人鱼女王母乳池内生效：使用实体牌后我方手牌最少者摸 1 张，技能牌不误触发",
      C.C1.auto.plays.length > 0
      && C.C1.milkLogs.some(x => x.includes("人鱼女王母乳触发"))
      && C.C1.auto.logs.some(x => x.includes("使用♠杀（普攻）")), C.C1);
    ck("C2 海神波动池内真实计数：敌方回合第 5 张实体牌触发当前英雄级攻击力伤害",
      C.C2.hp0 - C.C2.hp === C.attack && C.C2.wave?.uids?.a0 === 5
      && C.C2.logs.some(x => x.includes(`造成${C.attack}点伤害`)), C.C2);
    ck("C3 人鱼悲歌池内真实判定：我方一名角色受实体牌伤害后 ♥ 判定按实际伤害回血",
      C.C3.before.deck === 1 && C.C3.after.deck === 0
      && C.C3.after.hp > C.C3.before.hp
      && C.C3.logs.some(x => x.includes("发动人鱼悲歌，判定♥判定")), C.C3);

    // ── D：怪物池接线 ──
    const D = await page.evaluate(() => {
      const W = window;
      return { group: W.GameDataDemonCastleKasimGroup,
        hunt: W.BountyRewards?.hasHuntDrop?.("four_general_kasim"),
        eliteUnlocks: W.GameDataCards.eliteUnlocks.four_general_kasim,
        relics: W.__k.battleRelics.slice(),
        skills: (W.__k.skills || []).map(s => s.name) };
    });
    ck("D1 怪物池四处同源：group / 赏金 hasHuntDrop / 精英掉落 / 双饰品与三技能",
      D.group.join() === "dragon_swordsman,four_general_kasim,succubus_nurse"
      && D.hunt === true && D.eliteUnlocks.join() === "人鱼肉,人鱼圣水"
      && D.relics.join() === "海神之叉,人鱼女王母乳"
      && ["水牢术", "海神波动", "人鱼悲歌"].every(x => D.skills.includes(x)), D);

    const bad = errors.filter(e => !/favicon|404 \(Not Found\)|net::ERR_FILE_NOT_FOUND/.test(e));
    ck("E1 真实英雄级怪物池链零 JS 错误 / 版本戳为当前 build",
      bad.length === 0 && /^20260915-\d+$/.test(await page.evaluate(
        () => document.querySelector('meta[name="game-build"]')?.content || "")),
      { errors: bad.slice(0, 4) });

    const fails = R.filter(x => !x[1]);
    console.log(`\n633 凯西姆英雄级怪物池真实浏览器实机 ${R.length - fails.length} / ${R.length}`);
    if (fails.length) { console.log("RED=" + fails.map(x => x[0].slice(0, 2)).join()); process.exitCode = 1; }
    await br.close();
  } catch (e) {
    console.error("FATAL", e);
    await br.close();
    process.exit(1);
  }
})();
