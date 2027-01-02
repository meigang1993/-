// 744 实机：诺诺卡【模仿之音】× 伤害来源类技能复查 + 实体牌补牌新口径 +
// 【偶像之吻】弃任意一张牌（排除状态牌）+【萌虎跑跑】按生效后来源交牌。
// 真实 publish 浏览器 + 真实全局函数：BattleSetup / BattleSystem.useCard /
// NonokaLokiSkills 转发层 / BattleStatusCardRegistry / CharacterSkillAccess。
// A 模仿之音补牌：实体牌（使用 / 打出）触发，虚拟牌 / 技能生成牌 / 技能牌不触发；
// B 偶像之吻：任意花色实体牌可发动、状态牌在 UI 与结算双层被拒、提示与 AI 同源；
// C 萌虎跑跑按生效后伤害来源交牌（744 真 BUG 修复）；
// D 伤害来源类技能矩阵复核：刺刀AK47 / 心血之咒按替换后来源，戒指 / 守护之剑按契约看原出牌者；
// E 零 JS 错误。出包保持停止，产物仅本地。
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
      const mk = (n, suit, extra = {}) => ({ name: n, suit, type: "tactic", power: 0, text: "",
        uid: "t744_" + (sq++) + "_" + Math.random().toString(36).slice(2), ...extra });
      const pool = W.GameData.enemies.ruins_sand_city || [];
      const tpl = pool.find(e => e.id === "noble_soldier") || W.GameData.testEnemies[0];
      const statusOf = key => { const c = W.BattleStatusCardRegistry.create(key); c.uid = "t744s_" + (sq++); return c; };
      const fresh = async () => {
        await W.BattleSetup().create(st, "ruins_sand_city", () => {},
          { test: true, allyIds: ["nonoka", "loki"], enemies: [tpl, tpl] });
        const b = st.battle;
        b.animQueue = []; b.played = []; b.shownPlayed = [];
        st.battleLog = []; st.log = []; logs = [];
        b.locked = false; b.judgement = null; b.fateEyePrompt = null;
        b.phase = 4; b.turn = 141; b.roundNo = 9; b.roundIndex = 0;
        b.selectedCardIndex = null; b.selectedSkillCard = null; b.pendingTargetUid = null;
        b.pendingTargetUids = null; b.comboPartnerUid = null; b.supportHandoff = null;
        b.krowRepeatResume = null; b.victoryScreen = null; b.testComplete = false;
        b.defeat = false; b.combo = 0; b.mimicLinks = [];
        W.BattleEffects.animating = false; W.BattleEffects.draining = false;
        b.allies.concat(b.enemies).forEach(u => {
          u.hp = u.maxHp = 5000; u.hand = []; u.statuses = []; u.intent = 9;
          u.block = 0; u.noResponse = false; u.battleRelics = []; u.charge = 0;
          u.ai = "machine_grunt"; u.mimicUid = null; u.mimicName = null; u.usedMimic = false;
          u.usedIdolKiss = false;
          if (u.pileStats) { u.pileStats.deck = []; u.pileStats.discard = []; u.pileStats.consumed = []; }
          u.deck = u.pileStats?.deck || []; u.discard = u.pileStats?.discard || [];
          u.consumed = u.pileStats?.consumed || [];
        });
        b.allies.concat(b.enemies).forEach(u => {
          u.pileStats.deck = Array.from({ length: 12 }, (_, i) => mk("牌库" + i, "♠"));
          u.deck = u.pileStats.deck;
          u.hand = [];
        });
        b.activeUid = b.allies[0].uid;
        b.roundOrder = b.allies.concat(b.enemies).map(u => u.uid);
        return { b, A: b.allies[0], P: b.allies[1], E: b.enemies };
      };
      const mimicCard = { name: "模仿之音", type: "tactic", mimicVoice: true, _skill: true };
      const tell = (b, A, target) => W.NonokaLokiSkills.handleSpecialCard(st, A, target, mimicCard, {});
      const kissOf = A => W.UICommon.skillsOf(A).find(s => s.name === "偶像之吻")?.card;
      const logHas = s => logs.some(t => t.includes(s));

      // ── A 补牌口径：使用 / 打出 × 实体 / 虚拟 ──
      const playRows = [];
      for (const kind of ["实体杀", "虚拟技能牌", "纯技能载荷"]) {
        const { b, A, P, E } = await fresh();
        tell(b, A, P);
        const card = kind === "实体杀" ? W.CardUtils.cloneEntity("杀（普攻）", { suit: "♠" })
          : kind === "虚拟技能牌" ? W.CardUtils.cloneEntity("杀（普攻）", {
            suit: "♠", virtual: true, _skill: true, generatedBySkill: "测试生成" })
            : { name: "测试技能", type: "skill", _skill: true };
        const calls = [];
        const deps = { draw: (u, n, battle) => { calls.push([u.name, n]); return []; } };
        W.NonokaLokiSkills.afterCardPlayed(st, P, E[1], card, deps);
        playRows.push({ kind, calls: calls.length, log: logHas("模仿的洛基行动") });
      }
      const respondRows = [];
      for (const kind of ["实体响应牌", "虚拟响应牌", "纯技能载荷"]) {
        const { b, A, P, E } = await fresh();
        tell(b, A, P);
        const card = kind === "实体响应牌" ? W.CardUtils.cloneEntity("闪", { suit: "♠" })
          : kind === "虚拟响应牌" ? { name: "虚拟闪", type: "response", suit: "♠",
            virtual: true, _skill: true, generatedBySkill: "测试生成" }
            : { name: "测试技能", type: "skill", _skill: true };
        const calls = [];
        W.NonokaLokiSkills.afterCardResponded(st, P, E[1], card,
          { draw: (u, n) => { calls.push([u.name, n]); return []; } });
        respondRows.push({ kind, calls: calls.length, log: logHas("模仿的洛基行动") });
      }
      // 真实 useCard 链：被模仿者真实使用 1 张实体牌 → 补牌战报恰好 1 次
      {
        const { b, A, P, E } = await fresh();
        tell(b, A, P);
        b.activeUid = P.uid;
        const slash = W.CardUtils.cloneEntity("杀（普攻）", { suit: "♠" });
        P.hand.push(slash);
        W.BattleSystem.useCard(st, P, E[1], slash);
        await sleep(20);
        playRows.push({ kind: "真实useCard实体牌",
          calls: logs.filter(t => t.includes("模仿的洛基行动")).length,
          log: logHas("模仿的洛基行动") });
      }

      // ── B 偶像之吻：任意花色 / 状态牌排除 / 提示与 AI ──
      const kissRows = [];
      for (const suit of ["♥", "♠", "♣", "♦"]) {
        const { b, A, P } = await fresh();
        A.hp = 100; P.hp = 100;
        const cost = W.CardUtils.cloneEntity("杀（普攻）", { suit });
        A.hand = [cost, mk("余牌一", "♠"), mk("余牌二", "♦")];
        const kiss = kissOf(A);
        b.selectedCardIndex = 0; b.pendingTargetUid = P.uid;
        let err = null, used = null;
        try { W.BattleSystem.useCard(st, A, P, kiss); used = A.usedIdolKiss; }
        catch (e) { err = String(e).slice(0, 160); }
        kissRows.push({ suit, err, used, hand: A.hand.length,
          log: logHas("发动偶像之吻"), selfHp: A.hp, partnerHp: P.hp,
          text: kiss?.text || "" });
      }
      {
        const { b, A, P } = await fresh();
        A.hp = 100; P.hp = 100;
        const status = statusOf("slime"), kiss = kissOf(A);
        A.hand = [status, mk("余牌一", "♠")];
        const ui = W.BattleSystem.canSelectHandCost(A, kiss, status, b, 0);
        b.selectedCardIndex = 0; b.pendingTargetUid = P.uid;
        let err = null;
        try { W.BattleSystem.useCard(st, A, P, kiss); } catch (e) { err = String(e).slice(0, 160); }
        kissRows.push({ suit: "状态牌", ui, err, used: !!A.usedIdolKiss,
          hand: A.hand.length, log: logHas("发动偶像之吻"), selfHp: A.hp });
      }
      const { b: b0, A: A0, P: P0 } = await fresh();
      const aiSkill = kissOf(A0);
      A0.hand = [mk("黑桃牌", "♠"), mk("方块牌", "♦")];
      A0.hp = 100;
      const tip = W.UISelectionTip.tip({ battle: b0, pickedCard: aiSkill,
        soulNeed: 0, handChoice: true });
      const ai = { cost: W.BattleAISkillEvaluation?.skillCost?.(A0, aiSkill)?.name || null,
        score: W.BattleAISkillEvaluation?.skillScore?.(A0, aiSkill, [A0, P0], []) };

      // ── C 萌虎跑跑 × 模仿之音：按生效后来源交牌 ──
      const gerdaRows = [];
      for (const mode of ["无模仿", "模仿洛基"]) {
        const { b, A, P, E } = await fresh();
        E[0].ref = "gerda"; E[0].id = "gerda";
        E[0].skills = [{ name: "萌虎跑跑", type: "passive" }];
        P.hand = [mk("洛基的牌", "♣")];
        A.hand = [mk("诺诺卡的牌", "♦")];
        if (mode === "模仿洛基") tell(b, A, P);
        const slash = W.CardUtils.cloneEntity("杀（普攻）", { suit: "♠" });
        A.hand.push(slash);
        W.BattleSystem.useCard(st, A, E[0], slash);
        await sleep(20);
        gerdaRows.push({ mode, gerdaHand: E[0].hand.map(c => c.name),
          lokiHand: P.hand.map(c => c.name), nonokaHand: A.hand.map(c => c.name),
          foeHp: E[0].hp, noCardLog: logHas("没有可交给") });
      }

      // ── D 伤害来源类技能矩阵复核 ──
      const sourceRows = [];
      {
        const { b, A, P, E } = await fresh();
        E[0].ref = "manny"; E[0].id = "manny"; E[0].mannyWeapon = "ak47";
        E[0].skills = [{ name: "刺刀AK47", type: "trigger" }];
        tell(b, A, P);
        const slash = W.CardUtils.cloneEntity("杀（普攻）", { suit: "♠" }); A.hand.push(slash);
        W.BattleSystem.useCard(st, A, E[0], slash); await sleep(20);
        sourceRows.push({ case: "刺刀AK47反击替换后来源", lokiHp: P.hp,
          counter: logHas("刺刀AK47对洛基") });
      }
      {
        const { b, A, P, E } = await fresh();
        E[0].ref = "hitwell"; E[0].id = "hitwell";
        E[0].skills = [{ name: "心血之咒", type: "passive" }];
        P.hand = [W.CardUtils.cloneEntity("杀（普攻）", { suit: "♥" })];
        tell(b, A, P);
        W.HitwellSkills.resolveHeartbloodCurse(st, P.uid, E[0].uid, {});
        sourceRows.push({ case: "心血之咒向洛基索♥", lokiHand: P.hand.length,
          hitwellHand: E[0].hand.map(c => c.name), log: logHas("洛基交出一张♥") });
      }
      for (const held of ["nonoka", "loki"]) {
        const { b, A, P, E } = await fresh();
        const H = held === "nonoka" ? A : P;
        H.hp = 1; H.battleRelics = ["女勇者鲁妮的戒指"];
        tell(b, A, P);
        const slash = W.CardUtils.cloneEntity("杀（普攻）", { suit: "♠" }); A.hand.push(slash);
        W.BattleSystem.useCard(st, A, E[1], slash); await sleep(20);
        sourceRows.push({ case: "戒指持于" + held, foeHp: E[1].hp,
          ring: logHas("女勇者鲁妮的戒指触发") });
      }
      {
        const { b, A, P, E } = await fresh();
        A.battleRelics = ["精灵女神守护之剑"];
        tell(b, A, P);
        const slash = W.CardUtils.cloneEntity("杀（普攻）", { suit: "♠" }); A.hand.push(slash);
        W.BattleSystem.useCard(st, A, E[1], slash); await sleep(20);
        sourceRows.push({ case: "精灵女神守护之剑认原出牌者",
          nonokaBlock: A.block, lokiBlock: P.block, sword: logHas("精灵女神守护之剑触发") });
      }
      return { playRows, respondRows, kissRows, tip, ai, gerdaRows, sourceRows };
    });
    const { playRows, respondRows, kissRows, tip, ai, gerdaRows, sourceRows } = out;
    ck("A 模仿之音补牌新口径：使用实体牌触发 1 次（含真实 useCard 链），虚拟牌 / 技能生成牌 / 纯技能载荷 0 次",
      playRows.length === 4 && playRows.filter(r => r.kind.startsWith("实体") || r.kind === "真实useCard实体牌")
        .every(r => r.calls === 1 && r.log)
      && playRows.filter(r => ["虚拟技能牌", "纯技能载荷"].includes(r.kind))
        .every(r => r.calls === 0 && !r.log), playRows);
    ck("A 打出响应牌同口径：实体响应牌触发 1 次，虚拟响应牌 / 纯技能载荷 0 次",
      respondRows.length === 3 && respondRows[0].calls === 1 && respondRows[0].log
      && respondRows.slice(1).every(r => r.calls === 0 && !r.log), respondRows);
    ck("B 偶像之吻弃任意花色实体牌均可发动（♥/♠/♣/♦），弃牌 / 限一次 / 双方恢复与战报同源",
      kissRows.slice(0, 4).every(r => !r.err && r.used && r.hand === 2 && r.log
        && r.selfHp > 100 && r.partnerHp > 100 && r.text.includes("状态牌除外")),
      kissRows.slice(0, 4));
    ck("B 状态牌在 UI 选牌态与最终结算双层排除：不置发动战报、不扣手牌、不耗限一次",
      kissRows[4].ui === false && !kissRows[4].err && !kissRows[4].used
      && kissRows[4].hand === 2 && !kissRows[4].log, kissRows[4]);
    ck("B 选牌提示不再限定红桃、AI 代价选牌取任意非状态牌且技能可评分",
      !/红桃/.test(tip) && ai.cost === "黑桃牌" && ai.score > 0, { tip, ai });
    ck("C 萌虎跑跑修复：模仿洛基后由洛基（生效后来源）交牌；无模仿时仍由原出牌者交牌",
      gerdaRows.length === 2
      && gerdaRows[1].gerdaHand.includes("洛基的牌") && !gerdaRows[1].lokiHand.length
      && gerdaRows[1].nonokaHand.includes("诺诺卡的牌") && !gerdaRows[1].noCardLog
      && gerdaRows[0].gerdaHand.includes("诺诺卡的牌") && gerdaRows[0].lokiHand.includes("洛基的牌"),
      gerdaRows);
    ck("D 伤害来源类技能矩阵：刺刀AK47 / 心血之咒按替换后来源，戒指不转移、守护之剑认原出牌者",
      sourceRows.length === 5
      && sourceRows[0].lokiHp < 5000 && sourceRows[0].counter
      && sourceRows[1].lokiHand === 0 && sourceRows[1].log
      && sourceRows.slice(2, 4).every(r => r.foeHp === 4996 && !r.ring)
      && sourceRows[4].nonokaBlock > 0 && sourceRows[4].lokiBlock === 0 && sourceRows[4].sword,
      sourceRows);
    ck("E 零 JS 错误",
      allErrors.flat().filter(e => !/favicon|net::ERR_FILE_NOT_FOUND/.test(e)).length === 0,
      allErrors.flat().slice(0, 5));
    require("fs").writeFileSync("/tmp/744-rows.json", JSON.stringify(out));
    console.log(`\n744 诺诺卡技能 + 模仿之音实体牌口径实机  ${pass} 通过 / ${red.length} 失败`);
    if (red.length) console.log("RED", red.join(" | "));
    await pg.close();
  } catch (e) { console.log("FATAL " + (e && e.stack || e)); red.push("FATAL"); }
  finally { await br.close(); }
  process.exit(red.length ? 1 : 0);
})();
