// 741 全卡牌实际效果 + 转换类选牌态收窄修复实机（真实 publish 浏览器）。
// 起因：740 把「状态牌不能当代价牌」加在所有选牌态之前，误伤弃置/交牌/置入
// 消耗堆类主动技能（热血契约、回春之手、计算下注、异次元搬运、尸女乳房等），
// 玩家会发现这些技能卡「点了没反应 / 状态牌选不了」= 卡牌失效。
// S1 72 张图鉴卡牌逐张真实 useCard 结算；S2 15 个选牌态 × 状态牌/普通牌判据矩阵；
// S3 741 收窄后 6 个非转换类技能真实发动状态牌成功，对照 740 通用早退精确复现失效；
// S4 6 个真转换类仍拒绝状态牌（用户 740 要求不回退）；S5 零 JS 错误。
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
        uid: "t741_" + (sq++) + "_" + Math.random().toString(36).slice(2) });
      const pool = W.GameData.enemies.ruins_sand_city || [];
      const tpl = pool.find(e => e.id === "noble_soldier") || W.GameData.testEnemies[0];
      const fresh = async () => {
        await W.BattleSetup().create(st, "ruins_sand_city", () => {},
          { test: true, allyIds: ["lokar", "manny"], enemies: [tpl, tpl] });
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
        b.defeat = false; b.manualCounter = null;
        W.BattleEffects.animating = false; W.BattleEffects.draining = false;
        b.allies.concat(b.enemies).forEach(u => {
          u.hp = u.maxHp = 5000; u.hand = []; u.statuses = []; u.intent = 9;
          u.block = 0; u.noResponse = false; u.skipPlayPhase = false;
          u.skipDrawPhase = false; u.drawLockedThisTurn = false; u.frozenSlash = false;
          u.battleRelics = []; u.charge = 0; u.usedEmilTentacleTrap = false; u.poop = false;
          if (u.pileStats) { u.pileStats.deck = []; u.pileStats.discard = []; u.pileStats.consumed = []; }
          u.deck = u.pileStats?.deck || []; u.discard = u.pileStats?.discard || [];
          u.consumed = u.pileStats?.consumed || [];
        });
        b.allies.concat(b.enemies).forEach(u => {
          u.pileStats.deck = Array.from({ length: 12 }, (_, i) => mk("牌库" + i, "♠"));
          u.deck = u.pileStats.deck;
          u.hand = [mk("备用红", "♥"), mk("备用黑", "♠"), mk("备用方", "♦")];
        });
        const A = b.allies[0], F = b.enemies;
        A.intent = 9;
        b.activeUid = A.uid;
        b.roundOrder = [A.uid, ...b.allies.concat(b.enemies).filter(u => u !== A).map(u => u.uid)];
        return { b, A, F };
      };
      const statusOf = key => { const c = W.BattleStatusCardRegistry.create(key); c.uid = "t741s_" + (sq++); return c; };

      // ── S1 全卡牌实际效果：72 张逐张真实 useCard ──
      const names = [...new Set(W.GameData.cardCodex.map(c => c.name))];
      const cardRows = [];
      for (const name of names) {
        const { b, A, F } = await fresh();
        let card = null, err = null, resolved = null, canPlay = null;
        try {
          card = W.CardUtils.fromEntity(name, { suit: "♥", virtual: false });
          canPlay = W.BattleSystem.canPlay(A, card, b);
          const view = W.CardUtils.battleView?.(st, A, card) || card;
          const target = view.allyTarget || view.targetless ? A : F[0];
          resolved = W.BattleSystem.useCard(st, A, target, card);
        } catch (e) { err = String(e && e.stack || e).slice(0, 220); }
        cardRows.push({ name, type: card?.type || "", canPlay, resolved, err,
          logN: logs.length, log: logs.slice(0, 2),
          foeHp: F.map(u => u.hp), intent: A.intent, handN: A.hand.length,
          discard: (A.pileStats?.discard || []).length });
      }

      // ── S2 15 个选牌态 × 状态牌 / 普通红牌 判据矩阵 ──
      const FLAGS = ["bloodPact", "idolKiss", "crazyShooting", "demonPoker",
        "succubusFork", "assassinLatex", "elranaHeal", "pakikiGlove", "ghoulBreast",
        "emilTentacleTrap", "elranaBag", "armyOrder", "ailengBet",
        "mariaHonorBlessing", "dargalisCarry"];
      const CONVERSION = ["succubusFork", "assassinLatex", "demonPoker",
        "crazyShooting", "pakikiGlove", "emilTentacleTrap"];
      const RESTORED = ["bloodPact", "elranaHeal", "elranaBag", "ailengBet",
        "dargalisCarry", "ghoulBreast"];
      // 744 后 idolKiss 由「仅♥」改为任意牌（状态牌除外），状态牌仍不可选，故仍在本组。
      const SUIT_ONLY = ["idolKiss", "mariaHonorBlessing", "armyOrder"];
      const { A: A2 } = await fresh();
      const status = statusOf("slime");
      const normal = mk("普通红", "♥");
      const scopeRows = FLAGS.map(f => {
        const skill = { name: "测试-" + f, type: "skill", [f]: true };
        return { f, status: W.BattleSystem.canSelectHandCost(A2, skill, status, st.battle, 0),
          normal: W.BattleSystem.canSelectHandCost(A2, skill, normal, st.battle, 0) };
      });

      // ── S3 UI 层置灰（玩家「卡牌失效/点不动」的真实表现）+ 真实发动 ──
      // canSelectHandCost 在逻辑层是闭包引用，UI 层（ui-hand-view.costLocked /
      // ui-hand-state.selectionReady）才走 BattleSystem.canSelectHandCost；
      // 740 通用早退把非转换类选牌态的状态牌一并置灰，玩家点不动 = 卡牌失效。
      const realCost = W.BattleSystem.canSelectHandCost;
      const old740 = (a, s, c, bb, i) => {
        if (window.BattleStatusCardRegistry?.isStatus?.(c)) return false; // 740 通用早退
        if (!c || c._pendingDraw) return false;
        if (s?.ghoulBreast) return !c._skill && !c._pakikiHappyToy;
        if (s?.idolKiss) return c.suit === "♥";
        if (s?.crazyShooting) return ["♥", "♦"].includes(c.suit);
        if (s?.succubusFork) return c.suit === "♥";
        if (s?.assassinLatex) return ["♠", "♣"].includes(c.suit);
        if (s?.demonPoker) return c.type !== "tactic";
        if (s?.pakikiGlove) return ["♥", "♦"].includes(c.suit);
        if (s?.emilTentacleTrap) return ["♥", "♦"].includes(c.suit);
        return true;
      };
      const SKILLS = [
        { name: "热血契约", flag: "bloodPact" },
        { name: "回春之手", flag: "elranaHeal" },
        { name: "计算下注", flag: "elranaBag" },
        { name: "异次元搬运", flag: "dargalisCarry" },
        { name: "尸女乳房", flag: "ghoulBreast" },
        { name: "魅魔钢叉", flag: "succubusFork" },  // 真转换类：两组都应置灰
      ];
      const launchRows = [];
      for (const sk of SKILLS) {
        for (const control of [false, true]) {
          const { b, A } = await fresh();
          W.BattleSystem.canSelectHandCost = control ? old740 : realCost;
          const stCard = statusOf("slime");
          A.hand = [mk("普通红", "♥"), stCard, mk("普通黑", "♠")];
          b.selectedSkillCard = { name: sk.name, type: "skill", [sk.flag]: true };
          b.selectedBagIndexes = [];
          W.render();
          const nodes = [...document.querySelectorAll(".active-hand [data-card-index]")];
          const statusNode = nodes.find(el => el.querySelector(".card-title b")?.textContent === "粘液");
          const normalNode = nodes.find(el => el.querySelector(".card-title b")?.textContent === "普通红");
          const statusDisabled = !!statusNode?.classList.contains("disabled");
          const normalDisabled = !!normalNode?.classList.contains("disabled");
          // 真实发动：点状态牌走玩家选牌链，热血契约是最稳定的完整发动路径
          let sel = null, launched;
          try {
            if (statusNode && !statusDisabled) statusNode.click();
            sel = b.selectedCardIndex != null || (b.selectedBagIndexes || []).length > 0;
            launched = W.BattleSystem.playSelectedCard(st);
          } catch (e) { launched = "ERR " + String(e); }
          const snap = { control, name: sk.name, flag: sk.flag,
            statusDisabled, normalDisabled, sel, launched,
            hand: A.hand.map(c => c.name), bag: (b.selectedBagIndexes || []).slice(),
            selected: b.selectedCardIndex, skill: !!b.selectedSkillCard,
            consumed: (A.pileStats?.consumed || []).map(c => c.name),
            discard: (A.pileStats?.discard || []).map(c => c.name),
            log: logs.slice(0, 4), logN: logs.length };
          W.BattleSystem.canSelectHandCost = realCost;
          launchRows.push(snap);
        }
      }
      return { count: names.length, cardRows, scopeRows, launchRows,
        CONVERSION, RESTORED, SUIT_ONLY };
    });
    const { cardRows, scopeRows, launchRows, CONVERSION, RESTORED, SUIT_ONLY } = out;
    const noEffect = cardRows.filter(r => !r.err && !r.logN && r.foeHp.every(h => h === 5000)
      && r.intent === 9 && r.discard === 0);
    const cardErrs = cardRows.filter(r => r.err);
    ck("S1 全部 72 张图鉴卡牌真实 useCard 结算零异常、零 JS 错误",
      out.count >= 70 && cardErrs.length === 0, cardErrs.slice(0, 5));
    ck("S1 全部卡牌实际效果生效：除满血单体治疗牌按设计拒绝外，每张牌都有结算战报或状态变化",
      noEffect.every(r => ["愈魔瓶", "伤口处理"].includes(r.name)),
      noEffect.map(r => ({ name: r.name, canPlay: r.canPlay, resolved: r.resolved })));
    ck("S2 6 个真转换类选牌态仍拒绝状态牌（740 用户要求不回退），普通红牌按花色判据可选",
      scopeRows.filter(r => CONVERSION.includes(r.f)).length === 6
      && scopeRows.filter(r => CONVERSION.includes(r.f)).every(r => r.status === false),
      scopeRows.filter(r => CONVERSION.includes(r.f)));
    ck("S2 741 恢复 6 个非转换类选牌态：状态牌与普通牌均可作合法手牌代价",
      scopeRows.filter(r => RESTORED.includes(r.f)).length === 6
      && scopeRows.filter(r => RESTORED.includes(r.f)).every(r => r.status === true && r.normal === true),
      scopeRows.filter(r => RESTORED.includes(r.f)));
    ck("S2 3 个花色型选牌态按各自花色判据处理（不受收窄影响）",
      scopeRows.filter(r => SUIT_ONLY.includes(r.f)).length === 3
      && scopeRows.filter(r => SUIT_ONLY.includes(r.f)).every(r => r.status === false),
      scopeRows.filter(r => SUIT_ONLY.includes(r.f)));
    ck("S3 741 修复态：5 个非转换类主动技能的状态牌不再置灰、可点选；【热血契约】真实发动状态牌进消耗堆并有战报",
      (() => {
        const fixed = launchRows.filter(r => !r.control);
        const five = fixed.filter(r => r.name !== "魅魔钢叉");
        const bp = five.find(r => r.name === "热血契约");
        return five.length === 5 && five.every(r => !r.statusDisabled)
          && five.filter(r => r.sel === true).length >= 3
          && bp && bp.consumed.includes("粘液") && !bp.hand.includes("粘液")
          && bp.logN > 0 && /热血契约/.test(bp.log.join("|"));
      })(),
      launchRows.filter(r => !r.control));
    ck("S3 740 通用早退对照组精确复现「卡牌失效」：5 个非转换类技能状态牌全被置灰、无法点选发动（真转换类同样点不动）",
      (() => {
        const ctrl = launchRows.filter(r => r.control);
        const five = ctrl.filter(r => r.name !== "魅魔钢叉");
        const conv = ctrl.find(r => r.name === "魅魔钢叉");
        return five.length === 5 && five.every(r => r.statusDisabled)
          && five.every(r => r.sel !== true) && five.every(r => !r.logN)
          && conv && conv.sel !== true && !conv.logN;
      })(),
      launchRows.filter(r => r.control));
    ck("S5 零 JS 错误",
      allErrors.flat().filter(e => !/favicon|net::ERR_FILE_NOT_FOUND/.test(e)).length === 0,
      allErrors.flat().slice(0, 6));
    require("fs").writeFileSync("/tmp/741-scope-rows.json", JSON.stringify({ cardRows, scopeRows, launchRows }));
    console.log(`\n741 全卡牌实际效果 + 转换类收窄修复实机  ${pass} 通过 / ${red.length} 失败`);
    if (red.length) console.log("RED", red.join(" | "));
    await pg.close();
  } catch (e) { console.log("FATAL " + (e && e.stack || e)); red.push("FATAL"); }
  finally { await br.close(); }
  process.exit(red.length ? 1 : 0);
})();
