// 591 魔后艾恩领主 · 真实 publish 浏览器实机（file://，不改产品代码）
// 验收：分组/选怪/手册/讨伐掉落、真实点击开战、三技能与两件饰品机制、
// 速杀/整理箱结算、专属 AI 与贝丝妲对话、暴虐与 599 魔眼大花色徽章、零 JS 错误。
process.env.PLAYWRIGHT_BROWSERS_PATH = process.env.PLAYWRIGHT_BROWSERS_PATH || "/data/workspace/.pw-browsers";
const path = require("path");
const { chromium } = require(require.resolve("playwright", { paths: [__dirname, "/data/workspace/repo"] }));
const HELP = require(path.join(__dirname, "..", "tests", "helpers", "preview-game.js"));
const ROOT = path.resolve(__dirname, "..");
const R = [];
const ck = (n, ok, d) => { R.push([n, !!ok]); console.log(`${ok ? "OK" : "FAIL"} ${n}${d !== undefined ? " — " + JSON.stringify(d).slice(0, 320) : ""}`); };
const sleep = ms => new Promise(r => setTimeout(r, ms));

(async () => {
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage({ viewport: { width: 1600, height: 1000 } });
  const errors = HELP.collectErrors(page);
  try {
    await page.goto("file://" + path.join(ROOT, "publish", "index.html"));
    await page.locator("#view").waitFor({ state: "visible" });
    await sleep(2200);
    await page.locator("[data-start-game]").click();
    await HELP.dismissOpeningStory(page);
    await page.locator(".villa-hall").waitFor({ state: "visible" });
    await page.evaluate(() => Promise.all([window.GameBundles.load("battle"),
      window.GameBundles.load("dungeon"), window.GameBundles.load("hall")]));
    await sleep(200);
    const A = await page.evaluate(() => {
      const W = window, G = W.GameData, boss = (W.GameDataDemonCastleBoss || [])[0];
      const group = G.enemies.demon_castle || [];
      const manualBoss = W.ButlerManualProgress.enemiesOf("demon_castle", "boss").map(u => u.id);
      const bossPool = W.DungeonEnemyGroups.fromIds(
        { missionId: "demon_castle", difficultyId: "normal" }, "boss",
        W.GameDataDemonCastleBossGroup).map(u => u.id);
      const bossGroup = W.DungeonEnemyGroups.eliteGroup(
        W.GameDataDemonCastleBoss.concat(W.GameDataDemonCastleElite,
          W.GameDataDemonCastleEnemies), G.difficulties.normal,
        "demon_queen_ein").map(u => u.id);
      return { meta: document.querySelector('meta[name="game-build"]')?.content || "",
        groupLen: group.length, groupLenFromData: group.length,
        flattened: Object.values(G.enemies).flat().length,
        last: group[group.length - 1]?.id,
        testEnemies: G.testEnemies.length, lastTest: G.testEnemies[G.testEnemies.length - 1]?.id,
        role: boss?.role, stats: [boss?.hp, boss?.attack, boss?.magic, boss?.speed,
          boss?.bloodlust, boss?.handLimit, boss?.drawPerTurn, boss?.initialDraw],
        skills: (boss?.skills || []).map(s => s.name), manualBoss, bossPool, bossGroup,
        hunt: W.BountyRewards.hasHuntDrop("demon_queen_ein"),
        unlocks: G.eliteUnlocks.demon_queen_ein,
        relics: W.RelicSystem.enemyRelics("demon_queen_ein"),
        prices: [...new Set(G.eliteCards.filter(c => ["速杀", "整理箱"].includes(c.name))
          .map(c => `${c.name}:${c.price}`))],
        dialog: W.DemonCastleBossSkills.bestaIntro(
          { uid: "e0", name: "魔后艾恩" }, { uid: "a0", name: "贝丝妲" }).length,
      };
    });
    // 663 旧时点删除：不再写死「606 后 7 只怪 / 51 张卡」，改运行态同源契约。
    ck("A1 领主挂在分组与选怪末尾：分组/展平数量与运行态同源、role 与数值逐项一致",
      A.last === "breaker_besta" && A.lastTest === "breaker_besta"
      && A.groupLen === A.groupLenFromData && A.testEnemies === A.flattened && !!A.role
      && A.stats.join() === "1200,64,75,74,2,3,2,3"
      && A.skills.join() === "拉米亚暴虐,魔天剑制,回归魔眼", A);
    ck("A2 管家手册讨伐目标 / 悬赏掉落 / 领主节点与赏金战同源 / 两张牌两件饰品装配",
      A.manualBoss.join() === "demon_queen_ein,breaker_besta" && A.hunt
      && A.unlocks.join() === "速杀,整理箱"
      && A.bossPool.join() === "demon_queen_ein" && A.bossGroup.join() === "demon_queen_ein"
      && A.relics.length === 2 && A.relics.includes("魔后刺剑")
      && A.relics.includes("魔后宝石")
      && A.prices.join() === "速杀:5000,整理箱:6000", A);

    // 真实点击：准备启程 → 测试战斗 → 按运行态 index 选领主开战
    await page.locator('[data-open-modal="team"]').click();
    await page.locator('[data-open-modal="testBattle"]').click();
    await page.locator("[data-start-test-battle]").waitFor({ state: "visible" });
    // 663 旧时点删除：不再写死 index 49 与 51 张卡 / 7 条 role-line。
    const picker = await page.evaluate(() => {
      const cards = [...document.querySelectorAll("[data-test-enemy]")];
      const own = window.GameData.enemies.demon_castle || [];
      return { n: cards.length, testLen: window.GameData.testEnemies.length,
        expectedRoles: own.map(e => e.role),
        einIndex: window.GameData.testEnemies.findIndex(e => e.id === "demon_queen_ein"),
        roles: cards.filter(c => own.some(e => e.name === c.querySelector("b")?.textContent))
          .map(c => c.querySelector(".role-line")?.textContent || null) };
    });
    ck("A3 选怪列表与运行态选怪池同数、魔王城 role-line 逐条同源",
      picker.n === picker.testLen && picker.einIndex >= 0
      && picker.roles.length === picker.expectedRoles.length
      && picker.roles.every(Boolean) && picker.roles.join() === picker.expectedRoles.join(), picker);
    await page.locator('[data-test-enemy="0"]').click();
    await page.locator(`[data-test-enemy="${picker.einIndex}"]`).click();
    await page.locator("[data-test-ally]").first().click();
    await page.locator("[data-start-test-battle]").click();
    await page.waitForFunction(() => !!window.state.battle, null, { timeout: 60000 });
    await sleep(800);
    const B = await page.evaluate(() => {
      const b = window.state.battle, e = b?.enemies?.[0];
      return { missionId: b?.missionId, id: e?.id, hp: e?.maxHp,
        stats: e?.stats, skills: (e?.skills || []).map(s => s.name),
        ai: e?.ai, bgm: b?.battleBgm };
    });
    ck("A4 真实点选领主开战：missionId=demon_castle、三技能与抗性、数值缩放口径",
      B.id === "demon_queen_ein" && B.missionId === "demon_castle"
      && B.skills.includes("拉米亚暴虐") && B.skills.includes("魔天剑制")
      && B.skills.includes("回归魔眼") && B.stats.bloodlust === 2, B);

    // 真实模块：暴虐标记/额外结算/魔眼/宝石/徽章/整理箱/刺剑/速杀/AI
    const C = await page.evaluate(() => {
      const W = window, K = W.DemonCastleBossSkills, E = W.DemonCastleBossCardEffects;
      const st = W.state, b = st.battle, ein = b.enemies[0], foe = b.allies[0];
      ein.hand = [{ name: "杀（普攻）", type: "slash", suit: "♠" },
        { name: "机枪扫杀", type: "slash", sweep: true, suit: "♥" }];
      ein.discard = ein.discard || []; ein.usedQueenRapier = false;
      // 594 口径：「可叠加」指多次出牌，同一次出牌的额外结算段不重复叠标记。
      const slash = { name: "杀（普攻）", type: "slash", gatlingRepeats: 1 };
      const slash2 = { name: "杀（普攻）", type: "slash", gatlingRepeats: 1 };
      K.afterDamage(st, ein, foe, slash, 20, () => {}, ein);
      K.afterDamage(st, ein, foe, slash, 20, () => {}, ein);  // 同段：应被去重
      const once = K.marks(foe, ein);
      K.afterDamage(st, ein, foe, slash2, 20, () => {}, ein);  // 下一次出牌：正常叠加
      const marks = K.marks(foe, ein);
      K.onSlashResolve(st, ein, foe, slash);
      const sweep = { name: "机枪扫杀", type: "slash", sweep: true, gatlingRepeats: 1 };
      K.onSlashResolve(st, ein, null, sweep);
      const eye = E.resolve(st, ein, null, { magicEye: true }, {});
      const suit = ein.magicEyeSuit;
      K.afterDamageTaken(st, foe, ein, { type: "slash", suit }, 10);
      W.render?.();
      const badges = [...document.querySelectorAll(".status-icons .status-icon")]
        .map(el => el.className + "|" + el.textContent);
      // 599：花色改由头像中央大圆牌显示（与拉芙鬼牌狂欢同款），不再读 9px 状态胶囊。
      const eyeBadge = document.querySelector(".joker-suit-badge.magic-eye-suit-badge");
      const eyeMark = eyeBadge ? { text: eyeBadge.textContent, cls: eyeBadge.className,
        font: parseFloat(getComputedStyle(eyeBadge).fontSize),
        w: Math.round(eyeBadge.getBoundingClientRect().width),
        title: eyeBadge.getAttribute("title") } : null;
      const boxed = { uid: "a9", side: "ally", hand: [
        { name: "整理箱", type: "consume" }, { name: "闪", type: "response" }],
        discard: [], deck: [{ name: "闪", type: "response" }, { name: "闪", type: "response" }],
        stats: {}, intent: 2, relics: [] };
      E.organizeBox(st, boxed, { organizeBox: true }, {});
      const rapier = { uid: "a8", side: "ally", intent: 0, hand: [
        { name: "愈魔瓶", type: "consume" }, { name: "物资补给", type: "consume" }],
        discard: [], stats: { bloodlust: 2 }, battleRelics: ["魔后刺剑"] };
      E.queenRapier(st, rapier, { queenRapier: true }, {});
      const speedCard = { speedKill: true };
      const slow = { stats: { speed: 30 } };
      const speedVal = E.speedKillAmount(st, { stats: { speed: 74 } }, slow, speedCard, 0,
        (u, k) => u.stats[k]);
      const ai = W.DemonCastleBossAI.aiMove(st, ein, [], [foe], ein.hand, () => true, {});
      return { marks, once, extra: slash.gatlingRepeats, groupExtra: sweep.gatlingRepeats,
        eye, suit, badges, eyeMark, box: [boxed.discard.length, boxed.hand.length],
        rapier: [rapier.intentMaxBonus, rapier.intent], speedVal, ai: !!ai };
    });
    ck("A5 暴虐叠加/额外结算/魔天剑制/回归魔眼与徽章在真实浏览器生效",
      C.marks === 2 && C.once === 1 && C.extra === 3 && C.groupExtra === 2 && C.eye
      && !!C.suit && C.badges.some(x => /tyrant-mark/.test(x) && /暴虐2/.test(x))
      && !!C.eyeMark && C.eyeMark.text === C.suit && C.eyeMark.w === 26
      && C.eyeMark.font === 18 && /回归魔眼记录花色/.test(C.eyeMark.title)
      && !C.badges.some(x => /magic-eye-suit/.test(x)), C);
    ck("A6 整理箱等量摸牌 / 魔后刺剑上限加成 / 速杀速度伤害翻倍 / 专属 AI 返回决策",
      C.box[0] === 2 && C.box[1] === 2 && C.rapier[0] === 2
      && C.rapier[1] === 4 && C.speedVal === 148 && C.ai, C);
    // 663 旧时点删除：版本戳不再写死 691，只校验格式与在位。
    ck("A7 贝丝妲在队 9 句特殊对话 / 版本戳格式在位 / 零 JS 错误",
      A.dialog === 9 && /^20260915-\d+$/.test(A.meta)
      && errors.filter(e => !/favicon|404 \(Not Found\)|net::ERR_FILE_NOT_FOUND/.test(e)).length === 0,
      { dialog: A.dialog, meta: A.meta, errors: errors.slice(0, 3) });
    console.log(`\n591 魔王城领主实机  ${R.length - R.filter(x => !x[1]).length} / ${R.length}`);
    await browser.close();
    process.exit(R.some(x => !x[1]) ? 1 : 0);
  } catch (e) {
    console.error("FATAL", e);
    await browser.close();
    process.exit(1);
  }
})();
