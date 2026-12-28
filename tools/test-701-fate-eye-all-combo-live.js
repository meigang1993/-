// 701 实机：全量「全体 / 连击 / 单体」上下文 × 命运邪眼断续；改判是否改变技能效果。
// 用户口径：检查铁甲红怒、电磁反制装置、尸鬼术血刺、人鱼悲歌、受到连击、全体，
// 并扩到所有全体/连击技能与卡牌；检查命运改判是否改变技能效果（应改判牌决定 success）。
process.env.PLAYWRIGHT_BROWSERS_PATH = process.env.PLAYWRIGHT_BROWSERS_PATH || "/data/workspace/.pw-browsers";
const path = require("path");
const { chromium } = require(require.resolve("playwright", { paths: [__dirname, "/data/workspace/repo"] }));
const HELP = require(path.join(__dirname, "..", "tests", "helpers", "preview-game.js"));
let pass = 0, fail = 0;
const ck = (n, ok, d) => { if (ok) { pass++; console.log("OK " + n); } else { fail++; console.log("FAIL " + n + (d !== undefined ? " ← " + JSON.stringify(d).slice(0, 2400) : "")); } };
(async () => {
  const br = await chromium.launch({ headless: true, args: ["--no-sandbox"] });
  const p = await br.newPage({ viewport: { width: 1600, height: 1000 } });
  const errors = HELP.collectErrors(p);
  try {
    await HELP.startRegressionBattle(p);
    const O = await p.evaluate(async () => {
      const W = window, st = W.state, out = {};
      const enemies = (W.GameData.enemies.machine_factory || []).filter(e => e.type === "normal").slice(0, 3);
      await W.BattleSetup().create(st, "machine_factory", () => {}, { test: true, allyIds: ["emil", "lokar"], enemies });
      const b = st.battle, M = b.allies.find(u => u.ref === "emil"), L = b.allies.find(u => u.ref === "lokar"), F = b.enemies;
      const mk = (n, x = {}) => ({ name: n, suit: "♠", type: "tactic", uid: "q" + Math.random().toString(36).slice(2), ...x });
      const all = () => b.allies.concat(b.enemies);
      const black = c => ["♠", "♣"].includes(c.suit);
      const clear = () => {
        b.animQueue = []; b.played = []; st.battleLog = []; b.locked = false; b.fateEyePrompt = null;
        delete b._fateEyeForced; delete b._fateEyePass; b._fateEyePendingResumes = []; b._fateEyeReplacementUids = [];
        all().forEach(u => { u.hp = u.maxHp = 5000; u.hand = []; u.deck = []; u.discard = []; u.consumed = [];
          u.statuses = []; u.intent = 9; u.block = 0; u.skills = u.ref === "emil" ? [{ name: "命运邪眼" }] : [];
          delete u.skipPlayPhase; delete u.noResponse; delete u.annihilationMode; delete u.usedBarrett;
          if (u.pileStats) { u.pileStats.deck = []; u.pileStats.discard = []; u.pileStats.consumed = []; } });
      };
      const setDeck = (u, cards) => { if (u.pileStats) { u.pileStats.deck = cards; u.deck = cards; } else u.deck = cards; };
      const setup = () => { setDeck(M, [mk("我方牌库", { suit: "♥" })]);
        M.hand = [mk("改判红", { suit: "♥" }), mk("改判黑", { suit: "♣" }), mk("改判方", { suit: "♦" })];
        F.forEach((u, i) => setDeck(u, [mk("原判定" + i, { suit: "♠" })])); };
      const ev = () => b.animQueue.filter(e => e.type === "judgement");
      const drain = mode => { let g = 0; while (b.fateEyePrompt && g++ < 8) W.EmilFateEye.pick(st, mode === "改判" ? 0 : null); return g; };
      const judge = (u, skill, resume) => W.BattleStatusCardTriggers.drawJudge(st, u, skill, black, resume);

      // ── A 全量上下文矩阵：单体 / 全体 3 单位 / 连击 2 段 × 改判 / 不发动 ──
      out.matrix = {};
      for (const mode of ["改判", "不发动"]) {
        const r = {};
        // 单体
        clear(); setup();
        judge(F[0], "单体判定", () => judge(F[0], "单体判定"));
        const hangSingle = { prompt: !!b.fateEyePrompt, anims: ev().length, queue: (b._fateEyePendingResumes || []).length };
        drain(mode);
        r.single = { hang: hangSingle, suits: ev().map(e => e.suit), success: ev().map(e => e.success),
          prompt: !!b.fateEyePrompt, queue: (b._fateEyePendingResumes || []).length };
        // 全体：3 个单位各一条判定链
        clear(); setup();
        F.forEach((u, i) => { const resume = () => judge(u, "全体判定" + i, resume); judge(u, "全体判定" + i, resume); });
        const hangGroup = { prompt: !!b.fateEyePrompt, anims: ev().length, queue: (b._fateEyePendingResumes || []).length };
        const picksG = drain(mode);
        r.group = { hang: hangGroup, picks: picksG, suits: ev().map(e => e.suit),
          success: ev().map(e => e.success), prompt: !!b.fateEyePrompt,
          queue: (b._fateEyePendingResumes || []).length };
        // 连击：同一单位连续 2 段判定
        clear(); setup(); setDeck(F[0], [mk("连击黑1", { suit: "♠" }), mk("连击黑2", { suit: "♣" })]);
        const seg = () => judge(F[0], "连击判定", seg);
        judge(F[0], "连击判定", seg); judge(F[0], "连击判定", seg);
        const hangCombo = { prompt: !!b.fateEyePrompt, anims: ev().length, queue: (b._fateEyePendingResumes || []).length };
        const picksC = drain(mode);
        r.combo = { hang: hangCombo, picks: picksC, suits: ev().map(e => e.suit),
          success: ev().map(e => e.success), prompt: !!b.fateEyePrompt,
          queue: (b._fateEyePendingResumes || []).length };
        out.matrix[mode] = r;
      }

      // ── B 真实技能点：改判是否改变技能效果（successOf(改判牌) 决定效果） ──
      const effect = (build, call, mode) => {
        clear(); setup();
        const ctx = build();
        call(ctx);
        const hang = { prompt: !!b.fateEyePrompt, anims: ev().length, queue: (b._fateEyePendingResumes || []).length };
        drain(mode);
        return { hang, suits: ev().map(e => e.suit), success: ev().map(e => e.success),
          logs: (st.battleLog || []).map(String).filter(x => /判定|反制|反打|爆头|防止|继续|停止/.test(x)),
          prompt: !!b.fateEyePrompt, queue: (b._fateEyePendingResumes || []).length };
      };
      const slash = { name: "杀", type: "slash", suit: "♥" };
      out.effects = {};
      // ① 尸鬼术血刺（红判反打 / 黑判拆手牌）
      out.effects.muzan = {};
      for (const mode of ["改判", "不发动"]) out.effects.muzan[mode] = effect(
        () => { const t = F[0]; t.ref = "muzan"; t.skills = [{ name: "尸鬼术血刺" }];
          setDeck(t, [mk("黑判定", { suit: "♠" })]); return {}; },
        () => W.MuzanSkills.afterDamage(st, L, F[0], slash, 10, 0, {}), mode);
      // ② 电磁反制装置（黑判反制）
      out.effects.machine = {};
      for (const mode of ["改判", "不发动"]) out.effects.machine[mode] = effect(
        () => { const t = F[0]; t.ai = "mechanical_bull_king"; t.annihilationMode = true;
          t.hp = 1000; t.maxHp = 5000; setDeck(t, [mk("黑判定", { suit: "♠" })]);
          const deps = { alive: us => us.filter(u => u.hp > 0), stat: () => 5, black,
            hpPct: u => u.hp / Math.max(1, u.maxHp || 1), markStatus: () => {},
            drawJudge: (bt, actor, skill, so, resume) =>
              W.BattleStatusCardTriggers.drawJudge(st, actor, skill, so, resume) };
          return { machine: W.MachineFactorySkills(deps) }; },
        ctx => ctx.machine.afterDamage(st, L, F[0], 10, () => {}, slash), mode);
      // ③ 铁甲红怒（黑判防止伤害）
      const hooks = W.EnemyKillHooks({ black,
        hasSkill: (u, n) => (u.skills || []).some(s => s.name === n),
        drawJudge: (bt, actor, skill, so, resume) =>
          W.BattleStatusCardTriggers.drawJudge(st, actor, skill, so, resume) });
      out.effects.minotaur = {};
      for (const mode of ["改判", "不发动"]) out.effects.minotaur[mode] = effect(
        () => { F[0].ai = "minotaur"; setDeck(F[0], [mk("黑判定", { suit: "♠" })]); return {}; },
        () => hooks.beforeKillTargeted(st, L, F[0], slash), mode);
      // ④ 人鱼悲歌（多凯西姆 forEach，全体型判定链）
      out.effects.kasim = {};
      for (const mode of ["改判", "不发动"]) out.effects.kasim[mode] = effect(
        () => { const k = F[1]; k.ai = "four_general_kasim"; k.skills = [{ name: "人鱼悲歌" }];
          setDeck(k, [mk("黑判定", { suit: "♠" })]); return {}; },
        () => W.DemonCastleKasimSkills.afterDamage(st, L, F[0], slash, 10, 0, {}), mode);

      // ── C 全量清点：全体/连击技能卡牌 + 判定产生点上游（静态清单同源） ──
      const chars = W.GameData.characters || [];
      const enemyPool = [].concat(...Object.values(W.GameData.enemies || {}).map(a => a || []));
      const units = chars.concat(enemyPool, W.GameData.testEnemies || []);
      const skillNames = units.flatMap(c => (c.skills || []).map(s => s.name || ""));
      const cards = (W.GameData.marketCards || []).concat(W.GameData.eliteCards || [], W.GameData.baseDeck || []);
      const texts = units.flatMap(c => (c.skills || []).map(s => s.text || ""))
        .concat(cards.map(c => c.text || ""), cards.map(c => c.name || ""));
      const srcNames = ["尸鬼术血刺", "人鱼悲歌", "电磁反制装置", "铁甲红怒", "红缨连鬼斩",
        "影舞步", "巴特雷", "爆头一击", "回归魔眼", "梦", "鬼牌狂欢", "吞食", "歼灭模式"];
      out.census = {
        group: texts.filter(t => /所有敌方|全体|对所有|各获得|所有存活/.test(t)).length,
        combo: texts.filter(t => /连击|多段|逐段|额外结算|重复|连续/.test(t)).length,
        cards: cards.length,
        skills: skillNames.length,
        judgeSkills: srcNames.map(n => ({ n,
          inData: skillNames.includes(n) || texts.some(t => t.includes(n)) })),
        // 「电磁反制装置」是【歼灭模式】觉醒技内含判定的代码链名（695 A4 口径），
        // 不单独作为数据层技能名；用运行时模块自证其仍在判定产生点上。
        internalJudge: String(W.MachineFactorySkills || "").includes("电磁反制装置"),
      };
      return out;
    });
    const { matrix, effects, census } = O;
    // A 断续：挂起期 0 判定结算、排队链数正确、收口后无残留
    for (const mode of ["改判", "不发动"]) {
      const r = matrix[mode];
      ck(`S1 [${mode}] 单体/全体/连击挂起期零判定偷偷结算，排队链数正确`,
        [r.single, r.group, r.combo].every(x => x.hang.prompt && x.hang.anims === 0)
        && r.single.hang.queue === 0 && r.group.hang.queue === 2 && r.combo.hang.queue === 1,
        { single: r.single.hang, group: r.group.hang, combo: r.combo.hang });
      ck(`S2 [${mode}] 收口后无残留挂起、无残留队列、判定事件数与上下文一致`,
        [r.single, r.group, r.combo].every(x => !x.prompt && x.queue === 0)
        && r.single.suits.length === 1 && r.group.suits.length === 3 && r.combo.suits.length === 2,
        { single: r.single, group: r.group, combo: r.combo });
    }
    // 改判改变技能效果：successOf 按改判牌，不发动按原牌
    ck("S3 改判改变技能效果：单体 successOf 按改判牌（♥→false），不发动按原黑牌（♠→true）",
      matrix["改判"].single.suits[0] === "♥" && matrix["改判"].single.success[0] === false
      && matrix["不发动"].single.suits[0] === "♠" && matrix["不发动"].single.success[0] === true,
      { 改判: matrix["改判"].single, 不发动: matrix["不发动"].single });
    ck("S4 全体/连击逐张弹窗：改判模式后续链继续询问，不发动模式全程原牌结算",
      matrix["改判"].group.picks >= 2 && matrix["改判"].combo.picks >= 2
      && matrix["改判"].group.suits[0] === "♥" && matrix["改判"].combo.suits[0] === "♥"
      && matrix["不发动"].group.suits.every(s => ["♠", "♣"].includes(s))
      && matrix["不发动"].combo.suits.every(s => ["♠", "♣"].includes(s)),
      { group: matrix["改判"].group, combo: matrix["改判"].combo,
        noGroup: matrix["不发动"].group, noCombo: matrix["不发动"].combo });
    // B 真实技能点效果差
    const diffLog = (a, b) => a.logs.join("|") !== b.logs.join("|");
    ck("S5 尸鬼术血刺：改判/不发动判定牌不同，技能效果战报不同（无断续、无残留）",
      diffLog(effects.muzan["改判"], effects.muzan["不发动"])
      && effects.muzan["改判"].suits[0] === "♥" && effects.muzan["不发动"].suits[0] === "♠"
      && ["改判", "不发动"].every(m => effects.muzan[m].hang.anims === 0
        && !effects.muzan[m].prompt && effects.muzan[m].queue === 0), effects.muzan);
    ck("S6 电磁反制装置：改判/不发动判定牌不同，反制效果不同（无断续、无残留）",
      diffLog(effects.machine["改判"], effects.machine["不发动"])
      && effects.machine["改判"].suits[0] === "♥" && effects.machine["不发动"].suits[0] === "♠"
      && ["改判", "不发动"].every(m => effects.machine[m].hang.anims === 0
        && !effects.machine[m].prompt && effects.machine[m].queue === 0), effects.machine);
    ck("S7 铁甲红怒：改判/不发动判定牌不同，防止伤害效果不同（无断续、无残留）",
      diffLog(effects.minotaur["改判"], effects.minotaur["不发动"])
      && effects.minotaur["改判"].suits[0] === "♥" && effects.minotaur["不发动"].suits[0] === "♠"
      && ["改判", "不发动"].every(m => effects.minotaur[m].hang.anims === 0
        && !effects.minotaur[m].prompt && effects.minotaur[m].queue === 0), effects.minotaur);
    ck("S8 人鱼悲歌：改判/不发动判定牌不同，技能效果不同（无断续、无残留）",
      diffLog(effects.kasim["改判"], effects.kasim["不发动"])
      && ["改判", "不发动"].every(m => effects.kasim[m].hang.anims === 0
        && !effects.kasim[m].prompt && effects.kasim[m].queue === 0), effects.kasim);
    // C 全量清点
    ck("S9 全量清点：全体/连击技能卡牌清单非空，13 个判定产生点上游技能在数据层均可溯",
      census.group > 20 && census.combo > 15 && census.cards > 300 && census.skills > 200
      && census.internalJudge
      && census.judgeSkills.filter(x => x.n !== "电磁反制装置").every(x => x.inData), census);
    const bad = HELP.relevantErrors(errors).filter(e => !/favicon|404|ERR_FILE_NOT_FOUND/.test(e));
    ck("S10 全程零 JS 错误", bad.length === 0, bad);
  } catch (e) { console.log("FATAL " + String(e.stack || e).slice(0, 3000)); fail++; }
  finally { await br.close(); }
  console.log("\n701 全量全体/连击上下文 × 命运邪眼断续 / 改判技能效果实机  " + pass + " 通过 / " + fail + " 失败");
  if (fail) process.exit(1);
})();
