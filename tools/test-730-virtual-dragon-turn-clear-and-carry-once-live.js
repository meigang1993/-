// 730 专项实机：① 虚龙剑三技能「回合结束后技能效果是否清除」残留 BUG 复查；
// ② 达尔格力斯【异次元搬运】实际发动次数是否「出牌阶段限一次」。
// A：真实结束出牌链（点 [data-end-play] → finishTurn → BattleEndPhase.run → cleanupTurn）
//   置起三技能 → 收口 → 检查 S 身上四个本回合态清零、虚龙闪只结算一次、
//   非 S 回合内 S 的虚拟杀不再被 ignoreResponse、下个 S 回合可重新判定。
// B：真实「技能栏→点手牌→点队友→出牌」链连点 3 次 + 多张牌一次搬运 +
//   跨回合再发动，统计实际 giveCards 事件 / 战报 / 手牌 / 限次守卫。
process.env.PLAYWRIGHT_BROWSERS_PATH = process.env.PLAYWRIGHT_BROWSERS_PATH || "/data/workspace/.pw-browsers";
const path = require("path");
const { chromium } = require(require.resolve("playwright", { paths: [__dirname, "/data/workspace/repo"] }));
const HELP = require(path.join(__dirname, "..", "tests", "helpers", "preview-game.js"));
let pass = 0, fail = 0;
const ck = (n, ok, d) => { if (ok) { pass++; console.log("OK " + n); } else { fail++; console.log("FAIL " + n + (d !== undefined ? " ← " + JSON.stringify(d).slice(0, 4000) : "")); } };
(async () => {
  const br = await chromium.launch({ headless: true, args: ["--no-sandbox"] });
  const p = await br.newPage({ viewport: { width: 1600, height: 1000 } });
  const errors = HELP.collectErrors(p);
  try {
    await HELP.startRegressionBattle(p);
    const O = await p.evaluate(async () => {
      const W = window, st = W.state, sleep = ms => new Promise(r => setTimeout(r, ms));
      const enemies = (W.GameData.enemies.machine_factory || []).filter(e => e.type === "normal").slice(0, 2);
      await W.BattleSetup().create(st, "machine_factory", () => {}, { test: true,
        allyIds: ["virtual_dragon_sword", "dargalis", "lokar"], enemies });
      const b = st.battle;
      const S = b.allies.find(u => u.ref === "virtual_dragon_sword"),
        D = b.allies.find(u => u.ref === "dargalis"),
        L = b.allies.find(u => u.ref === "lokar"), E = b.enemies;
      let sq = 0;
      const mk = (n, x = {}) => ({ name: n, suit: "♠", type: "slash", power: 0,
        scale: "attack", uid: "t730_" + (sq++), ...x });
      const all = () => b.allies.concat(b.enemies);
      const clear = (opts = {}) => {
        b.animQueue = []; b.played = []; b.shownPlayed = []; st.battleLog = [];
        b.locked = false; b.fateEyePrompt = null; b.reactionQueue = null;
        b.selectedCardIndex = null; b.selectedSkillCard = null;
        b.selectedBagIndexes = null; b.pendingTargetUid = null;
        delete b.endPhaseStep; delete b.endPhaseUnitUid;
        b.roundOrder = [S.uid, D.uid, L.uid, ...E.map(u => u.uid)];
        b.roundIndex = 1; b.activeUid = S.uid; b.phase = 4;
        b.turn = opts.turn ?? 10; b.roundNo = opts.round ?? 3;
        all().forEach(u => { u.hp = u.maxHp = 5000; u.hand = []; u.statuses = [];
          u.intent = 9; u.block = 0; u.noResponse = false;
          u.dargalisBackpackBonus = 0; u.virtualDragonChainName = null;
          u.virtualDragonChainTurn = null; u.virtualDragonSlashDamage = 0;
          u.raptorPrincessActive = false; delete u.raptorPrincessRound;
          delete u.raptorPrincessTurn; delete u.usedDargalisCarry;
          if (u.pileStats) { u.pileStats.deck = [mk("牌库" + u.uid)];
            u.deck = u.pileStats.deck; u.pileStats.discard = []; u.discard = u.pileStats.discard; }
        });
      };
      const logs = () => (st.battleLog || []).map(String);
      const snap = tag => ({ tag, turn: b.turn, round: b.roundNo, phase: b.phase,
        activeUid: b.activeUid, activeRef: all().find(u => u.uid === b.activeUid)?.ref,
        locked: !!b.locked, chainName: S.virtualDragonChainName,
        chainTurn: S.virtualDragonChainTurn, slashDmg: S.virtualDragonSlashDamage,
        raptor: !!S.raptorPrincessActive, raptorRound: S.raptorPrincessRound,
        raptorTurn: S.raptorPrincessTurn, usedCarry: !!D.usedDargalisCarry,
        noIntent: W.VirtualDragonSwordSkills.noIntentCost(S, mk("杀（普攻）")),
        noResp: W.VirtualDragonSwordSkills.noResponse(S, mk("杀（普攻）")),
        carryBlocked: W.SkillOncePerTurn.blocked(D,
          { _skill: true, dargalisCarry: true }, b),
        giveEvents: (b.animQueue || []).filter(x => x.type === "giveCards").length,
        logs: logs().slice(0, 18) });
      const endTurn = async () => {
        const t0 = b.turn;
        const btn = document.querySelector("[data-end-play]");
        if (btn) btn.click();
        for (let i = 0; i < 200 && b.turn === t0; i++) { W.render?.(); await sleep(25); }
        for (let i = 0; i < 80 && (b.locked || b.animQueue?.length); i++) { W.render?.(); await sleep(25); }
        return !!btn;
      };
      const waitActive = async ref => {
        const uid = all().find(u => u.ref === ref)?.uid,
          allyUids = b.allies.map(u => u.uid);
        for (let i = 0; i < 900; i++) {
          if (b.activeUid === uid && b.phase === 4 && !b.locked) return true;
          const btn = document.querySelector("[data-end-play]");
          if (b.phase === 4 && !b.locked && btn && allyUids.includes(b.activeUid)) {
            const t = b.turn;
            btn.click();
            for (let k = 0; k < 60 && b.turn === t; k++) { W.render?.(); await sleep(25); }
          }
          W.render?.(); await sleep(25);
        }
        return b.activeUid === uid;
      };
      const out = { A: {}, B: {} };

      // ── A：虚龙三技能回合结束清场 ──
      clear();
      W.VirtualDragonSwordSkills.beginTurn(st, S);
      const c1 = mk("杀（普攻）");
      W.VirtualDragonSwordSkills.afterCardPlayed(st, S, c1);
      W.VirtualDragonSwordSkills.afterDamage(st, S, E[0], c1, 20, 0);
      out.A.before = snap("回合内三技能生效");
      out.A.endBtn = await endTurn();
      out.A.after = snap("回合结束后（其它角色回合内）");
      const settle = out.A.after.logs.filter(x => /虚龙闪结算/.test(x));
      const dmgLogs = out.A.after.logs.filter(x => /虚龙闪对.*造成/.test(x));
      out.A.settlement = { count: settle.length, damageLines: dmgLogs.length,
        enemies: E.length, amount: /共造成(\d+)点伤害/.exec(settle[0] || "")?.[1] };
      // 非 S 回合内 S 因【螺旋桨】受击摸牌「视为使用虚拟杀」
      const v = { name: "杀（普攻）", type: "slash", power: 0, scale: "attack",
        suit: "", virtual: true, temporary: true, void: true, noIntentCost: true,
        generatedBySkill: "螺旋桨", _skipHandMove: true };
      const beforeIgnore = !!v.ignoreResponse;
      let virtualOk = false, virtualErr = "";
      try { virtualOk = !!W.BattleSystem.useVirtualKill(st, S, E[0], v); }
      catch (e) { virtualErr = String(e); }
      out.A.virtual = { ok: virtualOk, err: virtualErr, beforeIgnore,
        afterIgnore: !!v.ignoreResponse,
        noResp: W.VirtualDragonSwordSkills.noResponse(S, v),
        usedLog: logs().some(x => /虚龙剑 使用杀（普攻）/.test(x)),
        blockedLog: logs().some(x => /无法使用响应牌响应本次杀/.test(x)),
        slashDmgAfter: S.virtualDragonSlashDamage };
      // 下个 S 回合重新判定（不因清场变成整场限一次）
      out.A.reached = await waitActive("virtual_dragon_sword");
      out.A.rebegin = W.VirtualDragonSwordSkills.beginTurn(st, S);
      out.A.rebeginSnap = snap("下个 S 回合重判");
      W.VirtualDragonSwordSkills.afterCardPlayed(st, S, mk("杀（普攻）"));
      W.VirtualDragonSwordSkills.afterDamage(st, S, E[0], mk("杀（普攻）"), 11, 0);
      out.A.replay = snap("下个 S 回合可再次置起");
      // cleanupTurn 直驱：时停 / 翻面 / 阵亡等绕过结束阶段 steps 的收口路径同款清场
      clear();
      W.VirtualDragonSwordSkills.beginTurn(st, S);
      W.VirtualDragonSwordSkills.afterCardPlayed(st, S, mk("杀（普攻）"));
      W.VirtualDragonSwordSkills.afterDamage(st, S, E[0], mk("杀（普攻）"), 9, 0);
      const preCleanup = snap("cleanupTurn 前");
      W.BattleTurnState.cleanupTurn(b, S, true, all());
      out.A.cleanup = { pre: preCleanup, post: snap("cleanupTurn 后") };

      // ── B：异次元搬运实际次数 ──
      clear({ turn: 30, round: 9 });
      b.activeUid = D.uid; b.roundIndex = 2;
      const idx = W.UICommon.skillsOf(D).findIndex(s => s.name === "异次元搬运");
      const attempt = (names, picks) => {
        D.hand = names.map(n => mk(n, { type: "tactic" }));
        W.BattleSystem.selectSkill(st, idx);
        picks.forEach(i => W.BattleSystem.selectCard(st, i));
        const indexes = (b.selectedBagIndexes || []).slice();
        W.BattleSystem.chooseTarget(st, L.uid);
        const played = W.BattleSystem.playSelectedCard(st);
        return { played, indexes, used: !!D.usedDargalisCarry,
          blocked: W.SkillOncePerTurn.blocked(D,
            { _skill: true, dargalisCarry: true }, b),
          canPlay: W.BattleSystem.canPlay(D, { _skill: true, name: "异次元搬运",
            dargalisCarry: true, allyTarget: true, noIntentCost: true }, b),
          gives: (b.animQueue || []).filter(x => x.type === "giveCards")
            .map(x => x.count),
          carryLogs: logs().filter(x => /发动异次元搬运/.test(x)).length,
          lHand: L.hand.length, dHand: D.hand.length };
      };
      out.B.idx = idx;
      out.B.triple = [attempt(["A1", "A2"], [0]),
        attempt(["B1", "B2", "B3"], [0, 1]),
        attempt(["C1", "C2"], [0])];
      out.B.afterTriple = snap("同阶段连点 3 次后");
      // 多张牌一次搬运：仍是 1 次发动、1 条 giveCards（count=2）
      clear({ turn: 40, round: 12 });
      b.activeUid = D.uid; b.roundIndex = 2;
      out.B.multi = attempt(["M1", "M2", "M3"], [0, 1]);
      out.B.carryLogsBeforeTurn = logs().filter(x => /发动异次元搬运/.test(x)).length;
      // 跨回合：搬运限次标记回合结束清零，下个 D 回合又能发动一次。
      // 夹具清空双方手牌，避免弃牌阶段选牌挂起挡住本轮要验的 cleanupTurn 收口。
      D.hand = []; L.hand = [];
      out.B.turnEndBtn = await endTurn();
      out.B.afterTurn = snap("D 回合结束");
      out.B.reached = await waitActive("dargalis");
      out.B.secondTurn = [attempt(["N1", "N2"], [0]), attempt(["O1"], [0])];
      out.B.final = snap("跨两回合累计");
      out.B.api = {
        registry: W.SkillOncePerTurn.FLAGS.some(([f, k]) =>
          f === "dargalisCarry" && k === "usedDargalisCarry"),
        guardInSource: typeof W.DargalisSkills?.carry === "function",
      };
      return out;
    });
    const { A, B } = O;
    const cleaned = x => x.chainName === null && x.chainTurn === null
      && x.slashDmg === 0 && !x.raptor && !x.noIntent && !x.noResp
      && x.raptorRound === undefined && x.raptorTurn === undefined;
    ck("S1 回合内三技能确实置起：虚龙连斩锁定同名杀免淫气、虚龙闪累计伤害、迅猛龙姬不可响应",
      A.before.chainName === "杀（普攻）" && A.before.chainTurn === 3
      && A.before.slashDmg === 20 && A.before.raptor === true
      && A.before.noIntent === true && A.before.noResp === true, A.before);
    ck("S2 真实结束出牌链收口：turn 自增、活动单位换人、虚龙闪只结算一次且按敌人数各打 20",
      A.endBtn && A.after.turn > A.before.turn && A.after.activeUid !== A.before.activeUid
      && A.after.activeRef === "dargalis" && !A.after.locked
      && A.settlement.count === 1 && A.settlement.amount === "20"
      && A.settlement.damageLines === A.settlement.enemies,
      { endBtn: A.endBtn, before: A.before.turn, after: A.after.turn,
        activeRef: A.after.activeRef, settlement: A.settlement });
    ck("S3 730 修复点：回合结束后虚龙剑四个本回合态全清（连斩名/锁定轮、闪伤害累计、迅猛龙姬激活与守卫）",
      cleaned(A.after), A.after);
    ck("S4 无「上回合迅猛龙姬越回合生效」：非 S 回合内 S 的虚拟杀不被 ignoreResponse，目标可正常响应",
      A.virtual.err === "" && A.virtual.usedLog === true
      && A.virtual.beforeIgnore === false
      && A.virtual.afterIgnore === false && A.virtual.noResp === false
      && A.virtual.blockedLog === false && A.virtual.slashDmgAfter === 0,
      A.virtual);
    ck("S5 清场不误伤「整场限一次」：下个 S 回合 beginTurn 按新 round/turn 重判、连斩可重新锁定、闪伤害可重新累计",
      A.reached && A.rebeginSnap.activeRef === "virtual_dragon_sword"
      && A.rebeginSnap.raptorRound === A.rebeginSnap.round
      && A.rebeginSnap.raptorTurn === A.rebeginSnap.turn
      && A.replay.chainName === "杀（普攻）"
      && A.replay.chainTurn === A.replay.round && A.replay.slashDmg === 11
      && A.replay.noIntent === true
      && A.replay.noResp === A.replay.raptor,
      { reached: A.reached, rebegin: A.rebeginSnap, replay: A.replay });
    ck("S6 时停/翻面/阵亡等绕过结束阶段 steps 的路径共用 cleanupTurn 收口，同样全清",
      !cleaned(A.cleanup.pre) && cleaned(A.cleanup.post),
      { pre: A.cleanup.pre, post: A.cleanup.post });
    ck("S7 异次元搬运同阶段连点 3 次：只有第 1 次真实发动，2/3 次被置灰与限次守卫双重拦下",
      B.idx >= 0 && B.triple.length === 3
      && B.triple[0].played === true && B.triple[0].used === true
      && B.triple[0].blocked === true && B.triple[0].canPlay === false
      && B.triple.slice(1).every(r => r.played === false && r.indexes.length === 0
        && r.used === true && r.blocked === true && r.canPlay === false)
      && B.api.registry && B.api.guardInSource, B.triple);
    ck("S8 实际发动次数统计：1 条 giveCards 动画、1 条战报、接收者（罗卡尔，无盗贼灵巧）只 +1 张、限次标记落位",
      B.triple[0].gives.length === 1 && B.triple[0].gives[0] === 1
      && B.triple[0].carryLogs === 1 && B.triple[0].lHand === 1
      && B.triple[0].dHand === 1
      && B.triple[2].gives.length === 1 && B.triple[2].carryLogs === 1
      && B.afterTriple.usedCarry === true,
      { first: B.triple[0], last: B.triple[2], after: B.afterTriple });
    ck("S9 选多张牌仍算 1 次发动：单条 giveCards 整批飞牌（count=2），不是两次搬运",
      B.multi.played === true && B.multi.indexes.length === 2
      && B.multi.gives.length === 1 && B.multi.gives[0] === 2
      && B.multi.carryLogs === 1 && B.multi.blocked === true, B.multi);
    ck("S10 跨回合口径：D 回合结束 usedDargalisCarry 清零，下个 D 回合又能发动 1 次、第 2 次被拦",
      B.turnEndBtn && B.afterTurn.usedCarry === false && B.reached
      && B.secondTurn[0].played === true
      && B.secondTurn[0].carryLogs === B.carryLogsBeforeTurn + 1
      && B.secondTurn[0].gives.length === 1
      && B.secondTurn[1].played === false && B.secondTurn[1].canPlay === false,
      { afterTurn: B.afterTurn, reached: B.reached, second: B.secondTurn });
    const bad = errors.filter(e => !/favicon|net::ERR_FILE_NOT_FOUND/.test(e));
    ck("S11 全程零 JS 错误", bad.length === 0, bad.slice(0, 5));
  } catch (e) { fail++; console.log("FATAL " + (e && e.stack || e)); }
  finally { await br.close(); }
  console.log(`\n730 虚龙三技能回合结束清场 / 异次元搬运限一次实机  ${pass} 通过 / ${fail} 失败`);
  process.exit(fail ? 1 : 0);
})();
