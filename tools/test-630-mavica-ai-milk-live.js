// 630 调整玛薇卡 AI 母乳发动口径 · 真实 publish 浏览器实机
// 真实英雄级装配 + 真实 BattleAI.choose + 真实 BattleAutoEnemy 自动出牌链，
// 验证「只有我方任意角色不满血才会使用阿娜温女王母乳」的必要条件与既有充分侧条件。
process.env.PLAYWRIGHT_BROWSERS_PATH = process.env.PLAYWRIGHT_BROWSERS_PATH || "/data/workspace/.pw-browsers";
const path = require("path");
const { chromium } = require(require.resolve("playwright", { paths: [__dirname, "/data/workspace/repo"] }));
const HELP = require(path.join(__dirname, "..", "tests", "helpers", "preview-game.js"));
const R = [];
const ck = (n, ok, d) => { R.push([n, !!ok]); console.log(`${ok ? "OK" : "FAIL"} ${n}${d !== undefined ? " — " + JSON.stringify(d).slice(0, 1500) : ""}`); };

const BOOT = async page => {
  await HELP.startRegressionBattle(page);
  return page.evaluate(async () => {
    const W = window, st = W.state;
    (st.testEquipment ||= {}).preshi = [];
    const elite = W.DungeonEnemyGroups.fromIds(
      { missionId: "demon_castle", difficultyId: "hell" }, "elite",
      ["four_general_mavica", "elf_ninja"], st);
    await W.BattleSetup().create(st, "demon_castle", () => {},
      { test: true, enemies: elite, allyIds: ["preshi", "lokar", "manny"] });
    const b = st.battle, m = b.enemies[0], mate = b.enemies[1];
    W.__b = b; W.__m = m; W.__mate = mate;
    W.__logs = () => (st.log || []).map(x => String(x.text || x));
    W.__pair = () => [{ name: "闪", type: "response", suit: "♥" },
      { name: "闪", type: "response", suit: "♥" },
      { name: "杀（普攻）", type: "slash", suit: "♠", scale: "attack", noIntentCost: true }];
    W.__reset = (hand, intent = 9) => {
      b.phase = 4; b.activeUid = m.uid; b.locked = false; b.animQueue = [];
      b.reactionQueue = null; b.counterTrigger = null; b.counterTriggerQueue = [];
      b.played = []; b.shownPlayed = []; st.log = []; m.hp = m.maxHp;
      m.usedAlwenQueenMilk = false; m.statuses = []; m.intent = intent;
      b.floats = []; delete b._startPhaseToken;
      mate.hp = mate.maxHp; mate.block = 0; mate.hand = [];
      b.allies.forEach(u => { u.hp = 90000; u.maxHp = 90000;
        u.stats.maxHp = 90000; u.block = 0; u.hand = [];
        u.stats.attack = 40; u.stats.magic = 20; u.stats.speed = 30;
        u.noResponse = false; delete u.maxHpLost; delete u.maxHpBase;
        delete u.deathShown; u.statuses = []; });
      m.hand = hand.slice(); W.render?.();
    };
    W.__choose = () => {
      const mv = W.BattleAI.choose(b, m, W.BattleSystem.canPlay);
      return { card: mv?.card?.name || null, milk: !!mv?.card?.alwenQueenMilk,
        _skill: !!mv?.card?._skill, target: mv?.target?.uid || null,
        used: !!m.usedAlwenQueenMilk, hand: m.hand.length };
    };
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
          steps++; plays.push({ card: e.card?.name, skill: !!e.card?._skill });
          e.commit(); const i = this.indexOf(e); if (i >= 0) this.splice(i, 1);
        }
        return r;
      };
      return inst(st, m, null, null).then(() => {
        b.animQueue.push = origPush;
        return { plays, steps, used: !!m.usedAlwenQueenMilk,
          hand: m.hand.length, mHp: m.hp, mateHp: mate.hp,
          logs: W.__logs().slice(0, 40), locked: b.locked };
      });
    };
    return { build: document.querySelector('meta[name="game-build"]')?.content,
      ids: elite.map(e => e.id), relics: (m.battleRelics || []).slice() };
  });
};

const CHAIN = `(async () => {
  const W = window, st = W.state, b = W.__b, m = W.__m, mate = W.__mate, out = {};
  // ---- C1 全员满血：不发母乳、同花色对留在手里 ----
  W.__reset(W.__pair());
  out.C1 = { choose: W.__choose(), hurt: W.DemonCastleMavicaSkills.hasHurtAlly(st, m),
    pairLeft: m.hand.filter(c => c.suit === "♥").length };
  // ---- C2 自己不满血：发母乳并真实结算 ----
  W.__reset(W.__pair()); m.hp = m.maxHp - 500;
  out.C2choose = { choose: W.__choose(), hurt: W.DemonCastleMavicaSkills.hasHurtAlly(st, m) };
  out.C2 = await W.__runAuto();
  // ---- C3 只有队友不满血：发母乳并真实结算 ----
  W.__reset(W.__pair()); mate.hp = 100;
  out.C3choose = { choose: W.__choose(), hurt: W.DemonCastleMavicaSkills.hasHurtAlly(st, m) };
  out.C3 = await W.__runAuto();
  // ---- C4 IEEE754 尾巴 + 旧内联口径反证 ----
  W.__reset(W.__pair()); mate.hp = mate.maxHp - 0.001;
  out.C4 = { choose: W.__choose(), hurt: W.DemonCastleMavicaSkills.hasHurtAlly(st, m),
    hpClean: W.BattleHpValue.hp(mate), maxClean: W.BattleHpValue.maxHp(mate) };
  const orig = W.DemonCastleMavicaSkills.hasHurtAlly;
  W.DemonCastleMavicaSkills.hasHurtAlly = (s, a) => {
    const team = a.side === "enemy" ? s.battle?.enemies : s.battle?.allies;
    return (team || []).some(u => u && u.hp > 0 && u.hp < (u.maxHp || u.stats?.maxHp || 0));
  };
  out.C4counter = W.__choose();
  W.DemonCastleMavicaSkills.hasHurtAlly = orig;
  // ---- C5 只有玩家侧残血：不发 ----
  W.__reset(W.__pair()); b.allies[0].hp = 1;
  out.C5 = { choose: W.__choose(), hurt: W.DemonCastleMavicaSkills.hasHurtAlly(st, m) };
  // ---- C6 削命毒花削减上限后按 BattleHpValue 真相源判满血 ----
  W.__reset(W.__pair());
  m.maxHp = 1000; m.hp = 1000;
  out.C6full = { choose: W.__choose(), hurt: W.DemonCastleMavicaSkills.hasHurtAlly(st, m),
    src: W.BattleHpValue.maxHp(m), stats: m.stats.maxHp };
  m.hp = 999;
  out.C6hurt = { choose: W.__choose(), hurt: W.DemonCastleMavicaSkills.hasHurtAlly(st, m) };
  // ---- C7 无同花色对：不返回发动不了的卡、不空转 ----
  W.__reset([{ name: "闪", type: "response", suit: "♥" },
    { name: "闪", type: "response", suit: "♠" },
    { name: "杀（普攻）", type: "slash", suit: "♣", scale: "attack", noIntentCost: true }]);
  m.hp = m.maxHp - 500;
  out.C7choose = W.__choose();
  out.C7 = await W.__runAuto();
  // ---- C8 真实 autoEnemy 满血一轮：不发母乳、正常出杀 ----
  W.__reset(W.__pair());
  out.C8 = await W.__runAuto();
  return out;
})()`;

(async () => {
  const br = await chromium.launch({ headless: true });
  const page = await br.newPage({ viewport: { width: 1600, height: 1000 } });
  const errors = HELP.collectErrors(page);
  try {
    const boot = await BOOT(page);
    const O = await page.evaluate(CHAIN);
    ck("C1 ⭐ 630 口径：全员满血时 AI 不使用阿娜温女王母乳，两张同花色牌留在手里",
      O.C1.choose.card === "杀（普攻）" && O.C1.choose.milk === false
      && O.C1.hurt === false && O.C1.pairLeft === 2, O.C1);
    ck("C2 ⭐ 630 口径：自己不满血才使用，真实结算走统一治疗链并消耗限一次",
      O.C2choose.choose.milk === true && O.C2choose.hurt === true
      && O.C2.used === true && O.C2.plays.some(x => x.card === "阿娜温女王母乳")
      && O.C2.logs.some(x => /发动阿娜温女王母乳/.test(x)), { choose: O.C2choose, plays: O.C2.plays, used: O.C2.used });
    ck("C3 ⭐ 630 口径：我方任意角色（仅队友）不满血即使用，队友真实回血",
      O.C3choose.choose.milk === true && O.C3choose.hurt === true
      && O.C3.used === true && O.C3.mateHp > 100
      && O.C3.logs.some(x => /对精灵忍者使用阿娜温女王母乳，恢复/.test(x)),
      { choose: O.C3choose, mateHp: O.C3.mateHp });
    ck("C4 ⭐ 630 真 BUG 修复：IEEE754 尾巴按 BattleHpValue.clean 判满血；旧内联口径反证会误发",
      O.C4.choose.milk === false && O.C4.hurt === false
      && O.C4.hpClean === O.C4.maxClean
      && O.C4counter.milk === true, { ...O.C4, counter: O.C4counter });
    ck("C5 只有玩家侧残血不构成我方不满血：AI 不发动母乳",
      O.C5.choose.milk === false && O.C5.hurt === false, O.C5);
    ck("C6 削命毒花削减上限后按 maxHp 真相源判定，stats.maxHp 旧值不误导 AI",
      O.C6full.choose.milk === false && O.C6full.hurt === false
      && O.C6full.src === 1000 && O.C6full.stats === 2760
      && O.C6hurt.choose.milk === true && O.C6hurt.hurt === true, { full: O.C6full, hurt: O.C6hurt });
    ck("C7 630 屏蔽链无回归：无同花色对时不返回空卡、真实 autoEnemy 不空转",
      O.C7choose.milk === false && O.C7.used === false
      && O.C7.steps > 0 && O.C7.plays.length > 0
      && !O.C7.plays.some(x => x.card === "阿娜温女王母乳"), { choose: O.C7choose, steps: O.C7.steps, plays: O.C7.plays });
    ck("C8 真实 autoEnemy 满血一轮：母乳零发动、正常出牌、无锁死",
      O.C8.used === false && !O.C8.plays.some(x => x.card === "阿娜温女王母乳")
      && O.C8.steps > 0 && O.C8.locked === false, O.C8);
    ck("E1 真实链全程零 JS 错误 / 版本戳 668 / 英雄级装配双饰品",
      errors.length === 0 && boot.build === "20260915-668"
      && boot.ids.join() === "four_general_mavica,elf_ninja"
      && boot.relics.includes("阿娜温女王母乳"), { errors: errors.slice(0, 3), build: boot.build, relics: boot.relics });
    console.log(`\n630 调整玛薇卡AI真实浏览器实机 ${R.filter(x => x[1]).length} / ${R.length}`);
    await br.close();
    process.exit(R.every(x => x[1]) ? 0 : 1);
  } catch (e) { console.error("FATAL", e); await br.close(); process.exit(1); }
})();
