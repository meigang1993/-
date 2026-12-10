// 454 实机：【群尸齐攻】扩散的虚拟杀 × 虚拟杀相关技能 / 饰品。
// 真实 publish bundle + Chromium + 真实 useCard / useVirtualKill / 饰品判据链。
// 修复口径：技能批量扩散的虚拟杀与【红缨连鬼斩】派生杀同口径——不是玩家真实
// 出牌，关闭 afterCardPlayed 钩子链、不计 MVP、不污染「本回合未出杀」判据；
// 受击类（半魅魔血 / 血刺 / 电磁反制）与「使用杀牌」类饰品仍逐段生效。
process.env.PLAYWRIGHT_BROWSERS_PATH = process.env.PLAYWRIGHT_BROWSERS_PATH
  || "/data/workspace/.pw-browsers";
const path = require("path");
const { chromium } = require("playwright");
const HELP = require(path.join(__dirname, "..", "tests", "helpers", "preview-game.js"));
let pass = 0, fail = 0;
const check = (name, ok, extra) => {
  if (ok) { pass += 1; console.log(`✅ ${name}`); }
  else { fail += 1; console.log(`❌ ${name}${extra !== undefined ? "  ← " + JSON.stringify(extra) : ""}`); }
};

(async () => {
  const browser = await chromium.launch({ headless: true, args: ["--no-sandbox"] });
  const page = await browser.newPage({ viewport: { width: 1600, height: 1000 } });
  const errors = HELP.collectErrors(page);
  try {
    await HELP.startRegressionBattle(page);
    const R = await page.evaluate(async () => {
      const W = window, st = W.state, b = st.battle, out = {};
      const FG = (W.GameData?.characters || []).find(x => x.id === "fused_girl");
      const SKILLS = (FG?.skills || []).map(x => ({ ...x }));
      const CHIYO = [{ name: "红缨连鬼斩", type: "trigger" },
        { name: "心眼拔刀术", type: "trigger" }];
      const HEART = [{ name: "神心自愈", type: "passive" }];
      const mk = (uid, name, side, over) => Object.assign({
        uid, name, side, hp: 100, maxHp: 100, block: 0, hand: [], discard: [],
        consumed: [], statuses: [], battleRelics: [], skills: [], deck: [],
        stats: { attack: 10, magic: 10, speed: 10, handLimit: 99 },
      }, over || {});
      // battle-flow 的 allUnits 用 WeakMap 缓存 allies.concat(enemies)，
      // 必须原地改造数组内对象，不 splice / 不换数组。
      const shapeAt = (arr, i, data) => {
        while (arr.length <= i) arr.push({});
        const u = arr[i];
        for (const k of Object.keys(u)) delete u[k];
        return Object.assign(u, data);
      };
      let logs = [], virtuals = [];
      const origAdd = W.BattleLog.add;
      W.BattleLog.add = function (s, t) { logs.push(String(t)); return origAdd.call(this, s, t); };
      const origVirtual = W.BattleSystem.useVirtualKill;
      W.BattleSystem.useVirtualKill = function (s, a, t, c) {
        virtuals.push({ actor: a?.uid, target: t?.uid, name: c?.name,
          swarm: !!c?._ghoulSwarmVirtual, chiyo: !!c?._chiyoChainVirtual,
          skipAfter: !!c?.skipAfterCardPlayed, skipMvp: !!c?.skipMvpCardCount,
          skipSlashFlag: !!c?._skipPlayedSlashFlag,
          generated: c?.generatedBySkill || "" });
        return origVirtual.call(this, s, a, t, c);
      };

      function setup(opt = {}) {
        logs = []; virtuals = [];
        ["awaitingFusedGirlSwoopUid", "fusedGirlSwoopPromptedUid",
          "fusedGirlSwoopActivatedUid", "awaitingBloodWallUid", "bloodWallPromptedUid",
          "bloodWallActivatedUid", "ghoulSwarmResume", "_deferSharePrompts",
          "chiyoChain", "noaUltimateChain", "kaiichiShare", "kaiichiShareQueue",
          "kaiichiShareScheduled", "reactionQueue", "counterTrigger",
          "counterTriggerQueue", "karunaBubble", "karunaBubblePending"].forEach(k => delete b[k]);
        b.locked = false; b.animQueue = []; b._damageDepth = 0; b.phase = 4;
        b.pendingVictory = false; b.pendingDefeat = false; b.victoryScreen = false;
        b.defeat = false; b.testComplete = false; b.roundNo = 1;
        st.battleLog = []; st.log = [];
        const F = shapeAt(b.allies ||= [], 0, mk("f0", "合成少女", "ally", {
          ref: "fused_girl", skills: SKILLS, hp: 100, maxHp: 100,
          stats: { attack: 20, magic: 10, speed: 10, handLimit: 99 },
        }));
        const C = shapeAt(b.allies, 1, mk("a1", "队友1", "ally", {
          ref: opt.mateRef || "mate", skills: opt.mateSkills || [],
          hp: opt.mateHp || 100, maxHp: 100,
          hand: opt.mateHand || [],
          deck: Array.from({ length: 12 }, (_, i) =>
            ({ name: "判定" + i, suit: i === 11 ? "♥" : "♠", type: "tactic" })),
          discard: [], statuses: opt.stopMate ? ["时停"] : [],
          battleRelics: opt.relics || [],
          stats: { attack: 15, magic: 10, speed: 10, handLimit: 99 },
        }));
        const M = shapeAt(b.allies, 2, mk("a2", "队友2", "ally", {
          ref: "mate", hp: 100, maxHp: 100,
          hand: opt.mate2Hand || [], battleRelics: opt.relics2 || [],
          stats: { attack: 12, magic: 10, speed: 10, handLimit: 99 },
        }));
        for (let i = 3; i < b.allies.length; i++)
          shapeAt(b.allies, i, mk("s" + i, "影子", "ally", { ref: "shadow", hp: 0, maxHp: 0 }));
        const E = shapeAt(b.enemies ||= [], 0, mk("e0", "敌A", "enemy", {
          hp: 1000, maxHp: 1000, ref: opt.targetRef || "foe",
          hand: [{ name: "手牌红桃", suit: "♥", type: "tactic" }],
          skills: opt.targetSkills || [],
          stats: { attack: 10, magic: 10, speed: 10, handLimit: 99 },
          deck: Array.from({ length: 60 }, () => ({ name: "杀（普攻）",
            type: "slash", suit: "♠", scale: "attack" })),
        }));
        for (let i = 1; i < b.enemies.length; i++)
          shapeAt(b.enemies, i, mk("es" + i, "敌影", "enemy", { hp: 0, maxHp: 0 }));
        b.roundOrder = [F.uid, C.uid, M.uid, E.uid];
        b.roundIndex = 0; b.activeUid = "f0";
        return { F, C, M, E };
      }
      function play(opt = {}, suit = "♠") {
        const { F, C, M, E } = setup(opt);
        const card = W.CardUtils.fromEntity("杀（普攻）",
          { suit, virtual: false, noIntentCost: true });
        F.hand = [card];
        const hp0 = E.hp, mateHp0 = C.hp, mateBlock0 = C.block, m2Block0 = M.block;
        let err = null;
        try { W.BattleSystem.useCard(st, F, E, card); }
        catch (e) { err = String(e.stack || e); }
        return { err, hp0, hp1: E.hp,
          mateHp0, mateHp1: C.hp, mateBlock: [mateBlock0, C.block],
          m2Block: [m2Block0, M.block],
          locked: !!b.locked, chiyoChain: !!b.chiyoChain,
          swarmResume: !!b.ghoulSwarmResume, defer: !!b._deferSharePrompts,
          shareQueue: (b.kaiichiShareQueue || []).length,
          reactionQueue: (b.reactionQueue || []).length,
          playedSlash: [!!F.playedSlashThisTurn, !!C.playedSlashThisTurn,
            !!M.playedSlashThisTurn],
          logs: logs.slice(), virtuals: virtuals.slice(),
          C, M, E, F, st, W };
      }
      const compact = r => {
        if (!r) return null;
        const copy = { err: r.err, hp: [r.hp0, r.hp1],
          mateHp: [r.mateHp0, r.mateHp1], mateBlock: r.mateBlock, m2Block: r.m2Block,
          locked: r.locked, chiyoChain: r.chiyoChain, swarmResume: r.swarmResume,
          defer: r.defer, shareQueue: r.shareQueue, reactionQueue: r.reactionQueue,
          playedSlash: r.playedSlash, logs: r.logs, virtuals: r.virtuals };
        return copy;
      };

      // A. 基线：2 段扩散 + 主杀，载荷四标记齐全
      out.a = compact(play({ mateRef: "mate" }));

      // B. 橘千樱连击：不再被扩散虚拟杀开一轮判定 / 派生额外杀 / 封闪
      out.b = compact(play({ mateRef: "chiyo", mateSkills: CHIYO }));

      // B2. 时停对照
      out.b2 = compact(play({ mateRef: "chiyo", mateSkills: CHIYO, stopMate: true }));

      // C. ♥ 牌 + 希特威【神心自愈】：虚拟红桃牌不再触发回血
      out.c = compact(play({ mateRef: "hitwell", mateSkills: HEART,
        mateHp: 50 }, "♥"));

      // D. 母亲怀表 / 震感手炮判据恢复 + 真实调用 finishPlay
      {
        const r = play({ mateRef: "mate",
          relics: ["母亲怀表", "震感手炮", "推进器", "螺旋桨"] });
        const C = r.C;
        const hasWatch = W.RelicSystem?.hasEquipped?.(st, C, "母亲怀表");
        const hasCannon = W.RelicSystem?.hasEquipped?.(st, C, "震感手炮");
        const finishLogs = [];
        let finishOk = null;
        try {
          finishOk = W.BattleRelicTurns?.finishPlay?.(st, C,
            (s, t) => finishLogs.push(String(t)));
        } catch (e) { finishLogs.push("ERR " + e); }
        out.d = { ...compact(r), hasWatch: !!hasWatch, hasCannon: !!hasCannon,
          finishOk, shockReady: !!C.shockHandCannonReady,
          finishLogs, watchEligible: !!(!C.playedSlashThisTurn && hasWatch) };
      }

      // E. 「使用杀牌」类饰品仍逐段触发（武士铠甲 / 精灵女神守护之剑）
      const KILL_HAND = () => [{ name: "杀（普攻）", type: "slash",
        suit: "♠", scale: "attack" }];
      out.e = compact(play({ mateRef: "mate",
        relics: ["武士铠甲", "精灵女神守护之剑"],
        mateHand: KILL_HAND(), mate2Hand: KILL_HAND() }));

      // F. 受击类（敌方【半魅魔血】）逐段摸牌，不丢段、不虚报
      out.f = compact(play({ mateRef: "mate", targetRef: "hoshino_kaiichi",
        targetSkills: [{ name: "半魅魔血", type: "trigger" }] }));

      // G. BOSS 版群尸齐攻同口径回归：敌方 BOSS 扩散给 2 名敌方队友打我方目标
      {
        logs = []; virtuals = [];
        ["ghoulSwarmResume", "_deferSharePrompts", "kaiichiShareQueue",
          "kaiichiShare", "kaiichiShareScheduled", "reactionQueue"].forEach(k => delete b[k]);
        b.locked = false; b.animQueue = []; b._damageDepth = 0; b.phase = 4;
        b.pendingVictory = false; b.pendingDefeat = false; b.victoryScreen = false;
        b.defeat = false; b.testComplete = false; b.roundNo = 1;
        st.battleLog = []; st.log = [];
        const T = shapeAt(b.allies, 0, mk("t0", "我方目标", "ally", {
          ref: "plain_target", hp: 1000, maxHp: 1000, noResponse: true,
          stats: { attack: 10, magic: 10, speed: 10, handLimit: 99 },
        }));
        for (let i = 1; i < b.allies.length; i++)
          shapeAt(b.allies, i, mk("ts" + i, "我方影子", "ally",
            { ref: "shadow", hp: 0, maxHp: 0 }));
        const BOSS = shapeAt(b.enemies, 0, mk("boss454", "被合体的食尸鬼少女们",
          "enemy", { ai: "tenri_merged_ghouls", id: "tenri_merged_ghouls",
            hp: 500, maxHp: 500, skills: SKILLS,
            stats: { attack: 20, magic: 10, speed: 10, handLimit: 99 } }));
        const G1 = shapeAt(b.enemies, 1, mk("g1", "无垢A", "enemy",
          { hp: 100, maxHp: 100, stats: { attack: 15, magic: 10,
            speed: 10, handLimit: 99 } }));
        const G2 = shapeAt(b.enemies, 2, mk("g2", "无垢B", "enemy",
          { hp: 100, maxHp: 100, stats: { attack: 12, magic: 10,
            speed: 10, handLimit: 99 } }));
        for (let i = 3; i < b.enemies.length; i++)
          shapeAt(b.enemies, i, mk("gs" + i, "敌影", "enemy",
            { hp: 0, maxHp: 0 }));
        b.roundOrder = [BOSS.uid, G1.uid, G2.uid, T.uid];
        b.roundIndex = 0; b.activeUid = BOSS.uid;
        W.TenriGhoulCore?.battleStart?.(st);
        const card = W.CardUtils.fromEntity("杀（普攻）",
          { suit: "♠", virtual: false, noIntentCost: true });
        BOSS.hand = [card];
        const hp0 = T.hp;
        let err = null;
        try { W.BattleSystem.useCard(st, BOSS, T, card); }
        catch (e) { err = String(e.stack || e); }
        out.g = { err, hp: [hp0, T.hp], virtuals: virtuals.slice(),
          logs: logs.slice(), locked: !!b.locked,
          playedSlash: [!!BOSS.playedSlashThisTurn, !!G1.playedSlashThisTurn,
            !!G2.playedSlashThisTurn] };
      }

      // H. 续算链载荷同样带四标记：手工挂起 → 解锁 → resumeGhoulSwarm
      {
        const { F, C, M, E } = setup({ mateRef: "mate" });
        const card = W.CardUtils.fromEntity("杀（普攻）",
          { suit: "♠", virtual: false, noIntentCost: true });
        F.hand = [card];
        const orig = W.BattleSystem.useVirtualKill;
        let forced = false;
        W.BattleSystem.useVirtualKill = function (s, a, t, c) {
          const ok = orig.call(this, s, a, t, c);
          if (!forced) { forced = true; s.battle.locked = true; }
          return ok;
        };
        try { W.BattleSystem.useCard(st, F, E, card); }
        catch (e) { /* 记录到 out.h.err */ }
        W.BattleSystem.useVirtualKill = orig;
        const resumeBefore = !!b.ghoulSwarmResume;
        b.locked = false;
        virtuals = [];
        try { W.TenriGhoulCore?.resumeGhoulSwarm?.(st); } catch (e) {}
        out.h = { resumeBefore, virtuals: virtuals.slice(),
          locked: !!b.locked, logs: logs.slice() };
      }

      out.errors = [];
      return out;
    });

    const A = R.a, B = R.b, B2 = R.b2, C = R.c, D = R.d, E = R.e, F = R.f, G = R.g, H = R.h;
    const swarmOnly = r => (r.virtuals || []).filter(v => v.swarm).length;
    const chiyoExtra = r => (r.virtuals || []).filter(v => v.chiyo).length;
    const logHas = (r, re) => (r.logs || []).some(t => re.test(t));
    const cleanPayload = r => (r.virtuals || []).every(v =>
      v.skipAfter && v.skipMvp && v.skipSlashFlag && v.generated === "群尸齐攻");

    check("A1 基线：2 段扩散虚拟杀 + 主杀落地（1000→953），无连击派生、无挂起",
      !A.err && A.hp[0] - A.hp[1] === 47 && swarmOnly(A) === 2
      && chiyoExtra(A) === 0 && !A.locked && !A.chiyoChain && !A.swarmResume,
      { hp: A.hp, v: A.virtuals, err: A.err });
    check("A2 扩散载荷四标记齐全（技能生成 / 关出牌后钩子 / 不计 MVP / 不污染出杀判据）",
      A.virtuals.length === 2 && cleanPayload(A), A.virtuals);
    check("A3 队友 playedSlashThisTurn 保持 false，只有主杀者置真（母亲怀表 / 震感手炮口径）",
      JSON.stringify(A.playedSlash) === JSON.stringify([true, false, false]),
      A.playedSlash);

    check("B1 橘千樱在队：不再开连击判定、不再派生额外虚拟杀、不再封闪",
      !B.err && swarmOnly(B) === 2 && chiyoExtra(B) === 0
      && !logHas(B, /红缨连鬼斩判定/) && !logHas(B, /本次杀将额外使用/)
      && !logHas(B, /心眼拔刀术/) && B.hp[0] - B.hp[1] === 47,
      { hp: B.hp, v: B.virtuals, logs: B.logs.filter(t => /连鬼斩|心眼/.test(t)) });
    check("B2 时停对照：被时停的橘千樱全程不触发连击，基线不变",
      !B2.err && swarmOnly(B2) === 2 && chiyoExtra(B2) === 0
      && !logHas(B2, /红缨连鬼斩判定/) && B2.hp[0] - B2.hp[1] === 47,
      { hp: B2.hp, logs: B2.logs });

    check("C 红桃原杀 + 希特威【神心自愈】：扩散虚拟牌不再算「使用♥牌」回血",
      !C.err && C.mateHp[0] === C.mateHp[1] && !logHas(C, /神心自愈/)
      && cleanPayload(C), { mateHp: C.mateHp, logs: C.logs.filter(t => /自愈/.test(t)) });

    check("D1 母亲怀表 / 震感手炮判据恢复：队友未出杀、finishPlay 成功蓄能",
      D.playedSlash[1] === false && D.hasWatch && D.hasCannon
      && D.watchEligible === true && D.finishOk === true
      && D.shockReady === true
      && D.finishLogs.some(t => /震感手炮蓄能/.test(t)),
      { played: D.playedSlash, watch: D.watchEligible, finishOk: D.finishOk,
        ready: D.shockReady, logs: D.finishLogs });
    check("D2 推进器 / 螺旋桨不因扩散虚拟杀凭空摸牌或再甩虚拟杀",
      D.virtuals.length === 2 && !logHas(D, /推进器触发|螺旋桨触发/),
      D.virtuals);

    check("E 「使用杀牌」类饰品仍逐段生效（武士铠甲 / 精灵女神守护之剑逐段加甲）",
      !E.err && E.hp[0] - E.hp[1] === 47 && swarmOnly(E) === 2
      && logHas(E, /武士铠甲触发/) && logHas(E, /精灵女神守护之剑触发/)
      && E.mateBlock[1] > E.mateBlock[0],
      { hp: E.hp, mateBlock: E.mateBlock, m2Block: E.m2Block,
        logs: E.logs.filter(t => /武士铠甲|守护之剑/.test(t)) });

    check("F 受击类【半魅魔血】仍逐段摸牌（3 段 = 主杀 + 2 扩散），无丢段/虚报/残留",
      !F.err && F.hp[0] - F.hp[1] === 47
      && (F.logs || []).filter(t => /半魅魔血令其摸3张牌/.test(t)).length === 3
      && !F.locked && !F.swarmResume && F.shareQueue === 0,
      { hp: F.hp, hits: (F.logs || []).filter(t => /半魅魔血/.test(t)).length,
        locked: F.locked, shareQueue: F.shareQueue });

    check("G BOSS 版群尸齐攻同口径回归（2 段、载荷四标记、敌方队友不计出杀）",
      !G.err && (G.virtuals || []).filter(v => v.swarm).length === 2
      && (G.virtuals || []).every(v => v.skipAfter && v.skipMvp
        && v.skipSlashFlag && v.generated === "群尸齐攻")
      && G.hp[0] - G.hp[1] > 0 && !G.locked
      && JSON.stringify(G.playedSlash) === JSON.stringify([true, false, false]),
      { hp: G.hp, v: G.virtuals, played: G.playedSlash, err: G.err });

    check("H 挂起续算链补跑的虚拟杀同样带四标记，不虚报、无残留",
      H.resumeBefore === true && H.virtuals.length >= 1
      && H.virtuals.every(v => v.skipAfter && v.skipMvp
        && v.skipSlashFlag && v.generated === "群尸齐攻")
      && !H.locked && !H.logs.some(t => /红缨连鬼斩判定/.test(t)),
      H);

    check("Z 全程零 JS 错误", errors.length === 0, errors.slice(0, 3));
  } finally { await browser.close(); }
  console.log(`\n454 群尸齐攻 × 虚拟杀交互 通过 ${pass} / ${pass + fail}`);
  if (fail) process.exit(1);
})().catch(e => { console.error("FATAL", e.stack); process.exit(1); });
