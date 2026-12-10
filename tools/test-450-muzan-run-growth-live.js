// 450 口径确认「持续本局游戏 = 整个副本 run」+ 血墙/血刺残留专项实机。
// A. 真实 BattleSetup.create 连开三场副本节点战斗：成长层数写进 state.explore
//    并在开战时重放，run 结束（explore=null）后回到基础值；局外模板零污染。
// B. 血墙三个挂起键在存档压缩 / 稳定检查点 / 回合流转 / 报错恢复四处不残留。
// C. 血刺连续判定：判定牌不留在手牌或牌堆顶、judgement 动画事件随存档清空、
//    红判反打不二次触发、无挂起或递归残留键。
process.env.PLAYWRIGHT_BROWSERS_PATH = process.env.PLAYWRIGHT_BROWSERS_PATH
  || "/data/workspace/.pw-browsers";
const path = require("path");
const { chromium } = require("playwright");
const HELP = require(path.join(__dirname, "..", "tests", "helpers", "preview-game.js"));
const MAIN_KEY = "succubus-kill-save-v1";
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
    await HELP.startRegressionBattle(page);
    await page.waitForFunction(() => {
      const W = window, b = W.state?.battle;
      return !W.BattleEffects?.animating && !W.BattleEffects?.draining
        && !(b?.animQueue?.length);
    }, { timeout: 20000 });

    // ── A. 副本 run 内跨节点战斗持续成长 ──
    const A = await page.evaluate(async () => {
      const W = window, st = W.state;
      const tplBefore = JSON.stringify(W.GameData.characters.find(c => c.id === "muzan")?.stats || {});
      const m = st.chars.find(c => c.id === "muzan");
      m.locked = false; m.hp = 500;
      // 用 20/30 高基准便于观察复利；不改 GameData 模板。
      m.stats = { ...m.stats, attack: 20, magic: 30, maxHp: 500 };
      st.party = ["muzan"];
      st.explore = {
        focusId: "run-450", missionId: "test-450", difficultyId: "normal",
        party: ["muzan"], activeParty: ["muzan"],
        earned: { gold: 0, essence: 0, relics: [], cards: [] },
        pending: null, lastReward: null, complete: false,
      };
      W.GameAssets.preloadBattle = async () => {};
      const enemies = () => [0, 1, 2].map(i => ({
        id: "test_enemy_" + i, name: "测试敌人" + i, type: "normal", ai: "succubus",
        hp: 300, attack: 10, magic: 10, speed: 10,
      }));
      const setup = W.BattleSetup();
      const newBattle = async exploration => {
        // battleStart 的重放日志写在 create 里，必须在 create 之前清日志。
        st.battleLog = [];
        await setup.create(st, "test-450", () => {}, { exploration, enemies: enemies() });
        const b = st.battle;
        b.locked = false; b.animQueue = []; b._damageDepth = 0;
        b.pendingVictory = false; b.pendingDefeat = false; b.victoryScreen = false;
        b.defeat = false; b.failedTriggered = false;
        return b;
      };
      const KILL = () => ({ name: "杀（普攻）", type: "slash", suit: "♠",
        scale: "attack", ignoreResponse: true });
      const unit = () => st.battle.allies.find(u => u.ref === "muzan");
      const snap = () => {
        const u = unit();
        return { a: u?.stats?.attack, magic: u?.stats?.magic,
          stacks: u?.muzanEvolutionStacks || 0,
          hasBase: !!u?._muzanGrowthBase,
          explore: st.explore?.muzanEvolutionStacks ?? null,
          exploration: !!st.battle?.exploration,
          log: (st.battleLog || []).filter(t => /尸鬼进化/.test(String(t))).join(" | ") };
      };
      const kill = n => {
        const b = st.battle, u = unit();
        for (let i = 0; i < n; i++)
          W.BattleSystem.damage(st, b.enemies[i], 9999, "run 诊断", u, KILL());
        W.MuzanSkills.afterAnyDeath(st);
      };
      const res = { tplBefore };
      // 第一场：开局无成长（20/30）
      await newBattle(true);
      res.first = snap();
      // 第一场死 2 个 → 20/30 * 1.1^2 = 24/36
      kill(2);
      res.afterB1 = snap();
      // 第二场（下一节点）：battleStart 重放 stacks=2 → 24/36，再死 1 个 → 27/40
      await newBattle(true);
      res.replayB2 = snap();
      kill(1);
      res.afterB2 = snap();
      // 第三场：重放 stacks=3 → 27/40
      await newBattle(true);
      res.replayB3 = snap();
      // run 结束（通关/失败/撤退都会 state.explore=null）→ 普通战斗回基础值
      st.explore = null;
      await newBattle(false);
      res.afterRun = snap();
      res.tplAfter = JSON.stringify(W.GameData.characters.find(c => c.id === "muzan")?.stats || {});
      res.charStats = JSON.stringify(m.stats);

      // 存档：explore.muzanEvolutionStacks 随 state 落盘、读档不丢
      const mission = W.GameData.missions.find(m => m?.id && !m.devLocked);
      st.explore = {
        focusId: "run-450-save", missionId: mission.id, difficultyId: "normal",
        party: ["muzan"], activeParty: ["muzan"],
        layers: [[{ id: "n1-0", type: "start", done: true, next: [] }]],
        current: "n1-0",
        earned: { gold: 0, essence: 0, relics: [], cards: [] },
        pending: null, lastReward: null, complete: false,
        muzanEvolutionStacks: 3,
      };
      const S = JSON.parse(JSON.stringify(st));
      S.view = "dungeon"; S.battle = null;
      W.GameStoreCompact.stripTransientUiState(S);
      const raw = W.GameStoreCompact.compactSaveData(W.GameStoreCompact.stripTemporaryCards(S));
      raw.saveEpoch = W.GameSaveEpoch.current();
      raw.updatedAt = 1; raw._saveVersion = 1;
      W.GameSaveEpoch.mark(raw);
      res.raw = { explore: raw.explore?.muzanEvolutionStacks,
        charsHasStats: "stats" in ((raw.chars || []).find(c => c.id === "muzan") || {}) };
      localStorage.setItem("succubus-kill-save-v1", JSON.stringify(raw));
      const loaded = await W.GameStore.load();
      res.loaded = { explore: loaded?.explore?.muzanEvolutionStacks,
        view: loaded?.view, battleNull: !loaded?.battle };
      return res;
    });

    check("A1 第一场副本战斗开局无成长（20/30），battleStart 不凭空加成",
      A.first.a === 20 && A.first.magic === 30 && A.first.stacks === 0
      && A.first.exploration === true, A.first);
    check("A2 第一场死 2 人：20/30 → 24/36，层数同步进 state.explore",
      A.afterB1.a === 24 && A.afterB1.magic === 36
      && A.afterB1.stacks === 2 && A.afterB1.explore === 2, A.afterB1);
    check("A3 第二场节点战斗开战重放：新单位 24/36、stacks=2、exploration=true",
      A.replayB2.a === 24 && A.replayB2.magic === 36
      && A.replayB2.stacks === 2 && A.replayB2.exploration
      && A.replayB2.log.includes("重放"), A.replayB2);
    check("A4 第二场再死 1 人：复利到 27/40、explore 层数 3",
      A.afterB2.a === 27 && A.afterB2.magic === 40
      && A.afterB2.stacks === 3 && A.afterB2.explore === 3, A.afterB2);
    check("A5 第三场重放 stacks=3：20/30 * 1.1^3 = 27/40，与第二场终值一致",
      A.replayB3.a === 27 && A.replayB3.magic === 40
      && A.replayB3.stacks === 3, A.replayB3);
    check("A6 离开副本（explore=null）后新战斗回到 20/30，成长标记全清",
      A.afterRun.a === 20 && A.afterRun.magic === 30
      && A.afterRun.stacks === 0 && !A.afterRun.hasBase
      && A.afterRun.explore === null, A.afterRun);
    check("A7 局外模板 GameData.characters 一字未动、局外 chars 不写回成长",
      A.tplBefore === A.tplAfter && A.charStats.includes('"attack":20'),
      { tplBefore: A.tplBefore, tplAfter: A.tplAfter, charStats: A.charStats });
    check("A8 存档保留 explore.muzanEvolutionStacks=3，读档后不丢、局外 chars 不存 stats",
      A.raw.explore === 3 && !A.raw.charsHasStats
      && A.loaded.explore === 3 && A.loaded.battleNull,
      { raw: A.raw, loaded: A.loaded });

    // ── B/C：血墙挂起键 + 血刺连续判定（同一 async 上下文共享 create 夹具）──
    const BC = await page.evaluate(async () => {
      const W = window, st = W.state;
      const keys = ["awaitingBloodWallUid", "bloodWallPromptedUid", "bloodWallActivatedUid"];
      const setKeys = (obj, v) => keys.forEach(k => { obj[k] = v; });
      const none = obj => keys.every(k => obj[k] == null);
      const deckCards = () => (W.GameData.baseDeck || []).slice(0, 20)
        .map(c => ({ ...c, suit: c.suit || "♠" }));
      const mkPile = () => ({ deck: deckCards(), discard: [], consumed: [], shuffleCount: 0 });
      // 构造合法稳定检查点副本（401 同款），用于精确判定 stable 只被血墙键打红。
      const checkpointCopy = () => {
        const b = st.battle;
        b.locked = false; b.phase = 4; b.animQueue = []; b.shownPlayed = [];
        b.pendingVictory = false; b.pendingDefeat = false; b.victoryScreen = false;
        b.defeat = false; b.thinkingUid = null; b.kaiichiShareScheduled = false;
        // stable() 要求 activeUid 指向存活我方、roundOrder 与 units 一致。
        b.activeUid = b.allies[0]?.uid || null;
        b.roundOrder = [...b.allies, ...b.enemies].map(u => u.uid);
        b.roundIndex = 0;
        b.allies[0].hp = Math.max(1, b.allies[0].hp || 1);
        const S = JSON.parse(JSON.stringify(st));
        S.view = "battle";
        const sb = S.battle;
        sb.resumeCheckpoint = { version: 3, turn: sb.turn, sequence: 0 };
        sb.checkpointPiles = { ally: mkPile(), enemy: mkPile() };
        sb.allies.concat(sb.enemies).forEach(u => {
          delete u.pileStats; delete u.deck; delete u.discard; delete u.consumed;
          (u.hand || []).forEach(c => { delete c._pendingDraw; });
        });
        return S;
      };
      const B = {};
      const clean = checkpointCopy();
      B.stableClean = W.BattleSaveCheckpointValidation.stable(clean);
      setKeys(clean.battle, "a0");
      B.stableWhilePrompt = W.BattleSaveCheckpointValidation.stable(clean);
      W.GameStoreCompact.stripBattleTransientCards(clean.battle);
      B.afterStrip = none(clean.battle);
      const raw = W.GameStoreCompact.compactSaveData(
        W.GameStoreCompact.stripTemporaryCards(clean));
      B.afterCompact = none(raw.battle || {});
      B.rawHasKeys = keys.filter(k => Object.hasOwn(raw.battle || {}, k));
      // 回合流转 / 准备阶段 reset 清三键
      const b = st.battle;
      setKeys(b, "a0"); W.BattleTurnState.cleanupPrompts(b);
      B.afterCleanup = none(b);
      setKeys(b, "a0"); W.MuzanPrepareHooks.reset(b);
      B.afterReset = none(b);
      const clean2 = checkpointCopy();
      B.stableAfter = W.BattleSaveCheckpointValidation.stable(clean2);
      // shouldPrompt 不再被 bloodWallPromptedUid 吞掉
      const u = b.allies.find(x => x.ref === "muzan");
      b.phase = 1; b.activeUid = u?.uid;
      if (u) Object.assign(u, { side: "ally", hp: 300, maxHp: 300,
        hand: [{ name: "杀（普攻）", type: "slash", suit: "♠", scale: "attack" }],
        skills: [{ name: "尸鬼术血刺" }, { name: "尸鬼术血墙" }, { name: "尸鬼进化" }],
        stats: { attack: 20, magic: 30, speed: 10, handLimit: 99 } });
      B.canPrompt = W.MuzanSkills.shouldPromptBloodWall(u, b);
      // 真实落盘 + 读档：挂起中存档压缩后三键不应复活
      const save = checkpointCopy();
      setKeys(save.battle, "a0");
      W.GameStoreCompact.stripBattleTransientCards(save.battle);
      const raw2 = W.GameStoreCompact.compactSaveData(
        W.GameStoreCompact.stripTemporaryCards(save));
      raw2.saveEpoch = W.GameSaveEpoch.current();
      raw2.updatedAt = 1; raw2._saveVersion = 1;
      W.GameSaveEpoch.mark(raw2);
      localStorage.setItem("succubus-kill-save-v1", JSON.stringify(raw2));
      const loaded = await W.GameStore.load();
      B.loaded = { awaiting: loaded?.battle?.awaitingBloodWallUid ?? null,
        prompted: loaded?.battle?.bloodWallPromptedUid ?? null,
        activated: loaded?.battle?.bloodWallActivatedUid ?? null,
        hasBattle: !!loaded?.battle, error: null };

      // ── C. 血刺：重新开一场干净副本战斗，连续判定 ──
      st.explore = null;
      W.GameAssets.preloadBattle = async () => {};
      const setup = W.BattleSetup();
      await setup.create(st, "test-450", () => {}, {
        exploration: false,
        enemies: [{ id: "test_enemy_c", name: "测试敌人C", type: "normal",
          ai: "succubus", hp: 300, attack: 10, magic: 10, speed: 10 }],
      });
      const cb = st.battle;
      cb.locked = false; cb.animQueue = []; cb._damageDepth = 0; cb.phase = 4;
      cb.pendingVictory = false; cb.pendingDefeat = false;
      st.battleLog = [];
      const m = cb.allies.find(x => x.ref === "muzan");
      const e = cb.enemies[0];
      const KILL = () => ({ name: "杀（普攻）", type: "slash", suit: "♠",
        scale: "attack", ignoreResponse: true });
      m.deck = deckCards().map(c => ({ ...c, name: "判定", suit: "♥" }));
      m.discard = []; m.hand = [];
      const deck0 = m.deck.length, discard0 = m.discard.length, hand0 = m.hand.length;
      for (let i = 0; i < 3; i++)
        W.BattleSystem.damage(st, m, 10, "刺诊断", e, KILL());
      const events = (cb.animQueue || []).filter(x => x?.type === "judgement");
      const S = JSON.parse(JSON.stringify(st));
      W.GameStoreCompact.stripBattleTransientCards(S.battle);
      const C = {
        deck0, deck1: (m.deck || []).length,
        discard0, discard1: (m.discard || []).length,
        hand0, hand1: (m.hand || []).length,
        judgeEvents: events.length,
        judgeSkills: [...new Set(events.map(x => x.skill))],
        animAfterStrip: (S.battle.animQueue || []).length,
        thornLogs: (st.battleLog || []).filter(t => /发动尸鬼术血刺/.test(String(t))).length,
        handHasJudge: (m.hand || []).some(c => c?.name === "判定"),
        runtimeKeys: Object.keys(m).filter(k => /muzan.*(Judg|Pending|Lock)/i.test(k)),
      };
      return { B, C };
    });

    const B = BC.B;
    check("B1 血墙挂起中 stable()=false（合法检查点仅被三键打红）",
      B.stableClean === true && B.stableWhilePrompt === false, B);
    check("B2 落盘 stripBattleTransientCards / compactSaveData 三键全清",
      B.afterStrip && B.afterCompact && B.rawHasKeys.length === 0, B);
    check("B3 回合流转 cleanupPrompts 与准备阶段 reset 三键全清",
      B.afterCleanup && B.afterReset, B);
    check("B4 清干净后 stable 恢复、shouldPrompt 不再被残留吞掉",
      B.stableAfter === true && B.canPrompt === true, B);
    check("B5 真实 GameStore.load() 读回挂起中存档，血墙三键全无",
      B.loaded.error === null && B.loaded.awaiting === null
      && B.loaded.prompted === null && B.loaded.activated === null, B.loaded);

    const C = BC.C;
    check("C1 连续 3 次判定：牌堆减 3、弃牌堆加 3、判定牌不留在手牌",
      C.deck0 - C.deck1 === 3 && C.discard1 - C.discard0 === 3
      && C.hand0 === C.hand1 && !C.handHasJudge, C);
    check("C2 每次只产生 1 条 judgement 动画事件且归属【尸鬼术血刺】",
      C.judgeEvents === 3 && C.judgeSkills.length === 1
      && C.judgeSkills[0] === "尸鬼术血刺", C);
    check("C3 judgement 动画事件随存档 stripBattleTransientCards 清空",
      C.animAfterStrip === 0, C);
    check("C4 红判反打不二次触发：3 次受击恰好 3 条「发动尸鬼术血刺」战报",
      C.thornLogs === 3, C);
    check("C5 血刺无 battle / unit 级挂起或递归残留键",
      C.runtimeKeys.length === 0, C);

    check("Z 全程零 JS 错误", errors.length === 0, errors.slice(0, 3));
  } finally { await browser.close(); }
  console.log(`\n450 副本 run 持续 + 血墙/血刺残留专项 通过 ${pass} / ${pass + fail}`);
  if (fail) process.exit(1);
})().catch(e => { console.error("FATAL", e.stack); process.exit(1); });
