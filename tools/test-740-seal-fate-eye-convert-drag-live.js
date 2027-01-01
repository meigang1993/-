// 740 综合实机：四项用户反馈的修复验收（真实 publish 浏览器 + 真实 DOM/回合链）。
// S1 封魔 × 神影手：封魔跳过摸牌阶段时不再弹「发动/跳过」询问、不再锁死 phase 3，
//    切尔西可正常出牌与结束回合；对照组精确复现旧 BUG。
// S2 命运邪眼：埃米尔手牌区里的状态牌置灰、无 fate-eye-pickable，点击/逻辑层都
//    不能当改判牌；普通牌仍可改判收口。
// S3 所有转换类技能/饰品选牌态：状态牌在 canSelectHandCost 单一判据下一律拒绝并置灰。
// S4 主动技能/饰品点击后禁止拖拽手牌：拖拽不再静默取消 selectedSkillCard；
//    未选中主动时拖拽仍可用（对照组）。
process.env.PLAYWRIGHT_BROWSERS_PATH = process.env.PLAYWRIGHT_BROWSERS_PATH || "/data/workspace/.pw-browsers";
const path = require("path");
const { chromium } = require(require.resolve("playwright", { paths: [__dirname, "/data/workspace/repo"] }));
const HELP = require(path.join(__dirname, "..", "tests", "helpers", "preview-game.js"));
let pass = 0, fail = 0;
const ck = (n, ok, d) => { if (ok) { pass++; console.log("OK " + n); } else { fail++; console.log("FAIL " + n + (d !== undefined ? " ← " + JSON.stringify(d).slice(0, 8000) : "")); } };
(async () => {
  const br = await chromium.launch({ headless: true, args: ["--no-sandbox"] });
  const allErrors = [];
  try {
    const pg = await br.newPage({ viewport: { width: 1600, height: 1000 } });
    allErrors.push(HELP.collectErrors(pg));
    await HELP.startRegressionBattle(pg);
    const setup = () => {
      const W = window;
      W.__740 = {
        async fresh(o) {
          const st = W.state, sleep = ms => new Promise(r => setTimeout(r, ms));
          const pool = W.GameData.enemies[o.missionId || "ruins_sand_city"] || [];
          const tpl = pool.find(e => e.id === (o.enemyId || "noble_soldier")) || W.GameData.testEnemies[0];
          await W.BattleSetup().create(st, o.missionId || "ruins_sand_city", () => {},
            { test: true, allyIds: o.allyIds || ["chelsea", "lokar"], enemies: [tpl] });
          const b = st.battle;
          W.__740.sq = 0;
          b.animQueue = []; b.played = []; b.shownPlayed = []; st.battleLog = [];
          b.locked = false; b.judgement = null; b.fateEyePrompt = null;
          b.phase = 1; b.turn = 141; b.roundNo = 9; b.roundIndex = 0;
          b.chelseaPhantomChoice = null; b.chelseaPhantomHand = null;
          b.selectedCardIndex = null; b.selectedSkillCard = null;
          delete b._chelseaDrawPhaseToken; delete b._startPhaseToken;
          delete b.prepareUnitUid; delete b.prepareStep; delete b.endPhaseStep;
          delete b.enemyPrepareUnitUid; delete b.enemyPrepareStep;
          b.allies.concat(b.enemies).forEach(u => {
            u.hp = u.maxHp = 5000; u.hand = []; u.statuses = []; u.intent = 9;
            u.skipPlayPhase = false; u.noResponse = false; u.skipDrawPhase = false;
            u.drawLockedThisTurn = false; u.frozenSlash = false; u.playedSlashThisTurn = false;
            u.skills = []; u.ai = "machine_grunt";
            if (u.pileStats) { u.pileStats.deck = []; u.pileStats.discard = []; u.pileStats.consumed = []; }
            u.deck = u.pileStats?.deck || []; u.discard = u.pileStats?.discard || [];
          });
          return { st, b, sleep };
        },
        mk(n, suit) { return { name: n, suit, type: "tactic", power: 0,
          uid: "t740_" + (W.__740.sq++) + "_" + Math.random().toString(36).slice(2) }; },
        status(key) { const c = W.BattleStatusCardRegistry.create(key); c.uid = "t740s_" + (W.__740.sq++); return c; },
        setDeck(u, cs) { u.pileStats.deck = cs; u.deck = cs;
          u.pileStats.discard = []; u.discard = u.pileStats.discard;
          u.pileStats.consumed = []; u.consumed = u.pileStats.consumed; },
        snap(b, A) { return { turn: b.turn, phase: b.phase, locked: !!b.locked,
          choice: !!b.chelseaPhantomChoice, phantomHand: !!b.chelseaPhantomHand,
          fateEye: !!b.fateEyePrompt, skipDraw: !!A?.skipDrawPhase,
          drawLocked: !!A?.drawLockedThisTurn, skipPlay: !!A?.skipPlayPhase,
          hand: A?.hand.map(c => c.name) || [],
          controls: document.querySelector(".hand-head")?.textContent?.slice(0, 260) || "",
          log: (W.state.battleLog || []).map(String) }; },
        wait(sleep, n = 100) { return (async () => { for (let i = 0; i < n; i++) { W.render(); await sleep(20); } })(); },
      };
    };
    await pg.evaluate(setup);

    // ── S1 封魔 × 神影手 ──
    const S1 = await pg.evaluate(async () => {
      const G = window.__740, mk = G.mk, st = window.state;
      const rows = [];
      for (const control of [false, true]) {
        const { b, sleep } = await G.fresh({ allyIds: ["chelsea", "lokar"] });
        const A = b.allies.find(u => u.ref === "chelsea"), B = b.enemies[0];
        A.skills = (window.GameDataChelsea?.characters || []).find(c => c.id === "chelsea")?.skills || [];
        A.stats = { ...(A.stats || {}), speed: 99, handLimit: 30 };
        G.setDeck(A, [mk("牌库1", "♠"), mk("牌库2", "♣"), mk("判定红", "♥")]);
        G.setDeck(B, [mk("敌牌库", "♠")]);
        b.allies.concat(b.enemies).forEach(u => { if (u !== A && u !== B) G.setDeck(u, [mk("备牌", "♠")]); });
        B.hand = [mk("敌手牌1", "♠"), mk("敌手牌2", "♥")];  // 保证旧 queue 会挂起
        // 旧行为对照：临时把 queue 换回「不看 skipDrawPhase」的实现。
        const realQueue = window.ChelseaDrawPhase.queue;
        if (control) window.ChelseaDrawPhase.queue = (state, unit) => {
          const bb = state?.battle, core = window.NewCharacter677Core;
          const KEY = "chelseaPhantomChoice", TOKEN = "_chelseaDrawPhaseToken";
          if (!bb || bb.locked || !unit || bb[KEY] || bb.chelseaPhantomHand) return false;
          if (unit.side !== "ally" || state.settings?.autoEnemy) return false;
          if (!core.hasSkill(unit, "怪盗神影手")) return false;
          const token = `${bb.turn}:${unit.uid}`;
          if (bb[TOKEN] === token) return false;
          bb[TOKEN] = token;
          const victims = core.opposing(bb, unit).filter(u => core.alive(u) && core.visibleHand(u).length);
          if (!victims.length) return false;
          bb[KEY] = { unitUid: unit.uid, activate: null };
          bb.locked = true;
          core.record(state, `${unit.name} 摸牌阶段可以选择发动怪盗神影手（少摸一半牌），或跳过正常摸牌。`);
          return true;
        };
        window.BattleStatusCards.apply(st, b.allies.find(u => u !== A), A,
          { name: "施加封魔", statusKey: "seal", type: "obstacle" });
        A.hand.forEach(c => { if (window.BattleStatusCardRegistry.isStatus(c)) delete c._pendingDraw; });
        b.animQueue = [];
        window.BattleStatusCardRegistry.sync(A, b);
        b.activeUid = A.uid;
        b.roundOrder = [A.uid, ...b.allies.concat(b.enemies).filter(u => u !== A).map(u => u.uid)];
        window.render();
        window.BattleSystem.advanceToInput(st, () => window.render?.());
        await G.wait(sleep, 80);
        const hang = G.snap(b, A);
        const skipBtn = document.querySelector("[data-chelsea-phantom-skip]");
        if (skipBtn) { skipBtn.click(); await G.wait(sleep, 120); }
        const after = G.snap(b, A);
        const end = document.querySelector("[data-end-play]");
        const endUsable = !!end && !end.disabled;
        if (endUsable) { end.click(); await G.wait(sleep, 150); }
        const done = G.snap(b, A);
        window.ChelseaDrawPhase.queue = realQueue;
        rows.push({ control, hang, skipBtn: !!skipBtn, after, endUsable, done });
      }
      return rows;
    });
    ck("S1 修复组：封魔跳过摸牌阶段时不弹神影手询问、不锁 phase 3，因封魔跳过摸牌阶段后正常进出牌阶段，结束出牌可推进 turn",
      S1.length === 2 && (() => {
        const r = S1.find(x => !x.control);
        const t = r.hang.log.join("|");
        return !r.hang.choice && !r.hang.locked && r.hang.phase === 4
          && !r.skipBtn && /因封魔跳过摸牌阶段/.test(t)
          && !/摸牌阶段可以选择发动怪盗神影手/.test(t)
          && !/跳过怪盗神影手，正常摸/.test(t)
          && r.hang.skipDraw && r.hang.drawLocked && !r.hang.skipPlay
          && r.endUsable && r.done.turn > 141;
      })(),
      S1.map(r => ({ control: r.control, hang: { phase: r.hang.phase, locked: r.hang.locked,
        choice: r.hang.choice, log: r.hang.log.slice(-5) }, skipBtn: r.skipBtn,
        endUsable: r.endUsable, turn: r.done.turn })));
    ck("S1 对照组精确复现旧 BUG：撤销 queue 的 skipDrawPhase 守门后，封魔回合仍弹询问并锁死 phase 3",
      (() => { const r = S1.find(x => x.control); return r.hang.choice && r.hang.locked
        && r.hang.phase === 3 && r.skipBtn; })(),
      S1.find(x => x.control)?.hang);

    // ── S2 命运邪眼状态牌置灰 ──
    const S2 = await pg.evaluate(async () => {
      const G = window.__740, mk = G.mk;
      const { b, sleep } = await G.fresh({ allyIds: ["emil", "lokar"] });
      const E = b.allies.find(u => u.ref === "emil"), B = b.enemies[0];
      E.skills = [{ name: "命运邪眼" }];
      E.stats = { ...(E.stats || {}), speed: 99, handLimit: 30 };
      const normal = mk("改判红", "♥"), normal2 = mk("改判黑", "♠");
      const stun = G.status("stun");
      E.hand = [normal, stun, normal2];
      G.setDeck(E, [mk("我方牌库", "♥")]);
      G.setDeck(B, [mk("判定黑", "♠"), mk("判定2", "♥")]);
      b.allies.concat(b.enemies).forEach(u => { if (u !== E && u !== B) G.setDeck(u, [mk("备牌", "♠")]); });
      const status = G.status("seal");
      B.hand = [status];
      window.BattleStatusCardRegistry.sync(B, b);
      const offered = window.EmilFateEye.offer(window.state, B, status, "seal");
      window.render();
      await G.wait(sleep, 8);
      const nodes = [...document.querySelectorAll(".active-hand [data-card-index]")];
      const byName = n => nodes.find(el => el.querySelector(".card-title b")?.textContent === n);
      const stunNode = byName("眩晕"), normalNode = byName("改判红");
      const pickable = [...document.querySelectorAll(".fate-eye-pickable")]
        .map(el => el.querySelector(".card-title b")?.textContent);
      const visibleNames = window.EmilCore.visible(E).map(c => c.name);
      const before = { offered, prompt: !!b.fateEyePrompt, locked: !!b.locked,
        stunDisabled: !!stunNode?.classList.contains("disabled"),
        normalDisabled: !!normalNode?.classList.contains("disabled"),
        pickable, visibleNames,
        stunIdx: E.hand.indexOf(stun), normalIdx: E.hand.indexOf(normal) };
      // 逻辑层：点状态牌不能改判
      const pickResult = window.EmilFateEye.pickFromHand(window.state, before.stunIdx);
      const afterStatus = { pickResult, prompt: !!b.fateEyePrompt,
        locked: !!b.locked, hand: E.hand.map(c => c.name),
        judgement: b.judgement?.name || "" };
      // 真实 DOM 点击普通牌 → 正常改判收口
      if (normalNode) normalNode.click();
      for (let i = 0; i < 140 && b.fateEyePrompt; i++) { window.render(); await sleep(20); }
      await window.BattleEffects.whenIdle?.().catch?.(() => {});
      const after = { prompt: !!b.fateEyePrompt, locked: !!b.locked,
        hand: E.hand.map(c => c.name),
        log: (window.state.battleLog || []).map(String).join("|") };
      return { before, afterStatus, after };
    });
    ck("S2 命运邪眼挂起时状态牌置灰且不标 fate-eye-pickable，普通牌仍可选；EmilCore.visible 不含状态牌",
      S2.before.offered && S2.before.prompt && S2.before.locked
      && S2.before.stunDisabled && !S2.before.normalDisabled
      && !S2.before.pickable.includes("眩晕") && S2.before.pickable.includes("改判红")
      && !S2.before.visibleNames.includes("眩晕")
      && S2.before.visibleNames.includes("改判红"), S2.before);
    ck("S2 状态牌不能当改判牌（pickFromHand 拒绝、挂起保留、手牌未少、判定牌未替换），普通牌点击可正常改判收口",
      S2.afterStatus.pickResult === false && S2.afterStatus.prompt && S2.afterStatus.locked
      && S2.afterStatus.hand.includes("眩晕") && S2.afterStatus.hand.includes("改判红")
      && !S2.after.prompt && !S2.after.locked
      && !S2.after.hand.includes("改判红") && S2.after.hand.includes("眩晕")
      && /发动命运邪眼，打出[♠♥♣♦]改判红/.test(S2.after.log),
      { afterStatus: S2.afterStatus, after: { prompt: S2.after.prompt, locked: S2.after.locked,
        hand: S2.after.hand, log: S2.after.log.slice(-6) } });

    // ── S3 转换类技能/饰品选牌态：状态牌一律拒绝 + 置灰 ──
    const S3 = await pg.evaluate(async () => {
      const G = window.__740, mk = G.mk;
      const { b, sleep } = await G.fresh({ allyIds: ["emil", "lokar"] });
      const E = b.allies.find(u => u.ref === "emil"), B = b.enemies[0];
      E.stats = { ...(E.stats || {}), speed: 99, handLimit: 30 };
      G.setDeck(E, [mk("我方牌库", "♥")]);
      G.setDeck(B, [mk("敌牌库", "♠")]);
      b.allies.concat(b.enemies).forEach(u => { if (u !== E && u !== B) G.setDeck(u, [mk("备牌", "♠")]); });
      b.phase = 4; b.activeUid = E.uid; b.roundOrder = [E.uid, B.uid];
      const FLAGS = ["bloodPact", "idolKiss", "crazyShooting", "demonPoker",
        "succubusFork", "assassinLatex", "elranaHeal", "pakikiGlove", "ghoulBreast",
        "emilTentacleTrap", "elranaBag", "armyOrder", "ailengBet",
        "mariaHonorBlessing", "dargalisCarry"];
      const rows = [];
      for (const flag of FLAGS) {
        const red = mk("红牌", "♥"), black = mk("黑牌", "♠"), stun = G.status("stun");
        E.hand = [red, stun, black];
        b.selectedCardIndex = null; b.selectedBagIndexes = [];
        b.selectedSkillCard = { name: "转换类-" + flag, type: "skill", [flag]: true };
        window.render();
        const nodes = [...document.querySelectorAll(".active-hand [data-card-index]")];
        const stunNode = nodes.find(el => el.querySelector(".card-title b")?.textContent === "眩晕");
        const redNode = nodes.find(el => el.querySelector(".card-title b")?.textContent === "红牌");
        const si = E.hand.indexOf(stun);
        const cost = window.BattleSystem.canSelectHandCost(E, b.selectedSkillCard, stun, b, si);
        const costRed = window.BattleSystem.canSelectHandCost(E, b.selectedSkillCard, red, b, E.hand.indexOf(red));
        if (stunNode) stunNode.click();
        await G.wait(sleep, 4);
        rows.push({ flag, statusDisabled: !!stunNode?.classList.contains("disabled"),
          redDisabled: !!redNode?.classList.contains("disabled"),
          cost, costRed,
          selectedAfter: b.selectedCardIndex, bagAfter: (b.selectedBagIndexes || []).slice(),
          stillSkill: !!b.selectedSkillCard });
      }
      return rows;
    });
    // 741 收窄：用户 740 要的是「转换类技能和饰品」置灰；非转换类（弃置/
    // 交牌/置入消耗堆）状态牌是合法手牌，必须能选，否则这些技能卡会失效。
    const CONVERSION_FLAGS = ["succubusFork", "assassinLatex", "demonPoker",
      "crazyShooting", "pakikiGlove", "emilTentacleTrap"];
    const RESTORED_FLAGS = ["bloodPact", "elranaHeal", "elranaBag", "ailengBet",
      "dargalisCarry", "ghoulBreast"];
    const SUIT_ONLY_FLAGS = ["idolKiss", "mariaHonorBlessing", "armyOrder"];
    ck("S3 6 个真转换类技能/饰品选牌态：状态牌拒绝、DOM 置灰、点击后选中态无变化",
      S3.length === 15 && S3.filter(r => CONVERSION_FLAGS.includes(r.flag))
        .every(r => r.cost === false && r.statusDisabled
          && r.selectedAfter === null && r.bagAfter.length === 0 && r.stillSkill),
      S3.filter(r => CONVERSION_FLAGS.includes(r.flag)
        && (r.cost !== false || !r.statusDisabled || r.selectedAfter !== null
          || r.bagAfter.length || !r.stillSkill)));
    ck("S3 741 恢复 6 个非转换类选牌态：状态牌可选、DOM 不置灰、点击后选中态确有变化（740 通用早退曾误伤）",
      S3.filter(r => RESTORED_FLAGS.includes(r.flag)).length === 6
      && S3.filter(r => RESTORED_FLAGS.includes(r.flag)).every(r => r.cost === true)
      && S3.filter(r => RESTORED_FLAGS.includes(r.flag)
        && (r.selectedAfter !== null || r.bagAfter.length > 0 || !r.stillSkill)).length >= 4
      && S3.filter(r => RESTORED_FLAGS.includes(r.flag) && !r.statusDisabled).length >= 5,
      S3.filter(r => RESTORED_FLAGS.includes(r.flag)));
    ck("S3 3 个花色型选牌态按各自花色判据仍拒绝无花色状态牌（不受 741 收窄影响）",
      S3.filter(r => SUIT_ONLY_FLAGS.includes(r.flag)).length === 3
      && S3.filter(r => SUIT_ONLY_FLAGS.includes(r.flag)).every(r => r.cost === false),
      S3.filter(r => SUIT_ONLY_FLAGS.includes(r.flag)));
    ck("S3 置灰只针对状态牌：普通代价牌按各技能自身花色/类型判据仍可选，不误伤正常转换链",
      S3.some(r => r.costRed === true) && S3.some(r => r.costRed === false)
      && S3.filter(r => !["idolKiss", "succubusFork", "crazyShooting", "pakikiGlove",
        "emilTentacleTrap", "assassinLatex", "demonPoker", "mariaHonorBlessing",
        "armyOrder"].includes(r.flag)).every(r => r.costRed === true),
      S3.map(r => ({ flag: r.flag, costRed: r.costRed, redDisabled: r.redDisabled })));

    // ── S4 主动技能/饰品选中后禁止拖拽 ──
    const S4 = await pg.evaluate(async () => {
      const G = window.__740, mk = G.mk;
      const { b, sleep } = await G.fresh({ allyIds: ["emil", "lokar"] });
      const E = b.allies.find(u => u.ref === "emil"), B = b.enemies[0];
      E.stats = { ...(E.stats || {}), speed: 99, handLimit: 30 };
      G.setDeck(E, [mk("我方牌库", "♥")]);
      G.setDeck(B, [mk("敌牌库", "♠")]);
      b.allies.concat(b.enemies).forEach(u => { if (u !== E && u !== B) G.setDeck(u, [mk("备牌", "♠")]); });
      b.phase = 4; b.activeUid = E.uid; b.roundOrder = [E.uid, B.uid];
      const drag = async (active) => {
        E.hand = [mk("红牌", "♥"), mk("黑牌", "♠")];
        b.selectedCardIndex = null;
        b.selectedSkillCard = active
          ? { name: "主动饰品-魅魔钢叉", type: "skill", succubusFork: true } : null;
        window.render();
        const node = document.querySelector(".active-hand [data-card-index='0']");
        const rect = node.getBoundingClientRect();
        const x = rect.left + rect.width / 2, y = rect.top + rect.height / 2;
        node.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true, clientX: x, clientY: y }));
        document.dispatchEvent(new PointerEvent("pointermove", { bubbles: true, clientX: x + 40, clientY: y }));
        // 起手态必须在 pointerup 之前采样：up 里 setTimeout(0) 会清掉 dragged 标记。
        const started = { dragged: node.dataset.dragged === "1",
          ghost: !!document.querySelector(".drag-ghost") };
        document.dispatchEvent(new PointerEvent("pointerup", { bubbles: true, clientX: x + 40, clientY: y }));
        await new Promise(r => setTimeout(r, 60));
        window.render();
        return { active, ...started,
          skill: !!b.selectedSkillCard, selected: b.selectedCardIndex };
      };
      const withActive = await drag(true);
      const noActive = await drag(false);
      return { withActive, noActive };
    });
    ck("S4 点主动技能/饰品后拖拽手牌不再启动（无 dragged / 无 ghost），selectedSkillCard 不被静默取消",
      S4.withActive.active && !S4.withActive.dragged && !S4.withActive.ghost && S4.withActive.skill,
      S4.withActive);
    ck("S4 未选中主动时拖拽仍可用（对照组），修复没有把普通拖拽出牌一并禁掉",
      !S4.noActive.active && S4.noActive.dragged, S4.noActive);

    ck("S5 全程零 JS 错误",
      allErrors.flat().filter(e => !/favicon|net::ERR_FILE_NOT_FOUND/.test(e)).length === 0,
      allErrors.flat().slice(0, 6));
  } catch (e) { fail++; console.log("FATAL " + (e && e.stack || e)); }
  finally { await br.close(); }
  console.log(`\n740 封魔×神影手 / 命运邪眼状态牌 / 转换类置灰 / 主动禁拖拽  ${pass} 通过 / ${fail} 失败`);
  process.exit(fail ? 1 : 0);
})();
