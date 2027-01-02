// 748 实机：调整后诺诺卡技能 × 魔之连杀；魔之连杀 X 次额外攻击 × 受击类技能
// （逐段触发 / 断续 / 错误提前触发）；判定类受击技能 × 命运邪眼「改判 / 不发动」
// （逐段收口 / 卡住）。真实 publish 浏览器 + 真实全局函数：BattleSetup /
// BattleSystem.useCard / RuinsCardSkills.chainExtraTargets / EmilFateEye.pick /
// HoshinoSkills.resolveShare / BattleReactionQueue.flush / CardUtils。
// 出包保持停止，产物仅本地。
process.env.PLAYWRIGHT_BROWSERS_PATH = "/data/workspace/.pw-browsers";
const path = require("path");
const { chromium } = require(require.resolve("playwright", { paths: [__dirname, "/data/workspace/repo"] }));
const HELP = require(path.join(__dirname, "..", "tests", "helpers", "preview-game.js"));
let pass = 0; const red = [];
const ck = (n, ok, d) => { if (ok) { pass++; console.log("OK " + n); } else { red.push(n); console.log("FAIL " + n + (d !== undefined ? " ← " + JSON.stringify(d).slice(0, 8000) : "")); } };
(async () => {
  const br = await chromium.launch({ headless: true, args: ["--no-sandbox"] });
  const allErrors = [];
  try {
    const pg = await br.newPage({ viewport: { width: 1600, height: 1000 } });
    allErrors.push(HELP.collectErrors(pg));
    await HELP.startRegressionBattle(pg);
    const out = await pg.evaluate(async () => {
      const W = window, st = W.state, sleep = ms => new Promise(r => setTimeout(r, ms));
      let logs = [];
      const origAdd = W.BattleLog.add;
      W.BattleLog.add = function (s, t) { try { logs.push(String(t)); } catch (e) {} return origAdd.call(this, s, t); };
      W.BattleEffects.play = async (s, commit) => { try { return commit?.(); } catch (e) { return false; } };
      W.BattleEffects.whenIdle = () => Promise.resolve(true);
      W.BattleEffects.recover = () => {};
      W.GameAssets = Object.assign({}, W.GameAssets, { preloadBattle: () => Promise.resolve([]) });
      W.BattleLines = Object.assign({}, W.BattleLines, { intro: () => 0 });
      W.BattleFX = Object.assign({}, W.BattleFX, { playBattleStart: () => {} });
      W.GameBGM = Object.assign({}, W.GameBGM, { unlock: () => {}, update: () => {}, playCurrent: () => {} });
      let sq = 0;
      const mk = (n, suit, x = {}) => ({ name: n, suit, type: "tactic", power: 0, text: "", uid: "t748_" + (sq++) });
      const tpl = W.GameData.testEnemies.find(e => e.id === "noble_soldier") || W.GameData.testEnemies[0];
      const src = n => ({ ...W.GameData.cardCodex.find(c => c.name === n), suit: "♦", uid: "t748c_" + (sq++) });
      const kill = () => W.CardUtils.cloneEntity("杀（普攻）", { suit: "♠", uid: "t748k_" + (sq++) });
      const BLOOD = { _skill: true, _skipHandMove: true, noIntentCost: true };
      const TRANSIENT = ["_fateEyeForced", "_fateEyePass", "_fateEyePassAll", "_fateEyePhaseResume",
        "_fateEyePrepareResume", "_fateEyeTurnResume", "_fateEyeAdvanceResume", "_fateEyeAttackResumes",
        "_fateEyeCardFinalizes", "_fateEyeEnemyPlayResume", "_fateEyeEnemyPlayCapture",
        "_fateEyeEndPhaseResume", "_fateEyeJudgeDeferred", "_fateEyeJudgeDeferToken", "_fateEyeNextJudge"];
      const fresh = async (opt = {}) => {
        await W.BattleSetup().create(st, "ruins_sand_city", () => {}, { test: true,
          allyIds: opt.allies || ["lokar", "manny"],
          enemies: Array.from({ length: opt.nEnemy || 4 }, () => tpl) });
        const b = st.battle;
        b.animQueue = []; b.played = []; b.shownPlayed = []; st.battleLog = []; st.log = []; logs = [];
        b.locked = false; b.judgement = null; b.fateEyePrompt = null;
        b.phase = 4; b.turn = 141; b.roundNo = 9; b.roundIndex = 0;
        b.selectedCardIndex = null; b.selectedSkillCard = null; b.pendingTargetUid = null;
        b.pendingTargetUids = null; b.combo = 0; b.mimicLinks = []; b.reactionQueue = null;
        b.kaiichiShare = null; b.kaiichiShareQueue = null; b.kaiichiShareScheduled = false;
        b._fateEyePendingResumes = []; b._fateEyeReplacementUids = [];
        TRANSIENT.forEach(k => delete b[k]);
        W.BattleEffects.animating = false; W.BattleEffects.draining = false;
        b.allies.concat(b.enemies).forEach(u => {
          u.hp = u.maxHp = 5000; u.hand = []; u.statuses = []; u.intent = 9; u.block = 0;
          u.noResponse = false; u.battleRelics = []; u.charge = 0; u.skills = [];
          u.ai = "machine_grunt"; u.ref = ""; u.id = ""; u.annihilationMode = false;
          u.mimicUid = null; u.mimicName = null; u.usedMimic = false; u.usedIdolKiss = false;
          if (u.pileStats) { u.pileStats.deck = []; u.pileStats.discard = []; u.pileStats.consumed = []; }
          u.deck = u.pileStats?.deck || []; u.discard = u.pileStats?.discard || [];
          u.consumed = u.pileStats?.consumed || [];
        });
        b.allies.concat(b.enemies).forEach(u => {
          u.pileStats.deck = Array.from({ length: 30 }, (_, i) => mk("牌库" + i, "♠"));
          u.deck = u.pileStats.deck; u.hand = [];
        });
        b.activeUid = opt.enemyActor ? b.enemies[0].uid : b.allies[0].uid;
        b.roundOrder = b.allies.concat(b.enemies).map(u => u.uid);
        W.GameRandom.sample = list => list[0];
        return { b, A: opt.enemyActor ? b.enemies[0] : b.allies[0], P: b.allies[1],
          AL: b.allies, E: b.enemies };
      };
      const setDeck = (u, suits) => {
        const cs = suits.map((s, i) => mk("判定备" + i, s));
        u.pileStats.deck = cs; u.deck = cs;
        u.pileStats.discard = []; u.discard = u.pileStats.discard;
      };
      const stateOf = g => ({ locked: g.b.locked, fateEye: !!g.b.fateEyePrompt,
        queue: (g.b.reactionQueue || []).length, pending: (g.b._fateEyePendingResumes || []).length,
        finals: (g.b._fateEyeCardFinalizes || []).length,
        phaseResume: !!g.b._fateEyePhaseResume, share: !!g.b.kaiichiShare,
        hp: g.E.map(u => 5000 - u.hp), allyHp: g.AL.map(u => 5000 - u.hp) });
      const row = g => ({ logs: logs.slice(), state: stateOf(g),
        chainHits: logs.filter(t => /魔之连杀.*造成\d+伤害/.test(t)).length,
        judgeLines: logs.filter(t => /判定[♠♥♦♣]/.test(t)).length,
        skillLines: logs.filter(t => /发动尸鬼术血刺|发动人鱼悲歌|电磁反制判定/.test(t)).length });
      const R = {};

      // ── A 调整后诺诺卡：模仿之音 / 来源替换 / effectOwner / 补牌口径 ──
      {
        const g = await fresh({ allies: ["nonoka", "loki"], nEnemy: 3 });
        const { A, P, b, E } = g;
        W.NonokaLokiSkills.handleSpecialCard(st, A, P,
          { name: "模仿之音", type: "tactic", mimicVoice: true, _skill: true }, {});
        const entity = src("魔之连杀");
        const virtual = W.CardUtils.fromEntity("魔之连杀", BLOOD);
        // 捕获真实 chainCard() 载荷（chainExtraTargets 的第 6 个 damage 参数）
        let chainPayload = null;
        W.RuinsCardSkills.chainExtraTargets(st, A, E[0],
          { ...entity, _playedFromHand: true },
          (_s, _t, _amt, _label, _actor, card) => { chainPayload = card; return { hpLoss: 0 }; });
        R.payload = {
          isEntityOrVirtual: W.CardUtils.isEntityOrVirtualCard(chainPayload),
          isEntity: W.CardUtils.isEntityCard(chainPayload),
          soulScythe: W.CardUtils.isSoulScytheTriggerCard(chainPayload),
          virtual: !!chainPayload?.virtual, _skill: !!chainPayload?._skill,
          _chainExtra: !!chainPayload?._chainExtra,
          statKey: W.CardUtils.damageStatKey(A, chainPayload),
        };
        R.sources = {
          entity: W.NonokaLokiSkills.sourceActor(b, A, entity)?.name || null,
          virtual: W.NonokaLokiSkills.sourceActor(b, A, virtual)?.name || null,
          chain: W.NonokaLokiSkills.sourceActor(b, A, chainPayload)?.name || null,
          skill: W.NonokaLokiSkills.sourceActor(b, A, { name: "测试", type: "skill" })?.name || null,
          ownerEntity: W.NonokaLokiSkills.effectOwner(b, A, A, entity)?.name || null,
          ownerChain: W.NonokaLokiSkills.effectOwner(b, A, A, chainPayload)?.name || null,
          labelEntity: W.NonokaLokiSkills.sourceLabel(b, A, "魔之连杀", entity),
          labelChain: W.NonokaLokiSkills.sourceLabel(b, A, "魔之连杀", chainPayload),
        };
        // 补牌口径：实体牌触发 mimic、虚拟/连锁载荷不触发
        const drawCalls = c => { const n = []; W.NonokaLokiSkills.afterCardPlayed(st, P, E[0], c,
          { draw: (u, k) => { n.push([u.name, k]); return []; } }); return n.length; };
        R.mimicDraws = { entity: drawCalls(kill()), virtual: drawCalls(virtual),
          chain: drawCalls({ ...chainPayload }), skill: drawCalls({ name: "测试", type: "skill", _skill: true }) };
        // 真实链：实体 / 虚拟 魔之连杀各打一遍，看主目标与连锁段来源
        for (const mode of ["entity", "virtual"]) {
          const g2 = await fresh({ allies: ["nonoka", "loki"], nEnemy: 3 });
          W.NonokaLokiSkills.handleSpecialCard(st, g2.A, g2.P,
            { name: "模仿之音", type: "tactic", mimicVoice: true, _skill: true }, {});
          const card = mode === "entity" ? src("魔之连杀") : W.CardUtils.fromEntity("魔之连杀", BLOOD);
          g2.A.hand = mode === "entity" ? [kill(), kill(), card] : [kill(), kill()];
          W.BattleSystem.useCard(st, g2.A, g2.E[0], card);
          await sleep(50);
          R["live_" + mode] = { logs: logs.slice(), hp: g2.E.map(u => 5000 - u.hp) };
        }
      }

      // ── B 魔之连杀 × 受击类技能逐段触发 / 断续 / 提前触发 ──
      for (const spec of [
        { tag: "尸鬼术血刺", ref: "muzan", skills: [{ name: "尸鬼术血刺" }] },
        { tag: "电磁反制装置", ai: "mechanical_bull_king", annihilationMode: true,
          skills: [{ name: "电磁反制装置" }] },
      ]) {
        const g = await fresh({ nEnemy: 4 });
        g.E.forEach(u => Object.assign(u, { ref: spec.ref || "", ai: spec.ai || "machine_grunt",
          skills: spec.skills.map(s => ({ ...s })), annihilationMode: !!spec.annihilationMode,
          hp: spec.tag === "电磁反制装置" ? 2000 : 5000, maxHp: 5000 }));
        setDeck(g.E[0], ["♠", "♦", "♠"]);
        const card = src("魔之连杀");
        g.A.hand = [kill(), kill(), card];   // X = 3
        W.BattleSystem.useCard(st, g.A, g.E[0], card);
        await sleep(60);
        R["B_" + spec.tag] = row(g);
      }
      // 半魅魔血交牌弹窗：敌方用魔之连杀打我方，连锁第 1 段触发弹窗置 locked
      {
        const g = await fresh({ allies: ["hoshino_kaiichi", "manny"], nEnemy: 2, enemyActor: true });
        const H = g.AL[0];
        H.ref = "hoshino_kaiichi"; H.skills = [{ name: "半魅魔血" }];
        H.hand = [mk("交牌1", "♥"), mk("交牌2", "♠"), mk("交牌3", "♦")];
        const card = src("魔之连杀");
        g.A.hand = [kill(), kill(), card];   // 敌方 actor，X = 3
        W.BattleSystem.useCard(st, g.A, g.AL[1], card);
        await sleep(40);
        const mid = row(g);
        const resolved = [];
        // 每段额外攻击都会再触发一次交牌弹窗：逐次点「不交」并 flush 补跑，
        // 与 resumeInterruptedActions 的 reactionQueue 分支同口径，直到队列清空。
        for (let i = 0; i < 10 && (g.b.locked || g.b.kaiichiShare
          || g.b.reactionQueue?.length); i++) {
          if (g.b.kaiichiShare) resolved.push(!!W.HoshinoSkills.resolveShare(st, null)?.ok);
          await sleep(10);
          W.BattleReactionQueue.flush(st, W.BattleSystem.damage);
          await sleep(20);
        }
        R.B_半魅魔血 = { mid, resolved, after: row(g) };
      }

      // ── B5 心血之咒 × 魔之连杀：延后发放口径（「错误提前触发」专项）──
      // 心血之咒是唯一把索牌挂到「本段受击浮字 onSettled」的受击类技能；
      // 检查 4 段各挂一次、挂接瞬间零交牌、播完浮字才逐段交牌。
      {
        const g = await fresh({ nEnemy: 4 });
        const H = g.E[1];   // sample 固定取候选首位，即连锁目标
        Object.assign(H, { ref: "hitwell", skills: [{ name: "心血之咒" }] });
        const card = src("魔之连杀");
        g.A.hand = [kill(), kill(), card,
          mk("红桃1", "♥"), mk("红桃2", "♥"), mk("红桃3", "♥"), mk("红桃4", "♥")];
        const dmg = W.BattleSystem.damage, orig = dmg.delayUntilHitSettled;
        const calls = [];
        dmg.delayUntilHitSettled = (s2, fn) => {
          calls.push(g.A.hand.filter(c => c.suit === "♥").length);
          return orig ? orig(s2, fn) : false;
        };
        W.BattleSystem.useCard(st, g.A, g.E[0], card);
        await sleep(60);
        const before = row(g);
        const settled = (g.b.animQueue || []).filter(e => e.type === "float"
          && typeof e.onSettled === "function");
        const heartsAtSettle = g.A.hand.filter(c => c.suit === "♥").length;
        settled.forEach(e => e.onSettled());
        dmg.delayUntilHitSettled = orig;
        R.B_心血之咒 = { calls, settled: settled.length, heartsAtSettle,
          heartsAfter: g.A.hand.filter(c => c.suit === "♥").length,
          handH: H.hand.filter(c => c.suit === "♥").length,
          afterLogs: logs.slice(), before };
      }

      // ── C 判定类受击 × 命运邪眼改判 / 不发动：逐段收口 ──
      for (const spec of [
        { tag: "尸鬼术血刺", ref: "muzan", skills: [{ name: "尸鬼术血刺" }] },
        { tag: "电磁反制装置", ai: "mechanical_bull_king", annihilationMode: true,
          skills: [{ name: "电磁反制装置" }] },
        { tag: "人鱼悲歌", ai: "four_general_kasim", skills: [{ name: "人鱼悲歌" }, { name: "水牢术" }] },
      ]) {
        for (const path of ["改判", "不发动"]) {
          const g = await fresh({ allies: ["emil", "lokar"], nEnemy: 4 });
          const M = g.AL[0]; M.ref = "emil"; M.skills = [{ name: "命运邪眼" }];
          M.hand = Array.from({ length: 12 }, (_, i) => mk("改判" + i, i % 2 ? "♣" : "♥"));
          setDeck(M, ["♠", "♦"]);
          g.E.forEach(u => Object.assign(u, { ref: spec.ref || "", ai: spec.ai || "machine_grunt",
            skills: spec.skills.map(s => ({ ...s })), annihilationMode: !!spec.annihilationMode,
            hp: spec.tag === "电磁反制装置" ? 2000 : 5000, maxHp: 5000 }));
          setDeck(g.E[0], ["♠", "♦", "♠"]);
          const card = src("魔之连杀");
          g.A.hand = [kill(), kill(), card];
          W.BattleSystem.useCard(st, g.A, g.E[0], card);
          await sleep(20);
          const steps = [stateOf(g)];
          let rounds = 0;
          for (; rounds < 30 && (g.b.fateEyePrompt || g.b.locked); rounds++) {
            W.EmilFateEye.pick(st, path === "改判" ? 0 : null);
            await sleep(10);
            steps.push(stateOf(g));
          }
          R["C_" + spec.tag + "_" + path] = { rounds, steps, ...row(g) };
        }
      }
      return R;
    });
    require("fs").writeFileSync("/tmp/748-rows.json", JSON.stringify(out));

    // ── A 调整后诺诺卡技能 ──
    const P = out.payload, S = out.sources;
    ck("A1 魔之连杀连锁载荷已归位为虚拟【杀】：isEntityOrVirtualCard 放行受击类技能、isEntityCard 仍为假（745 不替换来源）、不进锁魂镰刀判据、魔力结算键",
      P.isEntityOrVirtual && !P.isEntity && !P.soulScythe && P.virtual && !P._skill
      && P._chainExtra && P.statKey === "magic", P);
    ck("A2 模仿之音 sourceActor/sourceLabel/effectOwner 单一真相源：实体魔之连杀→洛基，虚拟牌/连锁载荷/技能载荷→诺诺卡（745 契约无 BUG）",
      S.entity === "洛基" && S.virtual === null && S.chain === null && S.skill === null
      && S.ownerEntity === "洛基" && S.ownerChain === "诺诺卡"
      && S.labelEntity.includes("洛基（魔之连杀）") && S.labelChain === "魔之连杀", S);
    ck("A3 补牌口径：只有实体牌使用/打出触发模仿之音补牌，虚拟牌、连锁载荷、技能载荷都不补",
      out.mimicDraws.entity === 1 && out.mimicDraws.virtual === 0
      && out.mimicDraws.chain === 0 && out.mimicDraws.skill === 0, out.mimicDraws);
    ck("A4 真实链：实体魔之连杀主目标写「洛基（魔之连杀）」、3 段连锁归诺诺卡；虚拟魔之连杀 2 段连锁全归诺诺卡；两者次数与掉血完整、零 JS 异常",
      (() => {
        const e = out.live_entity, v = out.live_virtual;
        const eHits = e.logs.filter(t => /魔之连杀.*造成\d+伤害/.test(t));
        const vHits = v.logs.filter(t => /魔之连杀.*造成\d+伤害/.test(t));
        return eHits.length === 4 && /洛基（魔之连杀）/.test(eHits[0])
          && eHits.slice(1).every(t => t.startsWith("诺诺卡的魔之连杀"))
          && e.hp[0] === 11 && e.hp[1] === 33
          && vHits.length === 3 && vHits.every(t => t.startsWith("诺诺卡的魔之连杀"))
          && v.hp[0] === 11 && v.hp[1] === 22;
      })(), { e: out.live_entity, v: out.live_virtual });

    // ── B 受击类技能逐段触发 / 断续 / 提前触发 ──
    const b1 = out.B_尸鬼术血刺, b2 = out.B_电磁反制装置;
    ck("B1 尸鬼术血刺 × 魔之连杀：主目标 1 段 + 额外 3 次攻击各判定 1 次（共 4 次），4 段伤害全落地、无残留挂起（旧载荷 _skill 使 3 段整段静默的 BUG 已修）",
      b1.chainHits === 4 && b1.judgeLines === 4 && b1.skillLines === 4
      && b1.state.hp[0] === 5 && b1.state.hp[1] === 15
      && !b1.state.locked && b1.state.queue === 0, b1);
    ck("B2 电磁反制装置 × 魔之连杀：4 次判定（主 1 + 连锁 3）、4 段伤害全落地，无断续",
      b2.chainHits === 4 && b2.skillLines === 4 && b2.state.hp[1] === 3015
      && !b2.state.locked && b2.state.queue === 0, b2);
    ck("B3 错误提前触发检查：每条受击判定行都排在对应伤害行之后、连锁触发战报之前无连锁伤害落地；挂起期零偷偷结算",
      [b1, b2].every(r => {
        const L = r.logs, hit = t => /魔之连杀.*造成\d+伤害/.test(t),
          judge = t => /发动尸鬼术血刺，判定|电磁反制判定/.test(t);
        const firstHit = L.findIndex(hit), firstJudge = L.findIndex(judge);
        const trigger = L.findIndex(t => /魔之连杀触发/.test(t));
        const hitsBeforeTrigger = L.slice(0, trigger).filter(hit).length;
        return firstHit >= 0 && firstJudge > firstHit && trigger >= 0
          && hitsBeforeTrigger === 1
          && L.filter(judge).length === 4;
      }), { b1: b1.logs, b2: b2.logs });
    ck("B4 半魅魔血交牌弹窗 × 魔之连杀连锁：第 1 段触发弹窗置 locked、剩余 2 段入反应队列；点「不交」解锁后 flush 补跑，3 次额外攻击全落地且不卡住",
      (() => { const r = out.B_半魅魔血, m = r.mid, a = r.after;
        return r.resolved.length === 3 && r.resolved.every(Boolean)
          && m.state.locked && m.state.share && m.state.queue === 2
          && m.state.allyHp[0] > 0 && a.chainHits === 4
          && a.state.allyHp[0] > m.state.allyHp[0]
          && !a.state.locked && !a.state.share && a.state.queue === 0; })(),
      out.B_半魅魔血);

    // ── C 判定类受击 + 命运邪眼改判 / 不发动 ──
    const C = Object.entries(out).filter(([k]) => k.startsWith("C_"));
    ck("B5 心血之咒延后发放（错误提前触发专项）：4 段伤害各挂 1 次浮字 onSettled、挂接瞬间红桃一张未动，播完才按 3 段连锁逐段交出 3 张",
      (() => { const r = out.B_心血之咒, b = r.before;
        return r.calls.length >= 4 && r.calls.every(n => n === 4)
          && r.settled === 4 && r.heartsAtSettle === 4
          && r.heartsAfter === 1 && r.handH === 3
          && r.afterLogs.filter(t => t.includes("心血之咒")).length === 3
          && !b.logs.some(t => t.includes("心血之咒"))
          && b.chainHits === 4 && !b.state.locked && b.state.queue === 0; })(),
      out.B_心血之咒);
    ck("C1 6 例（尸鬼术血刺 / 电磁反制装置 / 人鱼悲歌 × 改判 / 不发动）全部收口：4 次受击判定、4 段连锁伤害全落地、收口轮数 ≤ 6（逐段闭环）",
      C.length === 6 && C.every(([, r]) => r.rounds >= 1 && r.rounds <= 6
        && r.skillLines === 4 && r.chainHits === 4),
      C.map(([k, r]) => ({ k, rounds: r.rounds, skill: r.skillLines, hits: r.chainHits })));
    ck("C2 收口后零卡住：locked / fateEyePrompt / reactionQueue / pendingResumes / cardFinalizes / phaseResume 全清",
      C.every(([, r]) => { const s = r.state; return !s.locked && !s.fateEye && s.queue === 0
        && s.pending === 0 && s.finals === 0 && !s.phaseResume; }),
      C.map(([k, r]) => ({ k, s: r.state })));
    ck("C3 挂起期零偷偷结算：挂起瞬间 3 段全在队列且只有主目标掉血；之后队列单调不增、最终清空，判定与伤害逐段补齐",
      C.every(([k, r]) => {
        const q = r.steps.map(s => s.queue), s0 = r.steps[0];
        // 挂起瞬间：3 段额外攻击全在队列里、除主目标外无人掉血（零偷偷结算）；
        // 之后队列单调不增、最终清空，且每段伤害/判定都补齐（无断续）。
        return s0.fateEye && q[0] === 3
          && s0.hp[1] === (k.includes("电磁") ? 3000 : 0)
          && q.every((v, i) => i === 0 || v <= q[i - 1])
          && q[q.length - 1] === 0 && r.skillLines === 4 && r.chainHits === 4;
      }), C.map(([k, r]) => ({ k, q: r.steps.map(s => s.queue), first: r.steps[0] })));
    ck("D 零 JS 错误",
      allErrors.flat().filter(e => !/favicon|net::ERR_FILE_NOT_FOUND/.test(e)).length === 0,
      allErrors.flat().slice(0, 5));
    console.log(`\n748 魔之连杀 × 受击类技能 / 诺诺卡 / 命运邪眼实机  ${pass} 通过 / ${red.length} 失败`);
    if (red.length) console.log("RED", red.join(" | "));
    await pg.close();
  } catch (e) { console.log("FATAL " + (e && e.stack || e)); red.push("FATAL"); }
  finally { await br.close(); }
  process.exit(red.length ? 1 : 0);
})();
