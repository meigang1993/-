// 598 英雄级艾恩「真实跑一轮战斗，看技能实际效果」· 真实 publish 浏览器实机
// 用户「实机测试英雄级艾恩，看技能实际效果。记住这次教训」。
// 与 596 的本质区别：不再直调 aiMove / 注入式结算，而是真实 BattleAI.choose
// + 真实 BattleAutoEnemy 自动出牌循环 + 真实 BattleSystem.useCard 结算链；
// 手牌只是「发给 AI 什么牌」，决策、扣淫气、伤害、标记、饰品发动全部走产品代码。
process.env.PLAYWRIGHT_BROWSERS_PATH = process.env.PLAYWRIGHT_BROWSERS_PATH || "/data/workspace/.pw-browsers";
const path = require("path");
const { chromium } = require(require.resolve("playwright", { paths: [__dirname, "/data/workspace/repo"] }));
const HELP = require(path.join(__dirname, "..", "tests", "helpers", "preview-game.js"));
const R = [];
const ck = (n, ok, d) => { R.push([n, !!ok]); console.log(`${ok ? "OK" : "FAIL"} ${n}${d !== undefined ? " — " + JSON.stringify(d).slice(0, 800) : ""}`); };

(async () => {
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage({ viewport: { width: 1600, height: 1000 } });
  const errors = HELP.collectErrors(page);
  try {
    await HELP.startRegressionBattle(page);
    // 真实英雄级装配：走 DungeonEnemyGroups.fromIds(hell, boss, 艾恩) 与 BattleSetup.create
    const A = await page.evaluate(async () => {
      const W = window, st = W.state;
      // 606 双领主后 boss 节点等概率抽样会让艾恩专项实机抖动，改用同源 fromIds 锁定艾恩。
      const boss = W.DungeonEnemyGroups.fromIds(
        { missionId: "demon_castle", difficultyId: "hell" }, "boss", ["demon_queen_ein"], st);
      (st.testEquipment ||= {}).preshi = [];
      await W.BattleSetup().create(st, "demon_castle", () => {},
        { test: true, enemies: boss, allyIds: ["preshi", "lokar", "manny"] });
      const b = st.battle, en = b.enemies[0];
      W.__b = b; W.__en = en;
      W.render?.();
      const imgEls = [...document.querySelectorAll(".unit-art img")];
      // 597 只验 src；598 等真实 img.onload 后读 naturalWidth，确认玩家看到的是图而非占位字。
      await Promise.all(imgEls.map(x => x.complete ? null : new Promise(r => {
        x.onload = r; x.onerror = r; setTimeout(r, 3000);
      })));
      const imgs = imgEls.map(x => ({ src: x.getAttribute("src"),
        w: x.naturalWidth, alt: x.getAttribute("aria-label") }));
      return {
        bossIds: boss.map(e => e.id), scale: { hp: en.maxHp, attack: en.stats?.attack,
          magic: en.stats?.magic, speed: en.stats?.speed },
        skills: (en.skills || []).map(s => s.name), relics: en.battleRelics,
        heroic: W.BattleAIHelpers.heroic(en), art: en.art, bgm: en.bgm,
        battleBgm: b.battleBgm, track: W.GameBGM.battleTrack(b.missionId, b.enemies),
        einImg: imgs.filter(x => /demon-queen-ein/.test(x.src || "")),
        relicSkills: W.RelicSystem.skillsForNames(en.battleRelics || []).map(s => s.name),
        chain: { autoEnemy: typeof W.BattleAutoEnemy, choose: typeof W.BattleAI.choose,
          canPlay: typeof W.BattleSystem.canPlay, useCard: typeof W.BattleSystem.useCard },
      };
    });
    ck("A0 真实链装配：BattleAutoEnemy / BattleAI.choose / BattleSystem.canPlay / useCard 均为产品模块",
      Object.values(A.chain).every(x => x === "function"), A.chain);
    ck("A1 真实英雄级装配：领主固定魔后艾恩、300% 属性（3600/192/225/222）、两件饰品、heroic 判据",
      A.bossIds.join() === "demon_queen_ein" && A.heroic === true
      && A.scale.hp === 3600 && A.scale.attack === 192 && A.scale.magic === 225
      && A.scale.speed === 222 && A.relics.join() === "魔后刺剑,魔后宝石"
      && A.skills.slice(0, 3).join() === "拉米亚暴虐,魔天剑制,回归魔眼"
      && A.relicSkills.includes("魔后刺剑"), A);
    ck("A2 立绘真实渲染到战斗单位 .unit-art 且 1248×1248；专属 BGM 落到 battleBgm / battleTrack",
      A.einImg.length === 1 && A.einImg[0].w === 1248
      && A.bgm === "./assets/new-bgm/demon-queen-ein.2f1656b6.ogg"
      && A.battleBgm === A.bgm && A.track === A.bgm, A);

    // ── 真实 autoEnemy 端到端：每个场景装配手牌后让产品代码自己决策并结算 ──
    const B = await page.evaluate(() => {
      const W = window, st = W.state, b = W.__b, en = W.__en;
      const K = (n, s, x = {}) => Object.assign({ name: n, suit: s, type: "slash",
        virtual: false, ignoreResponse: true, noIntentCost: true }, x);
      const C = (n, s = "♠") => ({ name: n, suit: s, type: "consume" });
      const reset = (hand, intent, opts = {}) => {
        b.phase = 4; b.activeUid = en.uid; b.locked = false; b.animQueue = [];
        b.reactionQueue = null; b.manualDodgeResume = null; b.demonInvasionResume = null;
        b.kaiichiShare = null; b.kaiichiShareQueue = null; b.counterTrigger = null;
        b.counterTriggerQueue = []; b.einGemHits = {}; delete b.einPlayFlags;
        b.allies.forEach(u => { u.hp = 90000; u.maxHp = 90000; u.block = 0;
          u.hand = []; u.ref = undefined; u.skills = []; u.deck = []; u.discard = [];
          delete u.tyrantBy; delete u.tyrantMarks; });
        en.hp = 3600; en.intent = intent; en.hand = hand.slice();
        en.usedMagicEye = !!opts.eyeUsed; en.magicEyeSuit = opts.suit || undefined;
        en.usedQueenRapier = false; delete en.intentMaxBonus;
        st.log = []; W.render?.();
      };
      const logs = () => (st.log || []).map(x => String(x.text || x));
      // 真实 BattleAutoEnemy：hook animQueue.push 直接 commit enemyPlay，
      // 与 500 I 段同款；choose / canPlay / useCard / checkEnd 全部产品代码。
      const runAuto = () => {
        let nextAnim = 1, steps = 0;
        const inst = W.BattleAutoEnemy({ combat: W.BattleSystem,
          record: (s, t) => W.BattleLog.add(s, t), wait: async () => {},
          waitEffects: async () => {}, isCurrentState: () => true,
          reactionPending: () => !!(b.locked || b.reactionQueue?.length
            || b.kaiichiShare || b.counterTrigger),
          visibleHand: u => u.hand.filter(c => !c._pendingDraw).length,
          isKillCard: W.CardUtils.isKillCard, nextAnim: () => nextAnim++ });
        const plays = [], origPush = b.animQueue.push;
        b.animQueue.push = function (...es) {
          const r = origPush.apply(this, es);
          for (const e of es) if (e.type === "enemyPlay" && e.commit) {
            steps++;
            plays.push({ card: e.card?.name, skill: !!e.card?._skill,
              target: e.targetUid, intentBefore: en.intent });
            e.commit();
            plays[plays.length - 1].intentAfter = en.intent;
            const i = this.indexOf(e); if (i >= 0) this.splice(i, 1);
          }
          return r;
        };
        return inst(st, en, null, null).then(() => {
          b.animQueue.push = origPush;
          return { plays, steps, finalIntent: en.intent, hand: en.hand.map(c => c.name),
            usedMagicEye: !!en.usedMagicEye, magicEyeSuit: en.magicEyeSuit || null,
            usedQueenRapier: !!en.usedQueenRapier, bonus: en.intentMaxBonus || 0,
            marks: b.allies.map(u => W.DemonCastleBossSkills.marks(u, en)),
            hps: b.allies.map(u => u.hp), logs: logs().slice(0, 60),
            animLeft: b.animQueue.length, locked: b.locked };
        });
      };
      return (async () => {
        const out = {};
        // B1 开眼分支：未开眼 + 2 张杀 → autoEnemy 应连出「回归魔眼 + 杀」，不是一开局就停
        reset([K("杀（普攻）", "♠"), K("火杀", "♥")], 2);
        out.eye = await runAuto();
        // B2 拉米亚暴虐：3 枚标记 + 单体杀 → 4 段伤害、一次出牌只叠 1 枚
        reset([K("杀（普攻）", "♠")], 2, { eyeUsed: true, suit: "♥" });
        b.allies[0].tyrantBy = en.uid; b.allies[0].tyrantMarks = 3;
        out.tyranny = await runAuto();
        // B3 魔天剑制：2 张♠ + 群体杀 → 3 目标各 3 段
        reset([C("♠1"), C("♠2"), K("机枪扫杀", "♥", { sweep: true })], 2,
          { eyeUsed: true, suit: "♥" });
        out.swordSystem = await runAuto();
        // B4 魔后刺剑：淫气耗尽 + 2 张消耗牌 + 1 张杀 → 刺剑一次、上限 +2、淫气 4、再出杀
        reset([C("消耗1"), C("消耗2", "♥"), K("杀（普攻）", "♠")], 0,
          { eyeUsed: true, suit: "♥" });
        out.rapier = await runAuto();
        // B5 魔后宝石：敌方回合结束未用实体牌造成伤害 → 摸 1 张；命中后不摸
        reset([], 2, { eyeUsed: true, suit: "♥" });
        const before = en.hand.length;
        W.DemonCastleBossSkills.endTurn(st, b.allies[0]);
        const noHit = en.hand.length - before;
        W.DemonCastleBossSkills.recordHit(st, b.allies[0], en,
          { name: "杀（普攻）", type: "slash", suit: "♠" });
        const before2 = en.hand.length;
        W.DemonCastleBossSkills.endTurn(st, b.allies[0]);
        out.gem = { noHit, withHit: en.hand.length - before2,
          clean: !b.einGemHits?.[b.allies[0].uid],
          logs: logs().filter(x => /魔后宝石/.test(x)).length };
        // B6 零空转压力：淫气 2、4 张杀 → 连出 2 张后停，不撞 48 次上限
        // 不带 noIntentCost：真实 spendIntent 每张杀扣 1 点淫气（500 同款口径）
        reset([K("杀（普攻）", "♠", { noIntentCost: false }),
          K("火杀", "♥", { noIntentCost: false }),
          K("雷杀", "♣", { noIntentCost: false }),
          K("毒杀", "♦", { noIntentCost: false })], 2,
          { eyeUsed: true, suit: "♥" });
        out.loop = await runAuto();
        return out;
      })();
    });
    ck("B1 真实 autoEnemy 开眼分支：回归魔眼与杀牌都被真实打出、记录花色、淫气扣减、造成伤害",
      B.eye.plays.length >= 2 && B.eye.plays[0].card === "回归魔眼"
      && B.eye.plays.some(p => /杀/.test(p.card || ""))
      && !!B.eye.magicEyeSuit && B.eye.hps.some(h => h < 90000)
      && B.eye.steps < 48 && !B.eye.locked, { plays: B.eye.plays,
        suit: B.eye.magicEyeSuit, hps: B.eye.hps, steps: B.eye.steps });
    ck("B2 ⭐ 拉米亚暴虐实际效果：3 枚标记 → 4 段 × 192 伤害、一次出牌只叠 1 枚（英雄级属性）",
      B.tyranny.plays.length === 1
      && 90000 - B.tyranny.hps[0] === 4 * A.scale.attack
      && B.tyranny.marks[0] === 4
      && B.tyranny.logs.filter(x => /额外结算/.test(x)).length === 1
      && B.tyranny.logs.filter(x => /获得1枚「暴虐」标记/.test(x)).length === 1,
      { dmg: 90000 - B.tyranny.hps[0], marks: B.tyranny.marks,
        plays: B.tyranny.plays, logs: B.tyranny.logs.slice(0, 8) });
    ck("B3 ⭐ 魔天剑制实际效果：2 张♠ → 3 目标各 3 段（9 × 192 伤害），群体杀真实打出、淫气未耗尽不抢跑刺剑",
      B.swordSystem.plays.some(p => p.card === "机枪扫杀")
      && !B.swordSystem.plays.some(p => p.card === "魔后刺剑")
      && B.swordSystem.hps.reduce((s, h) => s + 90000 - h, 0) === 9 * A.scale.attack
      && B.swordSystem.hps.every(h => 90000 - h === 3 * A.scale.attack)
      && B.swordSystem.logs.filter(x => /额外结算/.test(x)).length === 1,
      { hps: B.swordSystem.hps, plays: B.swordSystem.plays });
    ck("B4 ⚔️ 魔后刺剑实际效果：淫气耗尽才发动一次、弃 2 张消耗牌、上限 +2、淫气 4、随后继续出杀",
      B.rapier.plays.filter(p => p.card === "魔后刺剑").length === 1
      && B.rapier.bonus === 2 && B.rapier.finalIntent === 4
      && B.rapier.usedQueenRapier
      && B.rapier.plays.some(p => /杀/.test(p.card || ""))
      && B.rapier.hps.some(h => h < 90000)
      && B.rapier.steps < 48 && !B.rapier.locked,
      { plays: B.rapier.plays, finalIntent: B.rapier.finalIntent,
        bonus: B.rapier.bonus, hand: B.rapier.hand });
    ck("B5 ⭐ 魔后宝石实际效果：未命中摸 1 张、命中后不摸、命中记录回合收口",
      B.gem.noHit === 1 && B.gem.withHit === 0 && B.gem.clean && B.gem.logs >= 1, B.gem);
    ck("B6 通用 AI 接管且零空转：2 点淫气连出 2 张杀后干净停、不撞 48 次上限",
      B.loop.plays.length === 2 && B.loop.plays.every(p => /杀/.test(p.card || ""))
      && B.loop.finalIntent === 0 && B.loop.steps === 2
      && !B.loop.logs.some(x => /自动行动达到上限/.test(x)) && !B.loop.locked,
      { plays: B.loop.plays, finalIntent: B.loop.finalIntent, steps: B.loop.steps });
    ck("E1 全程零相关 JS 错误",
      errors.filter(e => !/favicon|404 \(Not Found\)|net::ERR_FILE_NOT_FOUND/.test(e)).length === 0,
      errors.slice(0, 5));
    console.log(`\n598 英雄级艾恩真实战斗实机  ${R.filter(x => x[1]).length} / ${R.length}`);
    await browser.close();
    process.exit(R.every(x => x[1]) ? 0 : 1);
  } catch (e) {
    console.error("FATAL", e);
    await browser.close();
    process.exit(1);
  }
})();
