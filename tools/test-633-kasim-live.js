// 633 四大将凯西姆落地 · 真实 publish 浏览器实机
// 用户稿三技能 / 两卡 / 两饰品 / 怪物池 / 讨伐任务与管家手册接线，
// 全部走真实装配 + useCard / 挂点直调 + 产品对象断言。
process.env.PLAYWRIGHT_BROWSERS_PATH = process.env.PLAYWRIGHT_BROWSERS_PATH || "/data/workspace/.pw-browsers";
const path = require("path");
const { chromium } = require(require.resolve("playwright", { paths: [__dirname, "/data/workspace/repo"] }));
const HELP = require(path.join(__dirname, "..", "tests", "helpers", "preview-game.js"));
const R = [];
const ck = (n, ok, d) => { R.push([n, !!ok]); console.log(`${ok ? "OK" : "FAIL"} ${n}${d !== undefined ? " — " + JSON.stringify(d).slice(0, 1600) : ""}`); };

const CHAIN = `(async () => {
  const W = window, st = W.state, out = {};
  const S = () => W.DemonCastleKasimSkills, C = () => W.DemonCastleKasimCommon;
  const mk = async () => {
    const enemies = W.DungeonEnemyGroups.fromIds(
      { missionId: "demon_castle", difficultyId: "normal" }, "elite",
      ["dragon_swordsman", "four_general_kasim", "succubus_nurse"], st);
    await W.BattleSetup().create(st, "demon_castle", () => {},
      { test: true, enemies, allyIds: ["lokar", "manny"] });
    const b = st.battle;
    b.phase = 4; b.locked = false; b.animQueue = []; b.activeUid = null;
    b.selectedCardIndex = null; b.pendingTargetUid = null;
    st.log = [];
    const k = b.enemies.find(u => u.id === "four_general_kasim");
    const mate = b.enemies.find(u => u.id === "dragon_swordsman");
    const ally = b.allies[0];
    k.intent = 9; k.hand = []; k.block = 0;
    (b.allies.concat(b.enemies)).forEach(u => {
      u.hand = []; u.block = 0; u.statuses = []; u.noResponse = true;
      delete u.usedWaterPrison; delete u.usedSeaGodFork; delete u.faceDown;
      delete u.maxHpBase; delete u.maxHpLost;
    });
    W.render?.();
    return { b, k, mate, ally };
  };
  const card = (suit, name, type) => ({ suit, name, type: type || "slash" });
  const entity = () => card("♠", "杀（普攻）", "slash");
  const logs = () => (st.log || []).map(x => String(x.text || x));
  const snap = u => ({ uid: u.uid, hp: u.hp, maxHp: u.maxHp, hand: u.hand.map(c => c.name),
    statuses: (u.statuses || []).slice(), faceDown: !!u.faceDown, used: u.usedWaterPrison });

  // A 数据装配与讨伐/手册接线（真实全局对象）
  {
    const pool = (W.GameData.enemies.demon_castle || []);
    const e = pool.find(x => x.id === "four_general_kasim");
    const m = W.GameData.missions.find(x => x.id === "demon_castle");
    const locked = m.devLocked;
    const hadFlag = !!(st.flags || {}).demonCastleUnlocked;
    st.flags ||= {};
    m.devLocked = false; st.flags.demonCastleUnlocked = true;
    try {
      out.A = {
        build: document.querySelector('meta[name="game-build"]')?.content,
        elite: e && { hp: e.hp, attack: e.attack, magic: e.magic, speed: e.speed,
          bloodlust: e.bloodlust, handLimit: e.handLimit,
          drawPerTurn: e.drawPerTurn, initialDraw: e.initialDraw,
          entrance: e.entrance, skills: e.skills.map(s => s.name) },
        group: Array.from(W.GameDataDemonCastleKasimGroup || []),
        groups: [W.GameDataDemonCastleEliteGroup, W.GameDataDemonCastleMavicaGroup,
          W.GameDataDemonCastleKasimGroup].map(g => g.join(",")),
        poolLen: pool.length, testEnemyIdx: W.GameData.testEnemies.findIndex(x => x.id === "four_general_kasim"),
        unlocks: (W.GameData.eliteUnlocks.four_general_kasim || []).slice(),
        cards: (W.GameData.cardCodex || []).filter(c => c.source?.includes("凯西姆")).map(c => c.name),
        relics: Object.keys(W.GameDataRelics).filter(n => W.GameDataRelics[n].enemy === "four_general_kasim"),
        lines: W.BattleLineData?.skillLines?.four_general_kasim,
        huntDrop: W.BountyRewards.hasHuntDrop("four_general_kasim"),
        validHunt: W.BountyTaskGenerator({ prepareTask: W.BountyTasks.prepareTask })
          .validHunt(st, { type: "hunt", missionId: "demon_castle",
            targetId: "four_general_kasim" }),
        huntReward: W.BountyRewards.rollReward(
          { type: "hunt", targetId: "four_general_kasim" }, st),
        butlerElites: (W.ButlerManualProgress.eliteGroups(st)
          .find(g => g.id === "demon_castle")?.list || []).map(x => x.name),
        thirdGroup: W.DungeonEnemyGroups.enemiesFor(
          { missionId: "demon_castle", difficultyId: "normal" }, "elite", st).map(x => x.id),
      };
      out.A.rewardMatches = W.BountyRewards.matchesTask(
        { type: "hunt", targetId: "four_general_kasim" }, out.A.huntReward);
    } finally { m.devLocked = locked; if (!hadFlag) delete st.flags.demonCastleUnlocked; }
  }

  // B 水牢术：凑齐对应花色（不翻面）/ 凑不齐（摸 2 + 翻面）
  {
    const { b, k, ally } = await mk();
    k.hand = [card("♥", "闪", "response"), card("♠", "杀（普攻）"), card("♦", "蓄力", "tactic")];
    ally.hand = [card("♥", "闪", "response"), card("♠", "杀（普攻）"), card("♦", "闪", "response")];
    const c = { name: "水牢术", type: "skill", _skill: true, waterPrison: true,
      noIntentCost: true, icon: "⚔️" };
    W.BattleSystem.useCard(st, k, ally, c);
    out.B1 = { ally: snap(ally), kHand: k.hand.map(x => x.name), used: k.usedWaterPrison,
      logs: logs().slice(0, 8) };
  }
  {
    const { b, k, ally } = await mk();
    k.hand = [card("♥", "闪", "response"), card("♠", "杀（普攻）")];
    ally.hand = [card("♦", "闪", "response"), card("♣", "蓄力", "tactic")];
    const before = ally.hand.length;
    S().handleSkillCard(st, k, ally,
      { name: "水牢术", waterPrison: true }, {});
    out.B2 = { ally: snap(ally), before, kHand: k.hand.map(x => x.name),
      logs: logs().slice(0, 8) };
  }

  // C 海神波动：回合内第 5 张实体牌触发，前 4 张不触发
  {
    const { b, k, ally } = await mk();
    const hp0 = ally.hp, outc = [];
    b.activeUid = ally.uid;
    for (let i = 0; i < 5; i++) {
      S().afterCardPlayed(st, ally, k, entity(), {});
      outc.push({ step: i + 1, hp: ally.hp, count: b.kasimWave?.uids?.[ally.uid] });
    }
    out.C = { steps: outc, hp0, attack: k.stats.attack,
      logs: logs().slice(0, 6) };
  }

  // D 人鱼悲歌：四花色判定各跑一次（真实判定链 + 模块内四分支）
  {
    const results = {};
    for (const suit of ["♥", "♦", "♣", "♠"]) {
      const { b, k, mate, ally } = await mk();
      k.deck = [card("♥", "闪", "response"), card("♦", "闪", "response"),
        { suit, name: "判定" }]; k.discard = [];
      k.hp = 400; k.maxHp = 1000; if (k.stats) k.stats.maxHp = 1000;
      ally.hand = [card("♥", "闪", "response"), card("♠", "杀（普攻）"), card("♦", "蓄力", "tactic")];
      const kBefore = k.hp, aBefore = ally.hp, kHand = k.hand.length, aHand = ally.hand.length;
      S().afterDamage(st, ally, mate, entity(), 30, 0, {});
      results[suit] = { kHp: k.hp - kBefore, kHand: k.hand.length - kHand,
        allyHp: ally.hp - aBefore, allyHand: ally.hand.length - aHand,
        logs: logs().slice(0, 6) };
    }
    out.D = results;
  }

  // E 人鱼肉 / 人鱼圣水 / 海神之叉 / 人鱼女王母乳
  {
    const { b, k, mate, ally } = await mk();
    const before = { maxHp: k.maxHp, hp: k.hp, charMax: st.chars.find(c => c.id === "lokar").stats.maxHp };
    S().handleSkillCard(st, k, k, { name: "人鱼肉", mermaidFlesh: true }, {});
    out.E1 = { before, after: { maxHp: k.maxHp, hp: k.hp,
      statsMaxHp: k.stats.maxHp, charMax: st.chars.find(c => c.id === "lokar").stats.maxHp },
      logs: logs().slice(0, 6) };
  }
  {
    const { b, k, mate } = await mk();
    const status = W.BattleStatusCardRegistry.create("stun");
    mate.hand = [status, card("♥", "闪", "response")];
    mate.statuses = ["毒", "翻面", "女体5"];
    mate.faceDown = true; mate.poison = 3;
    const consumed0 = (b.enemies[0].consumed || []).length;
    S().mermaidHolyWater(st, k, mate);
    out.E2 = { hand: mate.hand.map(c => c.name), statuses: mate.statuses.slice(),
      faceDown: !!mate.faceDown, poison: mate.poison,
      consumed: (b.enemies[0].consumed || []).length - consumed0,
      logs: logs().slice(0, 6) };
  }
  {
    const { b, k, ally } = await mk();
    k.battleRelics = ["海神之叉"];
    k.hand = [entity()];
    const blocked = S().canSeaGodFork(st, k);
    k.hand = [card("♥", "闪", "response")];
    const hp0 = ally.hp, ready = S().canSeaGodFork(st, k);
    S().handleSkillCard(st, k, ally, { name: "海神之叉", seaGodFork: true }, {});
    const hp1 = ally.hp, used = k.usedSeaGodFork;
    const twice = S().handleSkillCard(st, k, ally, { name: "海神之叉", seaGodFork: true }, {});
    out.E3 = { blocked, ready, hp0, hp1, damage: hp0 - hp1, compound: C().compound(k),
      used, twice, logs: logs().slice(0, 6) };
  }
  {
    const { b, k, mate } = await mk();
    k.battleRelics = ["人鱼女王母乳"];
    k.hand = [card("♥", "闪", "response"), card("♦", "蓄力", "tactic")];
    const before = mate.hand.length;
    S().afterCardPlayed(st, k, null, entity(), {});
    out.E4 = { before, after: mate.hand.length, least: S().leastHandAlly(st, k)?.name,
      logs: logs().slice(0, 6) };
  }
  // F 玩家侧真实选择链：人鱼肉「对自己使用」不需要选敌人（targetless 口径），
  // 满血也能吃；人鱼圣水只可选同阵营有状态牌/负面标记的角色。
  {
    const { b, k, mate, ally } = await mk();
    const flesh = W.GameData.eliteCards.find(c => c.name === "人鱼肉");
    const water = W.GameData.eliteCards.find(c => c.name === "人鱼圣水");
    ally.hand = [flesh, water];
    b.activeUid = ally.uid; b.phase = 4; b.locked = false;
    const canFlesh = W.BattleSystem.canPlay(ally, flesh, b);
    const selected = W.BattleSystem.selectCard(st, 0);
    const played = W.BattleSystem.playSelectedCard(st);
    out.F1 = { targetless: !!flesh.targetless, canFlesh, selected, played,
      maxHp: ally.maxHp, hp: ally.hp, hand: ally.hand.map(c => c.name),
      logs: logs().slice(0, 6) };
  }
  {
    const { b, k, mate, ally } = await mk();
    const water = W.GameData.eliteCards.find(c => c.name === "人鱼圣水");
    const partner = b.allies[1];
    ally.hand = [water];
    partner.hand = [W.BattleStatusCardRegistry.create("stun")];
    partner.statuses = ["毒"]; partner.poison = 2;
    b.activeUid = ally.uid; b.phase = 4; b.locked = false;
    const sel = W.BattleSystem.selectCard(st, 0);
    const enemyPick = W.BattleSystem.chooseTarget(st, mate.uid);
    const partnerPick = W.BattleSystem.chooseTarget(st, partner.uid);
    out.F2 = { sel, enemyPick, partnerPick,
      blockedNoMark: W.BattleCardPlayabilityKasim?.blocked?.(ally, water, b),
      logs: logs().slice(0, 4) };
    // 无状态牌 / 负面标记时整张牌应置灰（309 嘲讽同款口径）。
    partner.hand = []; partner.statuses = []; partner.poison = 0;
    out.F2.blockedClean = W.BattleCardPlayabilityKasim?.blocked?.(ally, water, b);
  }
  // G 二轮复查：人鱼悲歌♥回血走统一治疗链 / 人鱼肉真实链战报去重
  {
    const { b, k, mate, ally } = await mk();
    k.hp = 400; k.maxHp = 1000; if (k.stats) k.stats.maxHp = 1000;
    k.statuses = ["圣痕"]; k.holyScar = true;
    k.deck = [{ suit: "♥", name: "判定" }]; k.discard = [];
    S().afterDamage(st, ally, mate, entity(), 30, 0, {
      damage: W.BattleSystem.damage,
      directDamage: W.BattleSystem.damage?.directDamage,
      draw: W.BattleSystem.draw });
    out.G1 = { hp: k.hp, statuses: k.statuses.slice(), logs: logs().slice(0, 5) };
  }
  {
    const { b, k } = await mk();
    const flesh = W.GameData.eliteCards.find(c => c.name === "人鱼肉");
    k.hp = 500; k.maxHp = 1000; if (k.stats) k.stats.maxHp = 1000;
    k.hand = [flesh]; b.activeUid = k.uid;
    const ok = W.BattleSystem.useCard(st, k, k, flesh);
    out.G2 = { ok, hp: k.hp, maxHp: k.maxHp,
      healLogs: logs().filter(x => /恢复.*点生命/.test(x)), logs: logs().slice(0, 6) };
  }
  {
    const { b, k } = await mk();
    k.hp = 500; k.maxHp = 1000; if (k.stats) k.stats.maxHp = 1000;
    S().handleSkillCard(st, k, k, { name: "人鱼肉", mermaidFlesh: true }, {});
    out.G3 = { hp: k.hp, maxHp: k.maxHp, logs: logs().slice(0, 4) };
  }
  // H 三轮复查：人鱼悲歌时停归属方（真实 damage 出口驱动 afterDamage 链）
  const setDeck = (u, cards, discards) => {
    const p = u.pileStats;
    p.deck.length = 0; p.deck.push(...cards);
    p.discard.length = 0; p.discard.push(...(discards || []));
  };
  {
    const { b, k, mate, ally } = await mk();
    W.MieryulaTimeStop.mark(st, ally);
    W.MieryulaTimeStop.consume(st, k); // 凯西姆跳过回合消耗自己的时停标记
    const state = { k: W.MieryulaTimeStop.isStopped(k), mate: W.MieryulaTimeStop.isStopped(mate) };
    setDeck(k, [{ suit: "♥", name: "判定" }]);
    k.hp = 400; k.maxHp = 1000; if (k.stats) k.stats.maxHp = 1000;
    W.BattleSystem.damage(st, mate, 30, "杀（普攻）", ally, entity());
    out.H1 = { state, deck: k.pileStats.deck.length, hp: k.hp, logs: logs().slice(0, 6) };
  }
  {
    const { b, k, mate, ally } = await mk();
    W.MieryulaTimeStop.mark(st, ally); W.MieryulaTimeStop.clear(st);
    const state = { k: W.MieryulaTimeStop.isStopped(k), mate: W.MieryulaTimeStop.isStopped(mate) };
    setDeck(k, [{ suit: "♥", name: "判定" }]);
    k.hp = 400; k.maxHp = 1000; if (k.stats) k.stats.maxHp = 1000;
    W.BattleSystem.damage(st, mate, 30, "杀（普攻）", ally, entity());
    out.H2 = { state, deck: k.pileStats.deck.length, hp: k.hp, logs: logs().slice(0, 6) };
  }
  {
    const { b, k, mate, ally } = await mk();
    W.MieryulaTimeStop.mark(st, ally); W.MieryulaTimeStop.consume(st, mate);
    const state = { k: W.MieryulaTimeStop.isStopped(k), mate: W.MieryulaTimeStop.isStopped(mate) };
    setDeck(k, [{ suit: "♥", name: "判定" }]);
    k.hp = 400; k.maxHp = 1000; if (k.stats) k.stats.maxHp = 1000;
    W.BattleSystem.damage(st, mate, 30, "杀（普攻）", ally, entity());
    out.H3 = { state, deck: k.pileStats.deck.length, hp: k.hp, logs: logs().slice(0, 6) };
  }
  // I 四轮复查：人鱼圣水清除范围（含字段型徽章）与 AI 净化决策
  {
    const { b, k, mate } = await mk();
    mate.statuses = ["毒", "感电", "敏感", "圣痕", "翻面", "时停", "勒脖",
      "刺弹", "锁魂", "梦", "妒火", "待复活", "计时2", "女体5", "食能", "极速"];
    mate.holyScar = true; mate.vulnerable = true;
    mate.poison = 3; mate.shock = 2; mate.pakikiSensitive = 2; mate.faceDown = true;
    mate.hand = [W.BattleStatusCardRegistry.create("stun"), card("♥", "闪", "response")];
    const ok = S().mermaidHolyWater(st, k, mate);
    out.I1 = { ok, statuses: mate.statuses.slice(), holyScar: !!mate.holyScar,
      vulnerable: !!mate.vulnerable, poison: mate.poison, shock: mate.shock,
      sensitive: mate.pakikiSensitive, faceDown: !!mate.faceDown,
      hand: mate.hand.map(c => c.name),
      scarMul: W.EnemySkills.modifyDamage(st, mate, 30,
        { name: "圣杀", type: "slash", holy: true }),
      vulnMul: W.RuinsCardSkills?.modifyIncomingDamage?.(st, mate, 30,
        { name: "杀（普攻）", type: "slash" }),
      logs: logs().slice(0, 5) };
  }
  {
    const { b, k, mate } = await mk();
    const water = W.GameData.eliteCards.find(c => c.name === "人鱼圣水");
    k.hand = [water, card("♥", "闪", "response")];
    mate.statuses = ["毒", "圣痕"]; mate.poison = 2; mate.holyScar = true;
    const cp = (a, c) => W.BattleSystem.canPlay(a, c, b);
    const blocked = W.BattleCardPlayabilityKasim?.blocked?.(k, water, b);
    const move = W.BattleAI.choose(b, k, cp);
    out.I2 = { blocked, card: move?.card?.name, target: move?.target?.name };
  }
  {
    const { b, k, mate } = await mk();
    const water = W.GameData.eliteCards.find(c => c.name === "人鱼圣水");
    k.hand = [water, card("♥", "闪", "response")];
    mate.vulnerable = true; // 徽章不落在 statuses 上
    const cp = (a, c) => W.BattleSystem.canPlay(a, c, b);
    const blocked = W.BattleCardPlayabilityKasim?.blocked?.(k, water, b);
    const move = W.BattleAI.choose(b, k, cp);
    out.I3 = { blocked, card: move?.card?.name, target: move?.target?.name };
  }
  {
    const { b, k, mate } = await mk();
    const water = W.GameData.eliteCards.find(c => c.name === "人鱼圣水");
    k.hand = [water, card("♥", "闪", "response")];
    mate.statuses = ["毒", "翻面"]; mate.poison = 3; mate.faceDown = true;
    const move = W.BattleAI.choose(b, k, (a, c) => W.BattleSystem.canPlay(a, c, b));
    const used = move?.card ? W.BattleSystem.useCard(st, k, move.target, move.card) : false;
    out.I4 = { card: move?.card?.name, target: move?.target?.name, used,
      statuses: mate.statuses.slice(), poison: mate.poison,
      faceDown: !!mate.faceDown, logs: logs().slice(0, 5) };
  }
  {
    const { b, k, mate, ally } = await mk();
    const water = W.GameData.eliteCards.find(c => c.name === "人鱼圣水");
    k.hand = [water, card("♥", "闪", "response")];
    const cp = (a, c) => W.BattleSystem.canPlay(a, c, b);
    const cleanBlocked = W.BattleCardPlayabilityKasim?.blocked?.(k, water, b);
    const cleanMove = W.BattleAI.choose(b, k, cp)?.card?.name;
    ally.statuses = ["毒"]; ally.poison = 2;
    const enemyMove = W.BattleAI.choose(b, k, cp)?.card?.name;
    out.I5 = { cleanBlocked, cleanMove, enemyMove,
      enemyBlocked: W.BattleCardPlayabilityKasim?.blocked?.(k, water, b) };
  }
  return out;
})()`;

(async () => {
  const br = await chromium.launch({ headless: true });
  const page = await br.newPage({ viewport: { width: 1600, height: 1000 } });
  const errors = HELP.collectErrors(page);
  try {
    await HELP.startRegressionBattle(page);
    const O = await page.evaluate(CHAIN);
    const A = O.A;
    ck("A1 数据装配：精英属性/技能/怪物池/商店卡/饰品/台词/选怪 index",
      A.elite && A.elite.hp === 1000 && A.elite.attack === 70 && A.elite.magic === 62
      && A.elite.speed === 64 && A.elite.bloodlust === 2 && A.elite.handLimit === 3
      && A.elite.drawPerTurn === 3 && A.elite.initialDraw === 1
      && A.elite.skills.join(",") === "水牢术,海神波动,人鱼悲歌"
      && A.elite.entrance === "对不起，虽然恩将仇报，但我不得不听从艾恩大人命令。"
      && A.group.join(",") === "dragon_swordsman,four_general_kasim,succubus_nurse"
      && A.groups.length === 3 && A.poolLen === 9 && A.testEnemyIdx >= 0
      && A.unlocks.join(",") === "人鱼肉,人鱼圣水"
      && A.cards.join(",") === "人鱼肉,人鱼圣水"
      && A.relics.join(",") === "海神之叉,人鱼女王母乳"
      && A.lines["水牢术"] === "在里面待着吧。"
      && A.lines["海神波动"] === "不要试图挑战始祖大人！"
      && A.lines["人鱼悲歌"] === "愿始祖大人与你们同在。", A);
    ck("A2 讨伐任务 / 管家手册同步：hasHuntDrop / validHunt / 奖励匹配 / 精英目标 / 第三组精英",
      A.huntDrop && A.validHunt && A.rewardMatches
      && ["card", "relic"].includes(A.huntReward?.type)
      && A.butlerElites.includes("四大将凯西姆")
      && A.groups.every(g => g.length > 0)
      && A.thirdGroup.length >= 3
      && A.groups.some(g => g === A.thirdGroup.join(",")),
      { huntDrop: A.huntDrop, validHunt: A.validHunt, reward: A.huntReward,
        butlerElites: A.butlerElites, thirdGroup: A.thirdGroup });

    ck("B1 水牢术凑齐花色：目标弃对应 2 张、不翻面、凯西姆弃 2 张且限一次",
      O.B1.ally.hand.length === 1 && !O.B1.ally.statuses.includes("翻面")
      && !O.B1.ally.faceDown && O.B1.kHand.length === 1 && O.B1.used === true
      && O.B1.logs.some(x => x.includes("对应水牢术花色")), O.B1);
    ck("B2 水牢术凑不齐：目标摸 2 张并陷入翻面状态（坚守阵地口径）",
      O.B2.ally.hand.length === O.B2.before + 2
      && O.B2.ally.statuses.includes("翻面") && O.B2.ally.faceDown === true
      && O.B2.kHand.length === 0
      && O.B2.logs.some(x => x.includes("没有凑齐对应花色牌")), O.B2);

    const cs = O.C.steps;
    ck("C1 海神波动：回合内前 4 张实体牌无伤、第 5 张触发攻击力伤害",
      cs.length === 5 && cs[3].count === 4 && cs[3].hp === O.C.hp0
      && cs[4].count === 5 && O.C.hp0 - cs[4].hp === O.C.attack
      && O.C.logs.some(x => x.includes("第5张实体牌")), O.C);

    ck("D1 人鱼悲歌 ♥/♦/♣/♠ 四花色判定逐分支生效",
      O.D["♥"].kHp === 30 && O.D["♦"].kHand === 2
      && O.D["♣"].allyHand === -2
      && O.D["♠"].allyHp === -124
      && O.D["♥"].logs.some(x => x.includes("♥红桃"))
      && O.D["♠"].logs.some(x => x.includes("复合伤害")), O.D);

    ck("E1 人鱼肉：本场 +20% 上限 / 按实际恢复量写战报 / state.chars 原值不变",
      O.E1.after.maxHp === 1200 && O.E1.after.statsMaxHp === 1200
      && O.E1.after.hp === O.E1.before.hp + 200
      && O.E1.logs.some(x => x.includes("恢复200点生命值"))
      && !O.E1.logs.some(x => x.includes("恢复240点生命值"))
      && O.E1.after.charMax === O.E1.before.charMax, O.E1);
    ck("E2 人鱼圣水：消耗状态牌、清负面标记（含翻面复位）、保留正面女体",
      O.E2.hand.length === 1 && O.E2.consumed === 1
      && O.E2.statuses.join(",") === "女体5" && !O.E2.faceDown
      && O.E2.poison === 0 && O.E2.logs.some(x => x.includes("消耗1张状态牌")), O.E2);
    ck("E3 海神之叉：有【杀】不可发动、无【杀】打复合伤害且限一次",
      O.E3.blocked === false && O.E3.ready === true && O.E3.used === true
      && O.E3.twice === false && O.E3.damage === Math.min(O.E3.compound, O.E3.hp0)
      && O.E3.logs.some(x => x.includes("造成132点攻击力与魔力复合伤害")), O.E3);
    ck("E4 人鱼女王母乳：使用实体牌后我方手牌最少者摸 1 张",
      O.E4.after === O.E4.before + 1 && O.E4.least === "龙人剑士"
      && O.E4.logs.some(x => x.includes("人鱼女王母乳触发")), O.E4);

    ck("F1 玩家侧人鱼肉：targetless 口径、满血可用、点确定即对自己生效",
      O.F1.targetless && O.F1.canFlesh && O.F1.selected === true
      && O.F1.played === true && O.F1.maxHp > 124 && O.F1.hand.length === 1,
      O.F1);
    ck("F2 玩家侧人鱼圣水：敌方目标不可选、同阵营目标可选、无标记时置灰",
      O.F2.sel === true && O.F2.enemyPick === false && O.F2.partnerPick === true
      && O.F2.blockedNoMark === false && O.F2.blockedClean === true,
      O.F2);

    ck("G1 人鱼悲歌♥：回血走统一治疗链，圣痕按全库口径解除",
      O.G1.hp === 430 && !O.G1.statuses.includes("圣痕")
      && O.G1.logs.some(x => x.includes("恢复30点生命值")), O.G1);
    ck("G2 人鱼肉真实 useCard 链：只写一条恢复战报、不假报上限限制",
      O.G2.ok === true && O.G2.hp === 740 && O.G2.maxHp === 1200
      && O.G2.healLogs.length === 1
      && !O.G2.logs.some(x => x.includes("受可恢复量限制")), O.G2);
    ck("G3 人鱼肉直调口径：全额恢复时不写「受可恢复量限制」",
      O.G3.hp === 740 && O.G3.maxHp === 1200
      && O.G3.logs.some(x => x.includes("恢复240点生命值（提升后上限的20%为240）"))
      && !O.G3.logs.some(x => x.includes("受可恢复量限制")), O.G3);

    ck("H1 时停归属方：凯西姆已解除时停、同阵营受击方仍带时停，判定不被误挡",
      O.H1.state.k === false && O.H1.state.mate === true
      && O.H1.deck === 0 && O.H1.hp === 430
      && O.H1.logs.some(x => x.includes("发动人鱼悲歌，判定♥判定")), O.H1);
    ck("H2 对照：双方均无时停时判定正常，与 H1 结果一致",
      O.H2.state.k === false && O.H2.state.mate === false
      && O.H2.deck === 0 && O.H2.hp === 430
      && O.H2.logs.some(x => x.includes("发动人鱼悲歌，判定♥判定")), O.H2);
    ck("H3 归属方被时停：受击方正常时仍按归属方守卫挡住判定",
      O.H3.state.k === true && O.H3.state.mate === false
      && O.H3.deck === 1 && O.H3.hp === 400
      && !O.H3.logs.some(x => x.includes("发动人鱼悲歌")), O.H3);

    ck("I1 人鱼圣水清除所有负面标记：statuses + 字段型徽章 + 计数字段，正面保留",
      O.I1.ok === true && O.I1.statuses.join(",") === "女体5,食能,极速"
      && O.I1.holyScar === false && O.I1.vulnerable === false
      && O.I1.poison === 0 && O.I1.shock === 0 && O.I1.sensitive === 0
      && O.I1.faceDown === false && O.I1.hand.join(",") === "闪"
      && O.I1.scarMul === 30 && O.I1.vulnMul === 30
      && O.I1.logs.some(x => x.includes("清除14个负面标记")), O.I1);
    ck("I2 AI 知道我方有 statuses 负面标记 → 返回人鱼圣水，且不被置灰拦下",
      O.I2.blocked === false && O.I2.card === "人鱼圣水"
      && O.I2.target === "龙人剑士", O.I2);
    ck("I3 AI 知道字段型「脆弱」徽章 → 同样返回人鱼圣水（与置灰同源）",
      O.I3.blocked === false && O.I3.card === "人鱼圣水"
      && O.I3.target === "龙人剑士", O.I3);
    ck("I4 AI 净化真实 useCard 闭环：净化优先于水牢术，不把圣水当弃牌",
      O.I4.card === "人鱼圣水" && O.I4.target === "龙人剑士"
      && O.I4.used === true && O.I4.statuses.length === 0
      && O.I4.poison === 0 && O.I4.faceDown === false
      && O.I4.logs.some(x => x.includes("清除2个负面标记（毒、翻面）")), O.I4);
    ck("I5 全员干净 / 负面只在敌方时：圣水置灰、AI 交回水牢术",
      O.I5.cleanBlocked === true && O.I5.cleanMove === "水牢术"
      && O.I5.enemyMove === "水牢术" && O.I5.enemyBlocked === true, O.I5);

    const bad = errors.filter(e => !/favicon|404 \(Not Found\)|net::ERR_FILE_NOT_FOUND/.test(e));
    ck("E5 真实链零 JS 错误 / 版本戳 671",
      bad.length === 0 && /^20260915-\d+$/.test(A.build),
      { errors: bad.slice(0, 4), build: A.build });

    console.log(`\n633 凯西姆技能/卡牌/饰品复查真实浏览器实机 ${R.filter(x => x[1]).length} / ${R.length}`);
    await br.close();
    process.exit(R.every(x => x[1]) ? 0 : 1);
  } catch (e) {
    console.error("FATAL", e);
    await br.close();
    process.exit(1);
  }
})();
