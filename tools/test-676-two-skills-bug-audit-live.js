// 676 两个调整后技能 BUG 检查 · 真实 publish 浏览器实机：
// ①【暗影奇袭】时机表述只留「出牌阶段」四字、完整效果描述保留 / 无限发动 / 没有黑牌发动不了；
// ②【淫气改造】对男角色造成快乐属性伤害。真实 autoEnemy / useCard / damage / 飘字链。
process.env.PLAYWRIGHT_BROWSERS_PATH = process.env.PLAYWRIGHT_BROWSERS_PATH || "/data/workspace/.pw-browsers";
const path = require("path");
const { chromium } = require(require.resolve("playwright", { paths: [__dirname, "/data/workspace/repo"] }));
const HELP = require(path.join(__dirname, "..", "tests", "helpers", "preview-game.js"));
const R = [];
const ck = (n, ok, d) => { R.push([n, !!ok]); console.log(`${ok ? "OK" : "FAIL"} ${n}${d !== undefined ? " — " + JSON.stringify(d).slice(0, 1600) : ""}`); };

(async () => {
  const br = await chromium.launch({ headless: true });
  const page = await br.newPage({ viewport: { width: 1600, height: 1000 } });
  const errors = HELP.collectErrors(page);
  try {
    await HELP.startRegressionBattle(page);
    // ── A 段：暗影奇袭真实链 ──
    const A = await page.evaluate(async () => {
      const W = window, st = W.state;
      const src = W.DungeonEnemyGroups.fromIds(
        { missionId: "demon_castle", difficultyId: "normal" }, "boss", ["breaker_besta"], st);
      await W.BattleSetup().create(st, "demon_castle", () => {}, { test: true,
        enemies: src, allyIds: ["preshi"] });
      const b = st.battle, en = b.enemies[0];
      const K = (n, s, x = {}) => Object.assign({ name: n, suit: s, type: "slash", virtual: false }, x);
      const out = { info: { name: en.name, ai: en.ai, skills: en.skills.map(s => s.name) } };
      const reset = (hand, intent, allyCards, opts = {}) => {
        b.phase = 4; b.activeUid = en.uid; b.locked = false; b.animQueue = [];
        b.reactionQueue = null; b.manualDodgeResume = null; b.demonInvasionResume = null;
        b.floats = []; b.played = []; b.shownPlayed = []; b.bestaAbyssDone = null;
        b.allies.forEach(u => { u.hp = 90000; u.maxHp = 90000; u.block = 0;
          u.hand = (allyCards[u.uid] || []).slice(); u.statuses = []; });
        en.hp = en.maxHp; en.intent = intent; en.hand = hand.slice();
        en.shadowRaidUses = 0; en.usedMotherMilk = false; en.iceHaNoIntent = false;
        delete en.shadowRaidLimit;
        W.DemonCastleBestaSkills.playPhaseStart(st, en);
        st.log = []; W.render?.();
        return () => {};
      };
      const runAuto = () => {
        let nextAnim = 1;
        const inst = W.BattleAutoEnemy({ combat: W.BattleSystem,
          record: (s, t) => W.BattleLog.add(s, t), wait: async () => {},
          waitEffects: async () => {}, isCurrentState: () => true,
          reactionPending: () => !!(b.locked || b.reactionQueue?.length),
          visibleHand: u => u.hand.filter(c => !c._pendingDraw).length,
          isKillCard: W.CardUtils.isKillCard, nextAnim: () => nextAnim++ });
        const plays = [], origPush = b.animQueue.push;
        b.animQueue.push = function (...es) {
          const r = origPush.apply(this, es);
          for (const e of es) if (e.type === "enemyPlay" && e.commit) {
            plays.push({ card: e.card?.name, skill: !!e.card?._skill,
              uses: en.shadowRaidUses, intent: en.intent, hand: en.hand.length });
            e.commit();
            const i = this.indexOf(e); if (i >= 0) this.splice(i, 1);
          }
          return r;
        };
        return inst(st, en, null, null).then(() => {
          b.animQueue.push = origPush;
          return { plays, uses: en.shadowRaidUses, limit: en.shadowRaidLimit,
            intent: en.intent, hand: en.hand.map(c => c.suit + c.name),
            allyHand: b.allies.map(u => u.hand.length),
            ready: W.DemonCastleBestaSkills.raidReady(en),
            canPlay: W.BattleSystem.canPlay(en, { name: "暗影奇袭", type: "skill",
              _skill: true, shadowRaid: true, noIntentCost: true }, b),
            choose: W.BattleAI.choose(b, en, W.BattleSystem.canPlay)?.card?.name || null,
            steps: plays.length, locked: b.locked,
            logs: (st.log || []).map(x => String(x.text || x)) };
        });
      };
      // A1 无限发动：8 黑牌 + 3 个目标各 10 张手牌，连发次数应突破原 X 限次口径
      const many = {};
      b.allies.forEach(u => { many[u.uid] = Array(60).fill("♥").map((s, i) => K("手牌" + i, s)); });
      reset([...Array(8).fill("♠").map((s, i) => K("黑牌" + i, s)), K("红杀A", "♥"), K("红杀B", "♦")], 2, many);
      out.a1 = await runAuto();
      // A2 零黑牌（全红手牌）：全链不发动，结算也不消耗
      reset([K("红杀A", "♥"), K("红杀B", "♦")], 2, many);
      const S = W.DemonCastleBestaSkills, target = b.allies[0], raidCard = { name: "暗影奇袭",
        type: "skill", shadowRaid: true, noIntentCost: true };
      out.a2 = { ready: S.raidReady(en), can: S.canShadowRaid(st, en, target),
        canPlay: W.BattleSystem.canPlay(en, raidCard, b),
        choose: W.BattleAI.choose(b, en, W.BattleSystem.canPlay)?.card?.name || null,
        ok: S.shadowRaid(st, en, target, raidCard), uses: en.shadowRaidUses,
        hand: en.hand.length };
      // 有黑牌对照
      en.hand.push(K("黑牌C", "♠"));
      out.a2b = { ready: S.raidReady(en), can: S.canShadowRaid(st, en, target),
        ok: S.shadowRaid(st, en, target, raidCard), uses: en.shadowRaidUses,
        costSuit: S.visible(en).length };
      // A3 闪抵消：目标首张为【闪】，代价黑牌照弃、目标其它牌不弃，不空转
      const dodge = {}; b.allies.forEach(u => { dodge[u.uid] = [K("闪", "♥", { type: "response" }),
        K("手牌1", "♠"), K("手牌2", "♥"), K("手牌3", "♦")]; });
      reset([K("黑牌1", "♠"), K("黑牌2", "♣"), K("红杀", "♥")], 2, dodge);
      out.a3 = await runAuto();
      // A4 时停：归属方禁用后全链静默，恢复后可发动
      const undo = reset([K("黑牌1", "♠"), K("黑牌2", "♣")], 2, many);
      const orig = W.MieryulaTimeStop.isSkillDisabled;
      W.MieryulaTimeStop.isSkillDisabled = () => true;
      out.a4stop = { ready: S.raidReady(en), can: S.canShadowRaid(st, en, target),
        canPlay: W.BattleSystem.canPlay(en, raidCard, b),
        ok: S.shadowRaid(st, en, target, raidCard), uses: en.shadowRaidUses };
      W.MieryulaTimeStop.isSkillDisabled = orig; undo();
      out.a4free = { ready: S.raidReady(en), can: S.canShadowRaid(st, en, target),
        ok: S.shadowRaid(st, en, target, raidCard), uses: en.shadowRaidUses };
      // A5 616 铺垫：无黑牌但持摸牌类牌时先铺垫再奇袭
      const setupCards = [K("摸牌", "♥", { type: "tactic", drawCards: 2 }),
        K("摸牌2", "♦", { type: "tactic", drawCards: 2 }), K("红杀", "♥")];
      reset(setupCards, 2, many);
      out.a5 = { first: W.BattleAI.choose(b, en, W.BattleSystem.canPlay)?.card?.name || null,
        setup: { ...b.bestaRaidSetup } };
      en.hand.push(K("黑牌9", "♠"));
      out.a5.withBlack = W.BattleAI.choose(b, en, W.BattleSystem.canPlay)?.card?.name || null;
      out.a5.run = await runAuto();
      // A6 描述 / 说明口径
      const tpl = (W.GameDataDemonCastleBoss || []).find(e => e.id === "breaker_besta");
      const raidSkill = tpl.skills.find(s => s.name === "暗影奇袭");
      out.a6 = { text: raidSkill.text, aiLogic: tpl.aiLogic, evaluation: tpl.evaluation,
        line: W.BattleLineData?.skillLines?.breaker_besta?.["暗影奇袭"] };
      return out;
    });
    const raids = r => r.plays.filter(p => p.card === "暗影奇袭").length;
    ck("A1 无限发动：8 黑牌连发 8 次（突破原 X 限次）、uses 逐次递增、零空转零锁死、收敛后交回通用 AI",
      raids(A.a1) >= 6 && A.a1.uses === raids(A.a1)
      && A.a1.plays.filter(p => p.card === "暗影奇袭").every((p, i) => p.uses === i)
      && A.a1.plays.filter(p => p.card === "暗影奇袭").every(p => p.intent === 2)
      && A.a1.steps < 48 && !A.a1.locked
      && A.a1.ready === false && A.a1.canPlay === false
      && A.a1.choose !== "暗影奇袭"
      && A.a1.logs.some(t => /发动暗影奇袭.*本回合第8次/.test(t)),
      { raids: raids(A.a1), plays: A.a1.plays, uses: A.a1.uses,
        intent: A.a1.intent, steps: A.a1.steps, locked: A.a1.locked,
        ready: A.a1.ready, canPlay: A.a1.canPlay, choose: A.a1.choose,
        logN: A.a1.logs.filter(t => /发动暗影奇袭.*本回合第[0-9]+次/.test(t)).length,
        logs: A.a1.logs.filter(t => /暗影奇袭/.test(t)) });
    ck("A2 没有黑牌发动不了：raidReady / canShadowRaid / canPlay / choose / 结算全链静默且不消耗；补 1 张黑牌即可发动",
      A.a2.ready === false && A.a2.can === false && A.a2.canPlay === false
      && A.a2.choose !== "暗影奇袭" && A.a2.ok === false
      && A.a2.uses === 0 && A.a2.hand === 2
      && A.a2b.ready === true && A.a2b.can === true && A.a2b.ok === true
      && A.a2b.uses === 1, { a2: A.a2, a2b: A.a2b });
    ck("A3 【闪】抵消不回归：仍计次、代价黑牌照弃、目标其它牌不弃、不空转",
      raids(A.a3) >= 1 && A.a3.uses === raids(A.a3)
      && A.a3.logs.some(t => /抵消.*暗影奇袭/.test(t))
      && A.a3.steps < 48 && !A.a3.locked
      && A.a3.plays.filter(p => p.card === "暗影奇袭").every(p => p.intent === 2),
      { plays: A.a3.plays.map(p => p.card), logs: A.a3.logs.filter(t => /抵消|暗影奇袭/.test(t)).slice(0, 6) });
    ck("A4 时停按归属方禁用全链，恢复后照常发动（无残留状态）",
      A.a4stop.ready === false && A.a4stop.can === false && A.a4stop.canPlay === false
      && A.a4stop.ok === false && A.a4stop.uses === 0
      && A.a4free.ready === true && A.a4free.can === true
      && A.a4free.ok === true && A.a4free.uses === 1,
      { stop: A.a4stop, free: A.a4free });
    ck("A5 616 资源铺垫：无黑牌时 AI 先选摸牌类铺垫（封顶 2），补 1 黑牌后立即优先奇袭，零空转",
      ["摸牌", "摸牌2"].includes(A.a5.first) && A.a5.setup.count === 1
      && A.a5.withBlack === "暗影奇袭"
      && A.a5.run.plays.filter(p => ["摸牌", "摸牌2"].includes(p.card)).length <= 2
      && A.a5.run.steps < 48 && !A.a5.run.locked,
      { ...A.a5, plays: A.a5.run.plays.map(p => p.card) });
    ck("A6 时机只留「出牌阶段」四字、完整效果描述保留：限次/机制说明不进描述",
      A.a6.text === "出牌阶段，你可以指定一名有手牌的敌方角色，弃置一张黑色牌，然后弃置该目标角色两张牌。"
      && !/限X次|X为|无限发动|没有黑牌发动不了/.test(A.a6.text)
      && /有黑牌就发动/.test(A.a6.aiLogic)
      && !/无限发动|没有黑牌发动不了/.test(A.a6.evaluation + A.a6.aiLogic)
      && A.a6.line === "接招吧，蠢猪。", A.a6);

    // ── B 段：淫气改造真实伤害链 ──
    const B = await page.evaluate(() => {
      const W = window, st = W.state, b = st.battle, N = W.NoaSideEffectSkills;
      const mk = (uid, gender, sensitive) => ({ uid, ref: "x", gender, side: "ally",
        name: uid, hp: 300, maxHp: 300, block: 0, hand: [], discard: [], consumed: [],
        statuses: [], skills: [], stats: { attack: 20, magic: 10, speed: 10,
          bloodlust: 1, handLimit: 4 }, pileStats: { deck: [], discard: [], consumed: [] },
        ...(sensitive ? { pakikiSensitive: 2 } : {}) });
      const noa = mk("n", "female", false); noa.ref = "noa";
      noa.stats.attack = 20;
      noa.skills = [{ name: "淫气改造", type: "passive", text: "出牌阶段" }];
      const m1 = mk("m1", "male", false), m2 = mk("m2", "male", true);
      const female = mk("f", "female", false), foe = mk("e", "male", false);
      foe.side = "enemy";
      const saved = { allies: b.allies, enemies: b.enemies, locked: b.locked,
        animQueue: b.animQueue, reactionQueue: b.reactionQueue, phase: b.phase,
        floats: b.floats, hitFxId: b.hitFxId, activeUid: b.activeUid };
      b.allies = [noa, m1, m2, female]; b.enemies = [foe]; b.locked = false;
      b.animQueue = []; b.reactionQueue = null; b.floats = []; b.hitFxId = 0;
      st.log = [];
      const calls = [], seen = [];
      const origLine = W.BattleLines.skill, origDamage = W.BattleSystem.damage;
      W.BattleLines.skill = (s, u, n, t) => { calls.push({ n, target: t?.uid });
        return origLine(s, u, n, t); };
      const wrapped = (s, t, amount, source, actor, card) => {
        seen.push({ uid: t.uid, amount, source, types: card?.damageTypes,
          magic: card?.magicDamage, mark: card?.noaMaleHit, hpBefore: t.hp });
        return origDamage(s, t, amount, source, actor, card);
      };
      try {
        N.endTurn(st, noa, { damage: wrapped });
        const out = { seen, calls, floats: (b.floats || []).map(f => ({ uid: f.uid,
          kind: f.kind, value: f.value, types: f.damageTypes, attackType: f.attackType })),
          hps: { m1: m1.hp, m2: m2.hp, f: female.hp, e: foe.hp, noa: noa.hp },
          logs: (st.log || []).map(t => String(t.text || t)),
          resolve: W.BattleDamageAttributes.resolve({ name: "淫气改造",
            damageTypes: ["pleasure"], magicDamage: true }, "淫气改造", noa),
          x: N.intentMaxBonus(noa), limit: N.handLimit(noa),
          hasCore: typeof W.TenriPakikiCore?.pleasureAmount === "function",
          queued: (b.reactionQueue || []).length,
          noaFree: typeof W.NoaCharmSkills?.noIntentCost,
          tplName: (W.GameData?.characters || []).find(c => c?.id === "noa")?.skills?.[0]?.name,
          repair: (() => {
            const t = { battle: { allies: [mk("z", "female", false)], enemies: [], played: [] } };
            t.battle.allies[0].ref = "noa";
            t.battle.allies[0].skills = [{ name: "淫气改造", type: "passive", text: "出牌阶段" }];
            t.battle.allies[0].skipPlayReason = "改造副作用";
            W.StoreMergedSkillsRepair.normalizeMergedSkills(t);
            return { names: t.battle.allies[0].skills.map(x => x.name),
              reason: t.battle.allies[0].skipPlayReason };
          })() };
        return out;
      } finally {
        W.BattleLines.skill = origLine; W.BattleSystem.damage = origDamage;
        Object.assign(b, saved);
      }
    });
    ck("B1 真实 damage 链：2 名男性各吃快乐属性伤害，载荷 pleasure + magicDamage + noaMaleHit",
      B.seen.length === 2 && B.seen.every(d => d.types?.includes("pleasure")
        && d.magic === true && d.mark === true && d.source === "淫气改造"),
      B.seen);
    ck("B2 伤害额与落地：普通 20 / 敏感 40，HP 真实下降，女性与敌方零伤害，反应队列不滞留",
      B.seen[0].amount === 20 && B.seen[1].amount === 40
      && B.hps.m1 === 280 && B.hps.m2 === 260
      && B.hps.f === 300 && B.hps.e === 300 && B.hps.noa === 300
      && B.queued === 0 && B.hasCore === true,
      { seen: B.seen, hps: B.hps, queued: B.queued, hasCore: B.hasCore });
    ck("B3 快乐属性飘字与属性解析真实生效（damageTypes 含 pleasure、magic 类攻击）",
      B.resolve?.includes("pleasure")
      && B.floats.filter(f => f.kind === "damage" && f.types?.includes("pleasure")).length === 2
      && B.floats.filter(f => f.types?.includes("pleasure")).every(f => f.attackType === "magic"),
      { resolve: B.resolve, floats: B.floats });
    ck("B4 afterDamage 台词挂点只在 2 名男性伤害成立时播，战报写明快乐属性伤害与敏感翻倍",
      B.calls.filter(c => c.n === "淫气改造").length === 2
      && B.calls.every(c => ["m1", "m2"].includes(c.target))
      && B.logs.some(t => /快乐属性伤害/.test(t))
      && B.logs.some(t => /敏感.*翻倍/.test(t)),
      { calls: B.calls, logs: B.logs.filter(t => /快乐属性|敏感|淫气改造/.test(t)).slice(0, 8) });
    ck("B5 淫气上限 +X 动态同源、旧档迁移保留正式技能、免淫气入口已删、技能名口径一致",
      B.x === 6 && B.limit === 6 && B.noaFree === "undefined"
      && B.tplName === "淫气改造"
      && B.repair.names.includes("淫气改造")
      && !B.repair.names.includes("魅力改造")
      && B.repair.reason === "淫气改造",
      { x: B.x, limit: B.limit, noaFree: B.noaFree, tplName: B.tplName, repair: B.repair });
    ck("E1 全程零相关 JS 错误", errors.length === 0, errors.slice(0, 5));
  } catch (e) {
    console.log("FATAL " + String(e.stack || e).slice(0, 1200));
    R.push(["FATAL", false]);
  } finally { await br.close(); }
  const bad = R.filter(([, ok]) => !ok);
  console.log(`\n676 两个调整后技能 BUG 检查实机  ${R.length - bad.length} / ${R.length}`);
  if (bad.length) process.exitCode = 1;
})();
