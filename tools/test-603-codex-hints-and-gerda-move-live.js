// 603 图鉴解锁条件描述 + 萌虎跑跑移牌动画 · 真实 publish 浏览器实机
// 用户两问：
// ①「魅魔图鉴解锁条件描述有问题，检查所有解锁条件描述是否需要修正，如伊万迪没有写难度要求」
//    → 38 条全表核对：真实解锁链里有难度判据的必须写出对应难度，
//      5 条「特殊剧情解锁」回退补齐、星野海一补冒险级；伊万迪本就写了勇士级且与
//      GameDataIvandi.DIFFICULTY=warrior 同源。
// ②「检查拉米亚暴虐和魔天剑制对萌虎跑跑，跑跑有没有移牌动画」
//    → 有：背面牌从伤害来源头像飞向格尔达头像（80×104、is-back、不翻正面）。
//      但查出并修掉一处真 BUG：群体【杀】+【魔天剑制】多段时每段都重交 1 张牌、
//      播 1 条动画（3 段 = 3 张 / 3 条），违背「成为【杀】的目标时交任意 1 张手牌」；
//      现判据改挂出牌根牌 _entitySourceCard，一张杀只交 1 张只飞 1 次。
process.env.PLAYWRIGHT_BROWSERS_PATH = process.env.PLAYWRIGHT_BROWSERS_PATH || "/data/workspace/.pw-browsers";
const path = require("path");
const { chromium } = require(require.resolve("playwright", { paths: [__dirname, "/data/workspace/repo"] }));
const HELP = require(path.join(__dirname, "..", "tests", "helpers", "preview-game.js"));
const R = [];
const ck = (n, ok, d) => { R.push([n, !!ok]); console.log(`${ok ? "OK" : "FAIL"} ${n}${d !== undefined ? " — " + JSON.stringify(d).slice(0, 1100) : ""}`); };

(async () => {
  const br = await chromium.launch({ headless: true });
  const page = await br.newPage({ viewport: { width: 1600, height: 1000 } });
  const errors = HELP.collectErrors(page);
  try {
    await HELP.startRegressionBattle(page);

    // ── A 魅魔图鉴：38 条解锁描述全表核对 ──
    const A = await page.evaluate(() => {
      const W = window, st = W.state;
      st.view = "hall"; st.succubusCodex = true; W.render?.();
      const lines = [...document.querySelectorAll(".codex-char")].map(el => ({
        id: el.id.replace("codex-", ""),
        name: el.querySelector("b")?.textContent,
        line: el.querySelector(".unlock-line")?.textContent || "",
        hint: W.GameData?.unlockHints?.[el.id.replace("codex-", "")] || null,
      }));
      return { n: lines.length, lines,
        ivandiDifficulty: W.GameDataIvandi?.DIFFICULTY,
        ivandiMission: W.GameDataIvandi?.MISSION,
        difficulties: Object.fromEntries(Object.entries(W.GameData?.difficulties || {})
          .map(([k, v]) => [k, v.name])) };
    });
    const L = Object.fromEntries(A.lines.map(x => [x.id, x.line]));
    ck("A1 魅魔图鉴 38 条全渲染、零「特殊剧情解锁」占位回退",
      A.n === 38 && A.lines.every(x => x.line.startsWith("未解锁 · ") || x.line.startsWith("已解锁 · "))
      && !A.lines.some(x => x.line.includes("特殊剧情解锁")),
      { n: A.n, fallbacks: A.lines.filter(x => x.line.includes("特殊剧情解锁")).map(x => x.id) });
    ck("A2 5 条原占位描述补齐真实条件（击败精英 / 通关勇士级），星野海一补冒险级并写明与星野依同批加入",
      L.hitwell.includes("首次击败内英组杀手伊迪斯")
      && L.preshi.includes("首次击败机械AI龙")
      && L.mieryula.includes("首次击败XX型凋零者1312号")
      && L.artina.includes("首次通关兽人地下城·勇士级")
      && L.maria.includes("首次通关兽人地下城·勇士级")
      && L.hoshino_kaiichi.includes("首次通关兽人地下城·冒险级")
      && L.hoshino_kaiichi.includes("与星野依一同触发剧情加入"),
      { hitwell: L.hitwell, preshi: L.preshi, mieryula: L.mieryula,
        artina: L.artina, maria: L.maria, kaiichi: L.hoshino_kaiichi });
    ck("A3 有真实难度判据的解锁描述逐条写明难度：伊万迪勇士级=warrior、星野依/海一冒险级=adventure、亚缇娜/玛利亚勇士级=warrior",
      A.ivandiDifficulty === "warrior" && A.ivandiMission === "underwater_train"
      && A.difficulties.warrior === "勇士级" && A.difficulties.adventure === "冒险级"
      && L.ivandi.includes("普雷希解锁后") && L.ivandi.includes("水下列车·勇士级")
      && L.hoshino_yi.includes("兽人地下城·冒险级")
      && L.artina.includes("勇士级") && L.maria.includes("勇士级"),
      { ivandi: L.ivandi, yi: L.hoshino_yi, diff: [A.difficulties.warrior, A.difficulties.adventure],
        codeDiff: [A.ivandiDifficulty, A.ivandiMission] });
    ck("A4 无难度判据的条件不硬加难度：首次通关水下列车 / 艾伦格在队通关 / 首次全军覆没 / 击败精英等保持原口径",
      L.ophelia.includes("首次通关水下列车后触发剧情加入")
      && L.besta.includes("艾伦格在队首次通关水下列车后")
      && L.loki.includes("首次全军覆没") && L.carlos.includes("第二次全军覆没")
      && L.sonia.includes("首次击败XX型凋零者1124号")
      && L.noa.includes("消耗精华宝珠 ×100"),
      { ophelia: L.ophelia, besta: L.besta, loki: L.loki, sonia: L.sonia });
    ck("A5 宝珠兑换 8 条按 unlockCost 派生、其余 hint 文本与图鉴展示逐字一致",
      A.lines.filter(x => x.hint).every(x => x.line.includes(x.hint))
      && ["angelica", "nonoka", "elrana", "manny", "wendy", "flora", "bertis", "nanali"]
        .every(id => /消耗精华宝珠 ×\d+/.test(L[id])),
      { hints: A.lines.filter(x => x.hint).length,
        costs: ["angelica", "nonoka", "elrana", "manny", "wendy", "flora", "bertis", "nanali"].map(id => L[id]) });

    // ── B/C 真实战斗：暴虐 / 魔天剑制 对 萌虎跑跑 ──
    const BC = await page.evaluate(async () => {
      const W = window, st = W.state;
      st.succubusCodex = false; st.view = "battle"; W.render?.();
      const boss = W.DungeonEnemyGroups.enemiesFor(
        { missionId: "demon_castle", difficultyId: "hell" }, "boss", st);
      (st.testEquipment ||= {}).preshi = [];
      await W.BattleSetup().create(st, "demon_castle", () => {},
        { test: true, enemies: boss, allyIds: ["gerda", "lokar", "manny"] });
      const b = st.battle, ein = b.enemies[0],
        gerda = b.allies.find(u => u.ref === "gerda");
      const setup = { ein: ein?.id, einSkills: (ein?.skills || []).map(s => s.name),
        gerdaRef: gerda?.ref, gerdaSkills: (gerda?.skills || []).map(s => s.name) };
      const run = async (label, makeCard, before) => {
        b.phase = 4; b.activeUid = ein.uid; b.locked = false; b.animQueue = [];
        ein.intent = 20; ein.hp = 999999; ein.magicEyeSuit = null; ein.usedMagicEye = true;
        ein.hand = Array.from({ length: 8 }, (_, i) =>
          ({ name: "源牌" + i, type: "tactic", suit: "♥" }));
        b.allies.forEach(u => { u.hp = 999999;
          u.hand = Array.from({ length: 3 }, (_, i) =>
            ({ name: "友牌" + u.ref + "-" + i, type: "tactic", suit: "♦" })); });
        before?.();
        const card = makeCard(); ein.hand.push(card); W.render?.();
        const handBefore = { ein: ein.hand.slice(), gerda: gerda.hand.slice() };
        const n0 = st.battleLog.length;
        W.BattleSystem.useCard(st, ein, b.allies[0], card);
        const events = (b.animQueue || []).filter(e => e.type === "stealCard");
        const logs = st.battleLog.slice(0, Math.max(0, st.battleLog.length - n0))
          .map(x => String(x.text || x));
        // drain 之后牌面运行时标记会被清理，判据取样必须在动画消费之前。
        const paidOnRoot = Object.keys((card._entitySourceCard || card)._gerdaRunPaid || {});
        const repeatLogs = logs.filter(x => /额外结算/.test(x));
        const pendingBeforeDrain = events.map(e => !!e.cards?.[0]?._pendingDraw);
        // 真实动画消费链 + DOM 量测
        const flights = [];
        const obs = new MutationObserver(ms => {
          for (const m of ms) for (const n of m.addedNodes) {
            if (n.nodeType === 1 && n.classList?.contains("steal-card-fly")) {
              const r = n.getBoundingClientRect();
              flights.push({ cls: n.className, face: n.dataset.cardFace,
                w: Math.round(r.width), h: Math.round(r.height),
                x: Math.round(r.x), y: Math.round(r.y) });
            }
          }
        });
        obs.observe(document.body, { childList: true });
        let drainErr = "";
        try { await W.BattleEffects.drain(st, W.render); }
        catch (e) { drainErr = e.message; }
        obs.disconnect();
        const arts = [...document.querySelectorAll(".unit-art")].map(x => {
          const r = x.getBoundingClientRect();
          return { x: Math.round(r.x + r.width / 2), y: Math.round(r.y + r.height / 2) };
        });
        return { label, gatling: card.gatlingRepeats,
          events: events.map(e => ({ from: e.fromUid, to: e.toUid,
            fromSide: e.fromSide, toSide: e.toSide, count: e.count,
            cards: (e.cards || []).map(c => c.name),
            pending: !!e.cards?.[0]?._pendingDraw })),
          flights, arts, drainErr,
          gerdaGained: gerda.hand.filter(c => String(c.name).startsWith("源牌")).length,
          einLost: handBefore.ein.filter(c => !ein.hand.includes(c)).length,
          transferLogs: logs.filter(x => /交给/.test(x)).length,
          failLogs: logs.filter(x => /没有可交给|无效/.test(x)).length,
          repeatLogs, pendingBeforeDrain, rootAnchor: !!card._entitySourceCard, paidOnRoot,
          animLeft: (b.animQueue || []).length };
      };
      const single = () => ({ name: "杀（普攻）", suit: "♠", type: "slash",
        noIntentCost: true, ignoreResponse: true });
      setup.gerdaSkillText = gerda.skills.find(k => k.name === "萌虎跑跑")?.text || "";
      return { setup,
        plain: await run("单体杀1段", single),
        tyrant: await run("拉米亚暴虐4段", single, () => {
          gerda.tyrantBy = ein.uid; gerda.tyrantMarks = 3; }),
        sword: await run("魔天剑制3段群体杀", () => ({ name: "机枪扫杀", suit: "♠",
          type: "slash", sweep: true, groupKill: true,
          noIntentCost: true, ignoreResponse: true }), () => {
          ein.hand.push({ name: "♠牌A", type: "tactic", suit: "♠" },
            { name: "♠牌B", type: "tactic", suit: "♠" }); }) };
    });
    ck("B1 真实英雄级阵容：魔后艾恩带拉米亚暴虐/魔天剑制，格尔达带萌虎跑跑",
      BC.setup.ein === "demon_queen_ein" && BC.setup.gerdaRef === "gerda"
      && BC.setup.einSkills.includes("拉米亚暴虐") && BC.setup.einSkills.includes("魔天剑制")
      && BC.setup.gerdaSkills.includes("萌虎跑跑"), BC.setup);
    for (const [k, label] of [["plain", "单体杀对照"], ["tyrant", "拉米亚暴虐 4 段"],
      ["sword", "魔天剑制 3 段群体杀"]]) {
      const r = BC[k];
      // 605 逐段口径：群体杀 3 段每段各交 1 张、各飞 1 次；单体杀多段共用牌面只交 1 张。
      const n = k === "sword" ? 3 : 1;
      ck(`B2 ${label}：逐段口径下 ${n} 条 stealCard 事件、${n} 张 80×104 背面飞牌（艾恩头像→格尔达）、待播标记落位清除、牌只转移 ${n} 张`,
        r.events.length === n && r.flights.length === n
        && r.events.every(e => e.fromSide === "enemy" && e.toSide === "ally"
          && e.to === "a0" && e.count === 1 && e.pending === false)
        && r.pendingBeforeDrain.length === n && r.pendingBeforeDrain.every(x => x === true)
        && r.flights.every(f => f.w === 80 && f.h === 104
          && f.face === "back" && f.cls.includes("is-back"))
        && r.gerdaGained === n && r.transferLogs === n && r.failLogs === 0
        && r.drainErr === "" && r.animLeft === 0,
        { gatling: r.gatling, events: r.events, flights: r.flights,
          gerdaGained: r.gerdaGained, einLost: r.einLost,
          transferLogs: r.transferLogs, drainErr: r.drainErr,
          arts: r.arts, pendingBeforeDrain: r.pendingBeforeDrain,
          paidOnRoot: r.paidOnRoot, repeatLogs: r.repeatLogs });
    }
    ck("B3 逐段口径确认：群体杀 3 段各交 1 张、暴虐 4 段共用牌面只交 1 张、技能描述补「逐段结算」",
      BC.sword.repeatLogs.length >= 1 && BC.tyrant.repeatLogs.length >= 1
      && BC.sword.events.length === 3 && BC.tyrant.events.length === 1
      && BC.sword.rootAnchor === false && BC.tyrant.rootAnchor === false
      && BC.sword.gerdaGained === 3 && BC.tyrant.gerdaGained === 1
      && BC.plain.events.length === 1
      && /同一张【杀】的多段或连击逐段结算/.test(BC.setup.gerdaSkillText),
      { swordRepeatLogs: BC.sword.repeatLogs, tyrantRepeatLogs: BC.tyrant.repeatLogs,
        swordEvents: BC.sword.events.length, tyrantEvents: BC.tyrant.events.length,
        paidOnRoot: BC.sword.paidOnRoot,
        tyrantGained: BC.tyrant.gerdaGained, swordGained: BC.sword.gerdaGained });
    ck("B4 全程零相关 JS 错误",
      errors.filter(e => !/favicon|404 \(Not Found\)|net::ERR_FILE_NOT_FOUND/.test(e)).length === 0,
      errors.slice(0, 4));
    console.log(`\n603 图鉴解锁描述 + 萌虎跑跑移牌动画实机  ${R.filter(x => x[1]).length} / ${R.length}`);
    await br.close();
    process.exit(R.every(x => x[1]) ? 0 : 1);
  } catch (e) {
    console.error("FATAL", e);
    await br.close();
    process.exit(1);
  }
})();
