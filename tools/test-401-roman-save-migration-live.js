// 401 存档迁移专项：旧罗曼摸牌加成值（3/2，433 版）的「对局中途战斗存档」
// → 439 真实读档链（GameStore.load → inspectCopy → migrate → checkpoint.restore）。
// 验证：不崩 / 检查点通过 / 局外角色按新模板 1/1 / 战斗内沿用开战快照 /
// 下一场新战斗取新值 / 老档缺罗曼时补进新值 / 零 JS 错误。
process.env.PLAYWRIGHT_BROWSERS_PATH = process.env.PLAYWRIGHT_BROWSERS_PATH
  || "/data/workspace/.pw-browsers";
const { chromium } = require("playwright");
const { startRegressionBattle } = require("../tests/helpers/preview-game.js");

const MAIN_KEY = "succubus-kill-save-v1";
let pass = 0, fail = 0;
const check = (name, ok, extra) => {
  if (ok) { pass += 1; console.log(`✅ ${name}`); }
  else { fail += 1; console.log(`❌ ${name}${extra !== undefined ? "  ← " + JSON.stringify(extra) : ""}`); }
};

(async () => {
  const browser = await chromium.launch({ headless: true, args: ["--no-sandbox"] });
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  const errors = [];
  page.on("pageerror", e => errors.push(String(e)));
  try {
    await startRegressionBattle(page);

    const built = await page.evaluate(key => {
      const W = window;
      const clone = o => JSON.parse(JSON.stringify(o));
      const S = clone(W.state);
      const romanTpl = W.GameData.characters.find(c => c.id === "roman");
      // ── 构造 433 版「对局中途战斗存档」：罗曼在队、加成值仍是 3/2 ──
      S.view = "battle";
      const b = S.battle;
      delete b.test; delete b.testComplete; delete b.defeat;
      delete b.thinkingUid; delete b.kaiichiShareScheduled;
      b.locked = false; b.phase = 4;
      b.activeUid = b.allies[0].uid;
      b.animQueue = []; b.shownPlayed = [];
      b.played = Array.isArray(b.played) ? b.played : [];
      b.allies.concat(b.enemies).forEach(u =>
        (u.hand || []).forEach(c => { delete c._pendingDraw; }));
      const romanUnit = b.allies[0];
      romanUnit.id = "roman"; romanUnit.charId = "roman"; romanUnit.name = "罗曼";
      romanUnit.stats = { ...romanTpl.stats, drawPerTurn: 3, initialDraw: 2 };
      // 清瞬态挂起键（与真实落盘 stripBattleTransientCards 同口径）
      W.GameStoreCompact.stripBattleTransientCards(b);
      W.GameStoreCompact.stripTransientUiState(S);
      // ── 合法稳定检查点：marker + 牌堆快照 + detach 单位牌堆 ──
      const deck = (W.GameData.baseDeck || []).slice(0, 20)
        .map(c => ({ ...c, suit: c.suit || "♠" }));
      const mkPile = () => ({ deck: deck.map(c => ({ ...c })), discard: [], consumed: [], shuffleCount: 0 });
      b.resumeCheckpoint = { version: 3, turn: b.turn, sequence: 0 };
      b.checkpointPiles = { ally: mkPile(), enemy: mkPile() };
      b.allies.concat(b.enemies).forEach(u => {
        delete u.pileStats; delete u.deck; delete u.discard; delete u.consumed;
      });
      const stable = W.BattleSaveCheckpointValidation.stable(S);
      // 真实落盘路径：优先用 GameStore.prepareSaveSnapshot，否则手工 compact
      let raw, rawMode;
      if (typeof W.GameStore.prepareSaveSnapshot === "function") {
        try {
          raw = W.GameStore.prepareSaveSnapshot(S, { trusted: true });
          rawMode = "prepareSaveSnapshot";
        } catch (e) { rawMode = "prepareSaveSnapshot-fail:" + e.message; }
      }
      if (!raw || !raw.battle || !raw.battle.checkpointPiles) {
        raw = W.GameStoreCompact.compactSaveData(W.GameStoreCompact.stripTemporaryCards(S));
        raw.battle = b; // 检查点 battle 整块保留（真实 finalizeSaveSnapshot 同口径）
        W.GameStoreCompact.stripBattleTransientCards(raw.battle);
        raw.saveEpoch = W.GameSaveEpoch.current();
        raw.view = "battle";
        raw.updatedAt = 1; raw._saveVersion = 1;
        rawMode = (rawMode ? rawMode + " + " : "") + "manual-compact";
      }
      W.GameSaveEpoch.mark(raw);
      const okRaw = W.GameStoreSaveLimits.validateRaw(raw);
      const romanCharRaw = (raw.chars || []).find(c => c.id === "roman");
      localStorage.setItem(key, JSON.stringify(raw));
      return {
        stable, okRaw, rawMode,
        hasBattle: !!raw.battle, hasCheckpoint: !!raw.battle?.checkpointPiles,
        epoch: raw.saveEpoch,
        rawRomanChar: romanCharRaw ? Object.keys(romanCharRaw) : null,
        rawRomanStats: romanCharRaw?.stats || null,
        rawBattleRoman: {
          draw: raw.battle?.allies?.[0]?.stats?.drawPerTurn,
          init: raw.battle?.allies?.[0]?.stats?.initialDraw,
          name: raw.battle?.allies?.[0]?.name,
        },
        rawBytes: JSON.stringify(raw).length,
      };
    }, MAIN_KEY);
    console.log("OLD_SAVE_BUILD =", JSON.stringify(built));
    check("401 旧档构造：稳定检查点成立、校验通过、罗曼战斗单位为旧值 3/2",
      built.stable && built.okRaw && built.hasBattle && built.hasCheckpoint
      && built.rawBattleRoman.draw === 3 && built.rawBattleRoman.init === 2,
      built);
    check("401 旧档带当前存档纪元（不会被启动清理判成 legacy）",
      built.epoch === 2, built.epoch);

    // ── 真实读档链 ──
    const r = await page.evaluate(() => {
      const W = window;
      return W.GameStore.load().then(loaded => {
        W.state = loaded;
        try { W.render?.(); } catch (e) { return { renderError: String(e) }; }
        const romanChar = (loaded.chars || []).find(c => c.id === "roman");
        const u = loaded.battle?.allies?.[0];
        const helpers = W.BattleRuntimeHelpers?.();
        const romanTpl = W.GameData.characters.find(c => c.id === "roman");
        const nextBattleStats = W.CharacterProgression.statsAt(romanTpl, romanChar?.level || 0);
        return {
          epoch: loaded.saveEpoch,
          view: loaded.view,
          hasBattle: !!loaded.battle,
          phase: loaded.battle?.phase,
          locked: loaded.battle?.locked,
          checkpointCleared: !Object.hasOwn(loaded.battle || {}, "checkpointPiles"),
          stableAfterLoad: W.BattleSaveCheckpointValidation.stable(loaded),
          charRoman: romanChar ? {
            draw: romanChar.stats?.drawPerTurn, init: romanChar.stats?.initialDraw,
            locked: romanChar.locked, level: romanChar.level,
          } : null,
          unitRoman: u ? { draw: u.stats?.drawPerTurn, init: u.stats?.initialDraw,
            name: u.name, hand: u.hand?.length } : null,
          helpersChar: helpers && romanChar ? {
            turn: helpers.turnDrawCount(romanChar), init: helpers.initialDrawCount(romanChar),
          } : null,
          helpersUnit: helpers && u ? {
            turn: helpers.turnDrawCount(u), init: helpers.initialDrawCount(u),
          } : null,
          nextBattleDraw: nextBattleStats.drawPerTurn,
          nextBattleInit: nextBattleStats.initialDraw,
          battleScreen: !!document.querySelector(".battle-screen"),
          errorCount: 0,
        };
      }).catch(e => ({ loadError: String(e), stack: String(e.stack || "").slice(0, 400) }));
    });
    console.log("AFTER_LOAD =", JSON.stringify(r));
    check("401 真实读档链 GameStore.load() 不抛错、返回带纪元的战斗态",
      !r.loadError && !r.renderError && r.epoch === 2 && r.hasBattle,
      { loadError: r.loadError, renderError: r.renderError, epoch: r.epoch });
    check("401 检查点恢复成功：phase=4 / locked=false / checkpointPiles 已清 / stable=true",
      r.phase === 4 && r.locked === false && r.checkpointCleared && r.stableAfterLoad === true,
      r);
    check("401 局外 chars 罗曼按新模板重算为加成值 1/1（核心：不需要迁移旧值）",
      r.charRoman?.draw === 1 && r.charRoman?.init === 1,
      r.charRoman);
    check("401 下一场新战斗取新值：statsAt 与局外公式均为实摸 3 / 起手 5",
      r.nextBattleDraw === 1 && r.nextBattleInit === 1
      && r.helpersChar?.turn === 3 && r.helpersChar?.init === 5,
      { nextBattleDraw: r.nextBattleDraw, helpersChar: r.helpersChar });
    check("401 进行中的旧战斗沿用开战时快照 3/2（设计口径，不中途改数值）",
      r.unitRoman?.draw === 3 && r.unitRoman?.init === 2
      && r.helpersUnit?.turn === 5 && r.helpersUnit?.init === 6,
      { unitRoman: r.unitRoman, helpersUnit: r.helpersUnit });
    check("401 读档后战斗界面可渲染、不卡死", r.battleScreen === true, r.battleScreen);

    // ── 场景 B：更老档（chars 里根本没有罗曼）→ migrate 补进新角色且用新值 ──
    const older = await page.evaluate(key => {
      const W = window;
      const raw = JSON.parse(localStorage.getItem(key));
      raw.chars = (raw.chars || []).filter(c => c.id !== "roman");
      if (raw.battle?.allies?.[0]) {
        raw.battle.allies[0].id = "lokar";
        raw.battle.allies[0].charId = "lokar";
        raw.battle.allies[0].name = "罗卡尔";
        delete raw.battle.allies[0].stats; // 更老档连 stats 都没有
      }
      localStorage.setItem(key, JSON.stringify(raw));
      return W.GameStore.load().then(loaded => {
        const c = (loaded.chars || []).find(x => x.id === "roman");
        return {
          hasRoman: !!c, draw: c?.stats?.drawPerTurn, init: c?.stats?.initialDraw,
          locked: c?.locked, totalChars: (loaded.chars || []).length,
          stable: W.BattleSaveCheckpointValidation.stable(loaded),
          hasBattle: !!loaded.battle,
        };
      }).catch(e => ({ loadError: String(e) }));
    }, MAIN_KEY);
    console.log("OLDER_SAVE =", JSON.stringify(older));
    check("401 400 之前老档：migrate 自动补进罗曼且用新模板 1/1、战斗仍可恢复",
      !older.loadError && older.hasRoman && older.draw === 1 && older.init === 1
      && older.hasBattle === true, older);

    check("401 全程零 JS 错误", errors.length === 0, errors.slice(0, 3));
  } finally { await browser.close(); }
  console.log(`\n401 · 罗曼存档迁移专项  通过 ${pass} / ${pass + fail}`);
  if (fail) process.exit(1);
})().catch(e => { console.error("FATAL", e.stack); process.exit(1); });
