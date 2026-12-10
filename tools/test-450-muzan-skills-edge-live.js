// 450【鬼舞辻无零】三技能边界复查实机（承接 test-450-muzan-skills-live.js）。
// 用户点名：① 黑判对「只有 1 张牌」的伤害来源是不是只弃 1 张、弃牌动画数量是否同步；
// ② 三个技能还有没有其它 BUG。本脚本全部走真实 publish 伤害链 / DOM / 阵亡链。
process.env.PLAYWRIGHT_BROWSERS_PATH = process.env.PLAYWRIGHT_BROWSERS_PATH
  || "/data/workspace/.pw-browsers";
const path = require("path");
const { chromium } = require("playwright");
const HELP = require(path.join(__dirname, "..", "tests", "helpers", "preview-game.js"));
let pass = 0, fail = 0;
const check = (name, ok, extra) => {
  if (ok) { pass += 1; console.log(`✅ ${name}`); }
  else { fail += 1; console.log(`❌ ${name}${extra !== undefined ? "  ← " + JSON.stringify(extra) : ""}`); }
};

(async () => {
  const browser = await chromium.launch({ headless: true, args: ["--no-sandbox"] });
  const page = await browser.newPage({ viewport: { width: 1600, height: 1000 } });
  const errors = HELP.collectErrors(page);
  try {
    // ── 真实参战：把无零解锁、编进测试队伍，验证战斗单位 ref 与技能挂载 ──
    await HELP.openGame(page);
    await HELP.startFreshGame(page);
    await HELP.dismissOpeningStory(page);
    await HELP.openTestBattle(page);
    await page.evaluate(() => {
      const st = window.state;
      const m = (st.chars || []).find(c => c.id === "muzan");
      if (m) m.locked = false;
      st.party = ["muzan"];
      st.testAllies = ["muzan"];
      st.testEnemies = [0];
      window.GameAssets.preloadBattle = async () => {};
      st.settings.battleSpeed = 2;
      window.BattleFX.playBattleStart = cb => cb?.();
      window.BattleLines.intro = () => 0;
      window.render?.();
    });
    await page.locator("[data-start-test-battle]").click();
    await page.locator(".battle-screen").waitFor({ state: "visible" });
    await page.waitForTimeout(250);
    const real = await page.evaluate(() => {
      const b = window.state.battle;
      const u = (b.allies || []).find(x => x.ref === "muzan")
        || (b.allies || []).find(x => x.name === "鬼舞辻无零");
      return { refs: (b.allies || []).map(x => ({ ref: x.ref, name: x.name })),
        found: !!u, skills: (u?.skills || []).map(s => s.name),
        hasRuntime: !!window.MuzanSkills };
    });
    check("P 真实参战单位 ref=muzan 且三技能挂载（技能不会因 ref 不符全废）",
      real.found && real.hasRuntime
      && ["尸鬼术血刺", "尸鬼术血墙", "尸鬼进化"].every(n => real.skills.includes(n)), real);

    const R = await page.evaluate(async () => {
      const W = window, st = W.state, b = st.battle, dmg = W.BattleSystem.damage;
      const KILL = n => ({ name: n || "杀（普攻）", type: "slash", suit: "♠", scale: "attack" });
      const shape = (arr, uid, data) => {
        const u = arr[0] || (arr.push({}), arr[0]);
        for (const k of ["_muzanDeathCounted", "muzanEvolutionStacks", "_muzanGrowthBase",
          "tempAttack", "tempMagic", "_pendingDraw", "deathDiscarded", "storedDiscarded",
          "battleRelics", "statuses", "consumed", "discard", "block", "hand", "skills",
          "stats", "deck", "hp", "maxHp", "ref", "name", "side", "uid"]) delete u[k];
        Object.assign(u, { uid }, data); arr.splice(1); return u;
      };
      const skills = ["尸鬼术血刺", "尸鬼术血墙", "尸鬼进化"].map(name => ({ name }));
      const reset = (opt = {}) => {
        b.locked = false; b.animQueue = []; b.played = []; b._damageDepth = 0; b.phase = 4;
        b.reactionQueue = null; b.pendingVictory = false; b.pendingDefeat = false;
        b.victoryScreen = false; b.defeat = false; b.testComplete = false;
        b.failedTriggered = false; b.awaitingBloodWallUid = null;
        b.bloodWallPromptedUid = null; b.bloodWallActivatedUid = null; b.activeUid = "m0";
        st.battleLog = []; st.log = [];
        const M = shape(b.allies ||= [], "m0", {
          name: "鬼舞辻无零", ref: "muzan", side: "ally", skills,
          stats: { attack: 20, magic: 30, speed: 10, handLimit: 99 },
          hp: 500, maxHp: 500, block: 0, hand: opt.kills || [], discard: [],
          consumed: [], statuses: [], battleRelics: [],
          deck: Array.from({ length: 30 }, () => ({ name: "判定", type: "slash", suit: opt.suit || "♠" })),
        });
        const E = shape(b.enemies ||= [], "e0", {
          name: "敌A", side: "enemy", hp: opt.enemyHp || 500, maxHp: opt.enemyHp || 500,
          block: 0, hand: opt.enemyHand || [], discard: [], consumed: [], statuses: [],
          battleRelics: [], skills: [], stats: { attack: 10, magic: 10, speed: 10, handLimit: 99 },
          deck: Array.from({ length: 30 }, () => ({ ...KILL("牌库牌"), suit: "♠" })),
        });
        b.roundOrder = ["m0", "e0"]; b.roundIndex = 0;
        return { M, E };
      };
      const logText = () => (st.battleLog || []).join(" | ");
      const anim = () => {
        const evts = (b.animQueue || []).filter(e => e
          && ["discardBatch", "discardGroup", "drawBatch", "drawGroup"].includes(e.type));
        return evts.map(e => ({ type: e.type, count: e.count ?? null,
          cards: (e.cards || []).length,
          batches: (e.batches || []).length }));
      };
      const res = {};

      // ── A. 黑判：1 张牌 / 2 张牌 / 0 张牌，逐项核对动画与手牌数量 ──
      res.blackCases = [];
      for (const n of [1, 2, 0]) {
        const hand = Array.from({ length: n }, (_, i) => KILL("敌牌" + (i + 1)));
        const { M, E } = reset({ suit: "♠", enemyHand: hand });
        // 跨阵营弃牌由 CardOwnership 导向共享牌堆，不写 unit.discard：
        // 用 putMany 的真实调用参数核对入堆张数，而不是 E.discard.length。
        const origPut = W.BattleCards.putMany, putTrace = [];
        W.BattleCards.putMany = (bb, holder, cards, pile, opts) => {
          putTrace.push({ n: (cards || []).length, pile, holder: holder?.uid,
            show: !!opts?.showDiscard });
          return origPut(bb, holder, cards, pile, opts);
        };
        const beforeHand = E.hand.length;
        const beforePlayed = (b.played || []).length;
        dmg(st, M, 10, "诊断", E, KILL());
        W.BattleCards.putMany = origPut;
        res.blackCases.push({
          n, beforeHand, afterHand: E.hand.length,
          putTrace,
          playedDelta: (b.played || []).length - beforePlayed,
          anim: anim(), log: logText(),
          muzanHand: M.hand.length,
        });
      }

      // ── B. 无零自己被一击打死：锁定技是否在死后结算 ──
      {
        const { M, E } = reset({ suit: "♥" });
        M.hp = 5;
        dmg(st, M, 10, "诊断", E, KILL());
        res.lethal = { muHp: M.hp, enemyHp: E.hp,
          thorn: (st.battleLog || []).some(t => /发动尸鬼术血刺/.test(String(t))),
          log: logText().slice(0, 240) };
      }

      // ── C. 不走伤害链的直接扣血致死：进化是否触发 ──
      {
        const { M, E } = reset({});
        const a0 = M.stats.attack;
        E.hp = 5;
        W.BattleHpValue.applyDamage(E, 50); // 生命流失/DOT/自损同款入口
        const beforeDefeat = { a: M.stats.attack, stacks: M.muzanEvolutionStacks || 0 };
        W.BattleSystem.checkDefeat?.(st);    // 自损类技能都会走的统一死亡结算
        res.directDeath = { a0, beforeDefeat, afterDefeat: { a: M.stats.attack,
          stacks: M.muzanEvolutionStacks || 0 }, enemyHp: E.hp, log: logText() };
      }

      // ── D. 血墙挂起期间血量下降：发动失败能否收口（防卡关）──
      {
        const { M } = reset({ kills: [KILL("杀1"), KILL("杀2")] });
        b.phase = 1;
        W.MuzanSkills.openBloodWall(st, M, b);
        M.hp = 50; // 代价 50 ≥ 当前血量：发动判据变 false
        const p = W.MuzanSkills.previewBloodWall(M);
        const activated = W.MuzanSkills.activateBloodWall(st);
        res.wallStale = { canActivate: p.canActivate, activated,
          awaiting: b.awaitingBloodWallUid, hp: M.hp,
          prompted: b.bloodWallPromptedUid };
        const skipped = W.MuzanSkills.skipBloodWall(st);
        res.wallStale.afterSkip = { skipped, awaiting: b.awaitingBloodWallUid };
      }

      // ── E. 血墙发动不走伤害链，自损不应触发自己的血刺 ──
      {
        const { M } = reset({ kills: [KILL("杀1")], suit: "♥" });
        b.phase = 1; W.MuzanSkills.openBloodWall(st, M, b);
        W.MuzanSkills.activateBloodWall(st);
        res.wallSelf = { thorn: (st.battleLog || []).some(t => /发动尸鬼术血刺/.test(String(t))),
          log: logText().slice(0, 200) };
      }

      // ── F. 进化：时停期间阵亡的事件归属（记录口径）──
      {
        const { M, E } = reset({});
        const orig = W.MieryulaTimeStop?.isSkillDisabled;
        if (W.MieryulaTimeStop) W.MieryulaTimeStop.isSkillDisabled = () => true;
        E.hp = 0;
        W.MuzanSkills.afterAnyDeath(st);
        const during = { a: M.stats.attack, counted: !!E._muzanDeathCounted };
        if (W.MieryulaTimeStop) W.MieryulaTimeStop.isSkillDisabled = orig;
        W.MuzanSkills.afterAnyDeath(st);
        res.timestopDeath = { during, after: { a: M.stats.attack,
          stacks: M.muzanEvolutionStacks || 0 } };
      }

      // ── G. 判定牌堆为空：沿用全库判定链，不生成多余手牌 ──
      {
        const { M, E } = reset({ suit: "♠", enemyHand: [] });
        M.deck = []; M.discard = [];
        dmg(st, M, 10, "诊断", E, KILL());
        res.emptyDeck = { hand: M.hand.length, discard: M.discard.length,
          log: logText().slice(0, 220) };
      }
      return res;
    });

    // 黑判：有几张弃几张（上限 2 张），0 张才改为自摸 2 张
    const [one, two, zero] = R.blackCases;
    check("A1 黑判来源只有 1 张牌 → 只弃 1 张（手牌 1→0，入堆 1 张）",
      one.beforeHand === 1 && one.afterHand === 0
      && one.putTrace.some(t => t.n === 1 && t.holder === "e0" && t.pile === "discard" && t.show),
      one);
    check("A2 弃 1 张时动画批次 count=1 / cards=1，出牌区快照也只 +1",
      one.anim.some(a => (a.type === "discardBatch" || a.type === "discardGroup")
        && a.count === 1 && a.cards === 1)
      && one.playedDelta === 1, { anim: one.anim, playedDelta: one.playedDelta });
    check("A3 战报按实际张数写「1张牌」，不是硬编码 2 张",
      one.log.includes("弃置敌A1张牌") && !one.log.includes("弃置敌A2张牌"), one.log);
    check("A4 弃 2 张时动画 count=2 / 快照 +2 / 入堆 2 张，数量随张数同步",
      two.afterHand === 0 && two.putTrace.some(t => t.n === 2 && t.holder === "e0")
      && two.anim.some(a => a.count === 2 && a.cards === 2)
      && two.playedDelta === 2, { anim: two.anim, playedDelta: two.playedDelta,
        putTrace: two.putTrace });
    check("A5 来源 0 张牌 → 自己摸 2 张（不弃牌、不虚报）",
      zero.log.includes("没有牌") && zero.log.includes("改为摸2张牌")
      && zero.muzanHand === 2 && zero.putTrace.length === 0, zero);
    check("B 无零自己被一击打死：血刺不结算（hp>0 守卫），也不虚报反打",
      R.lethal.muHp === 0 && !R.lethal.thorn, R.lethal);
    check("C1 直接扣血致死（不走伤害链）也应触发尸鬼进化",
      R.directDeath.enemyHp === 0
      && R.directDeath.afterDefeat.a > R.directDeath.a0, R.directDeath);
    check("D 血墙挂起期间血量不足：发动失败保留挂起，跳过能正常收口（不卡 phase 1）",
      !R.wallStale.canActivate && !R.wallStale.activated
      && R.wallStale.awaiting === "m0"
      && R.wallStale.afterSkip.skipped && R.wallStale.afterSkip.awaiting === null,
      R.wallStale);
    check("E 血墙自损不走伤害链，不会误触发自己的血刺",
      !R.wallSelf.thorn, R.wallSelf);
    check("F 时停期间阵亡不补成长（技能禁用期间事件不追溯）",
      R.timestopDeath.during.a === 20 && R.timestopDeath.after.stacks === 0,
      R.timestopDeath);
    check("G 牌堆空时黑判不再虚报摸 2 张（战报写实际未摸到）",
      R.emptyDeck.hand === 0 && !R.emptyDeck.log.includes("改为摸2张牌")
      && R.emptyDeck.log.includes("未摸到牌"), R.emptyDeck);

    // ── H. 真实 DOM：1 张牌场景按钮/动画不串数 ──
    await HELP.startRegressionBattle(page);
    const dom = await page.evaluate(() => {
      const W = window, st = W.state, b = st.battle;
      b.locked = false; b.phase = 1; b.activeUid = "m0"; b.animQueue = []; b.played = [];
      const K = () => ({ name: "杀（普攻）", type: "slash", suit: "♠", scale: "attack" });
      const u = b.allies[0];
      Object.assign(u, { uid: "m0", name: "鬼舞辻无零", ref: "muzan", side: "ally",
        hp: 300, maxHp: 300, block: 0, hand: [K(), K()], discard: [], consumed: [],
        statuses: [], battleRelics: [], skills: [{ name: "尸鬼术血刺" }, { name: "尸鬼术血墙" }, { name: "尸鬼进化" }],
        stats: { attack: 20, magic: 30, speed: 10, handLimit: 99 },
        deck: Array.from({ length: 20 }, () => ({ name: "判定", type: "slash", suit: "♠" })) });
      for (const k of Object.keys(u)) if (!["uid", "name", "ref", "side", "hp", "maxHp",
        "block", "hand", "discard", "consumed", "statuses", "battleRelics", "skills",
        "stats", "deck"].includes(k)) delete u[k];
      b.allies.splice(1);
      b.enemies.splice(1);
      W.MuzanSkills.openBloodWall(st, u, b);
      W.render?.();
      return { awaiting: b.awaitingBloodWallUid };
    });
    await page.waitForTimeout(160);
    const wallBtn = await page.evaluate(() => ({
      use: !!document.querySelector("[data-muzan-wall-use]"),
      skip: !!document.querySelector("[data-muzan-wall-skip]"),
      disabled: !!document.querySelector("[data-muzan-wall-use]")?.disabled,
    }));
    check("H 准备阶段血墙两按钮真实渲染，发动按钮可用",
      wallBtn.use && wallBtn.skip && !wallBtn.disabled, wallBtn);

    check("Z 全程零 JS 错误", errors.length === 0, errors.slice(0, 3));
  } finally { await browser.close(); }
  console.log(`\n450 无零三技能边界复查 通过 ${pass} / ${pass + fail}`);
  if (fail) process.exit(1);
})().catch(e => { console.error("FATAL", e.stack); process.exit(1); });
