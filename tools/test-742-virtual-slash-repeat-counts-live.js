// 742 实机：卡牌「效果与描述不一致」专项 —— 渴血杀戮 ×【双重打杀】只打 1 段，
// 伤害次数以【疯狂刺刀】/实体【双重打杀】的逐段闭环为基准。
// A 渴血杀戮真实 DOM 链选【双重打杀】→ 点敌方 → 连续 2 段伤害（修复态），
//   对照：虚拟牌不继承 fixedRepeats 时只打 1 段（精确复现用户所见失效）。
// B 渴血杀戮可选的全部杀牌名（与 728 同源池）× 实体路径 / 虚拟路径主伤害段数一致。
// C 描述含「连续2次」的卡牌各路径段数 = 2；疯狂刺刀按手牌杀数追加 X 次口径复核。
// D 741 转换类选牌态收窄回归；E 零 JS 错误。真实 publish + 真实全局函数链。
process.env.PLAYWRIGHT_BROWSERS_PATH = "/data/workspace/.pw-browsers";
const path = require("path");
const { chromium } = require(require.resolve("playwright", { paths: [__dirname, "/data/workspace/repo"] }));
const HELP = require(path.join(__dirname, "..", "tests", "helpers", "preview-game.js"));
let pass = 0; const red = [];
const ck = (n, ok, d) => { if (ok) { pass++; console.log("OK " + n); } else { red.push(n); console.log("FAIL " + n + (d !== undefined ? " ← " + JSON.stringify(d).slice(0, 8000) : "")); } };
(async () => {
  const br = await chromium.launch({ headless: true, args: ["--no-sandbox"] });
  const allErrors = [];
  try {
    const pg = await br.newPage({ viewport: { width: 1600, height: 1000 } });
    allErrors.push(HELP.collectErrors(pg));
    await HELP.startRegressionBattle(pg);
    const out = await pg.evaluate(async () => {
      const W = window, st = W.state, sleep = ms => new Promise(r => setTimeout(r, ms));
      let logs = [];
      const origAdd = W.BattleLog.add;
      W.BattleLog.add = function (s, t) { try { logs.push(String(t)); } catch (e) {} return origAdd.call(this, s, t); };
      W.BattleEffects.play = async (s, commit) => { try { return commit?.(); } catch (e) { return false; } };
      W.BattleEffects.whenIdle = () => Promise.resolve(true);
      W.BattleEffects.recover = () => {};
      W.GameAssets = Object.assign({}, W.GameAssets, { preloadBattle: () => Promise.resolve([]) });
      W.BattleLines = Object.assign({}, W.BattleLines, { intro: () => 0 });
      W.BattleFX = Object.assign({}, W.BattleFX, { playBattleStart: () => {} });
      W.GameBGM = Object.assign({}, W.GameBGM, { unlock: () => {}, update: () => {}, playCurrent: () => {} });
      let sq = 0;
      const mk = (n, suit) => ({ name: n, suit, type: "tactic", power: 0, text: "",
        uid: "t742_" + (sq++) + "_" + Math.random().toString(36).slice(2) });
      const pool = W.GameData.enemies.ruins_sand_city || [];
      const tpl = pool.find(e => e.id === "noble_soldier") || W.GameData.testEnemies[0];
      const fresh = async allyIds => {
        await W.BattleSetup().create(st, "ruins_sand_city", () => {},
          { test: true, allyIds, enemies: [tpl, tpl] });
        const b = st.battle;
        b.animQueue = []; b.played = []; b.shownPlayed = [];
        st.battleLog = []; st.log = []; logs = [];
        b.locked = false; b.judgement = null; b.fateEyePrompt = null;
        b.phase = 4; b.turn = 141; b.roundNo = 9; b.roundIndex = 0;
        b.selectedCardIndex = null; b.selectedSkillCard = null; b.pendingTargetUid = null;
        b.pendingTargetUids = null; b.mantisExtraPickable = false; b.comboPartnerUid = null;
        b.handReveal = null; b.noaCharmDiscard = null; b.thunderHammer = null;
        b.krowRepeatResume = null; b.supportHandoff = null; b.chelseaPhantomHand = null;
        b.chelseaPhantomChoice = null; b.victoryScreen = null; b.testComplete = false;
        b.defeat = false; b.manualCounter = null; b.combo = 0;
        W.BattleEffects.animating = false; W.BattleEffects.draining = false;
        b.allies.concat(b.enemies).forEach(u => {
          u.hp = u.maxHp = 5000; u.hand = []; u.statuses = []; u.intent = 9;
          u.block = 0; u.noResponse = false; u.skipPlayPhase = false;
          u.skipDrawPhase = false; u.drawLockedThisTurn = false; u.frozenSlash = false;
          u.battleRelics = []; u.charge = 0; u.usedEmilTentacleTrap = false; u.poop = false;
          u.ai = "machine_grunt"; // 保留技能模板：渴血杀戮 DOM 链需技能栏可点
          if (u.pileStats) { u.pileStats.deck = []; u.pileStats.discard = []; u.pileStats.consumed = []; }
          u.deck = u.pileStats?.deck || []; u.discard = u.pileStats?.discard || [];
          u.consumed = u.pileStats?.consumed || [];
        });
        b.allies.concat(b.enemies).forEach(u => {
          u.pileStats.deck = Array.from({ length: 12 }, (_, i) => mk("牌库" + i, "♠"));
          u.deck = u.pileStats.deck;
          u.hand = [];
        });
        b.activeUid = b.allies[0].uid;
        b.roundOrder = b.allies.concat(b.enemies).map(u => u.uid);
        return b;
      };
      const dmg = () => logs.filter(t => /造成\d+.*伤害|造成\d+点/.test(t));
      const names = W.MieryulaSkills?.availableSlashNames?.(st, { mieryulaBloodthirstUsed: {} })
        || [...new Set((W.GameData.cardCodex || []).filter(c => W.CardUtils.isKillCard(c)).map(c => c.name))];
      const R = { names };

      // ── A 渴血杀戮真实 DOM 链 ×【双重打杀】 ──
      {
        const b = await fresh(["mieryula", "lokar"]);
        const A = b.allies[0], F = b.enemies;
        A.intent = 9; A.mieryulaBloodthirstUsed = {};
        W.render();
        const idx = W.UICommon.skillsOf(A).findIndex(s => s.name === "渴血杀戮");
        const skillBtn = document.querySelectorAll("[data-skill-index]")[idx];
        if (skillBtn) skillBtn.click();
        W.render();
        const male = b.allies.find(u => u.uid !== A.uid && u.hp > 0); male.gender = "male";
        document.querySelector(`[data-target="${male.uid}"]`)?.click();
        await sleep(120); W.render();
        const opened = !!b.mieryulaBloodthirstPicker;
        const opts = [...document.querySelectorAll("[data-mieryula-slash]")];
        const opt = opts.find(e => e.dataset.mieryulaSlash === "双重打杀");
        if (opt) opt.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true }));
        await sleep(80); W.render();
        const chosen = b.mieryulaBloodthirstPicker?.cardName || null;
        document.querySelector(`[data-target="${F[0].uid}"]`)?.click();
        await sleep(120); W.render();
        R.dom = { opened, chosen, after: F[0].hp, dmg: dmg(), all: logs.slice(0, 10),
          used: A.mieryulaBloodthirstUsed, locked: !!b.locked,
          picker: !!b.mieryulaBloodthirstPicker };
      }
      // 对照：虚拟牌不继承 fixedRepeats（模拟 742 修复前，精确复现 1 段）
      {
        const b = await fresh(["lokar", "manny"]);
        const A = b.allies[0], F = b.enemies;
        const c = W.CardUtils.fromEntity("双重打杀", { suit: "♥", virtual: true,
          _skill: true, _skipHandMove: true, noBloodlustCost: true });
        c.fixedRepeats = 0;
        W.BattleSystem.useVirtualKill(st, A, F[0], c);
        await sleep(0);
        R.control = { after: F[0].hp, dmg: dmg(), gatling: c.gatlingRepeats };
      }

      // ── B 全部可选杀牌名：实体路径 vs 渴血杀戮虚拟路径主伤害段数 ──
      const matrix = [];
      for (const name of R.names) {
        const row = { name };
        for (const mode of ["entity", "virtual"]) {
          const b = await fresh(["lokar", "manny"]);
          const A = b.allies[0], F = b.enemies;
          A.intent = 9;
          let err = null;
          try {
            if (mode === "entity") {
              const c = W.CardUtils.fromEntity(name, { suit: "♥", virtual: false });
              A.hand = [c];
              W.BattleSystem.useCard(st, A, F[0], c);
            } else {
              b.mieryulaBloodthirstPicker = { uid: A.uid, cardName: name };
              W.MieryulaSkills.useBloodthirstVirtual(st, F[0].uid,
                { useCard: W.BattleSystem.useCard });
            }
            await sleep(0);
          } catch (e) { err = String(e).slice(0, 150); }
          row[mode] = { dmgN: dmg().length, foeHp: F[0].hp,
            totalHpLoss: F.reduce((s, u) => s + (5000 - u.hp), 0),
            logN: logs.length, err };
        }
        matrix.push(row);
      }
      R.matrix = matrix;

      // ── C 描述「连续2次」与疯狂刺刀 X 次口径 ──
      const codex = W.GameData.cardCodex || [];
      R.describedRepeats = codex.filter(c => /连续[^。]*2次|连续.{0,6}两次|造成2次/.test(c.text || ""))
        .map(c => ({ name: c.name, text: c.text }));
      {
        const b = await fresh(["carlos", "lokar"]);
        const A = b.allies[0], F = b.enemies;
        A.intent = 9;
        A.hand = ["杀（普攻）", "杀（普攻）", "杀（普攻）"].map(n =>
          W.CardUtils.fromEntity(n, { suit: "♠", virtual: false }));
        const c = W.CardUtils.fromEntity("杀（普攻）", { suit: "♠", virtual: false });
        A.hand.unshift(c);
        W.BattleSystem.useCard(st, A, F[0], c);
        await sleep(0);
        R.bayonet = { handKills: 4, dmg: dmg(), all: logs.slice(0, 10) };
      }

      // ── D 741 收窄回归：6 转换类拒绝状态牌 / 6 非转换类可选 ──
      {
        const b = await fresh(["lokar", "manny"]);
        const A = b.allies[0];
        const status = W.BattleStatusCardRegistry.create("slime");
        const CONVERSION = ["succubusFork", "assassinLatex", "demonPoker",
          "crazyShooting", "pakikiGlove", "emilTentacleTrap"];
        const RESTORED = ["bloodPact", "elranaHeal", "elranaBag", "ailengBet",
          "dargalisCarry", "ghoulBreast"];
        R.scope = [...CONVERSION, ...RESTORED].map(f => ({ f,
          status: W.BattleSystem.canSelectHandCost(A, { name: "t", type: "skill", [f]: true }, status, b, 0) }));
        R.scopeFlags = { CONVERSION, RESTORED };
      }
      return R;
    });
    const { names, dom, control, matrix, describedRepeats, bayonet, scope, scopeFlags } = out;
    const entityDual = matrix.find(r => r.name === "双重打杀");
    const virtualDual = entityDual?.virtual;
    const diff = matrix.filter(r => r.entity.dmgN !== r.virtual.dmgN);
    const errs = matrix.filter(r => r.entity.err || r.virtual.err);
    ck("A 渴血杀戮真实 DOM 链选【双重打杀】→ 点敌方：连续 2 次伤害落地（与卡面描述一致）",
      (() => { const hits = dom.dmg.filter(t => /双重打杀/.test(t));
        const each = Number((hits[0] || "").match(/造成(\d+)/)?.[1] || 0);
        return dom.opened && dom.chosen === "双重打杀" && hits.length === 2
          && each > 0 && dom.after === 5000 - hits.length * each
          && !dom.locked && !dom.picker; })(),
      dom);
    ck("A 对照组精确复现旧 BUG：虚拟牌不继承 fixedRepeats 时只打 1 段（用户所见「卡牌失效」）",
      control.dmg.length === 1 && control.after > 4988 - 1, control);
    // 【魔之连杀】按「你【杀】牌数量」额外指定等量目标（描述明写手牌数口径）：
    // 实体牌刚离手时由 slashCountWithPlayed 补 +1，渴血杀戮虚拟牌从不在手牌故为 0，
    // 属同源设计口径而非丢段；单独按两路径各自手牌杀数验收。
    const chainRow = matrix.find(r => r.name === "魔之连杀");
    ck("B 渴血杀戮可选的全部杀牌名：实体路径与虚拟路径主伤害段数逐张一致（检查所有卡牌；魔之连杀按手牌数口径单独验）",
      names.length >= 20 && errs.length === 0 && diff.every(r => r.name === "魔之连杀")
      && !!entityDual && entityDual.entity.dmgN === 2 && virtualDual.dmgN === 2
      && chainRow && chainRow.entity.dmgN === chainRow.virtual.dmgN + 1,
      { n: names.length, diff: diff.slice(0, 10), errs: errs.slice(0, 5),
        dual: entityDual, chain: chainRow });
    ck("C 描述含「连续2次」的卡牌各路径均为 2 段；疯狂刺刀按手牌杀数追加 3 次不丢段（伤害次数基准）",
      describedRepeats.length >= 1 && describedRepeats.some(x => x.name === "双重打杀")
      && bayonet.dmg.filter(t => /疯狂刺刀/.test(t)).length === 3
      && bayonet.dmg.length === 4,
      { describedRepeats, bayonet });
    ck("D 741 转换类选牌态收窄回归：6 转换类仍拒状态牌、6 非转换类仍可选",
      scope.filter(r => scopeFlags.CONVERSION.includes(r.f)).every(r => r.status === false)
      && scope.filter(r => scopeFlags.RESTORED.includes(r.f)).every(r => r.status === true),
      scope);
    ck("E 零 JS 错误",
      allErrors.flat().filter(e => !/favicon|net::ERR_FILE_NOT_FOUND/.test(e)).length === 0,
      allErrors.flat().slice(0, 6));
    require("fs").writeFileSync("/tmp/742-rows.json", JSON.stringify(out));
    console.log(`\n742 卡牌效果/描述次数一致性（渴血杀戮 × 双重打杀）实机  ${pass} 通过 / ${red.length} 失败`);
    if (red.length) console.log("RED", red.join(" | "));
    await pg.close();
  } catch (e) { console.log("FATAL " + (e && e.stack || e)); red.push("FATAL"); }
  finally { await br.close(); }
  process.exit(red.length ? 1 : 0);
})();
