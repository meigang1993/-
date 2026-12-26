// 675 用户稿校正 · 真实 publish 浏览器实机：
// ① 暗影奇袭取消黑牌限制 ② 技能名改回淫气改造 ③ 对男角色造成快乐属性伤害。
process.env.PLAYWRIGHT_BROWSERS_PATH = process.env.PLAYWRIGHT_BROWSERS_PATH || "/data/workspace/.pw-browsers";
const path = require("path");
const { chromium } = require(require.resolve("playwright", { paths: [__dirname, "/data/workspace/repo"] }));
const HELP = require(path.join(__dirname, "..", "tests", "helpers", "preview-game.js"));
const R = [];
const ck = (n, ok, d) => { R.push([n, !!ok]); console.log(`${ok ? "OK" : "FAIL"} ${n}${d !== undefined ? " — " + JSON.stringify(d).slice(0, 1500) : ""}`); };

(async () => {
  const br = await chromium.launch({ headless: true });
  const page = await br.newPage({ viewport: { width: 1600, height: 1000 } });
  const errors = HELP.collectErrors(page);
  try {
    await HELP.startRegressionBattle(page);
    // ── A 数据口径与台词 ──
    const A = await page.evaluate(() => {
      const W = window;
      const besta = (W.GameDataDemonCastleBoss || []).find(e => e.id === "breaker_besta");
      const raid = (besta?.skills || []).find(s => s.name === "暗影奇袭");
      const noa = (W.GameData?.characters || []).find(c => c?.id === "noa");
      return {
        raidText: raid?.text, aiLogic: besta?.aiLogic, evaluation: besta?.evaluation,
        raidCard: raid?.card, raidLine: W.BattleLineData?.skillLines?.breaker_besta?.["暗影奇袭"],
        noaName: noa?.skills?.[0]?.name, noaRole: noa?.role, noaText: noa?.skills?.[0]?.text,
        noaEvaluation: noa?.evaluation, noaLine: W.BattleLineData?.skillLines?.noa?.["淫气改造"],
        badNameInBundle: (document.documentElement.outerHTML || "").includes("魅力改造"),
        meta: document.querySelector('meta[name="game-build"]')?.content || "",
      };
    });
    ck("S1 676 口径：时机只留「出牌阶段」四字、原有完整效果描述保留、限次/说明不进描述",
      A.raidText === "出牌阶段，你可以指定一名有手牌的敌方角色，弃置一张黑色牌，然后弃置该目标角色两张牌。"
      && !/限X次|X为|无限发动|没有黑牌发动不了/.test(A.raidText || "")
      && /有黑牌就发动/.test(A.aiLogic || "")
      && !/无限发动|没有黑牌发动不了/.test((A.aiLogic || "") + (A.evaluation || ""))
      && A.raidCard?.shadowRaid === true && A.raidCard?.noIntentCost === true
      && A.raidLine === "接招吧，蠢猪。", A);
    ck("S2 技能名改回【淫气改造】：角色表/身份/描述/台词表一致，页面无魅力改造残留",
      A.noaName === "淫气改造" && A.noaRole === "淫气改造者"
      && /快乐属性伤害/.test(A.noaText || "")
      && /快乐属性伤害/.test(A.noaEvaluation || "")
      && A.noaLine === "全部！全部进来！！" && A.badNameInBundle === false,
      { noaName: A.noaName, noaRole: A.noaRole, noaLine: A.noaLine, bad: A.badNameInBundle });

    // ── B 暗影奇袭真实结算：零黑牌发动不了；补黑牌后无限发动 ──
    const B = await page.evaluate(() => {
      const W = window, st = W.state, b = st.battle, S = W.DemonCastleBestaSkills;
      const K = suit => ({ name: "杀（普攻）", suit, type: "slash" });
      const actor = { uid: "e0", side: "enemy", name: "破灭者贝丝妲", ai: "breaker_besta",
        hp: 1300, maxHp: 1300, intent: 2, block: 0, hand: [K("♥"), K("♦")],
        discard: [], consumed: [], statuses: [], skills: [{ name: "混沌之力" },
          { name: "暗影奇袭" }, { name: "深渊之手" }],
        stats: { attack: 60, magic: 77, speed: 70, bloodlust: 1, handLimit: 4 },
        pileStats: { deck: [], discard: [], consumed: [] } };
      const target = { uid: "a0", side: "ally", name: "玩家", hp: 100, maxHp: 100,
        hand: Array(20).fill("♥").map(K), discard: [], consumed: [], statuses: [], skills: [],
        stats: { attack: 20, magic: 20, speed: 10, bloodlust: 1, handLimit: 4 },
        pileStats: { deck: [], discard: [], consumed: [] } };
      const saved = { allies: b.allies, enemies: b.enemies, activeUid: b.activeUid,
        phase: b.phase, locked: b.locked, animQueue: b.animQueue, played: b.played,
        shownPlayed: b.shownPlayed, reactionQueue: b.reactionQueue, turn: b.turn };
      b.allies = [target]; b.enemies = [actor]; b.activeUid = "e0"; b.phase = 4;
      b.locked = false; b.animQueue = []; b.played = []; b.shownPlayed = [];
      b.reactionQueue = null; st.log = []; st.battleLog = [];
      W.state = st;
      try {
        S.playPhaseStart(st, actor);
        const raid = { name: "暗影奇袭", type: "skill", shadowRaid: true, noIntentCost: true };
        const noBlack = { ready: S.raidReady(actor),
          can: S.canShadowRaid(st, actor, target),
          ok: S.shadowRaid(st, actor, target, raid), uses: actor.shadowRaidUses,
          hand: actor.hand.length };
        actor.hand.push(K("♠"), K("♣"), K("♠"));
        const ready = S.raidReady(actor), uses = [];
        for (let i = 0; i < 6; i++) {
          if (!S.canShadowRaid(st, actor, target)) break;
          S.shadowRaid(st, actor, target, raid);
          uses.push(actor.shadowRaidUses);
        }
        return { noBlack, ready, uses, limit: actor.shadowRaidLimit,
          hand: actor.hand.map(c => c.suit), targetHand: target.hand.length,
          intent: actor.intent,
          cost: (actor.pileStats.discard || []).filter(c => c.suit === "♠" || c.suit === "♣")
            .map(c => c.suit),
          logs: (st.log || []).map(t => String(t.text || t)).filter(t => /暗影奇袭/.test(t)) };
      } finally { Object.assign(b, saved); }
    });
    ck("S3 真实 shadowRaid：零黑牌全链静默、补 3 黑牌连发 3 次无限发动、弃黑牌、不扣淫气",
      B.noBlack.ready === false && B.noBlack.can === false && B.noBlack.ok === false
      && B.noBlack.uses === 0 && B.noBlack.hand === 2
      && B.ready === true && B.uses.join() === "1,2,3" && B.limit === undefined
      && B.hand.join() === "♥,♦" && B.cost.join() === "♠,♣,♠"
      && B.targetHand === 14 && B.intent === 2
      && B.logs.some(t => /本回合第3次/.test(t)), B);

    // ── C 淫气改造快乐属性伤害 ──
    const C = await page.evaluate(() => {
      const W = window, st = W.state, b = st.battle, N = W.NoaSideEffectSkills;
      const mk = (uid, gender, sensitive) => ({ uid, ref: "x", gender, side: "ally",
        name: uid, hp: 300, maxHp: 300, block: 0, hand: [], discard: [], consumed: [],
        statuses: [], skills: [], stats: { attack: 20, magic: 10, speed: 10,
          bloodlust: 1, handLimit: 4 }, pileStats: { deck: [], discard: [], consumed: [] },
        ...(sensitive ? { pakikiSensitive: 2 } : {}) });
      const noa = mk("n", "female", false); noa.ref = "noa";
      noa.skills = [{ name: "淫气改造", type: "passive", text: "结束阶段…" }];
      const m1 = mk("m1", "male", false), m2 = mk("m2", "male", true);
      const saved = { allies: b.allies, enemies: b.enemies, locked: b.locked,
        animQueue: b.animQueue, reactionQueue: b.reactionQueue, phase: b.phase };
      b.allies = [noa, m1, m2]; b.enemies = []; b.locked = false;
      b.animQueue = []; b.reactionQueue = null; st.log = []; st.battleLog = [];
      const seen = [];
      try {
        N.endTurn(st, noa, { damage: (s, t, amt, src, actor, card) => seen.push({
          uid: t.uid, amt, src, types: card?.damageTypes, magic: card?.magicDamage,
          mark: card?.noaMaleHit, hpBefore: t.hp }) });
        return { seen, logs: (st.log || []).map(t => String(t.text || t)),
          x: N.intentMaxBonus(noa), limit: N.handLimit(noa) };
      } finally { Object.assign(b, saved); }
    });
    ck("S4 真实 endTurn：2 名男性各吃快乐属性伤害，载荷 pleasure+magicDamage，敏感者翻倍，战报写明",
      C.seen.length === 2
      && C.seen.every(d => d.types?.includes("pleasure") && d.magic === true && d.mark === true
        && d.src === "淫气改造")
      && C.seen[0].amt === 20 && C.seen[1].amt === 40
      && C.logs.some(t => /快乐属性伤害/.test(t))
      && C.x === 6 && C.limit === 6, C);
    ck("S5 版本戳为当前 build（≥752）且全程零 JS 错误",
      Number((A.meta.match(/-(\d+)$/) || [])[1] || 0) >= 752 && errors.length === 0,
      { meta: A.meta, errors });
  } catch (e) {
    console.log("FATAL " + String(e.stack || e).slice(0, 900));
    R.push(["FATAL", false]);
  } finally { await br.close(); }
  const bad = R.filter(([, ok]) => !ok);
  console.log(`\n675 用户稿校正实机  ${R.length - bad.length} / ${R.length}`);
  if (bad.length) process.exitCode = 1;
})();
