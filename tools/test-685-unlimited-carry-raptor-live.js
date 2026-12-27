// 685 实机（687 口径更正）：异次元搬运改为「出牌阶段限一次」+ 迅猛龙姬「非最先行动不触发」。
// 用户 687 调整「搬运修改为限一次」，685 的无限次数口径作废；文件名保留历史编号。
// 迅猛龙姬部分（S3~S6）与限次无关，原样保留。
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
        uid: "w" + Math.random().toString(36).slice(2), ...x });
      const all = () => b.allies.concat(b.enemies);
      const clear = () => {
        b.animQueue = []; b.played = []; st.battleLog = []; b.locked = false;
        all().forEach(u => { u.hp = u.maxHp = 5000; u.block = 0; u.statuses = [];
          u.hand = []; u.intent = 9; u.chelseaPhantomActive = false;
          u.dargalisBackpackBonus = 0; u.virtualDragonChainName = null;
          u.virtualDragonSlashDamage = 0; u.raptorPrincessActive = false;
          delete u.raptorPrincessRound; delete u.usedDargalisCarry; });
        delete b.chelseaPhantomHand; delete b.risaEye;
      };
      const dex = () => (st.battleLog || []).map(String).filter(x => /的盗贼灵巧发动/.test(x)).length;

      // ── A 同回合连续 3 次真实「技能栏→点手牌→点队友→出牌」 ──
      clear(); b.activeUid = D.uid; b.roundNo = 1;
      const idx = W.UICommon.skillsOf(D).findIndex(s => s.name === "异次元搬运");
      const round = (names, picks) => {
        D.hand = names.map(n => mk(n));
        W.BattleSystem.selectSkill(st, idx);
        picks.forEach(i => W.BattleSystem.selectCard(st, i));
        const indexes = (b.selectedBagIndexes || []).slice();
        W.BattleSystem.chooseTarget(st, C.uid);
        const played = W.BattleSystem.playSelectedCard(st);
        return { played, indexes, used: !!D.usedDargalisCarry,
          blocked: W.SkillOncePerTurn.blocked(D, { _skill: true, dargalisCarry: true }, b),
          canPlay: W.BattleSystem.canPlay(D, { _skill: true, name: "异次元搬运",
            dargalisCarry: true, allyTarget: true, noIntentCost: true }, b) };
      };
      out.carry = { idx, r1: round(["A1", "A2"], [0]),
        r2: round(["B1", "B2", "B3"], [0, 1]),
        r3: round(["C1", "C2", "C3", "C4"], [0, 1, 2]) };
      out.carry.usedEnd = !!D.usedDargalisCarry;
      out.carry.gives = b.animQueue.filter(e => e.type === "giveCards")
        .map(e => ({ count: e.count, stagger: e.stagger }));
      out.carry.cHand = C.hand.map(c => c.name);
      out.carry.dHand = D.hand.map(c => c.name);
      out.carry.dex = dex();
      out.carry.logs = (st.battleLog || []).map(String).filter(x => /发动异次元搬运/.test(x));
      // 687：回合开始清零限次标记后，同一出牌阶段可再发动一次。
      W.BattleTurnState.resetBeginTurn(D, b, 1);
      out.carry.r4 = round(["R1", "R2"], [0]);

      // ── B 迅猛龙姬：非最先行动 / 最先行动 / 同轮不翻转 / 次轮重判 ──
      clear(); b.roundNo = 3;
      const orderNonFirst = [L.uid, S.uid, C.uid, D.uid, ...E.map(u => u.uid)];
      const orderFirst = [S.uid, L.uid, C.uid, D.uid, ...E.map(u => u.uid)];
      const slash = mk("杀（普攻）"), tactic = mk("整理箱", { type: "tactic" });
      const snap = () => ({ active: !!S.raptorPrincessActive,
        noResp: W.VirtualDragonSwordSkills.noResponse(S, slash),
        tactic: W.VirtualDragonSwordSkills.noResponse(S, tactic),
        raptorLogs: (st.battleLog || []).map(String).filter(x => /迅猛龙姬/.test(x)) });
      // B1 不是最先行动
      b.roundOrder = orderNonFirst.slice();
      W.VirtualDragonSwordSkills.beginTurn(st, S);
      out.nonFirst = snap();
      // B2 同一轮改 order 也不该翻转（raptorPrincessRound 守卫）
      b.roundOrder = orderFirst.slice();
      W.VirtualDragonSwordSkills.beginTurn(st, S);
      out.sameRound = snap();
      // B3 下一轮最先行动
      b.roundNo = 4; b.roundOrder = orderFirst.slice();
      W.VirtualDragonSwordSkills.beginTurn(st, S);
      out.first = snap();
      // B4 再下一轮又不是最先行动
      b.roundNo = 5; b.roundOrder = orderNonFirst.slice();
      W.VirtualDragonSwordSkills.beginTurn(st, S);
      out.nextNonFirst = snap();
      // B5 roundOrder 缺省时按 units 顺序取第一个存活我方
      delete b.roundOrder;
      delete S.raptorPrincessRound;
      st.battleLog = [];
      W.VirtualDragonSwordSkills.beginTurn(st, S);
      out.defaultOrder = { active: !!S.raptorPrincessActive,
        firstUidFromUnits: W.NewCharacter677Core.units(b)
          .find(u => u.side === "ally")?.uid, swordUid: S.uid };
      // B6 真实回合开始链 core.beginTurn 会带上迅猛龙姬
      clear();
      const coreSpy = [];
      const orig = W.VirtualDragonSwordSkills.beginTurn;
      W.VirtualDragonSwordSkills.beginTurn = (s, u) => { coreSpy.push(u?.ref); return orig(s, u); };
      b.roundOrder = orderNonFirst.slice();
      W.NewCharacter677Core.beginTurn(st, S, false);
      W.VirtualDragonSwordSkills.beginTurn = orig;
      out.core = { calls: coreSpy.slice(), active: !!S.raptorPrincessActive };

      out.api = { onceRegistry: W.SkillOncePerTurn,
        hasDargalisRegistry: W.SkillOncePerTurn.FLAGS.some(([f, k]) =>
          f === "dargalisCarry" && k === "usedDargalisCarry") };
      return out;
    });
    const { carry, nonFirst, sameRound, first, nextNonFirst, defaultOrder, core, api } = O;
    ck("S1 异次元搬运出牌阶段限一次：首轮真实出牌成功、同阶段后续两次被置灰与守卫拦下、回合清零后可再发动",
      carry.idx >= 0 && carry.r1.played === true && carry.r1.indexes.join() === "0"
      && carry.r1.used === true && carry.r1.blocked === true && carry.r1.canPlay === false
      && [carry.r2, carry.r3].every(r => r.played === false && r.indexes.length === 0
        && r.used === true && r.blocked === true && r.canPlay === false)
      && carry.usedEnd === true && carry.r4.played === true && carry.r4.used === true,
      { r1: carry.r1, r2: carry.r2, r3: carry.r3, r4: carry.r4, usedEnd: carry.usedEnd });
    ck("S2 只交 1 张、一条 giveCards 整批动画、盗贼灵巧按张触发 1 次",
      carry.gives.length === 1 && carry.gives[0].count === 1
      && carry.gives.every(g => g.stagger === 0)
      && carry.cHand.length === 2 && carry.dex === 1
      && carry.dHand.length === 4 && carry.logs.length === 1,
      { gives: carry.gives, cHand: carry.cHand, dex: carry.dex, dHand: carry.dHand, logs: carry.logs });
    ck("S3 迅猛龙姬不是最先行动：不发动、不可响应、无战报无台词",
      nonFirst.active === false && nonFirst.noResp === false
      && nonFirst.tactic === false && nonFirst.raptorLogs.length === 0, nonFirst);
    ck("S4 同轮改顺序不翻转（roundNo 守卫）；下一轮最先行动才发动",
      sameRound.active === false && sameRound.raptorLogs.length === 0
      && first.active === true && first.noResp === true && first.tactic === false
      && first.raptorLogs.length >= 1, { sameRound, first });
    ck("S5 次轮又非最先行动则重新失效；roundOrder 缺省按存活我方顺序判定",
      nextNonFirst.active === false && nextNonFirst.noResp === false
      && defaultOrder.active === (defaultOrder.firstUidFromUnits === defaultOrder.swordUid),
      { nextNonFirst, defaultOrder });
    ck("S6 真实回合开始链 core.beginTurn 正常带上迅猛龙姬（非先手仍不触发）",
      core.calls.includes("virtual_dragon_sword") && core.active === false, core);
    ck("S7 限次登记表含异次元搬运（687 限一次口径，装配级复核）",
      api.hasDargalisRegistry === true, api);
    const bad = HELP.relevantErrors(errors);
    ck("S8 真实链零 JS 错误", bad.length === 0, bad);
  } catch (e) { console.log("FATAL " + String(e.stack || e).slice(0, 2500)); fail++; }
  finally { await br.close(); }
  console.log("\n685/687 限一次搬运 × 迅猛龙姬非先手实机  " + pass + " 通过 / " + fail + " 失败");
  if (fail) process.exit(1);
})();
