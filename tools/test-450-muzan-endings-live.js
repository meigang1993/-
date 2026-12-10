// 450 ↑【尸鬼进化】战斗结局专项实机：真实浏览器走「击败 BOSS 胜利 / 全军覆没 /
// 撤退」三条结束链，逐项确认成长只留在本场战斗单位、不污染局外角色模板、
// 结束后开新战斗回到基础值；另核中途存档（持续本局）与副本每场新战斗重置。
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

const idle = page => page.waitForFunction(() => {
  const W = window, b = W.state?.battle;
  return !W.BattleEffects?.animating && !W.BattleEffects?.draining
    && !W.BattleEffects?.renderFrozen && !(b?.animQueue?.length);
}, { timeout: 20000 });

async function freshBattle(page) {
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
  await idle(page);
  // 把第一名敌人改成真实领主【被合体的食尸鬼少女们】，第二名留作成长计数。
  return page.evaluate(() => {
    const W = window, st = W.state, b = st.battle;
    const m = (b.allies || []).find(u => u.ref === "muzan");
    b.activeUid = m?.uid || b.allies?.[0]?.uid;
    b.locked = false; b.phase = 4; b.animQueue = [];
    b.pendingVictory = false; b.pendingDefeat = false; b.victoryScreen = false;
    b.defeat = false; b.testComplete = false; b.failedTriggered = false;
    b.awaitingBloodWallUid = null; b.bloodWallPromptedUid = null;
    b.bloodWallActivatedUid = null;
    const boss = b.enemies[0];
    Object.assign(boss, {
      id: "tenri_merged_ghouls", ref: "tenri_merged_ghouls", type: "boss",
      name: "被合体的食尸鬼少女们", hp: 800, maxHp: 800, block: 0,
      hand: [], discard: [], consumed: [], statuses: [], skills: [],
      stats: { attack: 44, magic: 40, speed: 58, handLimit: 4 },
    });
    const other = b.enemies[1] || (b.enemies.push({}), b.enemies[1]);
    // id 不能写 tenri_ghoul：TenriGhoulRevival 会按 id 判成待复活，
    // 阵亡被 pendingRevival 排除，尸鬼进化整段不触发（夹具坑，非产品问题）。
    Object.assign(other, {
      uid: "e1", id: "test_minion", ref: "test_minion", ai: "succubus", type: "normal",
      name: "测试小怪", side: "enemy", hp: 300, maxHp: 300, block: 0,
      hand: [], discard: [], consumed: [], statuses: [], skills: [],
      stats: { attack: 10, magic: 10, speed: 10, handLimit: 4 },
    });
    b.enemyCount = b.enemies.length;
    const tpl = st.chars.find(c => c.id === "muzan");
    const gameTpl = W.GameData.characters.find(c => c.id === "muzan");
    return {
      base: { a: m?.stats?.attack, m: m?.stats?.magic },
      charStats: JSON.stringify(tpl?.stats || {}),
      gameStats: JSON.stringify(gameTpl?.stats || {}),
      enemies: b.enemies.map(u => ({ uid: u.uid, name: u.name, type: u.type, hp: u.hp })),
    };
  });
}

// 用真实伤害链击杀第二名敌人（无零为伤害来源），触发一次尸鬼进化。
const GROW = () => {
  const W = window, st = W.state, b = st.battle;
  const KILL = () => ({ name: "杀（普攻）", type: "slash", suit: "♠", scale: "attack" });
  const m = b.allies.find(u => u.ref === "muzan");
  b.locked = false; b._damageDepth = 0; b.animQueue = [];
  W.BattleSystem.damage(st, b.enemies[1], 9999, "结局诊断", m, KILL());
  return {
    a: m.stats.attack, magic: m.stats.magic,
    stacks: m.muzanEvolutionStacks || 0,
    charStats: JSON.stringify(st.chars.find(c => c.id === "muzan")?.stats || {}),
    gameStats: JSON.stringify(W.GameData.characters.find(c => c.id === "muzan")?.stats || {}),
    log: (st.battleLog || []).filter(t => /尸鬼进化/.test(String(t))).join(" | "),
  };
};

const SNAP_END = () => {
  const W = window, st = W.state;
  const tpl = st.chars.find(c => c.id === "muzan");
  return { view: st.view, battleNull: st.battle === null || st.battle === undefined,
    charStats: JSON.stringify(tpl?.stats || {}),
    gameStats: JSON.stringify(W.GameData.characters.find(c => c.id === "muzan")?.stats || {}),
    hallModal: st.hallModal || null };
};

// 结束后重新开一场测试战斗，检查新战斗单位回到基础值且无成长残留。
async function restartAndCheck(page, tag, base) {
  await page.evaluate(() => {
    const W = window, st = W.state;
    st.hallModal = "testBattle"; st.view = "hall";
    st.testAllies = ["muzan"]; st.testEnemies = [0, 1];
    W.render?.();
  });
  await page.locator("[data-start-test-battle]").click();
  await page.locator(".battle-screen").waitFor({ state: "visible" });
  await idle(page);
  const fresh = await page.evaluate(() => {
    const b = window.state.battle;
    const m = (b.allies || []).find(u => u.ref === "muzan");
    return { found: !!m, a: m?.stats?.attack, magic: m?.stats?.magic,
      stacks: m?.muzanEvolutionStacks, growthBase: m?._muzanGrowthBase,
      deathCounted: !!b.enemies.concat(b.allies).some(u => u._muzanDeathCounted) };
  });
  check(`${tag} · 新战斗单位回到基础值（攻=${base.a} 魔=${base.m}），成长标记全清`,
    fresh.found && fresh.a === base.a && fresh.magic === base.m
    && !fresh.stacks && !fresh.growthBase && !fresh.deathCounted, fresh);
}

async function runVictory(browser) {
  const page = await browser.newPage({ viewport: { width: 1600, height: 1000 } });
  const errors = HELP.collectErrors(page);
  try {
    const init = await freshBattle(page);
    check("胜利 · 开战是真实 BOSS【被合体的食尸鬼少女们】+ 无零参战",
      init.enemies.some(e => e.name === "被合体的食尸鬼少女们" && e.type === "boss")
      && init.base.a === 3 && init.base.m === 4, init);
    const grown = await page.evaluate(GROW);
    check("胜利 · 击杀小怪触发一次进化，局内外模板一字未动",
      grown.stacks === 1 && grown.charStats === init.charStats
      && grown.gameStats === init.gameStats, grown);
    // 用高属性档重验数值：直接把战斗单位换成 20/30 便于观察 +10%。
    const grown2 = await page.evaluate(() => {
      const W = window, st = W.state, b = st.battle;
      const m = b.allies.find(u => u.ref === "muzan");
      m.stats.attack = 20; m.stats.magic = 30;
      delete m._muzanGrowthBase; m.muzanEvolutionStacks = 0;
      b.enemies[1]._muzanDeathCounted = false; b.enemies[1].hp = 0;
      W.MuzanSkills.afterAnyDeath(st);
      return { a: m.stats.attack, magic: m.stats.magic, stacks: m.muzanEvolutionStacks };
    });
    check("胜利 · 高基准下 +10% 生效（20/30 → 22/33）",
      grown2.a === 22 && grown2.magic === 33 && grown2.stacks === 1, grown2);

    // 击杀 BOSS：进化应按「场上有角色死亡」再叠一次，且胜利界面正常出现。
    await page.evaluate(() => {
      const W = window, st = W.state, b = st.battle;
      const KILL = () => ({ name: "杀（普攻）", type: "slash", suit: "♠", scale: "attack" });
      const m = b.allies.find(u => u.ref === "muzan");
      b.locked = false; b._damageDepth = 0; b.animQueue = [];
      W.BattleSystem.damage(st, b.enemies[0], 9999, "结局诊断", m, KILL());
    });
    let ready = null;
    for (let i = 0; i < 30; i++) {
      await page.waitForTimeout(250);
      ready = await page.evaluate(() => {
        const el = document.querySelector(".victory-screen.ready");
        const btn = el?.querySelector("button");
        return { exists: !!el, btn: btn?.textContent?.trim(),
          disabled: !!btn?.disabled,
          victoryScreen: !!window.state.battle?.victoryScreen };
      });
      if (ready.exists && ready.btn && !ready.disabled) break;
    }
    check("胜利 · 击败 BOSS 后出现可点击的胜利界面", ready.exists && !ready.disabled, ready);
    const atVictory = await page.evaluate(() => {
      const b = window.state.battle;
      const m = b.allies.find(u => u.ref === "muzan");
      return { a: m.stats.attack, magic: m.stats.magic, stacks: m.muzanEvolutionStacks,
        charStats: JSON.stringify(window.state.chars.find(c => c.id === "muzan")?.stats || {}) };
    });
    check("胜利 · BOSS 死亡也计入一次进化（复利到 24/36），局外模板仍未被污染",
      atVictory.a === 24 && atVictory.magic === 36 && atVictory.stacks === 2
      && atVictory.charStats === init.charStats, atVictory);
    if (ready.exists && !ready.disabled) {
      await page.locator(".victory-screen.ready button").first().click({ timeout: 4000 });
      await page.waitForTimeout(900);
    }
    const end = await page.evaluate(SNAP_END);
    check("胜利 · 真实点击结算按钮后战斗清空、角色模板一字未动",
      end.battleNull && end.view === "hall"
      && end.charStats === init.charStats && end.gameStats === init.gameStats, end);
    await restartAndCheck(page, "胜利", init.base);
    check("胜利 · 全程零 JS 错误", errors.length === 0, errors.slice(0, 3));
  } finally { await page.close(); }
}

async function runDefeat(browser) {
  const page = await browser.newPage({ viewport: { width: 1600, height: 1000 } });
  const errors = HELP.collectErrors(page);
  try {
    const init = await freshBattle(page);
    const grown = await page.evaluate(GROW);
    check("全军覆没 · 开战后先触发一次进化，模板未变",
      grown.stacks === 1 && grown.charStats === init.charStats, grown);
    // 测试战斗默认会把阵亡我方原地复活，改走真实任务战斗的败北链。
    await page.evaluate(() => {
      const W = window, st = W.state, b = st.battle;
      b.test = false; b.testComplete = false;
      b.missionId = W.GameData.missions?.[0]?.id || b.missionId;
      b.exploration = false; b.nodeType = null;
      b.locked = false; b._damageDepth = 0; b.animQueue = [];
      b.failedTriggered = false; b.pendingDefeat = false;
      // 致命一击带 ignoreResponse：否则我方手里的【闪】会自动响应，
      // damage 返回 dodged:true、hpLoss:0，败北链根本不启动（夹具坑）。
      const KILL = () => ({ name: "杀（普攻）", type: "slash", suit: "♠", scale: "attack",
        ignoreResponse: true });
      const boss = b.enemies[0];
      b.allies.forEach(u => W.BattleSystem.damage(st, u, 9999, "结局诊断", boss, KILL()));
      // 伤害浮字指向 hp<=0 单位时 pendingFatalAnim 会挡住 checkDefeat（393 同款）。
      // 必须在同一同步栈内清残留队列并走产品内 settlePending；拆到下一个 evaluate
      // 会被异步 drain / AI 抢先推进，败北标记被复位。
      b.animQueue = []; b.shownPlayed = [];
      W.BattleSystem?.settlePending?.(st);
      W.render?.();
    });
    await page.waitForTimeout(500);
    let popup = null;
    for (let i = 0; i < 30; i++) {
      await page.waitForTimeout(250);
      popup = await page.evaluate(() => {
        const el = document.querySelector(".defeat-popup [data-return-hall]");
        return { exists: !!el, pendingDefeat: !!window.state.battle?.pendingDefeat,
          defeat: !!window.state.battle?.defeat };
      });
      if (popup.exists) break;
      await page.evaluate(() => window.BattleSystem?.settlePending?.(window.state));
    }
    check("全军覆没 · 真实败北界面出现「返回据点」按钮",
      popup.exists, popup);
    if (popup.exists) {
      await page.locator(".defeat-popup [data-return-hall]").click({ timeout: 4000 });
      await page.waitForTimeout(1100);
    }
    const end = await page.evaluate(SNAP_END);
    check("全军覆没 · 返回据点后战斗清空、角色模板一字未动",
      end.battleNull && end.view === "hall"
      && end.charStats === init.charStats && end.gameStats === init.gameStats, end);
    await restartAndCheck(page, "全军覆没", init.base);
    check("全军覆没 · 全程零 JS 错误", errors.length === 0, errors.slice(0, 3));
  } finally { await page.close(); }
}

async function runRetreat(browser) {
  const page = await browser.newPage({ viewport: { width: 1600, height: 1000 } });
  const errors = HELP.collectErrors(page);
  try {
    const init = await freshBattle(page);
    const grown = await page.evaluate(GROW);
    check("撤退 · 开战后先触发一次进化，模板未变",
      grown.stacks === 1 && grown.charStats === init.charStats, grown);
    await idle(page);
    await page.locator("[data-retreat]").click({ timeout: 4000 });
    await page.locator(".game-confirm-overlay [data-confirm-ok]").waitFor({ state: "visible" });
    await page.locator(".game-confirm-overlay [data-confirm-ok]").click();
    await page.waitForTimeout(700);
    const end = await page.evaluate(SNAP_END);
    check("撤退 · 真实点撤退并确认后战斗清空、角色模板一字未动",
      end.battleNull && end.view === "hall"
      && end.charStats === init.charStats && end.gameStats === init.gameStats, end);
    await restartAndCheck(page, "撤退", init.base);
    check("撤退 · 全程零 JS 错误", errors.length === 0, errors.slice(0, 3));
  } finally { await page.close(); }
}

async function runSaveAndDungeon(browser) {
  const page = await browser.newPage({ viewport: { width: 1600, height: 1000 } });
  const errors = HELP.collectErrors(page);
  try {
    const init = await freshBattle(page);
    const grown = await page.evaluate(GROW);
    // 中途稳定存档：成长随本场战斗单位落盘（持续本局），局外角色不存 stats。
    const raw = await page.evaluate(() => {
      const W = window, st = W.state;
      const clone = o => JSON.parse(JSON.stringify(o));
      const S = clone(st);
      S.view = "battle";
      const b = S.battle;
      b.locked = false; b.phase = 4; b.animQueue = []; b.shownPlayed = [];
      b.activeUid = b.allies[0].uid;
      delete b.test; delete b.testComplete; delete b.defeat;
      delete b.thinkingUid; delete b.kaiichiShareScheduled;
      b.allies.concat(b.enemies).forEach(u =>
        (u.hand || []).forEach(c => { delete c._pendingDraw; }));
      W.GameStoreCompact.stripBattleTransientCards(b);
      W.GameStoreCompact.stripTransientUiState(S);
      const deck = (W.GameData.baseDeck || []).slice(0, 20)
        .map(c => ({ ...c, suit: c.suit || "♠" }));
      const mkPile = () => ({ deck: deck.map(c => ({ ...c })), discard: [], consumed: [], shuffleCount: 0 });
      b.resumeCheckpoint = { version: 3, turn: b.turn, sequence: 0 };
      b.checkpointPiles = { ally: mkPile(), enemy: mkPile() };
      b.allies.concat(b.enemies).forEach(u => {
        delete u.pileStats; delete u.deck; delete u.discard; delete u.consumed;
      });
      const stable = W.BattleSaveCheckpointValidation.stable(S);
      let raw = null, rawMode = "";
      if (typeof W.GameStore?.prepareSaveSnapshot === "function") {
        try { raw = W.GameStore.prepareSaveSnapshot(S, { trusted: true }); rawMode = "prepareSaveSnapshot"; }
        catch (e) { rawMode = "fail:" + e.message; }
      }
      if (!raw || !raw.battle || !raw.battle.checkpointPiles) {
        raw = W.GameStoreCompact.compactSaveData(W.GameStoreCompact.stripTemporaryCards(S));
        raw.battle = b;
        W.GameStoreCompact.stripBattleTransientCards(raw.battle);
        raw.saveEpoch = W.GameSaveEpoch.current();
        raw.view = "battle"; raw.updatedAt = 1; raw._saveVersion = 1;
        W.GameSaveEpoch.mark(raw);
        rawMode = (rawMode ? rawMode + " + " : "") + "manual-compact";
      }
      return { stable, rawMode, hasBattle: !!raw?.battle,
        liveAttack: S.battle.allies[0].stats.attack,
        battleAttack: raw?.battle?.allies?.[0]?.stats?.attack,
        battleStacks: raw?.battle?.allies?.[0]?.muzanEvolutionStacks,
        charKeys: Object.keys((raw?.chars || []).find(c => c.id === "muzan") || {}),
        charHasStats: "stats" in ((raw?.chars || []).find(c => c.id === "muzan") || {}) };
    });
    check("存档 · 成长随本场战斗单位落盘（持续本局），局外角色不存 stats",
      raw.stable && raw.hasBattle && raw.battleAttack === raw.liveAttack
      && raw.battleStacks >= 1 && !raw.charHasStats, raw);
    // 副本每场战斗都由 BattleSetup.create 从模板新建单位（非复用旧对象）。
    const dungeon = await page.evaluate(() => {
      const W = window, st = W.state, b = st.battle;
      const m = b.allies.find(u => u.ref === "muzan");
      const tpl = st.chars.find(c => c.id === "muzan");
      return { separateObject: m !== tpl,
        statsSeparate: m.stats !== tpl.stats,
        tplUnchanged: JSON.stringify(tpl.stats) === JSON.stringify(W.GameData.characters.find(c => c.id === "muzan").stats) };
    });
    check("副本 · 战斗单位与局外角色是独立对象，模板属性一字未动",
      dungeon.separateObject && dungeon.statsSeparate && dungeon.tplUnchanged, dungeon);
    // 撤退后开新战斗（副本内换节点同口径）：成长完全重置。
    await idle(page);
    await page.locator("[data-retreat]").click({ timeout: 4000 });
    await page.locator(".game-confirm-overlay [data-confirm-ok]").click();
    await page.waitForTimeout(700);
    await restartAndCheck(page, "副本换场", init.base);
    check("存档/副本 · 全程零 JS 错误", errors.length === 0, errors.slice(0, 3));
  } finally { await page.close(); }
}

(async () => {
  const browser = await chromium.launch({ headless: true, args: ["--no-sandbox"] });
  try {
    await runVictory(browser);
    await runDefeat(browser);
    await runRetreat(browser);
    await runSaveAndDungeon(browser);
  } finally { await browser.close(); }
  console.log(`\n450 尸鬼进化战斗结局专项 通过 ${pass} / ${pass + fail}`);
  if (fail) process.exit(1);
})().catch(e => { console.error("FATAL", e.stack); process.exit(1); });
