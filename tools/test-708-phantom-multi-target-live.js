// 708 实机：怪盗神影手「先选 1~4 名敌方角色 → 统一发动 → 各选一张手牌偷」。
// 用户口径：不能偷同一个敌人；被选择的敌方角色各选择一张手牌偷，可选择 1 到 4 个。
// 全程真实 publish DOM 点击链（询问按钮 / 敌人节点 / 确定按钮 / 牌背展示 / 跳过按钮）。
process.env.PLAYWRIGHT_BROWSERS_PATH = process.env.PLAYWRIGHT_BROWSERS_PATH || "/data/workspace/.pw-browsers";
const path = require("path");
const { chromium } = require(require.resolve("playwright", { paths: [__dirname, "/data/workspace/repo"] }));
const HELP = require(path.join(__dirname, "..", "tests", "helpers", "preview-game.js"));
const sleep = ms => new Promise(r => setTimeout(r, ms));
let pass = 0, fail = 0;
const ck = (n, ok, d) => { if (ok) { pass++; console.log("OK " + n); } else { fail++; console.log("FAIL " + n + (d !== undefined ? " ← " + JSON.stringify(d).slice(0, 2400) : "")); } };
(async () => {
  const br = await chromium.launch({ headless: true, args: ["--no-sandbox"] });
  const p = await br.newPage({ viewport: { width: 1600, height: 1000 } });
  const errors = HELP.collectErrors(p);
  try {
    await HELP.startRegressionBattle(p);
    const setup = await p.evaluate(async () => {
      const W = window, st = W.state;
      const enemies = (W.GameData.enemies.machine_factory || [])
        .filter(e => e.type === "normal").slice(0, 4);
      await W.BattleSetup().create(st, "machine_factory", () => {}, { test: true,
        allyIds: ["chelsea", "emil", "lokar"], enemies });
      const b = st.battle;
      b.animQueue = []; b.played = []; st.battleLog = []; b.locked = false;
      b.phase = 3; b.activeUid = b.allies.find(u => u.ref === "chelsea").uid;
      b.fateEyePrompt = null; b.chelseaPhantomHand = null; b.chelseaPhantomChoice = null;
      b.chelseaPhantomSlashUids = [];
      const mk = (n, x = {}) => ({ name: n, suit: "♠", type: "tactic",
        uid: "ph" + Math.random().toString(36).slice(2), ...x });
      b.allies.concat(b.enemies).forEach(u => { u.hp = u.maxHp = 5000; u.hand = []; u.intent = 9;
        if (u.pileStats) { u.pileStats.deck = []; u.pileStats.discard = []; }
        u.deck = u.pileStats?.deck || []; u.discard = u.pileStats?.discard || []; });
      const C = b.allies.find(u => u.ref === "chelsea"), E = b.enemies;
      E.forEach((u, i) => { u.hand = [mk("敌牌" + i + "a", { suit: "♠" }),
        mk("敌牌" + i + "b", { suit: "♥", type: "slash" })]; });
      C.pileStats.deck = [mk("摸牌1"), mk("摸牌2"), mk("摸牌3"), mk("摸牌4")];
      C.deck = C.pileStats.deck;
      const q = W.ChelseaDrawPhase.queue(st, C); W.render?.();
      return { q, locked: b.locked, prompt: !!b.chelseaPhantomChoice,
        useBtn: document.querySelectorAll("[data-chelsea-phantom-use]").length,
        skipBtn: document.querySelectorAll("[data-chelsea-phantom-skip]").length,
        normalDraw: W.BattleSystem.turnDrawCount(C),
        enemies: E.map(e => ({ uid: e.uid, name: e.name })), chelsea: C.uid,
        skillText: (W.GameData.characters.find(c => c.id === "chelsea")?.skills || [])
          .find(s => s.name === "怪盗神影手")?.text || "" };
    });
    ck("S1 摸牌阶段询问：发动/跳过按钮可点、正常摸 4 张、界面已锁；描述为 1~4 名各一张",
      setup.q && setup.locked && setup.prompt && setup.useBtn === 1
      && setup.skipBtn === 1 && setup.normalDraw === 4 && setup.enemies.length === 4
      && /1至4名敌方角色，各获得其一张手牌/.test(setup.skillText), setup);
    await p.locator('[data-chelsea-phantom-use]').click();
    await sleep(1000);
    const U = await p.evaluate(() => { const b = window.state.battle;
      const C = b.allies.find(u => u.ref === "chelsea"), p = b.chelseaPhantomHand;
      return { choice: !!b.chelseaPhantomChoice, hand: !!p, stage: p?.stage,
        victims: p?.victims || [], picks: p?.picks, drawn: C.hand.length, locked: b.locked,
        confirmBtn: document.querySelectorAll("[data-chelsea-phantom-confirm]").length,
        confirmDisabled: !!document.querySelector("[data-chelsea-phantom-confirm]")?.disabled,
        doneBtn: document.querySelectorAll("[data-chelsea-phantom-done]").length,
        tip: document.querySelector(".discard-prompt")?.textContent || "",
        reveal: !!b.handReveal }; });
    ck("S2 点发动：少摸一半（4→2）、进入多选挂起、「选择/确定」禁用且无手牌展示",
      !U.choice && U.hand && U.stage === "select" && U.victims.length === 0
      && U.picks === 0 && U.drawn === 2 && U.locked && U.confirmBtn === 1
      && U.confirmDisabled && U.doneBtn === 1 && !U.reveal
      && /选择1至4名敌方角色/.test(U.tip), U);
    const E = setup.enemies;
    const clickEnemy = async i => { await p.locator(`[data-target="${E[i].uid}"]`).first().click(); await sleep(350); };
    const sel = () => p.evaluate(() => { const b = window.state.battle, p = b.chelseaPhantomHand;
      return { stage: p?.stage, victims: p?.victims || [], picks: p?.picks,
        reveal: b.handReveal ? b.handReveal.targetUid : null,
        tip: document.querySelector(".discard-prompt")?.textContent || "",
        confirmDisabled: !!document.querySelector("[data-chelsea-phantom-confirm]")?.disabled }; });
    await clickEnemy(0); const A1 = await sel();
    ck("S3 点第 1 名敌人：只加入被选名单，不弹手牌展示、尚未发动",
      A1.stage === "select" && A1.victims.length === 1 && A1.victims[0] === E[0].uid
      && !A1.reveal && !A1.confirmDisabled && /已选 1\/4 名/.test(A1.tip), A1);
    await clickEnemy(1); const A2 = await sel();
    ck("S4 点第 2 名敌人：名单 2 名，仍停在多选态",
      A2.stage === "select" && A2.victims.length === 2
      && A2.victims[1] === E[1].uid && !A2.reveal, A2);
    await clickEnemy(0); const A3 = await sel();
    ck("S5 再点已选敌人 = 取消选择（不是追加取牌），名单去重",
      A3.stage === "select" && A3.victims.length === 1
      && A3.victims[0] === E[1].uid && !A3.reveal && A3.picks === 0, A3);
    await clickEnemy(0); await clickEnemy(2);
    const A4 = await sel();
    ck("S6 可重新选择取消过的敌人并追加第 3 名，共 3 名不同敌人",
      A4.stage === "select" && A4.victims.length === 3
      && new Set(A4.victims).size === 3
      && [E[1].uid, E[0].uid, E[2].uid].every(u => A4.victims.includes(u))
      && A4.picks === 0 && !A4.reveal, A4);
    await p.locator('[data-chelsea-phantom-confirm]').click();
    await sleep(900);
    const B = await p.evaluate(() => { const b = window.state.battle, p = b.chelseaPhantomHand;
      return { stage: p?.stage, victims: p?.victims || [], queue: p?.queue || [],
        index: p?.index, targetUid: p?.targetUid, picks: p?.picks,
        reveal: b.handReveal ? { mode: b.handReveal.mode, targetUid: b.handReveal.targetUid } : null,
        overlay: document.querySelectorAll(".hand-reveal-overlay").length,
        cards: document.querySelectorAll("[data-hand-reveal-pick]").length,
        locked: b.locked,
        logs: (window.state.battleLog || []).map(String).filter(x => /选择了.*名敌方角色/.test(x)) }; });
    ck("S7 点「选择/确定」统一发动：名单固化为队列，按第 1 名弹 2 张牌背展示",
      B.stage === "pick" && B.queue.length === 3 && B.index === 0
      && B.reveal?.mode === "chelseaPhantom" && B.reveal.targetUid === B.queue[0]
      && B.targetUid === B.queue[0] && B.overlay === 1 && B.cards === 2
      && B.locked && B.picks === 0 && B.logs.length === 1, B);
    // 选牌阶段点同一敌人不得追加偷牌：展示遮罩会先拦住指针事件，
    // 这里直接派发 click 到敌人节点，额外验证逻辑层守卫也拒绝。
    const blocked = await p.evaluate(uid => {
      const node = document.querySelector(`[data-target="${uid}"]`);
      node?.click();
      return { node: !!node, overlay: document.querySelectorAll(".hand-reveal-overlay").length };
    }, E[1].uid);
    await sleep(400);
    const B1 = await sel();
    ck("S8 选牌阶段点同一敌人无效：遮罩拦截 + 逻辑拒绝，队列/展示不变、不重复偷",
      blocked.node && blocked.overlay === 1 && B1.picks === 0
      && B1.stage === "pick" && B1.victims.length === 3
      && B1.reveal === B.queue[0], { blocked, B1 });
    const pickState = () => p.evaluate(() => { const W = window, b = W.state.battle, p = b.chelseaPhantomHand;
      const C = b.allies.find(u => u.ref === "chelsea");
      return { picks: p?.picks, stage: p?.stage, index: p?.index, queue: p?.queue || [],
        reveal: b.handReveal?.targetUid || null, targetUid: p?.targetUid || null,
        hand: !!p, locked: b.locked, phase: b.phase,
        cards: document.querySelectorAll("[data-hand-reveal-pick]").length,
        CHand: C.hand.map(c => c.name),
        dex: (W.state.battleLog || []).map(String).filter(x => /的盗贼灵巧发动/.test(x)).length,
        slashUids: (b.chelseaPhantomSlashUids || []).length,
        stealEvents: (b.animQueue || []).filter(e => e.type === "stealCard").length,
        stealLogs: (W.state.battleLog || []).map(String).filter(x => /的怪盗神影手获得.*一张手牌/.test(x)).length,
        logs: (W.state.battleLog || []).map(String).filter(x => /共获得|各获得其一张|选择了.*名/.test(x)) }; });
    // 718 夹具同步：偷到牌后下一个选牌弹窗要等移牌 + 灵巧摸牌动画播完才出现，
    // 固定 sleep 会误判，改为按 DOM/挂起态等待，再等动画 idle。
    const waitAfterPick = async prevPicks => {
      await p.waitForFunction(n => {
        const b = window.state.battle, p = b.chelseaPhantomHand;
        return (b.handReveal?.mode === "chelseaPhantom" && (p?.picks || 0) > n)
          || !p;
      }, prevPicks, { timeout: 20000 });
      await p.evaluate(() => window.BattleEffects.whenIdle());
    };
    await p.evaluate(() => window.BattleEffects.whenIdle());
    await p.locator('[data-hand-reveal-pick="1"]').click();
    await waitAfterPick(0);
    const P1 = await pickState();
    ck("S9 第 1 名敌人选 1 张：确实偷到杀牌 + 灵巧 1 次 + 免淫气资格 + 飞牌；自动弹第 2 名",
      P1.picks === 1 && P1.stage === "pick" && P1.index === 1
      && P1.reveal === P1.queue[1] && P1.cards === 2
      && P1.CHand.includes("敌牌1b") && P1.dex === 1
      && P1.slashUids === 1 && P1.stealLogs === 1
      && P1.stealEvents === 0, P1); // 718：等动画 idle 后 stealCard 事件已播完消费
    await p.evaluate(() => window.BattleEffects.whenIdle());
    await p.locator('[data-hand-reveal-pick="1"]').click();
    await waitAfterPick(1);
    const P2 = await pickState();
    ck("S10 第 2 名敌人选 1 张：灵巧累计 2 次、飞牌 2 条；自动弹第 3 名",
      P2.picks === 2 && P2.index === 2 && P2.reveal === P2.queue[2]
      && P2.CHand.includes("敌牌0b") && P2.dex === 2 && P2.stealLogs === 2, P2);
    await p.evaluate(() => window.BattleEffects.whenIdle());
    await p.locator('[data-hand-reveal-pick="1"]').click();
    await p.waitForFunction(() => !window.state.battle?.chelseaPhantomHand,
      null, { timeout: 20000 }).catch(() => {});
    await p.evaluate(() => window.BattleEffects.whenIdle());
    const P3 = await pickState();
    const hands = await p.evaluate(en => en.map(x => {
      const u = window.state.battle.allies.concat(window.state.battle.enemies).find(v => v.uid === x.uid);
      return { name: u?.name, hand: u?.hand?.map(c => c.name) || [] };
    }), E);
    ck("S11 第 3 名选完自动收口：挂起清空、解锁、进入出牌阶段、战报「共获得3张手牌」",
      !P3.hand && !P3.locked && P3.phase === 4 && P3.dex === 3
      && P3.logs.some(x => /共获得3张手牌/.test(x)), P3);
    ck("S12 每名被选敌人恰被取 1 张（剩余 1 张），未选中的敌人 2 张未动",
      hands[0].hand.length === 1 && hands[1].hand.length === 1
      && hands[2].hand.length === 1 && hands[3].hand.length === 2, hands);
    // 跳过路径
    const skip = await p.evaluate(() => { const W = window, st = W.state, b = st.battle;
      const C = b.allies.find(u => u.ref === "chelsea");
      b.locked = false; b.chelseaPhantomHand = null; b.chelseaPhantomChoice = null;
      delete b._chelseaDrawPhaseToken;
      st.battleLog = []; C.hand = [];
      const mk = (n, x = {}) => ({ name: n, suit: "♠", type: "tactic",
        uid: "sk" + Math.random().toString(36).slice(2), ...x });
      C.pileStats.deck = [1, 2, 3, 4].map(i => mk("跳牌" + i));
      C.deck = C.pileStats.deck;
      const q = W.ChelseaDrawPhase.queue(st, C); W.render?.();
      return { q, skipBtn: document.querySelectorAll("[data-chelsea-phantom-skip]").length }; });
    ck("S13 跳过路径按钮可点", skip.q && skip.skipBtn === 1, skip);
    await p.locator('[data-chelsea-phantom-skip]').click();
    await sleep(1000);
    const S = await p.evaluate(() => { const b = window.state.battle;
      const C = b.allies.find(u => u.ref === "chelsea");
      return { drawn: C.hand.length, hand: !!b.chelseaPhantomHand,
        choice: !!b.chelseaPhantomChoice,
        logs: (window.state.battleLog || []).map(String).filter(x => /神影手|跳过/.test(x)) }; });
    ck("S14 点跳过：正常摸 4 张、不进选敌态、写跳过战报",
      S.drawn === 4 && !S.hand && !S.choice && S.logs.some(x => /跳过/.test(x)), S);
    // 选满 4 名自动发动
    const full = await p.evaluate(async () => {
      const W = window, st = W.state, b = st.battle, C = b.allies.find(u => u.ref === "chelsea");
      b.locked = false; b.chelseaPhantomHand = null; b.chelseaPhantomChoice = null;
      delete b._chelseaDrawPhaseToken; st.battleLog = []; C.hand = [];
      const mk = (n, x = {}) => ({ name: n, suit: "♠", type: "tactic",
        uid: "f4" + Math.random().toString(36).slice(2), ...x });
      C.pileStats.deck = [1, 2, 3, 4].map(i => mk("满选牌" + i)); C.deck = C.pileStats.deck;
      b.enemies.forEach((u, i) => { u.hand = [mk("满敌" + i + "a"), mk("满敌" + i + "b", { type: "slash", suit: "♥" })]; });
      const q = W.ChelseaDrawPhase.queue(st, C); W.render?.();
      return { q, uids: b.enemies.map(u => u.uid) };
    });
    await p.locator('[data-chelsea-phantom-use]').click(); await sleep(800);
    for (const uid of full.uids) { await p.locator(`[data-target="${uid}"]`).first().click(); await sleep(220); }
    const F = await p.evaluate(() => { const b = window.state.battle, p = b.chelseaPhantomHand;
      return { stage: p?.stage, victims: p?.victims || [], queue: p?.queue || [],
        index: p?.index, reveal: b.handReveal?.targetUid || null,
        cards: document.querySelectorAll("[data-hand-reveal-pick]").length }; });
    ck("S15 选满 4 名自动统一发动：4 个不同敌人、从第 1 名开始逐敌展示",
      F.stage === "pick" && F.victims.length === 4 && new Set(F.victims).size === 4
      && F.queue.length === 4 && F.index === 0 && F.reveal === F.queue[0] && F.cards === 2, F);
    // 同一敌人不可偷第 2 张：依次选完后核验每敌只掉 1 张
    for (let i = 0; i < 4; i++) {
      await p.waitForFunction(uid => {
        const b = window.state.battle;
        return b.handReveal?.mode === "chelseaPhantom" && b.handReveal.targetUid === uid
          || !b.chelseaPhantomHand;
      }, full.uids[i], { timeout: 10000 });
      if (!(await p.evaluate(() => !!window.state.battle.chelseaPhantomHand))) break;
      await p.evaluate(() => window.BattleEffects.whenIdle());
    await p.locator('[data-hand-reveal-pick="1"]').click();
      await sleep(450);
    }
    await sleep(1400);
    const G = await p.evaluate(() => { const b = window.state.battle;
      return { picks: b.chelseaPhantomHand?.picks ?? null, hand: !!b.chelseaPhantomHand,
        phase: b.phase, dex: (window.state.battleLog || []).map(String).filter(x => /的盗贼灵巧发动/.test(x)).length,
        enemyHands: b.enemies.map(e => e.hand.length),
        log: (window.state.battleLog || []).map(String).find(x => /共获得/.test(x)) || "" }; });
    ck("S16 4 名敌人各偷 1 张、灵巧 4 次、共获得4张收口；无敌人被偷 2 张",
      G.hand === false && G.phase === 4 && G.dex === 4
      && G.enemyHands.every(n => n === 1) && /共获得4张手牌/.test(G.log), G);
    // 1 / 2 名场景：把「指定 1 至 4 名」四档全部走完（3、4 名见上）。
    const smallRun = async count => {
      const setup2 = await p.evaluate(async () => {
        const W = window, st = W.state, b = st.battle;
        const C = b.allies.find(u => u.ref === "chelsea");
        b.locked = false; b.chelseaPhantomHand = null; b.chelseaPhantomChoice = null;
        b.fateEyePrompt = null; b.handReveal = null;
        delete b._chelseaDrawPhaseToken;
        st.battleLog = []; b.animQueue = []; b.phase = 3; b.activeUid = C.uid;
        C.hand = []; C.chelseaPhantomActive = false;
        const mk = (n, x = {}) => ({ name: n, suit: "♠", type: "tactic",
          uid: "sm" + Math.random().toString(36).slice(2), ...x });
        C.pileStats.deck = [1, 2, 3, 4].map(i => mk("小摸" + i)); C.deck = C.pileStats.deck;
        b.enemies.forEach((u, i) => { u.hand = [mk("小敌" + i + "a"),
          mk("小敌" + i + "b", { type: "slash", suit: "♥" })]; });
        const q = W.ChelseaDrawPhase.queue(st, C); W.render?.();
        return { q, uids: b.enemies.map(u => u.uid) };
      });
      await p.locator('[data-chelsea-phantom-use]').click(); await sleep(700);
      for (let i = 0; i < count; i++) {
        await p.locator(`[data-target="${setup2.uids[i]}"]`).first().click(); await sleep(250);
      }
      await p.locator('[data-chelsea-phantom-confirm]').click(); await sleep(700);
      for (let i = 0; i < count; i++) {
        await p.waitForFunction(({ uid, idx }) => {
          const b = window.state.battle, prompt = b.chelseaPhantomHand;
          return b.handReveal?.mode === "chelseaPhantom" && b.handReveal.targetUid === uid
            && prompt?.index === idx && !!document.querySelector("[data-hand-reveal-pick]");
        }, { uid: setup2.uids[i], idx: i }, { timeout: 20000 });
        await p.evaluate(() => window.BattleEffects.whenIdle());
    await p.locator('[data-hand-reveal-pick="1"]').click(); await sleep(600);
      }
      await sleep(1400);
      await p.waitForFunction(() => window.state.battle.phase === 4,
        null, { timeout: 8000 }).catch(() => {});
      return p.evaluate(() => { const b = window.state.battle;
        return { hand: !!b.chelseaPhantomHand, locked: b.locked, phase: b.phase,
          dex: (window.state.battleLog || []).map(String).filter(x => /的盗贼灵巧发动/.test(x)).length,
          enemyHands: b.enemies.map(e => e.hand.length),
          log: (window.state.battleLog || []).map(String).find(x => /共获得/.test(x)) || "" }; });
    };
    const R1 = await smallRun(1);
    ck("S17 指定 1 名敌方角色：只偷该角色 1 张、灵巧 1 次、共获得1张收口",
      !R1.hand && !R1.locked && R1.phase === 4 && R1.dex === 1
      && R1.enemyHands[0] === 1 && R1.enemyHands.slice(1).every(n => n === 2)
      && /共获得1张手牌/.test(R1.log), R1);
    const R2 = await smallRun(2);
    ck("S18 指定 2 名敌方角色：各偷 1 张、灵巧 2 次、共获得2张收口",
      !R2.hand && !R2.locked && R2.phase === 4 && R2.dex === 2
      && R2.enemyHands.slice(0, 2).every(n => n === 1)
      && R2.enemyHands.slice(2).every(n => n === 2)
      && /共获得2张手牌/.test(R2.log), R2);
    const bad = HELP.relevantErrors(errors).filter(e => !/favicon|404|ERR_FILE_NOT_FOUND/.test(e));
    ck("S19 全程零 JS 错误", bad.length === 0, bad);
  } catch (e) { console.log("FATAL " + String(e.stack || e).slice(0, 3000)); fail++; }
  finally { await br.close(); }
  console.log("\n708 神影手多选/统一发动/各偷一张实机  " + pass + " 通过 / " + fail + " 失败");
  if (fail) process.exit(1);
})();
