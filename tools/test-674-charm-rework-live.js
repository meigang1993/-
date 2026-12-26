// 674 ⭐【淫气改造】重做稿真实 publish 浏览器实机：
// 技能改名 / 淫气上限额外+X / 删除杀牌免淫气 / 对男性角色造成伤害台词挂点 / 旧档迁移。
// 全部读真实运行时模块与真实 useCard / endTurn / damage 结算链，不只读源码字符串。
process.env.PLAYWRIGHT_BROWSERS_PATH = process.env.PLAYWRIGHT_BROWSERS_PATH || "/data/workspace/.pw-browsers";
const path = require("path");
const { chromium } = require(require.resolve("playwright", { paths: [__dirname, "/data/workspace/repo"] }));
const HELP = require(path.join(__dirname, "..", "tests", "helpers", "preview-game.js"));
const R = [];
const ck = (n, ok, d) => { R.push([n, !!ok]); console.log(`${ok ? "OK" : "FAIL"} ${n}${d !== undefined ? " — " + JSON.stringify(d).slice(0, 1400) : ""}`); };

(async () => {
  const br = await chromium.launch({ headless: true });
  const page = await br.newPage({ viewport: { width: 1600, height: 1000 } });
  const errors = HELP.collectErrors(page);
  try {
    await HELP.startRegressionBattle(page);
    const A = await page.evaluate(() => {
      const W = window, st = W.state, b = st.battle;
      const out = {};
      const noaTpl = (W.GameData?.characters || []).find(c => c?.id === "noa");
      out.tpl = { name: noaTpl?.skills?.[0]?.name, icon: noaTpl?.skills?.[0]?.icon,
        text: noaTpl?.skills?.[0]?.text, evaluation: noaTpl?.evaluation,
        role: noaTpl?.role, second: noaTpl?.skills?.[1]?.name };
      out.lines = W.BattleLineData?.skillLines?.noa || {};
      out.meta = document.querySelector('meta[name="game-build"]')?.content || "";
      // 真实模块：intentMaxBonus 与 handLimit 同源动态
      const N = W.NoaSideEffectSkills, C = W.NoaCharmSkills;
      const mk = (uid, ref, gender, side, skills, hp = 100) => ({ uid, ref, gender, side, hp,
        maxHp: hp, block: 0, hand: [], statuses: [], skills: skills || [],
        stats: { bloodlust: 1, attack: 20, magic: 10, speed: 10, handLimit: 4 } });
      const charm = [{ name: "淫气改造", type: "passive", text: "结束阶段…" }];
      const noa = mk("n", "noa", "female", "ally", charm);
      const male = mk("m", "m", "male", "ally", []);
      const male2 = mk("m2", "m2", "male", "ally", []);
      const foe = mk("e", "e", "male", "enemy", []);
      const saved = { allies: b.allies, enemies: b.enemies, phase: b.phase, activeUid: b.activeUid,
        turn: b.turn, locked: b.locked, animQueue: b.animQueue };
      b.allies = [noa, male]; b.enemies = [foe]; b.phase = 4; b.activeUid = "n";
      b.locked = false; b.animQueue = [];
      out.dyn = { one: { x: N.intentMaxBonus(noa), limit: N.handLimit(noa) },
        two: (() => { b.allies = [noa, male, male2];
          return { x: N.intentMaxBonus(noa), limit: N.handLimit(noa) }; })(),
        none: (() => { b.allies = [noa]; return { x: N.intentMaxBonus(noa), limit: N.handLimit(noa) }; })(),
        nonNoa: N.intentMaxBonus(male), noSkill: N.intentMaxBonus(mk("z", "noa", "female", "ally", [])),
        charmFree: typeof C.noIntentCost, charmLine: typeof C.playKillLine,
        legacyFree: typeof W.BattleCardPlayability, wroteField: noa.intentMaxBonus };
      // 真实 battle-runtime-helpers 工厂的 intentMax（回合重置淫气用的单一真相源）
      b.allies = [noa, male];
      const helpers = W.BattleRuntimeHelpers?.(W.BattleSystem || {});
      out.runtime = { intentMaxNoa: helpers?.intentMax?.(noa) ?? null,
        intentMaxOther: helpers?.intentMax?.(male) ?? null };
      Object.assign(b, saved);
      return out;
    });
    ck("S1 真实角色数据改名【淫气改造】、text 换「淫气上限额外+X」、台词表与角色评价同步",
      A.tpl.name === "淫气改造" && A.tpl.icon === "⭐"
      && /你淫气上限额外\+X（X为你手牌上限）/.test(A.tpl.text || "")
      && !/你使用【杀】牌不消耗淫气/.test(A.tpl.text || "")
      && /手牌恒等与淫气上限成长核心/.test(A.tpl.evaluation || "")
      && A.lines["淫气改造"] === "全部！全部进来！！"
      && A.lines["使用杀"] === "杀！杀杀杀杀！！！", A.tpl);
    ck("S2 真实模块 X 随男性队友数动态、与手牌上限同源、非诺亚/无技能为 0、免淫气入口已删、运行时 intentMax 同步",
      A.dyn.one.x === 5 && A.dyn.one.limit === 5
      && A.dyn.two.x === 6 && A.dyn.two.limit === 6
      && A.dyn.none.x === 4 && A.dyn.none.limit === 4
      && A.dyn.nonNoa === 0 && A.dyn.noSkill === 0
      && A.dyn.charmFree === "undefined" && A.dyn.charmLine === "function"
      && A.dyn.wroteField === undefined
      && A.runtime.intentMaxNoa === 6 && A.runtime.intentMaxOther === 1,
      A.dyn);

    // ── B 真实 useCard 链：杀牌正常消耗淫气；伤害台词只在男性伤害落地后播 ──
    const B = await page.evaluate(async () => {
      const W = window, st = W.state, b = st.battle;
      const mk = (uid, ref, gender, side, skills, over) => Object.assign({ uid, ref, gender, side,
        name: uid,
        hp: 300, maxHp: 300, block: 0, hand: [], discard: [], consumed: [], statuses: [],
        battleRelics: [], skills: skills || [], deck: [], intent: 5,
        stats: { bloodlust: 1, attack: 20, magic: 10, speed: 10, handLimit: 4 } }, over || {});
      const charm = [{ name: "淫气改造", type: "passive", text: "结束阶段…" }];
      const shape = (arr, i, data) => { while (arr.length <= i) arr.push({}); const u = arr[i];
        for (const k of Object.keys(u)) delete u[k]; return Object.assign(u, data); };
      const reset = (males) => {
        b.locked = false; b.animQueue = []; b.played = []; b.shownPlayed = [];
        b.reactionQueue = null; b.counterTrigger = null; b.counterTriggerQueue = [];
        b.cardResumeQueue = null; b.krowRepeatResume = null; b.noaCharmDiscard = null;
        b.phase = 4; b.activeUid = "n"; b.roundOrder = ["n"]; b.roundIndex = 0;
        b.pendingVictory = false; b.pendingDefeat = false; b.victoryScreen = false;
        b.defeat = false; b.testComplete = false; b._damageDepth = 0;
        st.log = []; st.battleLog = [];
        const noa = shape(b.allies, 0, mk("n", "noa", "female", "ally", charm));
        const list = [noa];
        males.forEach((g, i) => list.push(shape(b.allies, i + 1,
          mk("m" + i, "m", g, "ally", [], { hp: 300 }))));
        for (let i = list.length; i < b.allies.length; i++) shape(b.allies, i, mk("x" + i, "x", "male", "ally", [], { hp: 0, maxHp: 0 }));
        shape(b.enemies, 0, mk("e", "e", "male", "enemy", [], { hand: [] }));
        return { noa, males: list.slice(1) };
      };
      const out = {};
      // ① 真实 useCard：诺亚自己出牌阶段使用【杀】，淫气应 -1（免淫气已删）
      {
        const { noa } = reset(["male"]);
        const slash = { name: "杀（普攻）", type: "slash", suit: "♠", scale: "attack" };
        noa.hand.push(slash);
        const before = noa.intent;
        let err = "";
        try { W.BattleSystem.useCard(st, noa, b.enemies[0], slash); } catch (e) { err = String(e.message || e); }
        out.slash = { before, after: noa.intent, err, free: W.BattleCardPlayability?.hasNoIntentCost?.(noa, slash) };
      }
      // ② 真实 endTurn 链：记录 BattleLines.skill 调用时机与 damage 时机
      const realSkill = W.BattleLines.skill;
      const calls = [];
      W.BattleLines.skill = (s, u, n, t) => calls.push({ n, target: t?.name, phase: "line" });
      try {
        const { noa, males } = reset(["male", "male"]);
        const hpBefore = males.map(m => m.hp);
        const dmg = (...args) => { calls.push({ phase: "damage", target: args[1]?.name }); return W.BattleSystem.damage(...args); };
        W.NoaSideEffectSkills.endTurn(st, noa, { damage: dmg });
        out.endTurn = { calls: calls.slice(), hpBefore, hpAfter: males.map(m => m.hp),
          lineCalls: calls.filter(c => c.phase === "line").length,
          damageCalls: calls.filter(c => c.phase === "damage").length,
          log: (st.log || []).map(x => String(x.text || x)).join(" | ").slice(0, 500) };
      } finally { W.BattleLines.skill = realSkill; }
      // ③ afterDamage 钩子边界：真 damage 打女性/敌方不播、护甲吸收也播
      const lineProbe = () => { const real = W.BattleLines.skill; const rec = [];
        W.BattleLines.skill = (s, u, n, t) => rec.push({ n, target: t?.name });
        return { rec, restore: () => { W.BattleLines.skill = real; } }; };
      const payload = (extra) => ({ name: "淫气改造", type: "skill", noaMaleHit: true,
        ignoreResponse: true, skipDamageModify: true, ...(extra || {}) });
      const probe = lineProbe();
      try {
        const { noa, males } = reset(["male", "female", "male"]);
        const male = males[0], female = males[1];
        W.BattleSystem.damage(st, male, 20, "淫气改造", noa, payload());
        W.BattleSystem.damage(st, female, 20, "淫气改造", noa, payload());
        W.BattleSystem.damage(st, b.enemies[0], 20, "淫气改造", noa, payload());
        W.BattleSystem.damage(st, male, 20, "淫气改造", noa, payload({ noaMaleHit: false }));
        out.hook = { calls: probe.rec.slice(), maleHp: male.hp, femaleHp: female.hp };
      } finally { probe.restore(); }
      // ④ 旧档迁移：旧技能名快照读档后变成新名且不留幽灵条目
      try {
        const { noa } = reset(["male"]);
        noa.skills = [{ name: "淫气改造", type: "passive", text: "旧版" }];
        noa.skipPlayReason = "改造副作用";
        const ok = W.StoreRepairs?.normalizeMergedSkills?.(st);
        out.migrate = { ok, names: noa.skills.map(s => s.name), reason: noa.skipPlayReason };
      } catch (e) { out.migrate = { err: String(e.message || e) }; }
      return out;
    });
    ck("S3 真实 useCard：诺亚出牌阶段使用【杀】消耗 1 点淫气（原免淫气已删）",
      B.slash.before === 5 && B.slash.after === 4 && !B.slash.err && !B.slash.free, B.slash);
    ck("S4 真实 endTurn：2 名男性各吃一次伤害，台词在伤害落地之后播且只播【淫气改造】",
      B.endTurn.damageCalls === 2 && B.endTurn.lineCalls >= 1
      && B.endTurn.calls[0]?.phase === "damage"
      && B.endTurn.calls.filter(c => c.phase === "line").every(c => c.n === "淫气改造")
      && B.endTurn.hpAfter.every((hp, i) => hp < B.endTurn.hpBefore[i])
      && /淫气改造发作/.test(B.endTurn.log), B.endTurn);
    ck("S5 真实伤害钩子：只对男性友方播台词、女性/敌方/无标记不播",
      B.hook.calls.length >= 1 && B.hook.calls.every(c => c.n === "淫气改造")
      && B.hook.calls.every(c => c.target === "m0")
      && B.hook.femaleHp < 300 && B.hook.maleHp < 300, B.hook);
    ck("S6 旧档迁移：技能表保持【淫气改造】、无误写的魅力改造幽灵条目、跳过原因同步",
      B.migrate.names?.includes("淫气改造") && !B.migrate.names?.includes("魅力改造")
      && B.migrate.reason === "淫气改造", B.migrate);
    ck("S7 版本戳为当前 build（≥752）且全程零 JS 错误",
      Number((A.meta.match(/-(\d+)$/) || [])[1] || 0) >= 752 && errors.length === 0,
      { meta: A.meta, errors });
  } catch (e) {
    console.log("FATAL " + String(e.stack || e).slice(0, 900));
    R.push(["FATAL", false]);
  } finally { await br.close(); }
  const bad = R.filter(([, ok]) => !ok);
  console.log(`\n674 ⭐淫气改造重做稿实机  ${R.length - bad.length} / ${R.length}`);
  if (bad.length) process.exitCode = 1;
})();
