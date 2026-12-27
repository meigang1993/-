// 690 专项实机：神影手免淫气杀牌「离开手中即清除残留」+ 埃米尔新立绘替换/删除原立绘。
// 真实 publish 浏览器，非静态断言；用户「神影手偷到杀免淫气候离开手中就清除残留，
// 避免敌方摸到免淫气杀牌」「这是埃米尔新立绘，替换删除原立绘」。
process.env.PLAYWRIGHT_BROWSERS_PATH = process.env.PLAYWRIGHT_BROWSERS_PATH || "/data/workspace/.pw-browsers";
const path = require("path");
const { chromium } = require(require.resolve("playwright", { paths: [__dirname, "/data/workspace/repo"] }));
const HELP = require(path.join(__dirname, "..", "tests", "helpers", "preview-game.js"));
let pass = 0, fail = 0;
const ck = (n, ok, d) => { if (ok) { pass++; console.log("OK " + n); } else { fail++; console.log("FAIL " + n + (d !== undefined ? " <- " + JSON.stringify(d).slice(0, 1600) : "")); } };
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
        allyIds: ["chelsea", "lokar"], enemies });
      const b = st.battle;
      b.phase = 4; b.locked = false; b.animQueue = []; b.reactionQueue = null; b.played = [];
      const C = b.allies.find(u => u.ref === "chelsea"),
        L = b.allies.find(u => u.ref === "lokar"), E = b.enemies;
      const mk = (n, x = {}) => ({ name: n, suit: "♠", type: "slash",
        uid: "t" + Math.random().toString(36).slice(2), ...x });
      const all = () => b.allies.concat(b.enemies);
      const reset = () => {
        b.animQueue = []; b.played = []; st.battleLog = []; b.locked = false;
        b.chelseaPhantomSlashUids = [];
        all().forEach(u => { u.hp = u.maxHp = 5000; u.block = 0; u.statuses = [];
          u.hand = []; u.intent = 9; u.chelseaPhantomActive = false; });
        delete b.chelseaPhantomHand;
      };
      const uids = () => (b.chelseaPhantomSlashUids || []).slice();
      const steal = card => {
        b.activeUid = C.uid; E[0].hand = [card];
        b.chelseaPhantomHand = { unitUid: C.uid, picks: 0, victims: [], targetUid: null };
        return W.ChelseaSkills.takeFrom(st, E[0].uid, { quiet: true });
      };
      const hook = (actor, card) => !!W.BattleCardPlayability?.(W.BattleSystem?.deps
        || {})?.hasNoIntentCost?.(actor, card);
      // ── A 弃置离手：入堆即清名单，敌方摸到后免淫气判据全链失效 ──
      reset();
      const a = mk("神影手杀A");
      const tookA = steal(a);
      out.discard = { took: tookA, uidsBefore: uids(),
        hookBefore: W.ChelseaSkills.noIntentCost(C, a) };
      C.hand = C.hand.filter(c => c !== a);
      W.BattleCards?.put?.(b, C, a, "discard", { skipAnim: true });
      out.discard.uidsAfterPile = uids();
      out.discard.hookAfterPile = W.ChelseaSkills.noIntentCost(C, a);
      // 敌方摸到这张牌（同回合内重洗回敌方手牌）
      E[0].hand.push(a);
      out.discard.enemyHook = W.ChelseaSkills.noIntentCost(E[0], a);
      out.discard.enemyFreeViaPlayability = (() => {
        const P = W.BattleCardPlayability;
        try { return !!P(W.BattleSystem?.deps || {})?.hasNoIntentCost?.(E[0], a); }
        catch (e) { return "ERR:" + e.message; }
      })();
      // 敌方真实出这张杀：淫气应正常扣 1
      E[0].intent = 2; st.battleLog = [];
      const enemyBefore = E[0].intent;
      W.BattleSystem.useCard(st, E[0], L, a);
      out.discard.enemyIntentBefore = enemyBefore;
      out.discard.enemyIntentAfter = E[0].intent;
      out.discard.enemySpentLogs = (st.battleLog || []).map(String)
        .filter(x => /淫气消耗1点/.test(x)).length;
      // 牌回到切尔西手里也不能再白嫖（名单已空）
      reset(); const a2 = mk("神影手杀A2");
      out.backToChelsea = { took: steal(a2), uidsBefore: uids() };
      W.BattleCards?.put?.(b, C, a2, "discard", { skipAnim: true });
      C.hand.push(a2); C.intent = 2; st.battleLog = [];
      const chelseaHook = W.ChelseaSkills.noIntentCost(C, a2);
      W.BattleSystem.useCard(st, C, E[0], a2);
      out.backToChelsea.uidsAfter = uids();
      out.backToChelsea.hookAfter = chelseaHook;
      out.backToChelsea.intentAfter = C.intent;
      // ── B 转交链离手（giveCards 直接改 hand，不经 put）──
      reset(); const c3 = mk("神影手杀B");
      out.transfer = { took: steal(c3), uidsBefore: uids() };
      L.hand.push(c3);
      W.ChelseaSkills.onHandGained(st, L, C, [c3]);
      out.transfer.uidsAfter = uids();
      out.transfer.hookOnChelsea = W.ChelseaSkills.noIntentCost(C, c3);
      out.transfer.hookOnOther = W.ChelseaSkills.noIntentCost(L, c3);
      // ── C 本次出牌免费后消费资格，重摸同牌不再免费 ──
      reset(); const c4 = mk("神影手杀C");
      out.consume = { took: steal(c4), uidsBefore: uids() };
      C.intent = 3; st.battleLog = [];
      W.BattleSystem.useCard(st, C, E[0], c4);
      out.consume.intentAfterFirst = C.intent;
      out.consume.uidsAfterFirst = uids();
      out.consume.freeLogs = (st.battleLog || []).map(String)
        .filter(x => /不消耗淫气/.test(x)).length;
      C.hand.push(c4); C.intent = 3; st.battleLog = [];
      W.BattleSystem.useCard(st, C, E[0], c4);
      out.consume.intentAfterSecond = C.intent;
      out.consume.spentLogs = (st.battleLog || []).map(String)
        .filter(x => /淫气消耗1点/.test(x)).length;
      // ── D 回合开始兜底清零 ──
      reset(); const c5 = mk("神影手杀D"); steal(c5);
      b.chelseaPhantomSlashUids = [c5.uid, "stale"];
      W.BattleTurnState.resetBeginTurn(C, b, 2);
      out.turnReset = { uids: uids(), hook: W.ChelseaSkills.noIntentCost(C, c5) };
      // ── E 埃米尔新立绘：数据表指向新名 + 真实解码 ──
      const emil = W.GameData.characters.find(x => x.id === "emil");
      out.art = { art: emil?.art, avatar: emil?.avatar,
        oldName: /96117fac/.test(emil?.art || ""),
        newName: /emil\.82f0f6c1\.webp$/.test(emil?.art || ""),
        artInDataModule: W.GameDataEmil?.ART };
      out.art.decoded = await new Promise(res => {
        const im = new Image();
        im.onload = () => res({ ok: true, w: im.naturalWidth, h: im.naturalHeight });
        im.onerror = () => res({ ok: false }); im.src = emil.art;
      });
      out.art.oldDecoded = await new Promise(res => {
        const im = new Image();
        im.onload = () => res(true); im.onerror = () => res(false);
        im.src = "./assets/new-portraits/emil.96117fac.webp";
      });
      return out;
    });
    const { discard, backToChelsea, transfer, consume, turnReset, art } = O;
    ck("S1 弃置离手：入堆即从名单移除，切尔西与敌方判据同时失效",
      discard.took && discard.uidsBefore.length === 1 && discard.hookBefore
      && discard.uidsAfterPile.length === 0 && !discard.hookAfterPile
      && !discard.enemyHook, discard);
    ck("S2 敌方摸到这张杀牌不白嫖：聚合判据不认免费、真实出牌淫气 2→1",
      discard.enemyFreeViaPlayability === false
      && discard.enemyIntentBefore === 2 && discard.enemyIntentAfter === 1
      && discard.enemySpentLogs === 1, discard);
    ck("S3 牌回到切尔西手里也不复活免淫气资格（名单已清）",
      backToChelsea.uidsBefore.length === 1 && backToChelsea.uidsAfter.length === 0
      && !backToChelsea.hookAfter && backToChelsea.intentAfter === 1, backToChelsea);
    ck("S4 转交链离手（直接改 hand）经统一挂点清名单，双方判据均失效",
      transfer.took && transfer.uidsBefore.length === 1
      && transfer.uidsAfter.length === 0
      && !transfer.hookOnChelsea && !transfer.hookOnOther, transfer);
    ck("S5 本次出牌免费后消费资格：首张淫气 3→3 且不消耗战报，重摸同牌 3→2",
      consume.uidsBefore.length === 1 && consume.intentAfterFirst === 3
      && consume.uidsAfterFirst.length === 0 && consume.freeLogs >= 1
      && consume.intentAfterSecond === 2 && consume.spentLogs === 1, consume);
    ck("S6 回合开始兜底清空名单（含残留 uid）",
      turnReset.uids.length === 0 && !turnReset.hook, turnReset);
    ck("S7 埃米尔新立绘已替换：数据表与常量指向新 SHA8 名、真实解码 1248×1248",
      !art.oldName && art.newName && art.art === art.avatar
      && /emil\.82f0f6c1\.webp$/.test(art.artInDataModule || "")
      && art.decoded.ok && art.decoded.w === 1248 && art.decoded.h === 1248, art);
    ck("S8 原立绘已删除：旧路径不可解码", art.oldDecoded === false, art);
    // 旧立绘路径故意请求一次验证已删除，其 file:// 404 属预期。
    const bad = HELP.relevantErrors(errors)
      .filter(e => !/favicon|404|ERR_FILE_NOT_FOUND/.test(e));
    ck("S9 真实链零 JS 错误（旧立绘 404 属预期）", bad.length === 0, bad);
  } catch (e) { console.log("FATAL " + String(e.stack || e).slice(0, 2500)); fail++; }
  finally { await br.close(); }
  console.log("\n690 离手清残留 / 敌方摸牌 / 新立绘替换专项实机  " + pass + " 通过 / " + fail + " 失败");
  if (fail) process.exit(1);
})();
