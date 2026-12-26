// 684 交牌类技能/饰品 × 盗贼灵巧 + 神影手/搬运移牌动画 · 真实 publish 浏览器实机。
// 覆盖：全库角色间移牌统一挂点（责任心 / 解答迷惑 / 拷贝魔眼 / 凯瑟琳窃取 /
// 吸魔邪眼摸牌重定向）、固定接收者链的挂点接通（spy）、以及两条动画真实
// BattleEffectEventRunner 落位（DOM 飞牌 / _pendingDraw 清除 / 手牌显示）。
process.env.PLAYWRIGHT_BROWSERS_PATH = process.env.PLAYWRIGHT_BROWSERS_PATH || "/data/workspace/.pw-browsers";
const path = require("path");
const { chromium } = require(require.resolve("playwright", { paths: [__dirname, "/data/workspace/repo"] }));
const HELP = require(path.join(__dirname, "..", "tests", "helpers", "preview-game.js"));
let pass = 0, fail = 0;
const ck = (n, ok, d) => { if (ok) { pass++; console.log("OK " + n); } else { fail++; console.log("FAIL " + n + (d !== undefined ? " <- " + JSON.stringify(d).slice(0, 1800) : "")); } };
(async () => {
  const br = await chromium.launch({ headless: true, args: ["--no-sandbox"] });
  const p = await br.newPage({ viewport: { width: 1600, height: 1000 } });
  const errors = HELP.collectErrors(p);
  try {
    await HELP.startRegressionBattle(p);
    const O = await p.evaluate(async () => {
      const W = window, st = W.state, out = {};
      const enemies = (W.GameData.enemies.machine_factory || []).filter(e => e.type === "normal").slice(0, 3);
      await W.BattleSetup().create(st, "machine_factory", () => {}, { test: true,
        allyIds: ["dargalis", "chelsea", "lokar", "virtual_dragon_sword"], enemies });
      const b = st.battle;
      b.phase = 4; b.locked = false; b.animQueue = []; b.reactionQueue = null; b.played = [];
      const D = b.allies.find(u => u.ref === "dargalis"),
        C = b.allies.find(u => u.ref === "chelsea"),
        L = b.allies.find(u => u.ref === "lokar"),
        S = b.allies.find(u => u.ref === "virtual_dragon_sword"), E = b.enemies;
      const mk = (n, x = {}) => ({ name: n, suit: "♠", type: "slash",
        uid: "q" + Math.random().toString(36).slice(2), ...x });
      const all = () => b.allies.concat(b.enemies);
      const reset = () => {
        b.animQueue = []; b.played = []; st.battleLog = []; b.locked = false;
        all().forEach(u => { u.hp = u.maxHp = 5000; u.block = 0; u.statuses = [];
          u.hand = []; u.intent = 9; u.usedDargalisCarry = false;
          u.chelseaPhantomActive = false; u.dargalisBackpackBonus = 0; });
        delete b.chelseaPhantomHand; delete b.risaEye; delete b.cadicisResponsibility;
        delete b.wendyTutorPicker; delete b.edisCopyQueue;
      };
      const dex = () => (st.battleLog || []).map(String).filter(x => /的盗贼灵巧发动/.test(x)).length;
      const spyOn = () => { const spy = [], orig = W.ChelseaSkills.onHandGained;
        W.ChelseaSkills.onHandGained = (s, u, f, c) => { spy.push({ u: u?.ref || u?.uid,
          f: f?.ref || f?.uid, n: (Array.isArray(c) ? c : [c]).filter(Boolean).length });
          return orig(s, u, f, c); };
        return { spy, off: () => { W.ChelseaSkills.onHandGained = orig; } }; };
      const runner = W.BattleEffectEventRunner(W.BattleEffectHandlers);
      const runFlight = async (ev, cls) => {
        b.animQueue.splice(b.animQueue.indexOf(ev), 1);
        let maxDom = 0;
        const poll = setInterval(() => { maxDom = Math.max(maxDom,
          document.querySelectorAll("." + cls).length); }, 20);
        await runner.runEvent(st, ev, () => {}, () => {}, () => true);
        clearInterval(poll);
        return maxDom;
      };

      // ── A 神影手 stealCard 真实移牌动画 ──
      reset(); b.activeUid = C.uid;
      E[0].hand = [mk("神影手目标牌")];
      b.chelseaPhantomHand = { unitUid: C.uid, picks: 0 };
      const took = W.ChelseaSkills.takeFrom(st, E[0].uid, { quiet: true });
      const steals = b.animQueue.filter(e => e.type === "stealCard");
      out.phantom = { took, events: steals.length,
        from: steals[0]?.fromUid, to: steals[0]?.toUid,
        pendingBefore: !!steals[0]?.cards?.[0]?._pendingDraw };
      if (steals.length) {
        const ev = steals[0];
        out.phantom.maxDom = await runFlight(ev, "steal-card-fly");
        out.phantom.pendingAfter = !!ev.cards[0]._pendingDraw;
        out.phantom.inChelsea = C.hand.includes(ev.cards[0]);
        out.phantom.dex = dex();
      }

      // ── B 异次元搬运 giveCards 真实移牌动画（整批 2 张、stagger:0）──
      reset(); D.hand = [mk("搬运动画A"), mk("搬运动画B")];
      b.activeUid = D.uid; b.phase = 4;
      const idx = W.UICommon.skillsOf(D).findIndex(s => s.name === "异次元搬运");
      const sel = W.BattleSystem.selectSkill(st, idx);
      W.BattleSystem.selectCard(st, 0); W.BattleSystem.selectCard(st, 1);
      W.BattleSystem.chooseTarget(st, C.uid); W.BattleSystem.playSelectedCard(st);
      const gives = b.animQueue.filter(e => e.type === "giveCards");
      out.carry = { sel, events: gives.length, count: gives[0]?.count,
        stagger: gives[0]?.stagger, from: gives[0]?.fromUid, to: gives[0]?.toUid,
        pendingBefore: gives[0]?.cards?.map(c => !!c._pendingDraw) };
      if (gives.length) {
        const ev = gives[0];
        out.carry.maxDom = await runFlight(ev, "give-card-fly");
        out.carry.pendingAfter = ev.cards.map(c => !!c._pendingDraw);
        out.carry.inChelsea = ev.cards.filter(c => C.hand.includes(c)).length;
        out.carry.dex = dex();
      }

      // ── C 责任心：接收者可为切尔西 ──
      reset();
      const spyC = spyOn();
      L.hand = [mk("责任交牌")];
      b.cadicisResponsibility = { cadicisUid: L.uid, targetUid: C.uid,
        count: 1, remaining: 1, actorUid: E[0].uid,
        card: { name: "杀（普攻）", type: "slash" } };
      // 上面搬运真实链启动过 BattleEffects.play/drain，getter 只读，用 cancel 复位
      // 使 promptVisible 判据与真实挂起态一致（纯探针环境，不改产品语义）。
      W.BattleEffects.cancel(st);
      b.locked = true;  // 与 beforeKillTargeted 的真实挂起态一致
      const respVis = W.CadicisResponsibility.responsibilityVisible(b);
      const resp = W.CadicisResponsibility.resolveResponsibility(st, 0);
      out.responsibility = { ret: resp, respVis, diag: {
        hasPrompt: !!b.cadicisResponsibility, qLen: b.animQueue?.length,
        animating: W.BattleEffects?.animating, draining: W.BattleEffects?.draining,
        pv: W.BattleLines?.promptVisible?.(b, "cadicisResponsibility") },
        spy: spyC.spy.slice(),
        cHand: C.hand.map(c => c.name), dex: dex(),
        give: b.animQueue.filter(e => e.type === "giveCards").length };
      spyC.off();

      // ── D 凯瑟琳【窃取】：敌方牌转交切尔西 ──
      reset();
      const spyD = spyOn();
      E[0].hand = [mk("窃取目标牌")];
      const stealRet = W.CatherineSkills.resolveSteal(st, L, E[0],
        { receiverUid: C.uid }, E[0].hand[0]);
      out.steal = { ret: stealRet, spy: spyD.spy.slice(),
        cHand: C.hand.map(c => c.name), dex: dex(),
        anim: b.animQueue.filter(e => e.type === "stealCard").length };
      spyD.off();

      // ── E 解答迷惑：生成临时牌交给切尔西 ──
      reset();
      const spyE = spyOn();
      b.wendyTutorPicker = { uid: L.uid, cardName: null };
      const pool = W.WendySkills.tutorPool(st);
      const pickedName = pool[0]?.name;
      const first = W.WendySkills.chooseTutorCard(st, pickedName);
      const second = W.WendySkills.chooseTutorCard(st, pickedName, C.uid);
      out.tutor = { pickedName, first, second, spy: spyE.spy.slice(),
        cHand: C.hand.map(c => c.name), dex: dex(),
        give: b.animQueue.filter(e => e.type === "giveCards").length };
      spyE.off();

      // ── F 拷贝魔眼：复制牌给切尔西 ──
      reset();
      const spyF = spyOn();
      const copy = mk("拷贝牌");
      b.edisCopyQueue = [{ targetUid: C.uid, actorUid: L.uid, card: copy }];
      W.EdisSkills.flushCopies(st);
      out.copy = { spy: spyF.spy.slice(), cHand: C.hand.map(c => c.name),
        dex: dex(), gain: b.animQueue.filter(e => e.type === "gainCards").length };
      spyF.off();

      // ── G 吸魔邪眼摸牌重定向（交牌型）到切尔西 ──
      reset();
      const spyG = spyOn();
      b.phase = 4; b.activeUid = L.uid;
      b.risaEye = { targetUid: L.uid, ownerUid: C.uid };
      L.deck = [mk("被转交A"), mk("被转交B")];
      const drawSig = W.BattleSystem.draw(L, 2, b);
      out.redirect = { spy: spyG.spy.slice(), cHand: C.hand.map(c => c.name),
        lHand: L.hand.map(c => c.name), dex: dex(),
        redirected: drawSig?.redirected,
        drawBatch: b.animQueue.filter(e => e.type === "drawBatch").length };
      spyG.off();

      // ── H 固定接收者链：挂点接通（spy 记录转发），非切尔西不触发灵巧 ──
      reset();
      const spyH = [];
      const origH = W.NoaCharmSkills.onHandGained;
      W.NoaCharmSkills.onHandGained = (s, u, f, c) => { spyH.push({ u: u?.ref || u?.uid,
        f: f?.ref || f?.uid, n: (Array.isArray(c) ? c : [c]).filter(Boolean).length });
        return origH(s, u, f, c); };
      // 魅魔吸精术（凋零者固定接收者）
      E[0].hand = [mk("吸精牌")]; E[0].gender = "male";
      S.ai = "ruins_witherer";  // 探针构造：令【魅魔吸精术】条件成立
      W.RuinsWithererSkills?.afterDamage?.(st, S, E[0],
        { type: "tactic", name: "魅魔吸精术测试牌" }, 10, null);
      delete S.ai;
      const withererSpy = spyH.length;
      W.NoaCharmSkills.onHandGained = origH;
      out.fixed = { withererHook: withererSpy, dex: dex(),
        sample: spyH.slice(0, 3) };
      out.api = { runner: typeof runner.runEvent,
        handlers: typeof W.BattleEffectHandlers,
        onHandGained: typeof W.NoaCharmSkills.onHandGained };
      return out;
    });
    const { phantom, carry, responsibility, steal, tutor, copy, redirect, fixed, api } = O;
    ck("S1 怪盗神影手有真实 stealCard 移牌动画：飞行 DOM 出现、落位清待定标记、牌进切尔西手、灵巧 1 次",
      phantom.took === true && phantom.events === 1
      && phantom.from !== phantom.to && phantom.pendingBefore === true
      && phantom.maxDom >= 1 && phantom.pendingAfter === false
      && phantom.inChelsea === true && phantom.dex === 1, phantom);
    ck("S2 异次元搬运有真实 giveCards 整批动画：2 张同时飞、stagger:0、落位全清、灵巧 2 次",
      carry.sel === true && carry.events === 1 && carry.count === 2
      && carry.stagger === 0 && carry.pendingBefore.join() === "true,true"
      && carry.maxDom >= 2 && carry.pendingAfter.join() === "false,false"
      && carry.inChelsea === 2 && carry.dex === 2, carry);
    ck("S3 指挥官责任交牌给切尔西：挂点转发、灵巧摸 1 张、giveCards 动画入队",
      responsibility.ret === true
      && responsibility.spy.some(x => x.u === "chelsea" && x.n === 1)
      && responsibility.dex === 1 && responsibility.give === 1
      && responsibility.cHand.length === 2, responsibility);
    ck("S4 凯瑟琳【窃取】把敌方牌转交切尔西：挂点转发、灵巧、stealCard 动画",
      steal.ret === true && steal.spy.some(x => x.u === "chelsea" && x.n === 1)
      && steal.dex === 1 && steal.anim === 1 && steal.cHand.length === 2, steal);
    ck("S5 温蒂【解答迷惑】交给切尔西：生成临时牌 + 挂点转发 + 灵巧 + giveCards",
      !!tutor.pickedName && tutor.first === true && tutor.second === true
      && tutor.spy.some(x => x.u === "chelsea" && x.n === 1)
      && tutor.dex === 1 && tutor.give === 1, tutor);
    ck("S6 伊迪斯【拷贝魔眼】复制牌给切尔西：挂点转发 + 灵巧 + gainCards",
      copy.spy.some(x => x.u === "chelsea" && x.n === 1)
      && copy.dex === 1 && copy.gain === 1, copy);
    ck("S7 吸魔邪眼摸牌重定向（交牌型）到切尔西：只转发灵巧、2 张牌落切尔西手",
      redirect.spy.some(x => x.u === "chelsea" && x.n === 2)
      && redirect.cHand.length === 4 && redirect.lHand.length === 0
      && redirect.dex === 2 && redirect.drawBatch >= 1, redirect);
    ck("S8 固定接收者链的挂点也接通（魅魔吸精术转发生效）；接收者非切尔西时灵巧本就不触发",
      fixed.withererHook >= 1 && fixed.dex === 0, fixed);
    ck("S9 真实动画处理器与统一挂点装配齐备", api.runner === "function"
      && api.handlers === "object" && api.onHandGained === "function", api);
    const bad = HELP.relevantErrors(errors);
    ck("S10 真实链零 JS 错误", bad.length === 0, bad);
  } catch (e) { console.log("FATAL " + String(e.stack || e).slice(0, 2500)); fail++; }
  finally { await br.close(); }
  console.log("\n684 交牌类技能/饰品 × 盗贼灵巧 + 移牌动画实机  " + pass + " 通过 / " + fail + " 失败");
  if (fail) process.exit(1);
})();
