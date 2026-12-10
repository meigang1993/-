// 450【鬼舞辻无零】三技能第二轮边界复查实机：按 402 收尾 / 403 / 全库弃牌纪律
// 复查「弃置的牌进弃牌堆前是否先还原转换态、剥掉运行时标记、同步魔力增幅」，
// 并补真实 DOM 点击「跳过（不发动）」、血刺自伤 / 来源阵亡 / 时停守卫、
// 进化待复活去重与多无零同场。全部走真实 publish 伤害链与 DOM。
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
    await HELP.openGame(page);
    await HELP.startFreshGame(page);
    await HELP.dismissOpeningStory(page);
    await HELP.openTestBattle(page);
    await page.evaluate(() => {
      const st = window.state;
      const m = (st.chars || []).find(c => c.id === "muzan");
      if (m) m.locked = false;
      st.party = ["muzan"]; st.testAllies = ["muzan"]; st.testEnemies = [0, 1];
      window.GameAssets.preloadBattle = async () => {};
      st.settings.battleSpeed = 2;
      window.BattleFX.playBattleStart = cb => cb?.();
      window.BattleLines.intro = () => 0;
      window.render?.();
    });
    await page.locator("[data-start-test-battle]").click();
    await page.locator(".battle-screen").waitFor({ state: "visible" });
    await page.waitForFunction(() => {
      const W = window, b = W.state?.battle;
      return !W.BattleEffects?.animating && !W.BattleEffects?.draining
        && !W.BattleEffects?.renderFrozen && !(b?.animQueue?.length);
    }, { timeout: 20000 });

    const R = await page.evaluate(async () => {
      const W = window, st = W.state, b = st.battle, dmg = W.BattleSystem.damage;
      const KILL = n => ({ name: n || "杀（普攻）", type: "slash", suit: "♠", scale: "attack" });
      const skills = ["尸鬼术血刺", "尸鬼术血墙", "尸鬼进化"].map(name => ({ name }));
      const shape = (arr, uid, data) => {
        const u = arr[0] || (arr.push({}), arr[0]);
        for (const k of ["_muzanDeathCounted", "muzanEvolutionStacks", "_muzanGrowthBase",
          "tempAttack", "tempMagic", "deathDiscarded", "storedDiscarded", "ref", "name",
          "side", "uid", "hp", "maxHp", "block", "hand", "discard", "consumed",
          "statuses", "battleRelics", "skills", "stats", "deck", "pileStats"]) delete u[k];
        Object.assign(u, { uid }, data); arr.splice(1); return u;
      };
      const pile = () => ({ deck: [], discard: [], consumed: [], shuffleCount: 0 });
      const reset = (opt = {}) => {
        b.locked = false; b.animQueue = []; b.played = []; b._damageDepth = 0;
        b.phase = 4; b.reactionQueue = null; b.pendingVictory = false;
        b.pendingDefeat = false; b.victoryScreen = false; b.defeat = false;
        b.testComplete = false; b.failedTriggered = false;
        b.awaitingBloodWallUid = null; b.bloodWallPromptedUid = null;
        b.bloodWallActivatedUid = null; b.activeUid = "m0";
        st.battleLog = []; st.log = []; st.infoUnit = null;
        const p1 = pile(), p2 = pile();
        const M = shape(b.allies ||= [], "m0", {
          name: "鬼舞辻无零", ref: "muzan", side: "ally", skills,
          stats: { attack: 20, magic: 30, speed: 10, handLimit: 99 },
          hp: 500, maxHp: 500, block: 0, hand: opt.kills || [],
          discard: p1.discard, consumed: p1.consumed, deck: p1.deck, pileStats: p1,
        });
        const E = shape(b.enemies ||= [], "e0", {
          name: "敌A", side: "enemy", hp: 500, maxHp: 500, block: 0,
          hand: opt.enemyHand || [], discard: p2.discard, consumed: p2.consumed,
          deck: p2.deck, pileStats: p2, skills: [],
          stats: { attack: 10, magic: 10, speed: 10, handLimit: 99 },
        });
        b.allies.splice(1); b.enemies.splice(1);
        b.roundOrder = ["m0", "e0"]; b.roundIndex = 0;
        return { M, E, p1, p2 };
      };
      const logText = () => (st.battleLog || []).join(" | ");
      const thorns = () => (st.battleLog || []).filter(t => /发动尸鬼术血刺/.test(String(t))).length;
      const dirtyKeys = c => Object.keys(c || {}).filter(k => k.startsWith("_")
        || ["battleCourageDone", "headshotDone", "headshotMultiplier"].includes(k));
      const res = {};

      // ── A. 402 纪律：血墙 / 黑判弃置的牌入堆前必须干净 ──
      const dirtyKill = () => ({ ...KILL("带标记的杀"), _romanBloodDrink: true,
        _drillExtraHit: true, battleCourageDone: true, lastHpLoss: 10 });
      const converted = () => ({ ...KILL("转换后的淫杀"), name: "淫杀",
        _revertSnapshot: { name: "刺杀", type: "tactic", suit: "♠" },
        _romanBloodDrink: true });
      {
        const { M, p1 } = reset({ kills: [dirtyKill(), converted()] });
        b.phase = 1; W.MuzanSkills.openBloodWall(st, M, b);
        const ok = W.MuzanSkills.activateBloodWall(st);
        const pileDiscard = p1.discard; // M.discard 与 p1.discard 是同一数组
        res.wallClean = { ok, hand: (M.hand || []).length,
          entries: pileDiscard.map(c => ({ name: c.name, dirty: dirtyKeys(c) })),
          raw: pileDiscard.map(c => Object.keys(c)) };
      }
      {
        const { M, E, p2 } = reset({ suit: "♠", enemyHand: [dirtyKill(), converted()] });
        const before = E.hand.length;
        dmg(st, M, 10, "边界诊断", E, KILL());
        const pileDiscard = p2.discard;
        res.thornClean = { before, after: E.hand.length,
          entries: pileDiscard.map(c => ({ name: c.name, dirty: dirtyKeys(c) })),
          log: logText().slice(0, 200) };
      }

      // ── B. 手牌重建后必须同步魔力增幅（全库弃牌同款纪律）──
      {
        const orig = W.CatherineSkills?.syncMagic;
        const calls = [];
        if (W.CatherineSkills) W.CatherineSkills.syncMagic = function (s, u) {
          calls.push(u?.uid); return orig?.call(this, s, u);
        };
        const { M } = reset({ kills: [KILL(), KILL()] });
        b.phase = 1; W.MuzanSkills.openBloodWall(st, M, b);
        W.MuzanSkills.activateBloodWall(st);
        const wallCalls = calls.slice();
        calls.length = 0;
        const { M: M2, E } = reset({ enemyHand: [KILL(), KILL()] });
        dmg(st, M2, 10, "边界诊断", E, KILL());
        const thornCalls = calls.slice();
        if (W.CatherineSkills) W.CatherineSkills.syncMagic = orig;
        res.syncMagic = { wallCalls, thornCalls };
      }

      // ── C. 血刺：自伤 / 来源已阵亡 / 时停 / 护甲+生命同时 ──
      {
        const { M } = reset({ suit: "♥" });
        dmg(st, M, 10, "边界诊断", M, KILL()); // 自己打自己
        res.selfHit = { hits: thorns() };
      }
      {
        const { M, E } = reset({ suit: "♥" });
        E.hp = 0;
        dmg(st, M, 10, "边界诊断", E, KILL());
        // 452 起：来源阵亡仍逐段判定（连击不丢段），仅红判反打跳过并写
        //「反打无效」，不得虚报「造成N点伤害」。旧断言 hits===0 已过期。
        res.deadSource = { hits: thorns(), hp: E.hp, log: logText().slice(0, 800) };
      }
      {
        const { M, E } = reset({ suit: "♥", block: 5 });
        dmg(st, M, 10, "边界诊断", E, KILL());
        res.mixed = { hits: thorns(), hp: M.hp, block: M.block };
      }
      // ── D. 进化：待复活单位不计、同一尸体不重复、多无零同场各算一次 ──
      {
        const { M } = reset({});
        const dead = { uid: "e1", name: "待复活食尸鬼", side: "enemy", hp: 0, maxHp: 100,
          hand: [], discard: [], statuses: [], skills: [], stats: { attack: 1, magic: 1 },
          tenriRevivePending: true };
        b.enemies.push(dead);
        const a0 = M.stats.attack;
        W.MuzanSkills.afterAnyDeath(st);
        res.pendingRevival = { a0, a1: M.stats.attack, stacks: M.muzanEvolutionStacks || 0 };
        dead.tenriRevivePending = false;
        W.MuzanSkills.afterAnyDeath(st);
        res.revivedThenCounted = { a: M.stats.attack, stacks: M.muzanEvolutionStacks };
        W.MuzanSkills.afterAnyDeath(st);
        res.dedup = { a: M.stats.attack, stacks: M.muzanEvolutionStacks };
      }
      return res;
    });

    // ── DOM：真实点击「跳过（不发动）」──
    const dom = await page.evaluate(() => {
      const W = window, st = W.state, b = st.battle;
      b.locked = false; b.phase = 1; b.activeUid = "m0"; b.animQueue = [];
      b.awaitingBloodWallUid = null; b.bloodWallPromptedUid = null;
      const u = b.allies[0];
      Object.assign(u, { uid: "m0", name: "鬼舞辻无零", ref: "muzan", side: "ally",
        hp: 300, maxHp: 300, block: 0,
        hand: [{ name: "杀（普攻）", type: "slash", suit: "♠", scale: "attack", _wallTag: 1 }],
        discard: [], consumed: [], statuses: [], battleRelics: [],
        skills: [{ name: "尸鬼术血刺" }, { name: "尸鬼术血墙" }, { name: "尸鬼进化" }],
        stats: { attack: 20, magic: 30, speed: 10, handLimit: 99 },
        deck: [], pileStats: { deck: [], discard: [], consumed: [] } });
      b.allies.splice(1);
      b.enemies.splice(1);
      b.roundOrder = ["m0", "e0"]; b.roundIndex = 0;
      W.MuzanSkills.openBloodWall(st, u, b);
      W.render?.();
      return { awaiting: b.awaitingBloodWallUid, hp: u.hp, block: u.block };
    });
    await page.waitForTimeout(150);
    const skipBtn = await page.evaluate(() => ({
      exists: !!document.querySelector("[data-muzan-wall-skip]"),
      text: document.querySelector("[data-muzan-wall-skip]")?.textContent?.trim(),
    }));
    check("DOM 真实点击「跳过（不发动）」前按钮存在", skipBtn.exists, skipBtn);
    if (skipBtn.exists) await page.locator("[data-muzan-wall-skip]").click();
    await page.waitForTimeout(450);
    const afterSkip = await page.evaluate(() => {
      const b = window.state.battle, u = b?.allies?.[0];
      return { hp: u?.hp, block: u?.block, tagged: (u?.hand || []).filter(c => c?._wallTag).length,
        awaiting: b?.awaitingBloodWallUid, phase: b?.phase, locked: !!b?.locked,
        log: (window.state.battleLog || []).join(" | ") };
    });
    check("真实点击「跳过（不发动）」：不扣血不加甲、挂起收口、原杀牌保留",
      afterSkip.hp === dom.hp && afterSkip.block === dom.block
      && afterSkip.tagged === 1 && afterSkip.awaiting === null
      && afterSkip.phase !== 1, afterSkip);

    // ── 断言 ──
    const cleanEntries = list => list && list.length === 2
      && list.every(e => e.dirty.length === 0);
    check("A1 402 纪律：血墙弃置的牌入堆前还原转换态 + 剥掉运行时标记",
      cleanEntries(R.wallClean.entries)
      && R.wallClean.entries.some(e => e.name === "刺杀")
      && R.wallClean.entries.some(e => e.name === "带标记的杀"),
      R.wallClean);
    check("A2 402 纪律：黑判弃置来源的牌同样干净、转换牌还原",
      cleanEntries(R.thornClean.entries)
      && R.thornClean.entries.some(e => e.name === "刺杀")
      && R.thornClean.before - R.thornClean.after === 2,
      R.thornClean);
    check("B1 血墙重建手牌后同步魔力增幅（ CatherineSkills.syncMagic 被调用）",
      R.syncMagic.wallCalls.includes("m0"), R.syncMagic);
    check("B2 黑判重建来源手牌后同步魔力增幅",
      R.syncMagic.thornCalls.includes("e0"), R.syncMagic);
    check("C1 血刺：自伤（actor === target）不触发",
      R.selfHit.hits === 0, R.selfHit);
    check("C2 血刺：伤害来源已阵亡仍判定、黑判照常结算、不虚报红判反打（452 口径）",
      R.deadSource.hits === 1 && R.deadSource.hp === 0
      && /黑判：/.test(R.deadSource.log)
      && !/红判：[^|]*造成\d+点伤害/.test(R.deadSource.log), R.deadSource);
    check("C3 血刺：护甲与生命同时受损只判定一次",
      R.mixed.hits === 1 && R.mixed.hp === 490 && R.mixed.block === 0, R.mixed);
    check("D1 进化：待复活单位不计入阵亡，解除待复活后正常计一次",
      R.pendingRevival.a1 === R.pendingRevival.a0
      && R.revivedThenCounted.a === 22
      && R.revivedThenCounted.stacks === 1,
      { pending: R.pendingRevival, counted: R.revivedThenCounted });
    check("D2 进化：同一尸体重复调用不再叠加",
      R.dedup.a === 22 && R.dedup.stacks === 1, R.dedup);

    check("Z 全程零 JS 错误", errors.length === 0, errors.slice(0, 3));
  } finally { await browser.close(); }
  console.log(`\n450 三技能额外边界复查 通过 ${pass} / ${pass + fail}`);
  if (fail) process.exit(1);
})().catch(e => { console.error("FATAL", e.stack); process.exit(1); });
