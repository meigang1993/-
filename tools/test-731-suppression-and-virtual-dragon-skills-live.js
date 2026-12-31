// 731 专项实机：① 兽人【火力压制】效果复查；② 虚龙剑三技能效果「有没有改坏」复查。
// 真实 publish 浏览器 + 产品公开入口（BattleSystem.useCard / VirtualDragonSwordSkills /
// BattleCardPlayability / 真实结束出牌链），不手工打标伪造。
// A 火力压制：普攻杀转化→全体命中且免淫气 / 非普攻杀与实体机枪扫杀照常扣淫气 /
//   淫气=0 时只有普攻杀可出 / 非猛兽部队 AI 不转化。
// B 虚龙三技能：虚龙连斩同名免淫气且异名不免 / 虚龙闪累计含护甲吸收伤害并真实结束阶段
//   对所有敌方各结算一次、结算后清零 / 迅猛龙姬先手不可响应、非先手可响应、额外回合重判。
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
      const pool = (W.GameData.enemies.machine_factory || []).filter(e => e.type === "normal").slice(0, 3);
      await W.BattleSetup().create(st, "machine_factory", () => {}, { test: true,
        allyIds: ["virtual_dragon_sword", "lokar", "dargalis"], enemies: pool });
      const b = st.battle, S = b.allies.find(u => u.ref === "virtual_dragon_sword"),
        A = b.allies[0], E = b.enemies;
      const out = { supp: [], dragon: {} };
      const reset = (intent = 3) => {
        Object.assign(b, { locked: false, animQueue: [], played: [], shownPlayed: [],
          handReveal: null, comboPartnerUid: null, reactionQueue: null,
          selectedCardIndex: null, phase: 4, activeUid: A.uid });
        st.battleLog = []; st.log = [];
        b.allies.concat(b.enemies).forEach(u => {
          u.hand = []; u.statuses = []; u.intent = intent; u.block = 0;
          u.hp = u.maxHp = 5000; u.noResponse = true; u.skipPlayPhase = false;
          u.ai = null; u.ref = u === S ? "virtual_dragon_sword" : "";
          u.virtualDragonChainName = null; u.virtualDragonChainTurn = null;
          u.virtualDragonSlashDamage = 0; u.raptorPrincessActive = false;
          delete u.raptorPrincessRound; delete u.raptorPrincessTurn;
        });
      };
      // BattleLog.push 同写 st.log 与 st.battleLog：只取 battleLog 一份，避免双计。
      const logs = () => (st.battleLog || []).map(String);
      // ── A：火力压制真实攻击链 ──
      const useSlash = (ai, entityName, intent) => {
        reset(intent);
        const card = W.CardUtils.fromEntity(entityName);
        delete card.virtual;
        const target = E[0];
        const before = E.map(u => u.hp);
        A.ai = ai; A.hand = [card]; b.activeUid = A.uid;
        let ok = false, err = "";
        try { ok = W.BattleSystem.useCard(st, A, target, card) !== false; }
        catch (e) { err = String(e); }
        const res = { ai, entityName, intent, ok, err, before,
          after: E.map(u => u.hp), intentAfter: A.intent,
          converted: card.name === "机枪扫杀" || !!card.sweep,
          suppression: logs().some(x => /火力压制触发/.test(x)),
          freeLog: logs().some(x => /不消耗淫气/.test(x)),
          costLog: logs().some(x => /淫气消耗/.test(x)),
          convertLog: logs().some(x => /单体杀视为机枪扫杀/.test(x)) };
        Object.assign(b, { locked: false, animQueue: [], handReveal: null });
        return res;
      };
      out.supp.push(useSlash("demon_beast_unit", "杀（普攻）", 3));
      out.supp.push(useSlash(null, "杀（普攻）", 3));
      for (const nm of ["火杀", "雷杀", "刺杀"])
        out.supp.push(useSlash("demon_beast_unit", nm, 3));
      out.supp.push(useSlash("demon_beast_unit", "机枪扫杀", 3));
      out.supp.push(useSlash("demon_beast_unit", "杀（普攻）", 0));
      out.supp.push(useSlash("demon_beast_unit", "火杀", 0));
      const playable = (ai, entityName, intent) => {
        reset(intent);
        const card = W.CardUtils.fromEntity(entityName); delete card.virtual;
        A.ai = ai; A.hand = [card]; b.activeUid = A.uid;
        const ok = W.BattleSystem.canPlay(A, card);
        A.hand = []; A.ai = null;
        return !!ok;
      };
      out.suppPlayable = {
        free0: playable("demon_beast_unit", "杀（普攻）", 0),
        fire0: playable("demon_beast_unit", "火杀", 0),
        fire1: playable("demon_beast_unit", "火杀", 1),
        plain0: playable(null, "杀（普攻）", 0),
      };
      // ── B：虚龙三技能 ──
      reset();
      const D = W.VirtualDragonSwordSkills;
      const mk = (nm, x = {}) => ({ name: nm, suit: "♠", type: "slash", power: 0,
        scale: "attack", uid: "t731_" + Math.random().toString(36).slice(2), ...x });
      // 连斩：本回合第一张实体杀锁定同名，同名免淫气、异名不免、虚拟杀不免
      const c1 = mk("杀（普攻）");
      D.afterCardPlayed(st, S, c1);
      out.dragon.chain = { name: S.virtualDragonChainName, turn: S.virtualDragonChainTurn,
        sameNameNoIntent: D.noIntentCost(S, mk("杀（普攻）")),
        otherNameNoIntent: D.noIntentCost(S, mk("火杀")),
        virtualNoIntent: D.noIntentCost(S, mk("杀（普攻）", { virtual: true })),
        playabilityFree: (() => { const c = mk("杀（普攻）"); S.intent = 0;
          S.hand = [c]; b.activeUid = S.uid;
          const ok = !!W.BattleSystem.canPlay(S, c); S.hand = []; return ok; })(),
        playabilityOther: (() => { const c = mk("火杀"); S.intent = 0;
          S.hand = [c]; b.activeUid = S.uid;
          const ok = !!W.BattleSystem.canPlay(S, c); S.hand = []; return ok; })() };
      // 闪：直接伤害 + 护甲吸收都累计；结束阶段按敌人数各结算一次、之后清零
      D.afterDamage(st, S, E[0], c1, 20, 0);
      D.afterDamage(st, S, E[1], c1, 0, 7);
      out.dragon.flashBefore = S.virtualDragonSlashDamage;
      const beforeHp = E.map(u => u.hp);
      const t0 = b.turn, btn = document.querySelector("[data-end-play]");
      if (btn) btn.click();
      for (let i = 0; i < 200 && b.turn === t0; i++) { W.render?.(); await sleep(25); }
      for (let i = 0; i < 80 && (b.locked || b.animQueue?.length); i++) { W.render?.(); await sleep(25); }
      out.dragon.flashAfter = { turnAdvanced: b.turn > t0, dmg: S.virtualDragonSlashDamage,
        beforeHp, afterHp: E.map(u => u.hp),
        settleLogs: logs().filter(x => /虚龙闪结算/.test(x)).length,
        damageLogs: logs().filter(x => /虚龙闪对.*造成|虚龙闪.*造成/.test(x)).length };
      // 姬：先手 / 非先手 / 额外回合 / 非杀牌
      reset(); b.roundNo = 8; b.turn = 40;
      b.roundOrder = [S.uid, ...b.allies.filter(u => u !== S).map(u => u.uid), ...E.map(u => u.uid)];
      D.beginTurn(st, S);
      const first = { active: !!S.raptorPrincessActive,
        noRespSlash: D.noResponse(S, mk("杀（普攻）")),
        noRespVirtualSlash: D.noResponse(S, mk("杀（普攻）", { virtual: true })),
        noRespTactic: D.noResponse(S, mk("火杀", { type: "tactic" })) };
      reset(); b.roundNo = 9; b.turn = 41;
      b.roundOrder = [b.allies[1].uid, S.uid, ...E.map(u => u.uid)];
      D.beginTurn(st, S);
      const later = { active: !!S.raptorPrincessActive,
        noRespSlash: D.noResponse(S, mk("杀（普攻）")) };
      // 同 round 的额外回合（turn+1）必须重判
      b.turn = 42; b.roundOrder = [S.uid, ...b.allies.filter(u => u !== S).map(u => u.uid), ...E.map(u => u.uid)];
      D.beginTurn(st, S);
      const extra = { active: !!S.raptorPrincessActive,
        guardTurn: S.raptorPrincessTurn, guardRound: S.raptorPrincessRound };
      out.dragon.raptor = { first, later, extra };
      out.dragon.guards = { isSword: D.isSword(S), notSword: D.isSword(b.allies[1]) };
      return out;
    });
    require("fs").writeFileSync("/tmp/731-cases.json", JSON.stringify(O, null, 1));
    const { supp, dragon } = O;
    const by = (ai, nm, intent) => supp.find(r => r.ai === ai && r.entityName === nm && r.intent === intent);
    const hitCount = r => r.before.filter((h, i) => r.after[i] < h).length;
    const main = by("demon_beast_unit", "杀（普攻）", 3), ctrl = by(null, "杀（普攻）", 3),
      box = by("demon_beast_unit", "机枪扫杀", 3),
      zero = by("demon_beast_unit", "杀（普攻）", 0);
    ck("S1 火力压制真实链触发：【杀（普攻）】转为【机枪扫杀】、全体命中、不扣淫气",
      !!main && main.ok && main.suppression && hitCount(main) === 3
      && main.intentAfter === 3 && main.freeLog && !main.costLog
      && main.convertLog === true,
      main && { ok: main.ok, sup: main.suppression, conv: main.converted,
        hits: hitCount(main), intent: main.intentAfter, free: main.freeLog,
        convLog: main.convertLog });
    ck("S2 对照组不误转：非猛兽部队 AI 的【杀（普攻）】只单体命中且消耗 1 点淫气",
      !!ctrl && ctrl.ok && !ctrl.suppression && !ctrl.converted && hitCount(ctrl) === 1
      && ctrl.intentAfter === 2, ctrl && { hits: hitCount(ctrl), intent: ctrl.intentAfter });
    ck("S3 收窄口径无回归：火杀/雷杀/刺杀不被压制转化、各自只单体命中且扣 1 淫气",
      ["火杀", "雷杀", "刺杀"].every(nm => { const r = by("demon_beast_unit", nm, 3);
        return r && r.ok && !r.suppression && !r.converted && hitCount(r) === 1
          && r.intentAfter === 2; }),
      ["火杀", "雷杀", "刺杀"].map(nm => { const r = by("demon_beast_unit", nm, 3);
        return { nm, sup: r?.suppression, hits: r && hitCount(r), intent: r?.intentAfter }; }));
    ck("S4 手牌实体【机枪扫杀】不被误免淫气（AOE 生效但扣 1 淫气）",
      !!box && box.ok && !box.suppression && hitCount(box) === 3 && box.intentAfter === 2,
      box && { hits: hitCount(box), intent: box.intentAfter });
    ck("S5 淫气=0 边界（真实可出性入口）：只有压制转化的【杀（普攻）】能出，火杀/普通普攻杀不可出",
      !!zero && zero.ok && zero.suppression && zero.intentAfter === 0
      && O.suppPlayable.free0 === true && O.suppPlayable.fire0 === false
      && O.suppPlayable.fire1 === true && O.suppPlayable.plain0 === false,
      { zero: zero && { ok: zero.ok, sup: zero.suppression }, p: O.suppPlayable });
    ck("S6 虚龙连斩：本回合锁定同名实体杀免淫气，异名杀与虚拟杀均不免（真实可出性入口同源）",
      dragon.chain.name === "杀（普攻）" && dragon.chain.sameNameNoIntent === true
      && dragon.chain.otherNameNoIntent === false && dragon.chain.virtualNoIntent === false
      && dragon.chain.playabilityFree === true && dragon.chain.playabilityOther === false,
      dragon.chain);
    ck("S7 虚龙闪：伤害累计含护甲吸收（20+7=27），真实结束出牌链对所有敌方各结算一次且累计清零",
      dragon.flashBefore === 27 && dragon.flashAfter.turnAdvanced
      && dragon.flashAfter.settleLogs === 1 && dragon.flashAfter.dmg === 0
      && dragon.flashAfter.beforeHp.every((h, i) => dragon.flashAfter.afterHp[i] < h)
      && dragon.flashAfter.damageLogs >= 3
      && dragon.flashAfter.beforeHp.every((h, i) => h - dragon.flashAfter.afterHp[i] >= 27),
      dragon.flashAfter);
    ck("S8 迅猛龙姬：先手回合【杀】不可响应、战术牌可响应；非先手不激活；同轮额外回合重判",
      dragon.raptor.first.active && dragon.raptor.first.noRespSlash
      && dragon.raptor.first.noRespVirtualSlash && !dragon.raptor.first.noRespTactic
      && !dragon.raptor.later.active && !dragon.raptor.later.noRespSlash
      && dragon.raptor.extra.active && dragon.raptor.extra.guardTurn === 42
      && dragon.raptor.extra.guardRound === 9,
      dragon.raptor);
    ck("S9 判据不误伤：isSword 只认虚龙剑自身，其它角色不触发三技能",
      dragon.guards.isSword === true && dragon.guards.notSword === false, dragon.guards);
    const bad = errors.filter(e => !/favicon|net::ERR_FILE_NOT_FOUND/.test(e));
    ck("S10 全程零 JS 错误", bad.length === 0, bad.slice(0, 5));
  } catch (e) { fail++; console.log("FATAL " + (e && e.stack || e)); }
  finally { await br.close(); }
  console.log(`\n731 火力压制效果 / 虚龙三技能效果联合复查  ${pass} 通过 / ${fail} 失败`);
  process.exit(fail ? 1 : 0);
})();
