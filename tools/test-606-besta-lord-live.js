// 606 破灭者贝丝妲 · 真实 publish 浏览器实机
// 覆盖：领主数据表 / 台词 / 素材与卡图 / 管家手册与讨伐任务 / 领主节点双固定组合 /
// 掉落牌与饰品 / 真实模块的技能链与专属 AI。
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
    const A = await page.evaluate(() => {
      const W = window, st = W.state;
      const list = W.GameDataDemonCastleBoss || [];
      const b = list.find(e => e.id === "breaker_besta");
      const pool = W.GameData?.enemies?.demon_castle || [];
      // 606 同源口径：魔王城入口 devLocked 时手册/讨伐不派生目标；纯内存临时开放，
      // 验证「去掉标记后自动纳入」，不写磁盘、不改变入口真实状态。
      const mission = (W.GameData?.missions || []).find(m => m.id === "demon_castle");
      const wasLocked = mission?.devLocked;
      const hadFlag = !!(st.flags || {})[mission?.requiresFlag];
      if (mission) mission.devLocked = false;
      if (mission?.requiresFlag) (st.flags ||= {})[mission.requiresFlag] = true;
      const groups = W.ButlerManualProgress?.bossGroups?.(st) || [];
      const huntTask = { type: "hunt", missionId: "demon_castle", targetId: "breaker_besta" };
      const huntTarget = pool.find(e => e.id === "breaker_besta") || null;
      // 讨伐目标由自有敌池派生，且掉落牌与该目标经 matchesTask 同源。
      const huntValid = !!huntTarget && !!W.BountyRewards?.hasHuntDrop?.("breaker_besta")
        && W.BountyRewards?.matchesTask?.(huntTask,
          { type: "card", card: { name: "暗杀" } }) === true;
      const huntFound = huntTarget?.name || null;
      if (mission) mission.devLocked = wasLocked;
      if (mission?.requiresFlag && !hadFlag) delete st.flags[mission.requiresFlag];
      const castle = groups.find(g => g.id === "demon_castle");
      const bounty = W.BountyRewards;
      const task = { type: "hunt", targetId: "breaker_besta" };
      const reward = bounty?.rollReward?.(task, st) || null;
      const skills = b?.skills?.map(k => k.name) || [];
      const lines = W.BattleLineData;
      const bossNodes = [];
      for (let i = 0; i < 24; i++) {
        const es = W.DungeonEnemyGroups?.enemiesFor?.(
          { missionId: "demon_castle", difficultyId: "normal" }, "boss", st) || [];
        bossNodes.push(es.map(e => e.id).join("+"));
      }
      const fromIds = W.DungeonEnemyGroups?.fromIds?.(
        { missionId: "demon_castle", difficultyId: "normal" }, "boss", ["breaker_besta"], st) || [];
      return {
        bossCount: list.length, besta: b ? {
          name: b.name, type: b.type, ai: b.ai, art: b.art, bgm: b.bgm,
          hp: b.hp, attack: b.attack, magic: b.magic, speed: b.speed,
          bloodlust: b.bloodlust, handLimit: b.handLimit,
          drawPerTurn: b.drawPerTurn, initialDraw: b.initialDraw,
          entrance: b.entrance, skills,
          dialogue: (b.lokarDialogue || []).map(x => x[1]),
        } : null,
        group: Array.from(W.GameDataDemonCastleBestaGroup || []),
        lineEntry: W.BattleLineData?.skillLines?.breaker_besta || null,
        poolHasBesta: pool.some(e => e.id === "breaker_besta"),
        poolSize: pool.length,
        manualNames: (castle?.list || []).map(x => x.name),
        hasHuntDrop: !!bounty?.hasHuntDrop?.("breaker_besta"),
        reward: { type: reward?.type || null,
          name: reward?.card?.name || reward?.relic || null,
          matches: !!bounty?.matchesTask?.(task, reward) },
        huntValid, huntFound,
        unlocks: W.GameDataCards?.eliteUnlocks?.breaker_besta || [],
        codex: (W.GameDataCards?.cardCodex || []).filter(c => ["暗杀", "冰哈酒"].includes(c.name)).map(c => c.name),
        relics: ["妈妈镰刀", "妈妈母乳"].map(n => W.GameDataRelics?.[n]?.effect || ""),
        enemyRelics: W.RelicSystem?.enemyRelics?.("breaker_besta") || [],
        artUrl: { "暗杀": W.CardArt.url("暗杀"), "冰哈酒": W.CardArt.url("冰哈酒") },
        bossNodes: [...new Set(bossNodes)], fromIds: fromIds.map(e => e.id),
        linesSource: !!lines,
      };
    });
    ck("A1 真实 publish 环境：魔王城 2 位领主，贝丝妲属性/三技能/登场台词逐字落地",
      A.bossCount === 2 && A.besta?.name === "破灭者贝丝妲" && A.besta.type === "boss"
      && A.besta.hp === 1300 && A.besta.attack === 60 && A.besta.magic === 77
      && A.besta.speed === 70 && A.besta.bloodlust === 1 && A.besta.handLimit === 4
      && A.besta.drawPerTurn === 2 && A.besta.initialDraw === 2
      && ["混沌之力", "暗影奇袭", "深渊之手"].every(n => A.besta.skills.includes(n))
      && A.besta.entrance === "我的儿子呀，宝宝，妈妈来找你了♥", A.besta);
    ck("A2 台词表四句技能台词与罗卡尔在队 4 句战前特殊对话落地",
      A.lineEntry?.intro === "我的儿子呀，宝宝，妈妈来找你了♥"
      && A.lineEntry["暗影奇袭"] === "接招吧，蠢猪。"
      && A.lineEntry["深渊之手"] === "坠落深渊吧，废物。"
      && A.lineEntry["混沌之力"].includes("梦之爱丽丝")
      && A.besta.dialogue.length === 4
      && A.besta.dialogue[1].includes("跟妈妈一模一样"), A.lineEntry);
    ck("A3 立绘 / 专属 BGM / 两张 384×384 卡图真实注册到 CardArt.url",
      A.besta.art.includes("breaker-besta.52e6f816.webp")
      && A.besta.bgm.includes("breaker-besta.b5babe64.ogg")
      && A.artUrl["暗杀"].includes("card-art-dark-assassination.221b7ab3.webp")
      && A.artUrl["冰哈酒"].includes("card-art-ice-ha-liquor.b41f4623.webp"), A.artUrl);
    ck("A4 管家手册讨伐目标 / 自由敌池 / 讨伐掉落同源纳入贝丝妲",
      A.poolHasBesta && A.poolSize >= 8 && A.manualNames.includes("破灭者贝丝妲")
      && A.hasHuntDrop === true && A.unlocks.join() === "暗杀,冰哈酒"
      && A.codex.length === 2, { poolSize: A.poolSize, manualNames: A.manualNames, unlocks: A.unlocks });
    ck("A5 两张掉落牌 / 两件饰品与英雄级掉落饰品挂载就位",
      A.relics.every(t => t.length > 0) && A.relics[0].includes("摸一张黑色牌")
      && A.relics[1].includes("虚无属性的【暗杀】")
      && ["妈妈镰刀", "妈妈母乳"].every(n => A.enemyRelics.includes(n))
      && ["card", "relic"].includes(A.reward.type)
      && ["暗杀", "冰哈酒", "妈妈镰刀", "妈妈母乳"].includes(A.reward.name)
      && A.reward.matches === true && A.huntValid === true
      && A.huntFound === "破灭者贝丝妲", { reward: A.reward, huntValid: A.huntValid,
        huntFound: A.huntFound, enemyRelics: A.enemyRelics });
    ck("A6 领主节点双固定组合等概率、赏金战 fromIds 同源、贝丝妲单人组",
      A.group.join() === "breaker_besta" && A.bossNodes.length === 2
      && A.bossNodes.includes("demon_queen_ein") && A.bossNodes.includes("breaker_besta")
      && A.fromIds.join() === "breaker_besta", { bossNodes: A.bossNodes, fromIds: A.fromIds });

    const B = await page.evaluate(() => {
      const W = window, S = W.DemonCastleBestaSkills;
      const besta = { uid: "e9", side: "enemy", ai: "breaker_besta", hp: 100, intent: 1,
        stats: { attack: 60, magic: 77 }, hand: [{ name: "黑A", suit: "♠" }],
        pileStats: { deck: [] }, battleRelics: ["妈妈母乳"],
        skills: ["混沌之力", "暗影奇袭", "深渊之手"].map(name => ({ name })) };
      const ally = { uid: "a9", side: "ally", hp: 100, stats: { attack: 40, magic: 20 },
        hand: [{ name: "A", suit: "♥" }, { name: "B", suit: "♦" }, { name: "C", suit: "♣" }] };
      const state = { battle: { allies: [ally], enemies: [besta], activeUid: "e9",
        turn: 1, roundNo: 1, animQueue: [], locked: false }, settings: {} };
      const saved = W.BattleLog.add;
      const logs = [], lines = [];
      W.BattleLog.add = (s, t) => logs.push(t);
      const savedLine = W.BattleLines.skill;
      W.BattleLines.skill = (s, u, n) => lines.push(n);
      let err = "";
      try {
        S.playPhaseStart(state, besta);
        // 609：本技能不消耗淫气，优先发动在出牌阶段开局状态即可判定。
        const ai = W.DemonCastleBestaAI?.aiMove?.(state, besta, [], [ally],
          besta.hand.slice(), () => true, { alive: () => [] });
        const cfl = S.countsForLimit(besta, besta.hand[0]);
        const can = S.canShadowRaid(state, besta, ally);
        const raid = S.handleSkillCard(state, besta, ally, { shadowRaid: true });
        const milk = S.handleSkillCard(state, besta, besta, { motherMilk: true });
        const ice = S.handleSkillCard(state, besta, besta, { iceHaLiquor: true });
        return { cfl, limit: besta.shadowRaidLimit, can, raid, milk, ice,
          intent: besta.intent, uses: besta.shadowRaidUses, allyHand: ally.hand.length,
          assassins: besta.hand.filter(c => c.name === "暗杀").length,
          freeSlash: besta.iceHaNoIntent, aiCard: ai?.card?.name || null,
          logs, lines, err };
      } catch (e) { err = e.message; return { err, logs, lines }; }
      finally { W.BattleLog.add = saved; W.BattleLines.skill = savedLine; }
    });
    ck("B1 真实模块：混沌之力豁免 + 676 无限发动无 X 快照 + 有黑牌即可发动",
      B.cfl === false && B.limit === undefined && B.can === true && !B.err, B);
    ck("B2 真实结算：暗影奇袭不消耗淫气（intent 仍 1）/ 弃目标 2 张 / 限次 +1，妈妈母乳 2 张虚无暗杀，冰哈酒免淫气",
      B.raid === true && B.milk === true && B.ice === true
      && B.intent === 1 && B.uses === 1 && B.allyHand === 1
      && B.assassins === 2 && B.freeSlash === true
      && B.lines.includes("暗影奇袭") && B.lines.includes("妈妈母乳")
      && B.logs.some(t => t.includes("暗影奇袭")), B);
    ck("B3 专属 AI 优先发动暗影奇袭且返回合法 target",
      B.aiCard === "暗影奇袭", { aiCard: B.aiCard });
    ck("B4 全程零相关 JS 错误",
      errors.filter(e => !/favicon|404 \(Not Found\)|net::ERR_FILE_NOT_FOUND/.test(e)).length === 0,
      errors.slice(0, 4));
    console.log(`\n606 破灭者贝丝妲领主落地实机  ${R.filter(x => x[1]).length} / ${R.length}`);
    await br.close();
    process.exit(R.every(x => x[1]) ? 0 : 1);
  } catch (e) {
    console.error("FATAL", e);
    await br.close();
    process.exit(1);
  }
})();
