// 597 魔后艾恩立绘/BGM 补接线 + 魔后刺剑空转与通用 AI 接管 · 真实 publish 浏览器实机
// 用户「魔后艾恩没有立绘和BGM，魔后刺剑一直发动，没有消耗牌也能发动，还一直不出牌通用AI没有接入吗？」
process.env.PLAYWRIGHT_BROWSERS_PATH = process.env.PLAYWRIGHT_BROWSERS_PATH || "/data/workspace/.pw-browsers";
const path = require("path");
const { chromium } = require(require.resolve("playwright", { paths: [__dirname, "/data/workspace/repo"] }));
const HELP = require(path.join(__dirname, "..", "tests", "helpers", "preview-game.js"));
const R = [];
const ck = (n, ok, d) => { R.push([n, !!ok]); console.log(`${ok ? "OK" : "FAIL"} ${n}${d !== undefined ? " — " + JSON.stringify(d).slice(0, 600) : ""}`); };

(async () => {
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage({ viewport: { width: 1600, height: 1000 } });
  const errors = HELP.collectErrors(page);
  try {
    await HELP.startRegressionBattle(page);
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
      const mission = (W.GameData?.missions || []).find(m => m.id === "demon_castle");
      const pure = W.GameDataDemonCastleEnemies || [];
      return {
        art: en.art, bgm: en.bgm, missionBgm: mission?.bgm,
        trackBoss: W.GameBGM.battleTrack("demon_castle", boss),
        trackPure: W.GameBGM.battleTrack("demon_castle", pure),
        trackFallback: W.GameBGM.battleTrack("machine_factory", []),
        relics: en.battleRelics, heroic: W.BattleAIHelpers.heroic(en),
        consumablesOf: typeof W.DemonCastleBossCardEffects?.consumablesOf,
        isEin: typeof W.DemonCastleBossAI?.isEin,
      };
    });
    ck("A1 领主数据表补上 art / bgm，英雄级两件饰品与 consumablesOf / isEin 真相源装配",
      A.art === "./assets/demon-castle-enemies/demon-queen-ein.3b5f358c.webp"
      && A.bgm === "./assets/new-bgm/demon-queen-ein.01391996.ogg"
      && A.heroic === true && A.relics.join() === "魔后刺剑,魔后宝石"
      && A.consumablesOf === "function" && A.isEin === "function", A);
    ck("A2 battleTrack：含领主落专属曲 / 纯 4 普通怪仍落 mission.bgm / 机械工厂回 battle",
      A.trackBoss === "./assets/new-bgm/demon-queen-ein.01391996.ogg"
      && A.trackPure === "./assets/new-bgm/demon-castle-battle.18cccf0b.ogg"
      && A.missionBgm === A.trackPure && A.trackFallback === "battle", A);
    // 立绘真实加载（包内 part1 自带），1248×1248 与其它魔王城立绘同规格
    const img = await page.evaluate(() => new Promise(res => {
      const im = new Image();
      im.onload = () => res({ ok: true, w: im.naturalWidth, h: im.naturalHeight });
      im.onerror = () => res({ ok: false });
      im.src = window.__en.art;
    }));
    ck("A3 魔后艾恩立绘真实加载 1248×1248（不再是 face 占位字）",
      img.ok && img.w === 1248 && img.h === 1248, img);

    const B = await page.evaluate(() => {
      const W = window, st = W.state, b = W.__b, en = W.__en;
      const canPlay = (u, c) => W.BattleSystem.canPlay(u, c, b);
      const choose = () => W.BattleAI.choose(b, en, canPlay);
      const rapier = { name: "魔后刺剑", type: "tactic", queenRapier: true,
        targetless: true, noIntentCost: true, _skill: true, _relicSkill: true };
      const reset = (hand, intent) => {
        b.phase = 4; b.activeUid = en.uid; b.locked = false; b.animQueue = [];
        en.hand = hand.slice(); en.intent = intent; en.usedQueenRapier = false;
        en.usedMagicEye = true; en.magicEyeSuit = "♥";
        delete en.intentMaxBonus;
        b.allies.forEach(u => { u.hp = 9000; u.maxHp = 9000; });
      };
      const kill = () => ({ name: "杀（普攻）", type: "slash", suit: "♠",
        virtual: false, ignoreResponse: true, noIntentCost: true });
      const consume = () => ({ name: "消耗1", type: "consume", suit: "♠" });
      const out = {};
      // A4 无消耗牌：canPlay 置灰、choose 不返回刺剑、通用 AI 能出杀
      reset([kill()], 2);
      out.noConsume = { canPlay: canPlay(en, rapier),
        choose: (m => m ? { card: m.card?.name, qr: !!m.card?.queenRapier } : null)(choose()),
        rapierMove: W.DemonCastleBossAI.rapierMove(st, en, {}) };
      // A5 有消耗牌但淫气还有：不抢跑刺剑，交回通用 AI 出杀
      reset([consume(), kill()], 2);
      const m5 = choose();
      out.intentLeft = { card: m5?.card?.name, qr: !!m5?.card?.queenRapier,
        canPlay: canPlay(en, rapier) };
      // A6 淫气耗尽 + 有消耗牌：专属 AI 给刺剑，并真实结算一次
      reset([consume(), consume(), kill()], 0);
      const m6 = choose();
      out.intentSpent = { card: m6?.card?.name, qr: !!m6?.card?.queenRapier,
        rapierMove: !!W.DemonCastleBossAI.rapierMove(st, en, {}) };
      // 594 同款：hook push 避开 render/drain 消费 animQueue
      const seen = [], origPush = b.animQueue.push;
      b.animQueue.push = function (e) { seen.push([e.type, e.count, e.cards?.length]); return origPush.call(this, e); };
      const ok = W.DemonCastleBossCardEffects.queenRapier(st, en, rapier, {});
      b.animQueue.push = origPush;
      out.resolved = { ok, used: !!en.usedQueenRapier, intent: en.intent,
        bonus: en.intentMaxBonus, hand: en.hand.length,
        canPlayAfter: canPlay(en, rapier),
        batches: seen.filter(x => x[0] === "discardBatch").length,
        batchCount: seen.find(x => x[0] === "discardBatch")?.[1] };
      // A7 结算后不再抢跑：choose 交回通用 AI，且连续 8 次决策都能给出有效牌 / 干净收口
      const seq = [];
      for (let i = 0; i < 8; i++) {
        const m = choose();
        seq.push(m ? (m.card?.name || "(stop)") : "(stop)");
      }
      out.sequence = seq;
      out.qrInSequence = seq.filter(x => x === "魔后刺剑").length;
      // A8 通用 AI 真实出牌链：杀牌落地造成伤害（不是只返回卡）
      reset([kill()], 2);
      const m8 = choose();
      const hp0 = b.allies[0].hp;
      if (m8?.card) W.BattleSystem.useCard(st, en, m8.target || b.allies[0], m8.card);
      out.realPlay = { card: m8?.card?.name, dmg: hp0 - b.allies[0].hp };
      return out;
    });
    ck("A4 没有消耗牌也能发动已修：canPlay 置灰 / choose 不返刺剑 / rapierMove 返回 null",
      B.noConsume.canPlay === false && B.noConsume.choose?.qr !== true
      && B.noConsume.rapierMove === null, B.noConsume);
    ck("A5 淫气还有时不抢跑刺剑，专属 AI 交回通用 AI 出杀",
      B.intentLeft.card === "杀（普攻）" && B.intentLeft.qr === false, B.intentLeft);
    ck("A6 淫气耗尽 + 有消耗牌：专属 AI 给刺剑且真实结算（整批弃牌 / 上限加成 / 重置淫气）",
      B.intentSpent.qr === true && B.intentSpent.rapierMove
      && B.resolved.ok && B.resolved.used && B.resolved.intent === 4
      && B.resolved.bonus === 2 && B.resolved.hand === 1
      && B.resolved.batches === 1 && B.resolved.batchCount === 2,
      { intentSpent: B.intentSpent, resolved: B.resolved });
    ck("A7 结算后限一次生效（canPlay 置灰）、连续 8 次决策零刺剑空转",
      B.resolved.canPlayAfter === false && B.qrInSequence === 0
      && B.sequence.every(x => x && x !== "魔后刺剑"), B.sequence);
    ck("A8 通用 AI 已接入：choose 给出杀牌且真实 useCard 造成伤害",
      B.realPlay.card === "杀（普攻）" && B.realPlay.dmg > 0, B.realPlay);

    ck("E1 浏览器零相关 JS 错误",
      errors.filter(e => !/favicon|404 \(Not Found\)|net::ERR_FILE_NOT_FOUND/.test(e)).length === 0,
      errors.slice(0, 5));
    console.log(`\n597 艾恩立绘/BGM 与刺剑 AI 实机  ${R.filter(x => x[1]).length} / ${R.length}`);
    await browser.close();
    process.exit(R.every(x => x[1]) ? 0 : 1);
  } catch (e) {
    console.error("FATAL", e);
    await browser.close();
    process.exit(1);
  }
})();
