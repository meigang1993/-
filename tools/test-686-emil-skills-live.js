// 686 埃米尔三技能真实 publish 实机：命运邪眼改判（挂起/点牌/跳过/敌我判定）、
// 触手陷阱（真实出牌链/限一次/敌方来源牌归属守恒）、触手爱抚（快乐复合伤害/敏感/摸2）。
process.env.PLAYWRIGHT_BROWSERS_PATH = process.env.PLAYWRIGHT_BROWSERS_PATH || "/data/workspace/.pw-browsers";
const path = require("path");
const { chromium } = require(require.resolve("playwright", { paths: [__dirname, "/data/workspace/repo"] }));
const HELP = require(path.join(__dirname, "..", "tests", "helpers", "preview-game.js"));
const sleep = ms => new Promise(r => setTimeout(r, ms));
let pass = 0, fail = 0;
const ck = (n, ok, d) => { if (ok) { pass++; console.log("OK " + n); } else { fail++; console.log("FAIL " + n + (d !== undefined ? " ← " + JSON.stringify(d).slice(0, 1400) : "")); } };
(async () => {
  const br = await chromium.launch({ headless: true, args: ["--no-sandbox"] });
  const p = await br.newPage({ viewport: { width: 1600, height: 1000 } });
  const errors = HELP.collectErrors(p);
  try {
    await HELP.startRegressionBattle(p);
    const A = await p.evaluate(async () => {
      const W = window, st = W.state, out = {};
      const enemies = (W.GameData.enemies.machine_factory || []).filter(e => e.type === "normal").slice(0, 2);
      await W.BattleSetup().create(st, "machine_factory", () => {}, { test: true,
        allyIds: ["emil", "chelsea", "lokar"], enemies });
      const b = st.battle, E = b.allies.find(u => u.ref === "emil"), F = b.enemies;
      b.phase = 4; b.locked = false; b.animQueue = []; b.reactionQueue = null;
      const mk = (n, x = {}) => ({ name: n, suit: "♠", type: "tactic",
        uid: "k" + Math.random().toString(36).slice(2), ...x });
      const all = () => b.allies.concat(b.enemies);
      const clear = () => {
        b.animQueue = []; b.played = []; st.battleLog = []; b.locked = false;
        b.fateEyePrompt = null; b.selectedCardIndex = null; b.selectedSkillCard = null;
        b.pendingTargetUid = null;
        all().forEach(u => { u.hp = u.maxHp = 5000; u.hand = []; u.discard = [];
          u.consumed = []; u.statuses = []; u.intent = 9;
          if (u.pileStats) { u.pileStats.discard = []; u.pileStats.consumed = []; }
          delete u.usedEmilTentacleTrap; delete u.skipPlayPhase; delete u.noResponse;
          u.stats.attack = 3; u.stats.magic = 3; u.tempAttack = 0; u.tempMagic = 0; });
      };
      const stun = id => ({ name: "眩晕", type: "status", statusKey: "stun",
        stun: true, suit: "", uid: id, void: true });
      // ── A 命运邪眼：敌方眩晕判定前挂起 → 真实 DOM 点红牌改判 ──
      clear(); F[0].hand = [stun("stA")]; F[0].deck = [mk("黑判定", { suit: "♠" })];
      E.hand = [mk("红手牌", { suit: "♥" }), mk("蓝手牌", { suit: "♣" })];
      W.BattleStatusCards.judgement(st, F[0]);
      out.eyeOffer = { prompt: !!b.fateEyePrompt, locked: b.locked,
        key: b.fateEyePrompt?.statusKey, anim: b.animQueue.length };
      return out;
    });
    ck("S1 判定牌生效前挂起命运邪眼：任意角色判定都可改判、原牌未生效",
      A.eyeOffer.prompt && A.eyeOffer.locked && A.eyeOffer.key === "stun"
      && A.eyeOffer.anim === 0, A.eyeOffer);
    await p.evaluate(() => window.render?.());
    const dom = await p.locator(".active-hand .fate-eye-pickable").count();
    const skipBtn = await p.locator("[data-fate-eye-skip]").count();
    const overlay = await p.locator(".manual-dodge-overlay").count();
    ck("S2 700 手牌区选择已有卡牌：埃米尔两张手牌可点、无不发动遮罩弹窗、跳过按钮在位", dom === 2 && skipBtn === 1 && overlay === 0, { dom, skipBtn, overlay });
    await p.locator('.active-hand [data-card-index="0"]').click();
    await sleep(200);
    const B = await p.evaluate(() => {
      const W = window, st = W.state, b = st.battle;
      const E = b.allies.find(u => u.ref === "emil"), F = b.enemies;
      return { prompt: !!b.fateEyePrompt, locked: b.locked,
        anim: b.animQueue.filter(e => e.type === "judgement").map(e => ({ suit: e.suit, name: e.name, success: e.success })),
        skip: !!F[0].skipPlayPhase, eHand: E.hand.map(c => c.name),
        eyeLogs: st.battleLog.filter(x => /命运邪眼/.test(String(x))),
        caressLogs: st.battleLog.filter(x => /触手爱抚/.test(String(x))),
        judgeLogs: st.battleLog.filter(x => /眩晕判定/.test(String(x))) };
    });
    ck("S3 真实点牌改判：判定按♥红手牌结算（stun 失败）、挂起与锁释放、判定失败不触发爱抚",
      !B.prompt && !B.locked && B.anim.length === 1 && B.anim[0].suit === "♥"
      && B.anim[0].name === "红手牌" && B.anim[0].success === false
      && !B.skip && B.eyeLogs.length >= 1 && B.caressLogs.length === 0
      && B.judgeLogs.some(x => /未触发/.test(String(x))), B);
    // ── 跳过改判 + 我方角色判定同样可改判 ──
    const C = await p.evaluate(async () => {
      const W = window, st = W.state, b = st.battle;
      const E = b.allies.find(u => u.ref === "emil"), F = b.enemies;
      const mk = (n, x = {}) => ({ name: n, suit: "♠", type: "tactic",
        uid: "m" + Math.random().toString(36).slice(2), ...x });
      b.allies.concat(b.enemies).forEach(u => { u.hand = []; u.discard = []; u.consumed = [];
        u.statuses = []; u.hp = u.maxHp = 5000; delete u.skipPlayPhase; });
      b.animQueue = []; st.battleLog = []; b.fateEyePrompt = null; b.locked = false;
      F[1].hand = [{ name: "眩晕", type: "status", statusKey: "stun", stun: true,
        suit: "", uid: "stB", void: true }];
      F[1].deck = [mk("黑判定2", { suit: "♠" })];
      E.hand = [mk("无关牌", { suit: "♣" })];
      W.BattleStatusCards.judgement(st, F[1]);
      const offered = !!b.fateEyePrompt;
      await W.render?.();
      return { offered, skipDom: !!document.querySelector("[data-fate-eye-skip]") };
    });
    ck("S4 跳过改判入口在位；改判是可选发动（不强制消耗手牌）",
      C.offered && C.skipDom, C);
    await p.locator("[data-fate-eye-skip]").click();
    await sleep(200);
    const D = await p.evaluate(() => {
      const W = window, st = W.state, b = st.battle, F = b.enemies;
      return { prompt: !!b.fateEyePrompt, locked: b.locked,
        anim: b.animQueue.filter(e => e.type === "judgement").map(e => ({ suit: e.suit, success: e.success })),
        skip: !!F[1].skipPlayPhase,
        eHand: b.allies.find(u => u.ref === "emil").hand.map(c => c.name),
        judgeLogs: st.battleLog.filter(x => /眩晕判定/.test(String(x))),
        caressLogs: st.battleLog.filter(x => /触手爱抚/.test(String(x))) };
    });
    ck("S5 点不发动：原黑判定牌生效（眩晕跳过出牌）、不改判牌不动、判定成功触发爱抚摸2",
      !D.prompt && !D.locked && D.judgeLogs.some(x => /跳过出牌阶段/.test(String(x)))
      && D.skip && D.eHand.includes("无关牌") && D.eHand.length === 3
      && D.caressLogs.length >= 1, D);
    // ── 触手陷阱：真实技能栏→点红牌→点敌人→出牌 ──
    const E = await p.evaluate(async () => {
      const W = window, st = W.state, b = st.battle, out = {};
      const emil = b.allies.find(u => u.ref === "emil"), F = b.enemies;
      const mk = (n, x = {}) => ({ name: n, suit: "♠", type: "tactic",
        uid: "t" + Math.random().toString(36).slice(2), ...x });
      b.allies.concat(b.enemies).forEach(u => { u.hand = []; u.discard = [];
        u.consumed = []; u.statuses = []; u.hp = u.maxHp = 5000;
        delete u.usedEmilTentacleTrap; delete u.skipPlayPhase;
        if (u.pileStats) { u.pileStats.discard = []; u.pileStats.consumed = []; } });
      b.animQueue = []; st.battleLog = []; b.locked = false; b.phase = 4;
      b.selectedCardIndex = null; b.selectedSkillCard = null; b.pendingTargetUid = null;
      b.activeUid = emil.uid;
      emil.hand = [mk("敌源红", { suit: "♥", stolenFromUid: F[0].uid, originSide: "enemy" }),
        mk("自红", { suit: "♦" }), mk("黑牌", { suit: "♣" })];
      const idx = W.UICommon.skillsOf(emil).findIndex(s => s.name === "触手陷阱");
      out.idx = idx;
      out.sel = W.BattleSystem.selectSkill(st, idx);
      out.card = b.selectedSkillCard?.name;
      out.black = W.BattleSystem.selectCard(st, 2);  // 黑牌不该被选中为代价
      out.red = W.BattleSystem.selectCard(st, 0);
      out.index = b.selectedCardIndex;
      out.target = W.BattleSystem.chooseTarget(st, F[1].uid);
      out.played = W.BattleSystem.playSelectedCard(st);
      out.used = !!emil.usedEmilTentacleTrap;
      out.f1Hand = F[1].hand.map(c => c.name);
      out.enemyPile = (F[0].pileStats?.discard || []).map(c => ({ name: c.name,
        origin: c.originSide, stolen: !!c.stolenFromUid }));
      out.allyPile = (emil.pileStats?.discard || []).map(c => c.name);
      out.blocked = W.SkillOncePerTurn.blocked(emil,
        { _skill: true, emilTentacleTrap: true }, b);
      W.BattleTurnState.resetBeginTurn(emil, b, 1);
      out.afterReset = !!emil.usedEmilTentacleTrap;
      out.logs = st.battleLog.filter(x => /触手陷阱/.test(String(x)));
      return out;
    });
    ck("S6 触手陷阱真实出牌链：红牌可选/黑牌不可选、生成眩晕、出牌阶段限一次并随回合清零",
      E.idx >= 0 && E.sel && E.card === "触手陷阱" && !E.black && E.red
      && E.index === 0 && E.target && E.played && E.used
      && E.f1Hand.join() === "眩晕" && E.blocked === true
      && E.afterReset === false && E.logs.length >= 1, E);
    ck("S7 转换敌方来源红牌：代价牌与【束缚陷阱】产物都归敌方共享堆、我方堆零污染（归属守恒）",
      E.enemyPile.length === 2
      && E.enemyPile.every(c => c.origin === "enemy" && c.stolen)
      && E.enemyPile.map(c => c.name).join() === "敌源红,束缚陷阱"
      && E.allyPile.length === 0, E);
    // ── 触手爱抚：敌方状态牌生效 → 快乐复合伤害（攻击+魔力）/敏感翻倍/摸2 ──
    const G = await p.evaluate(() => {
      const W = window, st = W.state, b = st.battle;
      const emil = b.allies.find(u => u.ref === "emil"), F = b.enemies;
      const mk = (n, x = {}) => ({ name: n, suit: "♠", type: "tactic",
        uid: "g" + Math.random().toString(36).slice(2), ...x });
      b.allies.concat(b.enemies).forEach(u => { u.hand = []; u.discard = [];
        u.consumed = []; u.statuses = []; u.hp = u.maxHp = 5000;
        u.stats.attack = 3; u.stats.magic = 3; u.tempAttack = 0; u.tempMagic = 0;
        if (u.pileStats) { u.pileStats.discard = []; u.pileStats.consumed = []; } });
      b.animQueue = []; st.battleLog = []; b.fateEyePrompt = null; b.locked = false;
      emil.hand = [];
      F[1].hand = [{ name: "眩晕", type: "status", statusKey: "stun", stun: true,
        suit: "", uid: "stC", void: true }];
      F[1].deck = [mk("黑判定3", { suit: "♠" })];
      const hp0 = F[1].hp;
      W.BattleStatusCards.judgement(st, F[1]);
      const basic = { dmg: hp0 - F[1].hp, eHand: emil.hand.length,
        logs: st.battleLog.filter(x => /触手爱抚/.test(String(x))) };
      // 敏感标记翻倍
      b.allies.concat(b.enemies).forEach(u => { u.hand = []; u.hp = u.maxHp = 5000;
        u.statuses = []; });
      emil.hand = []; st.battleLog = [];
      F[1].hand = [{ name: "眩晕", type: "status", statusKey: "stun", stun: true,
        suit: "", uid: "stD", void: true }];
      F[1].deck = [mk("黑判定4", { suit: "♠" })];
      F[1].pakikiSensitive = 2;
      const hp1 = F[1].hp;
      W.BattleStatusCards.judgement(st, F[1]);
      const doubled = { dmg: hp1 - F[1].hp, eHand: emil.hand.length,
        logs: st.battleLog.filter(x => /敏感|触手爱抚/.test(String(x))) };
      // 我方状态牌生效不该触发
      b.allies.concat(b.enemies).forEach(u => { u.hand = []; u.hp = u.maxHp = 5000;
        u.statuses = []; delete u.pakikiSensitive; });
      emil.hand = []; st.battleLog = [];
      const mate = b.allies.find(u => u.ref === "chelsea");
      mate.hand = [{ name: "眩晕", type: "status", statusKey: "stun", stun: true,
        suit: "", uid: "stE", void: true }];
      mate.deck = [mk("黑判定5", { suit: "♠" })];
      const hp2 = mate.hp;
      W.BattleStatusCards.judgement(st, mate);
      return { basic, doubled, ally: { dmg: hp2 - mate.hp, eHand: emil.hand.length } };
    });
    ck("S8 触手爱抚：敌方状态牌生效造成 6 点快乐属性复合伤害（攻3+魔3）并摸两张牌",
      G.basic.dmg === 6 && G.basic.eHand === 2 && G.basic.logs.length >= 1, G.basic);
    ck("S9 敏感标记按 326 单一真相源翻倍到 12；我方状态牌生效不触发爱抚",
      G.doubled.dmg === 12 && G.doubled.eHand === 2
      && G.doubled.logs.some(x => /敏感/.test(String(x)))
      && G.ally.dmg === 0 && G.ally.eHand === 0, G);
    const bad = HELP.relevantErrors(errors);
    ck("S10 真实链零 JS 错误", bad.length === 0, bad);
  } catch (e) { console.log("FATAL " + String(e.stack || e).slice(0, 1800)); fail++; }
  finally { await br.close(); }
  console.log(`\n686 埃米尔三技能专项实机  ${pass} 通过 / ${fail} 失败`);
  if (fail) process.exit(1);
})();
