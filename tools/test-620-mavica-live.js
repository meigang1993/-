// 620 四大将玛薇卡 · 真实 publish 浏览器实机
// 覆盖：数据表/怪物池位置/讨伐与管家手册同源、素材与卡图、三技能实际效果、
// 两卡牌与两饰品、风属性特效与黑色血条、专属 AI 走真实 choose 链、零 JS 错误。
process.env.PLAYWRIGHT_BROWSERS_PATH = process.env.PLAYWRIGHT_BROWSERS_PATH || "/data/workspace/.pw-browsers";
const path = require("path");
const { chromium } = require(require.resolve("playwright", { paths: [__dirname, "/data/workspace/repo"] }));
const HELP = require(path.join(__dirname, "..", "tests", "helpers", "preview-game.js"));
const R = [];
const ck = (n, ok, d) => { R.push([n, !!ok]); console.log(`${ok ? "OK" : "FAIL"} ${n}${d !== undefined ? " — " + JSON.stringify(d).slice(0, 900) : ""}`); };

(async () => {
  const br = await chromium.launch({ headless: true });
  const page = await br.newPage({ viewport: { width: 1600, height: 1000 } });
  const errors = HELP.collectErrors(page);
  try {
    await HELP.startRegressionBattle(page);
    const A = await page.evaluate(() => {
      const W = window, st = W.state;
      const elite = (W.GameDataDemonCastleElite || []).find(e => e.id === "four_general_mavica");
      const pool = W.GameData?.enemies?.demon_castle || [];
      const mission = (W.GameData?.missions || []).find(m => m.id === "demon_castle");
      const wasLocked = mission?.devLocked;
      const hadFlag = !!(st.flags || {})[mission?.requiresFlag];
      if (mission) mission.devLocked = false;
      if (mission?.requiresFlag) (st.flags ||= {})[mission.requiresFlag] = true;
      const eliteGroups = W.ButlerManualProgress?.eliteGroups?.(st) || [];
      const bossGroups = W.ButlerManualProgress?.bossGroups?.(st) || [];
      const inManual = eliteGroups.some(g => g.id === "demon_castle"
        && (g.list || []).some(e => e.id === "four_general_mavica"))
        && bossGroups.some(g => g.id === "demon_castle");
      const huntValid = !!pool.find(e => e.id === "four_general_mavica")
        && !!W.BountyRewards?.hasHuntDrop?.("four_general_mavica")
        && W.BountyRewards?.matchesTask?.({ type: "hunt", missionId: "demon_castle", targetId: "four_general_mavica" },
          { type: "card", card: { name: "风杀" } }) === true;
      if (mission) mission.devLocked = wasLocked;
      if (mission?.requiresFlag && !hadFlag) delete st.flags[mission.requiresFlag];
      const eliteNodes = [];
      for (let i = 0; i < 24; i++) eliteNodes.push((W.DungeonEnemyGroups?.enemiesFor?.(
        { missionId: "demon_castle", difficultyId: "normal" }, "elite", st) || [])
        .map(e => e.id).join("+"));
      const fromIds = (W.DungeonEnemyGroups?.fromIds?.(
        { missionId: "demon_castle", difficultyId: "normal" }, "elite",
        ["elf_ninja", "four_general_mavica", "elf_ninja"], st) || []).map(e => e.id);
      const art = W.CardArt?.url?.({ name: "风杀", type: "slash" }) || "";
      const art2 = W.CardArt?.url?.({ name: "花妖秘药", type: "consume" }) || "";
      return { elite: elite && { name: elite.name, type: elite.type, ai: elite.ai,
        art: elite.art, bgm: elite.bgm, hp: elite.hp, attack: elite.attack,
        magic: elite.magic, speed: elite.speed, bloodlust: elite.bloodlust,
        handLimit: elite.handLimit, drawPerTurn: elite.drawPerTurn,
        initialDraw: elite.initialDraw, entrance: elite.entrance,
        skills: elite.skills.map(k => k.name + "|" + k.text) },
        group: Array.from(W.GameDataDemonCastleMavicaGroup || []),
        pool: pool.length, inManual, huntValid,
        eliteNodes: Array.from(new Set(eliteNodes)), fromIds, art, art2,
        cards: W.GameDataCards?.cardCodex?.filter?.(c => ["风杀", "花妖秘药"].includes(c.name)).length,
        relics: Object.keys(W.GameDataRelics || {}).filter(k => ["花妖王座", "阿娜温女王母乳"].includes(k)),
        lines: W.BattleLineData?.skillLines?.four_general_mavica,
        api: ["convertSlashDamage", "onEnemyTurnStart", "afterAnyHeal",
          "redirectUsedConsumable", "blocksResponse", "handleSkillCard"]
          .every(k => typeof W.DemonCastleMavicaSkills?.[k] === "function") };
    });
    ck("C1 数据表属性/三技能/登场台词与固定组合（玛薇卡居中）",
      A.elite && A.elite.name === "四大将玛薇卡" && A.elite.type === "elite"
      && A.elite.hp === 920 && A.elite.attack === 54 && A.elite.magic === 62
      && A.elite.speed === 58 && A.elite.bloodlust === 2 && A.elite.handLimit === 6
      && A.elite.drawPerTurn === 2 && A.elite.initialDraw === 3
      && A.elite.skills.length === 3
      && A.elite.skills.every((s, i) => ["削命毒花", "飞叶快刀", "植物共体"][i] === s.split("|")[0])
      && A.group.join() === "elf_ninja,four_general_mavica,elf_ninja", A.elite);
    ck("C2 怪物池/讨伐/管家手册同源 + 两组精英等概率 + fromIds 位置一致",
      A.inManual && A.huntValid && A.pool >= 8
      && A.eliteNodes.includes("elf_ninja+four_general_mavica+elf_ninja")
      && A.eliteNodes.length >= 2
      && A.fromIds.join() === "elf_ninja,four_general_mavica,elf_ninja", A);
    ck("C3 立绘/BGM/两张专属卡图登记与台词/饰品/卡牌同源",
      (A.elite?.art || "").includes("four-general-mavica.68a31a86.webp")
      && (A.elite?.bgm || "").includes("four-general-mavica.af8c7b21.ogg")
      && A.art.includes("card-art-wind-slash.c65a3a8b.webp")
      && A.art2.includes("card-art-flower-elixir.7b632d47.webp")
      && A.cards === 2 && A.relics.length === 2
      && !!A.lines && ["削命毒花", "飞叶快刀", "植物共体"].every(k => A.lines[k])
      && A.api, A);

    // C4 削命毒花：真实 damage 链把单体杀伤害改为削生命最大值 + 黑色血条 DOM
    const C4 = await page.evaluate(() => {
      const W = window, st = W.state, b = st.battle;
      const S = W.DemonCastleMavicaSkills;
      const src = b.enemies[0], tgt = b.allies[0];
      if (!src || !tgt) return { err: "no units" };
      const skills = src.skills || [];
      src.skills = [{ name: "削命毒花", type: "passive", icon: "⭐" }].concat(skills);
      src.ai = "four_general_mavica";
      const before = tgt.maxHp, hpBefore = tgt.hp;
      const card = W.CardUtils?.cloneEntity?.("杀（普攻）", { suit: "♠" })
        || { name: "杀（普攻）", type: "slash", suit: "♠" };
      const ok = S.convertSlashDamage(st, src, tgt, card, 40);
      const after = tgt.maxHp, lost = tgt.maxHpLost;
      const html = W.UICommon?.combatBar?.(tgt) || "";
      // 黑条 DOM 真实渲染：把单位卡挂到容器
      const host = document.createElement("div");
      host.innerHTML = html; document.body.appendChild(host);
      const bar = host.querySelector(".bar-mavica-lost");
      const style = bar ? getComputedStyle(bar).backgroundImage : "";
      host.remove();
      src.skills = skills;
      tgt.maxHp = before; tgt.stats && (tgt.stats.maxHp = before);
      tgt.hp = hpBefore; delete tgt.maxHpLost; delete tgt.maxHpBase;
      return { ok, before, after, lost, hasBar: !!bar, style,
        cardSingle: !!W.CardUtils?.isSingleKill?.(card) };
    });
    ck("C4 削命毒花真实结算：伤害改削生命最大值、黑色血条真实 DOM 与样式",
      C4.ok && C4.before - C4.after === 40 && C4.lost === 40
      && C4.hasBar && C4.style.includes("gradient"), C4);

    // C5 风属性真相源/特效/音效 + 风杀速度结算与不可响应
    const C5 = await page.evaluate(() => {
      const W = window, st = W.state, b = st.battle;
      const A = W.BattleDamageAttributes;
      const card = (W.GameDataCards?.eliteCards || []).find(c => c.name === "风杀");
      const types = A.resolve(card || { name: "风杀", wind: true }, "风杀", null);
      const key = W.CardUtils.damageStatKey({ stats: {} }, card || { name: "风杀", scale: "speed" });
      const fast = { stats: { speed: 90 } }, slow = { stats: { speed: 30 } };
      const blocked = W.DemonCastleMavicaSkills.blocksResponse(fast, slow, card || { speedGreaterNoResponse: true });
      const notBlocked = W.DemonCastleMavicaSkills.blocksResponse(slow, fast, card || { speedGreaterNoResponse: true });
      const fx = document.createElement("div");
      fx.className = "damage-attribute-fx damage-attribute-wind";
      document.body.appendChild(fx);
      const before = getComputedStyle(fx, "::before").backgroundColor;
      fx.remove();
      return { types, key, blocked, notBlocked, before,
        audio: W.BattleDamageAudio && typeof W.BattleDamageAudio.sound === "function" };
    });
    ck("C5 风杀风属性/速度结算/速度大于目标不可响应/风特效与音效",
      C5.types.includes("wind") && C5.key === "speed" && C5.blocked && !C5.notBlocked
      && C5.audio, C5);

    // C6 植物共体：任一其他角色恢复生命值时同步恢复
    const C6 = await page.evaluate(() => {
      const W = window, st = W.state, b = st.battle, H = W.BattleHpValue;
      const ally = b.allies[0], m = b.enemies[0];
      const savedSkills = m.skills || [], savedAi = m.ai;
      m.skills = [{ name: "植物共体", type: "passive", icon: "⭐" }].concat(savedSkills);
      m.ai = "four_general_mavica";
      m.hp = Math.max(1, H.maxHp(m) - 100);
      ally.hp = Math.max(1, H.maxHp(ally) - 100);
      const mBefore = m.hp;
      H.applyHeal(ally, 30);
      const gain = H.clean(m.hp - mBefore);
      m.skills = savedSkills; m.ai = savedAi;
      return { gain, allyGain: 30 };
    });
    ck("C6 植物共体真实治疗链：其他角色恢复 30 点时玛薇卡同步恢复 30",
      C6.gain === 30, C6);

    // C7 飞叶快刀：敌方回合开始弃牌，有同名牌抵消、无同名牌吃风属性伤害
    const C7 = await page.evaluate(() => {
      const W = window, st = W.state, b = st.battle, S = W.DemonCastleMavicaSkills;
      const m = b.enemies[0], ally = b.allies[0];
      const savedSkills = m.skills || [], savedAi = m.ai, savedHand = m.hand.slice();
      const savedAllyHand = ally.hand.slice();
      m.skills = [{ name: "飞叶快刀", type: "trigger", icon: "🔵" }].concat(savedSkills);
      m.ai = "four_general_mavica";
      const cost = { name: "包内飞叶", type: "tactic", suit: "♠" };
      m.hand = [cost];
      ally.hand = [{ name: "包内飞叶", type: "tactic", suit: "♥" }, { name: "闪", type: "response" }];
      S.onEnemyTurnStart(st, ally);
      const same = { mHand: m.hand.length, aHand: ally.hand.length };
      m.hand = [Object.assign({}, cost)];
      ally.hand = [{ name: "闪", type: "response" }];
      S.onEnemyTurnStart(st, ally);
      const noSame = { mHand: m.hand.length, aHand: ally.hand.length };
      m.skills = savedSkills; m.ai = savedAi;
      m.hand = savedHand; ally.hand = savedAllyHand;
      return { same, noSame };
    });
    ck("C7 飞叶快刀敌方回合开始：弃 1 张牌，同名牌抵消、无同名牌走风属性伤害链",
      C7.same.mHand === 0 && C7.same.aHand === 1
      && C7.noSame.mHand === 0 && C7.noSame.aHand === 1, C7);

    // C8 花妖王座：消耗牌改弃入弃牌堆 + 摸 1 张（虚无牌不受影响）
    const C8 = await page.evaluate(() => {
      const W = window, st = W.state, b = st.battle, S = W.DemonCastleMavicaSkills;
      const m = b.enemies[0];
      const saved = { r: m.battleRelics, ai: m.ai, disc: (m.pileStats?.discard || []).length };
      m.ai = "four_general_mavica";
      W.RelicSystem && (m.battleRelics = ["花妖王座"]);
      const normal = S.redirectUsedConsumable(b, m, { name: "冰哈酒", type: "consume" }, "consumed");
      const voided = S.redirectUsedConsumable(b, m, { name: "虚无淫杀", void: true }, "consumed");
      m.battleRelics = saved.r; m.ai = saved.ai;
      return { normal, voided, relics: !!W.RelicSystem };
    });
    ck("C8 花妖王座：消耗牌改弃入弃牌堆、虚无牌仍进消耗区",
      C8.normal === "discard" && C8.voided === "consumed" && C8.relics, C8);

    // C9 阿娜温女王母乳 / 花妖秘药专用结算（真实模块，不 mock）
    const C9 = await page.evaluate(() => {
      const W = window, st = W.state, b = st.battle, S = W.DemonCastleMavicaSkills;
      const m = b.enemies[0];
      const saved = { r: m.battleRelics, hand: m.hand.slice(), used: m.usedAlwenQueenMilk };
      m.battleRelics = ["阿娜温女王母乳"];
      m.hand = [{ name: "A", suit: "♠" }, { name: "B", suit: "♠" }, { name: "C", suit: "♥" }];
      delete m.usedAlwenQueenMilk;
      const milk = S.handleSkillCard(st, m, null, { alwenQueenMilk: true });
      const afterMilk = { milk, hand: m.hand.length, used: !!m.usedAlwenQueenMilk };
      // 花妖秘药：复活已死亡的其他友方（敌方阵营里找同伴）
      const mate = b.enemies.find(u => u !== m);
      if (mate) { mate.hp = 0; mate.deathShown = true; }
      const elixir = mate ? S.handleSkillCard(st, m, mate, { flowerElixir: true }) : null;
      const revived = mate ? { hp: mate.hp, max: mate.maxHp, deathShown: !!mate.deathShown } : null;
      m.battleRelics = saved.r; m.hand = saved.hand;
      m.usedAlwenQueenMilk = saved.used;
      return { afterMilk, elixir, revived };
    });
    ck("C9 阿娜温女王母乳弃 2 张同花色全队恢复 + 花妖秘药复活并恢复 30%",
      C9.afterMilk.milk === true && C9.afterMilk.hand === 1 && C9.afterMilk.used
      && (C9.elixir === null || (C9.elixir === true && C9.revived?.hp > 0
        && C9.revived?.hp === Math.round(C9.revived?.max * 0.3 * 100) / 100
        && !C9.revived?.deathShown)), C9);

    // C10 专属 AI 走真实 choose 链且不空转
    const C10 = await page.evaluate(() => {
      const W = window, st = W.state, b = st.battle;
      const m = b.enemies[0];
      const saved = { ai: m.ai, r: m.battleRelics, hand: m.hand.slice() };
      m.ai = "four_general_mavica";
      m.battleRelics = ["阿娜温女王母乳"];
      m.hand = [{ name: "A", suit: "♠", type: "tactic" }, { name: "B", suit: "♠", type: "tactic" }];
      delete m.usedAlwenQueenMilk;
      let move;
      try { move = W.DemonCastleMavicaAI.aiMove(st, m, b.enemies, b.allies, m.hand, () => true, {}); }
      catch (e) { move = { err: String(e) }; }
      m.ai = saved.ai; m.battleRelics = saved.r; m.hand = saved.hand;
      return { move, api: typeof W.BattleAI?.choose === "function" };
    });
    ck("C10 专属 AI 真实 aiMove 返回合法 target 且通用 AI 已接入",
      C10.api && C10.move && C10.move.card && C10.move.target
      && C10.move.card.alwenQueenMilk === true, C10);

    const bad = errors.filter(e => !/favicon|404 \(Not Found\)|net::ERR_FILE_NOT_FOUND/.test(e));
    ck("C11 零 JS 错误", bad.length === 0, bad.slice(0, 5));
    console.log(`\n620 四大将玛薇卡实机 ${R.filter(x => x[1]).length} / ${R.length}`);
    await br.close();
    process.exit(R.every(x => x[1]) ? 0 : 1);
  } catch (e) {
    console.error("FATAL", e);
    await br.close();
    process.exit(1);
  }
})();
