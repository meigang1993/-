// 596 英雄级魔后艾恩：三技能 + 两件掉落饰品效果 · 真实 publish 浏览器实机
// 用户「测试英雄级艾恩技能和饰品效果」。英雄级按全库口径 = enemy 且 battleRelics 非空。
process.env.PLAYWRIGHT_BROWSERS_PATH = process.env.PLAYWRIGHT_BROWSERS_PATH || "/data/workspace/.pw-browsers";
const path = require("path");
const { chromium } = require(require.resolve("playwright", { paths: [__dirname, "/data/workspace/repo"] }));
const HELP = require(path.join(__dirname, "..", "tests", "helpers", "preview-game.js"));
const R = [];
const ck = (n, ok, d) => { R.push([n, !!ok]); console.log(`${ok ? "OK" : "FAIL"} ${n}${d !== undefined ? " — " + JSON.stringify(d).slice(0, 500) : ""}`); };

(async () => {
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage({ viewport: { width: 1600, height: 1000 } });
  const errors = HELP.collectErrors(page);
  try {
    await HELP.startRegressionBattle(page);
    // 英雄级装配：走真实 DungeonEnemyGroups.fromIds(hell, boss, 艾恩) 取 battleRelics
    const A = await page.evaluate(async () => {
      const W = window, st = W.state;
      // 606 双领主后 boss 节点等概率抽样会让艾恩专项实机抖动，改用同源 fromIds 锁定艾恩。
      const boss = W.DungeonEnemyGroups.fromIds(
        { missionId: "demon_castle", difficultyId: "hell" }, "boss", ["demon_queen_ein"], st);
      const relicNames = W.RelicSystem?.enemyRelics?.("demon_queen_ein") || [];
      (st.testEquipment ||= {}).preshi = [];
      await W.BattleSetup().create(st, "demon_castle", () => {},
        { test: true, enemies: boss, allyIds: ["preshi", "lokar", "manny"] });
      const b = st.battle, en = b.enemies[0];
      W.__b = b; W.__en = en;
      return { bossIds: boss.map(e => e.id),
        battleRelics: boss[0]?.battleRelics || [], enemyRelics: relicNames,
        unit: { name: en.name, side: en.side, hp: en.hp, maxHp: en.maxHp,
          attack: en.stats?.attack, magic: en.stats?.magic, speed: en.stats?.speed,
          bloodlust: en.stats?.bloodlust, handLimit: en.stats?.handLimit,
          skills: (en.skills || []).map(s => s.name), relics: en.battleRelics },
        heroic: W.BattleAIHelpers.heroic(en),
        relicSkills: W.RelicSystem.skillsForNames(en.battleRelics || []).map(s => s.name),
        meta: document.querySelector('meta[name="game-build"]')?.content || "" };
    });
    ck("A1 英雄级装配：领主固定为魔后艾恩、两件掉落饰品挂在 battleRelics、heroic 判据为真",
      A.bossIds.join() === "demon_queen_ein" && A.heroic === true
      && A.unit.relics.join() === "魔后刺剑,魔后宝石"
      && A.enemyRelics.join() === "魔后刺剑,魔后宝石"
      && A.unit.skills.slice(0, 3).join() === "拉米亚暴虐,魔天剑制,回归魔眼"
      && A.unit.skills.includes("霸王色抗性")
      && A.relicSkills.includes("魔后刺剑"), A);

    // 三技能真实结算链
    const B = await page.evaluate(() => {
      const W = window, st = W.state, b = st.battle, en = b.enemies[0], allies = b.allies;
      const reset = () => {
        b.phase = 4; b.activeUid = en.uid; b.locked = false; b.animQueue = [];
        b.reactionQueue = null; b.manualDodgeResume = null; b.demonInvasionResume = null;
        b.kaiichiShare = null; b.kaiichiShareQueue = null; b.einGemHits = {};
        delete b.einPlayFlags;
        allies.forEach(u => { u.hp = 9000; u.maxHp = 9000; u.hand = [];
          u.block = 0; u.ref = undefined; u.skills = [];
          delete u.tyrantBy; delete u.tyrantMarks; });
        en.hp = 3000; en.intent = 9; en.hand = []; en.usedMagicEye = false;
        en.magicEyeSuit = undefined; en.usedQueenRapier = false;
        st.log = [];
      };
      const logs = () => (st.log || []).map(x => String(x.text || x));
      const out = {};
      // ⭐ 拉米亚暴虐：3 枚标记 → 额外结算 3 次（共 4 段），只叠 1 枚
      reset();
      allies[0].tyrantBy = en.uid; allies[0].tyrantMarks = 3;
      const single = { name: "杀（普攻）", type: "slash", suit: "♠",
        virtual: false, ignoreResponse: true, noIntentCost: true };
      en.hand.push(single); W.render?.();
      W.BattleSystem.useCard(st, en, allies[0], single);
      out.tyranny = { dmg: 9000 - allies[0].hp,
        marks: W.DemonCastleBossSkills.marks(allies[0], en),
        repeatLogs: logs().filter(x => /额外结算/.test(x)).length,
        markLogs: logs().filter(x => /获得1枚「暴虐」标记/.test(x)).length };
      // ⭐ 魔天剑制：2 张 ♠ → 3 目标 × 3 段 = 9 段
      reset();
      en.hand = [{ name: "♠1", type: "consume", suit: "♠" },
        { name: "♠2", type: "consume", suit: "♠" }];
      const group = { name: "机枪扫杀", type: "slash", suit: "♥", sweep: true,
        virtual: false, ignoreResponse: true, noIntentCost: true };
      en.hand.push(group); W.render?.();
      W.BattleSystem.useCard(st, en, allies[0], group);
      out.swordSystem = { hps: allies.map(u => u.hp),
        dmg: allies.reduce((s, u) => s + 9000 - u.hp, 0),
        repeatLogs: logs().filter(x => /额外结算/.test(x)).length };
      // ⚔️ 回归魔眼：判定记录花色 → 受同花色实体牌伤害后夺敌方各 1 张手牌
      reset();
      en.magicEyeSuit = "♥";
      allies.forEach(u => { u.hand = [{ name: "手牌", type: "consume", suit: "♣" }]; });
      const eyeCard = { name: "杀（普攻）", type: "slash", suit: "♥",
        virtual: false, ignoreResponse: true, noIntentCost: true };
      // 由 ally 打 en：afterDamageTaken 的 owner 是受击方（en）
      W.BattleSystem.damage(st, en, 10, eyeCard.name, allies[0], eyeCard);
      out.eye = { enHand: en.hand.length, foeHands: allies.map(u => u.hand.length),
        logs: logs().filter(x => /回归魔眼/.test(x)).length };
      // ⭐ 魔后宝石：敌方回合结束未用实体牌对持有者造成伤害 → 摸 1 张
      reset();
      const before = en.hand.length;
      W.DemonCastleBossSkills.endTurn(st, allies[0]);
      const gemDraw = en.hand.length - before;
      W.DemonCastleBossSkills.recordHit(st, allies[0], en,
        { name: "杀（普攻）", type: "slash", suit: "♠" });
      const before2 = en.hand.length;
      W.DemonCastleBossSkills.endTurn(st, allies[0]);
      out.gem = { noHitDraw: gemDraw, withHitDraw: en.hand.length - before2,
        hitClean: !b.einGemHits?.[allies[0].uid],
        logs: logs().filter(x => /魔后宝石/.test(x)).length,
        gemLogs: logs().filter(x => /魔后宝石/.test(x)) };
      // ⚔️ 魔后刺剑：淫气耗尽 + 消耗牌 → 整批入堆、淫气上限加成与重置
      reset();
      en.intent = 0;
      en.hand = [{ name: "消耗1", type: "consume", suit: "♠" },
        { name: "消耗2", type: "consume", suit: "♥" }];
      const rapier = { name: "魔后刺剑", type: "tactic", queenRapier: true,
        targetless: true, noIntentCost: true };
      W.BattleSystem.useCard(st, en, null, rapier);
      out.rapier = { intent: en.intent, bonus: en.intentMaxBonus,
        hand: en.hand.length, used: !!en.usedQueenRapier,
        batches: (b.animQueue || []).filter(e => e.type === "discardBatch").length,
        logs: logs().filter(x => /魔后刺剑/.test(x)).length };
      return out;
    });
    ck("B1 ⭐ 拉米亚暴虐：英雄级下 3 枚标记触发 4 段、一次出牌只叠 1 枚",
      B.tyranny.dmg === 4 * A.unit.attack && B.tyranny.marks === 4
      && B.tyranny.repeatLogs === 1 && B.tyranny.markLogs === 1, B.tyranny);
    ck("B2 ⭐ 魔天剑制：英雄级下 2 张♠ → 3 目标各 3 段共 9 段",
      B.swordSystem.dmg === 9 * A.unit.attack
      && B.swordSystem.hps.every(h => 9000 - h === 3 * A.unit.attack)
      && B.swordSystem.repeatLogs === 1, B.swordSystem);
    ck("B3 ⚔️ 回归魔眼：同花色实体牌受击后获得所有敌方各 1 张手牌",
      B.eye.enHand === 3 && B.eye.foeHands.every(n => n === 0)
      && B.eye.logs === 1, B.eye);
    ck("B4 ⭐ 魔后宝石：未命中摸 1 张、命中后不摸、命中记录回合收口即清（2 条战报含 478 发动线、无重复摸牌）",
      B.gem.noHitDraw === 1 && B.gem.withHitDraw === 0 && B.gem.hitClean
      && B.gem.logs === 2, B.gem);
    ck("B5 ⚔️ 魔后刺剑：弃尽消耗牌整批入堆、淫气重置为含加成上限、限一次标记落地",
      B.rapier.hand === 0 && B.rapier.bonus === 2 && B.rapier.intent === 4
      && B.rapier.batches === 1 && B.rapier.used && B.rapier.logs >= 1, B.rapier);

    // 专属 AI 决策链（英雄级刺剑「没有淫气后发动」）
    const C = await page.evaluate(() => {
      const W = window, st = W.state, en = W.__en;
      const ctx = { alive: W.BattleAIHelpers.alive,
        visible: W.BattleAIHelpers.visible,
        handLimit: W.BattleAIHelpers.handLimit };
      const canPlay = () => true;
      const rawHand = () => (en.hand || []).filter(c => !c._pendingDraw);
      const call = () => W.DemonCastleBossAI.aiMove(st, en, [en], st.battle.allies,
        rawHand(), canPlay, ctx);
      // 1) 淫气耗尽 + 消耗牌 → 刺剑技能卡
      en.intent = 0; en.usedQueenRapier = false;
      en.hand = [{ name: "消耗1", type: "consume", suit: "♠" }];
      const r1 = call();
      // 2) 还有淫气 → 不发动刺剑
      en.intent = 2;
      const r2 = call();
      // 3) 蓄力牌优先（拉米亚暴虐）
      en.intent = 9; en.hand = [{ name: "蓄力", type: "tactic", charge: true },
        { name: "杀（普攻）", type: "slash" }];
      const r3 = call();
      // 4) 回归魔眼未开眼 → 开眼技能卡
      en.hand = []; en.usedMagicEye = false; en.magicEyeSuit = undefined;
      const r4 = call();
      // 5) 群体杀 + ♠ → 魔天剑制
      en.hand = [{ name: "♠1", type: "consume", suit: "♠" },
        { name: "机枪扫杀", type: "slash", sweep: true }];
      const r5 = call();
      return { r1: r1?.card?.name, r2: r2?.card?.name || null,
        r3: r3?.card?.name, r4: r4?.card?.name, r5: r5?.card?.name,
        hasAI: !!W.DemonCastleBossAI };
    });
    ck("C1 英雄级专属 AI：淫气耗尽才发动魔后刺剑（有淫气回落常规 aiLogic）、蓄力/开眼/群体杀三条次序正确",
      C.hasAI && C.r1 === "魔后刺剑" && C.r2 === "回归魔眼"
      && C.r3 === "蓄力" && C.r4 === "回归魔眼" && C.r5 === "机枪扫杀", C);
    ck("C2 全程零 JS 错误", errors.length === 0, errors);
    console.log(`\n596 英雄级艾恩技能与饰品实机  ${R.filter(x => x[1]).length} / ${R.length}`);
    if (R.some(x => !x[1])) process.exitCode = 1;
  } catch (e) {
    console.log("FATAL", String(e.stack || e).slice(0, 1600));
    process.exitCode = 1;
  } finally { await browser.close(); }
})();
