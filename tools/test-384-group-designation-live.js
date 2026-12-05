// 384 浏览器实机：一次性指定全体（大乱杀 / 魔王千影杀 对齐机枪扫杀口径）
// + 尸女乳房 AI 满血/限一次守卫。真实 publish bundle + Chromium。
process.env.PLAYWRIGHT_BROWSERS_PATH = process.env.PLAYWRIGHT_BROWSERS_PATH
  || "/data/workspace/repo/.playwright-browsers";
const path = require("path");
const { chromium } = require("playwright");
const { startRegressionBattle, collectErrors } = require(
  path.join(__dirname, "..", "tests", "helpers", "preview-game.js"));
const results = [];
const check = (name, ok, detail = "") => results.push({ name, ok: !!ok, detail });

(async () => {
  const browser = await chromium.launch({ headless: true, args: ["--no-sandbox"] });
  const page = await browser.newPage({ viewport: { width: 1400, height: 900 } });
  const errors = collectErrors(page);
  await startRegressionBattle(page);

  const out = await page.evaluate(() => {
    const W = window, st = W.state, b = st.battle, ally = b.allies[0];
    const R = {};
    while (b.enemies.length < 4) {
      const t = b.enemies[0];
      b.enemies.push({ ...t, uid: "g384_" + b.enemies.length,
        name: "敌" + b.enemies.length, hp: 500, maxHp: 500, block: 0,
        hand: [], discard: [], statuses: [] });
    }
    b.enemies.forEach((u, i) => { u.hp = 500; u.maxHp = 500; u.name = "敌" + (i + 1); });
    ally.intent = 9; ally.hp = ally.maxHp = 1000;
    ally.stats = { ...(ally.stats || {}), attack: 10, magic: 10 };
    const mk = name => ({ ...(W.GameDataCards?.eliteCards || []).find(c => c.name === name)
      || W.CardUtils?.entity?.(name) });
    const reset = card => {
      b.animQueue = []; b.played = []; b.shownPlayed = []; b.locked = false;
      b.phase = 4; b.activeUid = ally.uid; b.turn = 7;
      b.selectedCardIndex = null; b.selectedSkillCard = null;
      b.pendingTargetUid = null; b.pendingTargetUids = null;
      b.enemies.forEach(u => { u.hp = 500; u.block = 0; u.hand = []; });
      ally.hand = card ? [card] : [];
      W.BattleEffects?.recover?.(st); W.render();
    };
    const groupEvents = () => (b.animQueue || []).filter(e =>
      e.type === "virtualPlay" || e.type === "targetLine")
      .map(e => ({ type: e.type, card: e.card?.name || e.cardName || "",
        payload: e.card || null,
        uids: e.targetUids || (e.targetUid ? [e.targetUid] : []) }));

    // 伤害日志探针：useCard 内部用的是闭包 damage，包 W.BattleSystem.damage 抓不到，
    // 统一从战报里数「造成N伤害」（真实结算链产生）。
    const withLogs = run => {
      const logs = [];
      const orig = W.BattleLog.add;
      W.BattleLog.add = function (state, text) {
        logs.push(String(text)); return orig.apply(this, arguments);
      };
      try { run(); } finally { W.BattleLog.add = orig; }
      return logs;
    };

    // ── A 机枪扫杀标杆：一条群体事件带 4 uid ──
    reset(mk("机枪扫杀"));
    const gatIntent = ally.intent;
    const gatLogs = withLogs(() => W.BattleSystem.useCard(st, ally, ally, ally.hand[0]));
    const gatEv = groupEvents().filter(e => e.uids.length === 4);
    R.gat = { events: gatEv,
      hits: gatLogs.filter(t => /造成\d+伤害/.test(t)).length,
      hitValues: gatLogs.filter(t => /造成\d+伤害/.test(t))
        .map(t => Number((t.match(/造成(\d+)伤害/) || [])[1])),
      intentSpent: gatIntent - ally.intent };

    // ── B 大乱杀：一次性全体指定 ──
    const ram = mk("大乱杀");
    reset(ram);
    const ramIntent = ally.intent;
    const ramLogs = withLogs(() => W.BattleSystem.useCard(st, ally, ally, ally.hand[0]));
    const ramEv = groupEvents().filter(e => e.uids.length === 4);
    // 群体事件里的 card 就是结算载荷，直接读它的全体 uid 集合与响应字段。
    const ramCard = ramEv[0]?.payload || {};
    R.ram = { events: ramEv.map(e => ({ type: e.type, uids: e.uids })),
      card: { allN: Array.isArray(ramCard.allTargets) ? ramCard.allTargets.length : -1,
        targetN: Array.isArray(ramCard.targetUids) ? ramCard.targetUids.length : -1,
        forceAuto: !!ramCard.forceAutoResponse,
        sweep: !!ramCard.sweep, aoe: !!ramCard.aoeLineShown },
      hits: ramLogs.filter(t => /造成\d+伤害/.test(t)).length,
      hitValues: ramLogs.filter(t => /造成\d+伤害/.test(t))
        .map(t => Number((t.match(/造成(\d+)伤害/) || [])[1])),
      intentSpent: ramIntent - ally.intent,
      logs: ramLogs.slice(0, 3),
      respondSlash: W.CardUtils?.canRespondTo?.({ slashAndDodge: true },
        { name: "杀", type: "slash" }),
      respondDodge: W.CardUtils?.canRespondTo?.({ slashAndDodge: true },
        { name: "闪", type: "response" }) };

    // ── C 魔王千影杀：按轮次全体 ──
    reset(null);
    const tpl = (W.GameDataTenriInstituteEnemies || []).find(e => e.id === "tenri_eva");
    const eva = { ...ally, uid: "g384_eva", name: "夏娃重刃", id: "tenri_eva",
      ai: "tenri_eva", side: "ally", hp: 1000, maxHp: 1000,
      evaSlashThisTurn: 3, stats: { attack: 20, magic: 20, bloodlust: 2 },
      skills: tpl?.skills || [] };
    b.allies.push(eva); W.render();
    const seq = [], shadowPayloads = [];
    W.TenriEvaSkills?.endTurn?.(st, eva, {
      damage: (_state, target, amount, name, actor, payload) => {
        seq.push(target?.uid); shadowPayloads.push({
          allN: Array.isArray(payload?.allTargets) ? payload.allTargets.length : -1,
          ignore: !!payload?.ignoreResponse,
          skipModify: !!payload?.skipDamageModify });
        return { hpLoss: 0 };
      } });
    R.shadow = { seq, n: seq.length, perFoe: seq.length / 4,
      payloads: shadowPayloads.slice(0, 2),
      lines: groupEvents().filter(e => e.type === "targetLine" && e.uids.length === 4) };
    b.allies.pop();

    // ── D 尸女乳房 AI：满血 / 限一次 / 残血 ──
    const ghoulTpl = (W.GameDataTenriInstituteEnemies || []).find(
      e => e.id === "tenri_merged_ghouls");
    const ghoul = { ...b.enemies[0], id: "tenri_merged_ghouls",
      ai: "tenri_merged_ghouls", ref: "tenri_merged_ghouls",
      name: "被合体的食尸鬼少女们", hp: 1000, maxHp: 1000,
      stats: { attack: 37, magic: 34, hp: 1000, bloodlust: 1 },
      skills: ghoulTpl?.skills || [], hand: [], discard: [],
      battleRelics: ["尸女乳房", "尸女鬼淫手"] };
    b.enemies = [ghoul];
    const canPlay = (_a, c) => !c._pendingDraw;
    const pick = () => W.BattleAI?.choose?.(b, ghoul, canPlay);
    const breast = m => !!m?.card?.ghoulBreast;
    const setHand = () => { ghoul.hand = [
      { name: "闪", type: "response", suit: "♥" },
      { name: "闪", type: "response", suit: "♦" }]; };
    // 满血：专属 AI 与通用饰品评分都不给乳房
    reset(null); b.turn = 7; ghoul.hp = ghoul.maxHp; setHand();
    const fullHpPicks = Array.from({ length: 5 }, () => pick());
    const genericFullHp = W.BattleAISkillPlanner?.skillMove?.(
      ghoul, b.enemies, b.allies, canPlay, true);
    R.breastFull = { equipped: W.RelicSystem?.hasEquipped?.(st, ghoul, "尸女乳房"),
      anyBreast: fullHpPicks.some(breast), genericBreast: breast(genericFullHp),
      handLen: ghoul.hand.length, hp: ghoul.hp };
    // 结算层满血不弃牌、不消耗次数
    W.TenriGhoulSkills?.handleSkillCard?.(st, ghoul, ghoul,
      { name: "尸女乳房", type: "tactic", targetless: true, ghoulBreast: true });
    R.breastFull.after = { handLen: ghoul.hand.length,
      turnMark: ghoul.ghoulBreastTurn ?? null, hp: ghoul.hp };
    // 残血：允许发动一次，同阶段第二次不再给
    ghoul.hp = 400; setHand(); W.render();
    const hurtPicks = Array.from({ length: 3 }, () => pick());
    R.breastHurt = { firstBreast: breast(hurtPicks[0]),
      laterBreast: hurtPicks.slice(1).some(breast),
      debug: { hp: ghoul.hp, maxHp: W.BattleHpValue?.maxHp?.(ghoul),
        mark: ghoul.ghoulBreastTurn ?? null,
        names: hurtPicks.map(m => m?.card?.name || null),
        equipped: W.RelicSystem?.hasEquipped?.(st, ghoul, "尸女乳房") } };
    // 执行一次后本阶段不再给
    W.TenriGhoulSkills?.handleSkillCard?.(st, ghoul, ghoul,
      { name: "尸女乳房", type: "tactic", targetless: true, ghoulBreast: true });
    const afterMark = ghoul.ghoulBreastTurn;
    const afterPicks = Array.from({ length: 3 }, () => pick());
    R.breastHurt.after = { mark: afterMark, hp: ghoul.hp,
      handLen: ghoul.hand.length, anyBreast: afterPicks.some(breast) };
    // 下个出牌阶段（turn+1）且仍残血可以再发动
    b.turn = 8; W.render();
    R.breastHurt.nextTurn = breast(pick());
    return R;
  });

  // A 机枪扫杀标杆
  check("A1 机枪扫杀一条群体 virtualPlay 带 4 uid",
    out.gat.events.length === 1 && out.gat.events[0].type === "virtualPlay"
    && out.gat.events[0].uids.length === 4);
  check("A2 机枪扫杀 4 条伤害日志各 10 / 淫气扣 1",
    out.gat.hits === 4 && out.gat.hitValues.every(v => v === 10)
    && out.gat.intentSpent === 1,
    JSON.stringify([out.gat.hits, out.gat.hitValues, out.gat.intentSpent]));

  // B 大乱杀
  check("B1 大乱杀一条群体 virtualPlay 带 4 uid（同机枪扫杀）",
    out.ram.events.length === 1 && out.ram.events[0].type === "virtualPlay"
    && out.ram.events[0].uids.length === 4,
    JSON.stringify(out.ram.events));
  check("B2 群体载荷 allTargets/targetUids 均为 4 个 uid 且带群体标记",
    out.ram.card.allN === 4 && out.ram.card.targetN === 4
    && out.ram.card.sweep && out.ram.card.aoe && out.ram.card.forceAuto,
    JSON.stringify(out.ram.card));
  check("B3 4 条伤害日志各 20 / 淫气扣 1 / 1杀+1闪响应判据保留",
    out.ram.hits === 4 && out.ram.hitValues.every(v => v === 20)
    && out.ram.intentSpent === 1 && out.ram.respondSlash && out.ram.respondDodge,
    JSON.stringify([out.ram.hits, out.ram.hitValues, out.ram.intentSpent]));
  check("B4 战报写明一次性指定全体",
    out.ram.logs.some(t => t.includes("一次性指定4名敌方角色")));

  // C 魔王千影杀
  check("C1 千影杀按轮次全体：3 段 × 4 敌 = 12 次，顺序全体轮转",
    out.shadow.n === 12 && out.shadow.perFoe === 3
    && out.shadow.seq.slice(0, 4).join() === out.shadow.seq.slice(4, 8).join(),
    out.shadow.seq.join(","));
  check("C2 载荷带全体 uid 数组且仍 ignoreResponse / skipDamageModify",
    out.shadow.payloads.every(p => p.allN === 4 && p.ignore && p.skipModify));
  check("C3 发动时一条全体 targetLine（4 uid）",
    out.shadow.lines.length === 1 && out.shadow.lines[0].uids.length === 4);

  // D 尸女乳房
  check("D1 满血专属 AI 5 次决策均不发动乳房",
    out.breastFull.equipped && !out.breastFull.anyBreast);
  check("D2 满血通用饰品评分也不给乳房（绕过专属 AI 的老 BUG）",
    !out.breastFull.genericBreast);
  check("D3 满血结算层不弃牌、不写限一次标记",
    out.breastFull.after.handLen === 2 && out.breastFull.after.turnMark === null
    && out.breastFull.after.hp === 1000);
  // 决策层本身不写限一次标记（由结算层写），连续决策在没执行前都会给乳房；
  // 「本阶段不再给」由 D5 在真正执行后验证。
  check("D4 残血时 AI 正常给出乳房决策（未被误砍）",
    out.breastHurt.firstBreast && out.breastHurt.debug.hp === 400,
    JSON.stringify(out.breastHurt.debug));
  check("D5 发动后弃 1 牌回血 / 标记本阶段 / 本阶段不再给",
    out.breastHurt.after.mark === 7 && out.breastHurt.after.handLen === 1
    && out.breastHurt.after.hp > 400 && !out.breastHurt.after.anyBreast,
    JSON.stringify(out.breastHurt.after));
  check("D6 下个出牌阶段（turn+1）仍残血可再发动",
    out.breastHurt.nextTurn);
  check("D7 全程零 JS 错误", errors.length === 0, errors.slice(0, 2).join(" | "));

  await browser.close();
  const fail = results.filter(r => !r.ok);
  results.forEach(r => console.log(`  ${r.ok ? "OK" : "FAIL"} ${r.name}${r.detail ? " — " + r.detail : ""}`));
  console.log(`384 一次性全体指定 + 尸女乳房 AI · 实机  通过 ${results.length - fail.length} / ${results.length}`);
  if (fail.length) process.exit(1);
})().catch(e => { console.error("FATAL", e.stack); process.exit(1); });
