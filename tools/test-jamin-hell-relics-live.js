// 【英雄级杰明】真实浏览器实机矩阵：英雄级缩放 + 两饰品挂载 + 三技能全链路 +
// 饰品间冲突 + 玩家侧火箭筒结束阶段挂起/恢复（310 四轮，16 项）。
// 只依赖 publish/index.html，不依赖 dev 服务；window.state 原地改字段，不替换引用
// （替换会破坏模块闭包，造成「技能卡没结算」的假红）。
const path = require("path");
const { chromium } = require("playwright");
const ROOT = path.resolve(__dirname, "..");
const URL = "file://" + path.join(ROOT, "publish/index.html");
const results = [];
const check = (name, ok, detail = "") => results.push({ name, ok: !!ok, detail });

(async () => {
  const browser = await chromium.launch({ headless: true, args: ["--no-sandbox"] });
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  const errors = [];
  page.on("pageerror", e => errors.push(String(e)));
  await page.context().setOffline(true);
  await page.goto(URL, { waitUntil: "domcontentloaded" });
  await page.waitForFunction(() => !!window.GameBundles && !!window.GameData,
    null, { timeout: 30000 });
  await page.evaluate(() => Promise.all([
    window.GameBundles.load("battle"), window.GameBundles.load("hall"),
  ]));
  await page.waitForFunction(() => !!window.TenriJaminSkills
    && !!window.BattleCharacterCardStorage && !!window.BattleEndPhase
    && !!window.BattleCounterTriggers && !!window.RelicSystem,
    null, { timeout: 30000 });

  const R = await page.evaluate(() => {
    const W = window, S = W.TenriJaminSkills, out = {};
    W.BattleLog = { add: (s, t) => { (s.log ||= []).push(t); } };
    W.BattleLines = { skill: () => {} };
    const st = W.state;

    const mkAlly = (uid, hp) => ({ uid, side: "ally", name: uid, ref: uid, hp, maxHp: hp,
      block: 0, intent: 1, charge: 0, stats: { attack: 40, magic: 30, bloodlust: 1, speed: 30 },
      skills: [], hand: [], statuses: [], battleRelics: [],
      pileStats: { deck: [], discard: [], consumed: [] } });
    const base = W.GameData.enemies.tenri_institute.find(e => e.id === "tenri_jamin");
    const diff = W.GameData.difficulties.hell;
    const scaled = W.GameData.scaleEnemyStats(base, diff, "elite");
    const relics = W.RelicSystem.enemyRelics("tenri_jamin");
    out.hell = { name: diff.name, enemyRelics: diff.enemyRelics,
      hp: scaled.hp, attack: scaled.attack, magic: scaled.magic, speed: scaled.speed,
      relics };

    const j = { uid: "j", side: "enemy", name: "魔王军枪炮师杰明", ref: "tenri_jamin",
      id: "tenri_jamin", ai: "tenri_jamin", type: "elite", hp: scaled.hp, maxHp: scaled.hp,
      block: 0, intent: 1, charge: 0, actionCount: 0,
      stats: { attack: scaled.attack, magic: scaled.magic, speed: scaled.speed,
        maxHp: scaled.hp, handLimit: scaled.handLimit, drawPerTurn: scaled.drawPerTurn,
        initialDraw: scaled.initialDraw, bloodlust: scaled.bloodlust },
      skills: base.skills.map(s => ({ ...s })), hand: [], statuses: [],
      battleRelics: [...relics], relicStats: {}, relicStatsApplied: true,
      pileStats: { deck: [], discard: [], consumed: [] }, jaminCharge: 0 };
    const a1 = mkAlly("a1", 9999), a2 = mkAlly("a2", 9999);
    st.view = "battle"; st.log = [];
    Object.assign(st, { battle: {
      missionId: "tenri_institute", allies: [a1, a2], enemies: [j], enemyCount: 1,
      defeatedEnemyIds: [], turn: 1, roundNo: 1, roundOrder: ["j", "a1", "a2"], roundIndex: 0,
      phase: 4, activeUid: "j", lastClash: null, lastHitUid: null, hitFxId: 0,
      lastArmorBreakUid: null, selectedCardIndex: null, selectedCostCardIndex: null,
      selectedSkillCard: null, pendingTargetUid: null, played: [], shownPlayed: [],
      animQueue: [], combo: 0, firstSlashBonusUsed: {}, locked: false, defeat: false,
      failedTriggered: false, test: false, testComplete: false, testRecovery: false,
      introSfxPending: false, exploration: false, nodeId: null, nodeType: null,
    } });

    out.equipped = { rocket: W.RelicSystem.hasEquipped(st, j, "火龙火箭筒"),
      merit: W.RelicSystem.hasEquipped(st, j, "战地功勋") };

    // 1 卫星射线：限定技 + 专属徽章
    S.useSkillCard(st, j, a2, { name: "卫星射线", jaminSatellite: true });
    const badge = W.GameUIBattleUnitStatus({ esc: s => String(s ?? "") }).statusIcons(a2);
    out.satellite = { used: !!j.usedSatellite, sourceUid: a2.jaminRay?.sourceUid,
      attack: a2.jaminRay?.attack, sourceName: a2.jaminRay?.sourceName,
      rayMark: /ray-mark/.test(badge), text: (badge.match(/ray-mark[^>]*>([^<]*)/) || [])[1] };

    // 2 射线每回合：英雄级 159 雷伤
    const rayHits = [];
    const fake = { directDamage: (s, t, amount, source, actor, delay, card) => {
      rayHits.push({ amount, actorUid: actor?.uid ?? null, card }); return { hpLoss: amount }; } };
    S.prepare(st, a2, fake);
    out.rayBefore = rayHits.map(h => ({ amount: h.amount, actorUid: h.actorUid,
      type: W.BattleDamageAttributes.resolve(h.card, "卫星射线", null)[0] }));

    // 3 战地功勋：实体牌击倒（基础 159/150 → 318/300）
    S.afterDamage(st, j, { uid: "d", name: "X", side: "ally", hp: 0 },
      { name: "杀（普攻）", type: "slash", virtual: false }, 100);
    out.merit = { attack: j.stats.attack, magic: j.stats.magic,
      stacks: j.jaminMeritStacks, base: j.jaminMeritBase };

    // 4 射线跟随实时攻击力
    rayHits.length = 0;
    S.prepare(st, a2, fake);
    out.rayAfter = rayHits.map(h => h.amount);

    // 5 火龙火箭筒：敌方 ≥3 杀自动存，下个准备阶段齐射 318 火伤全体
    j.hand = [
      { name: "杀（普攻）", type: "slash", virtual: false },
      { name: "杀（普攻）", type: "slash", virtual: false },
      { name: "杀（普攻）", type: "slash", virtual: false },
      { name: "闪", type: "response", virtual: false },
    ];
    S.endTurn(st, j);
    const stored = W.BattleCharacterCardStorage.cardsOf(j).length;
    const rocketHits = [];
    S.prepare(st, j, { directDamage: (s, t, amount, source, actor, delay, card) => {
      rocketHits.push({ amount, card }); return { hpLoss: amount }; } });
    out.rocket = { stored, storedAfter: W.BattleCharacterCardStorage.cardsOf(j).length,
      hits: rocketHits.length, amounts: rocketHits.map(h => h.amount),
      types: rocketHits.map(h => W.BattleDamageAttributes.resolve(h.card, "火龙火箭筒", null)[0]) };

    // 6 离子导弹：满 4 → 全体 318 雷伤 + 感电 + 蓄力清零
    j.jaminCharge = 4;
    const missileHits = [];
    S.useSkillCard(st, j, j, { name: "离子导弹", jaminMissile: true, _jaminMissile: true },
      { damage: { directDamage: (s, t, amount, source, actor, delay, card) => {
        missileHits.push({ amount, card }); return { hpLoss: amount }; } } });
    out.missile = { hits: missileHits.length, amounts: missileHits.map(h => h.amount),
      types: missileHits.map(h => W.BattleDamageAttributes.resolve(h.card, "离子导弹", null)[0]),
      shocks: [a1.shock || 0, a2.shock || 0], charge: j.jaminCharge };

    // 7 潜能爆发：摸 X=2 + 淫气重置
    j.intent = 0;
    j.hand = [{ name: "杀（普攻）", type: "slash", virtual: false },
      { name: "杀（普攻）", type: "slash", virtual: false }];
    const drawn = [];
    S.useSkillCard(st, j, j, { name: "潜能爆发", jaminPotential: true },
      { deps: { draw: (u, n) => { drawn.push(n); } } });
    out.potential = { drawn, intent: j.intent, usedTurn: j.usedPotentialTurn };

    // ---------- 饰品间冲突 ----------
    // 8 同一角色挂「魔刀阿波罗 anyTurnEnd」+「火龙火箭筒 manual」：endTurn 只返还前者
    const other = mkAlly("other", 100);
    st.battle.allies.push(other);
    W.BattleCharacterCardStorage.store(st, other, [{ name: "闪", type: "response" }],
      { source: "魔刀阿波罗", ownerUid: "other", release: "anyTurnEnd" });
    W.BattleCharacterCardStorage.store(st, other, [{ name: "杀（普攻）", type: "slash" }],
      { source: "火龙火箭筒", ownerUid: "other", release: "manual" });
    const before = (other.storedCards || []).map(e => e.source);
    W.BattleCharacterCardStorage.endTurn(st);
    out.storageConflict = { before,
      after: (other.storedCards || []).map(e => e.source),
      returnedToHand: other.hand.length };
    // 9 take 按 source 过滤，只取火箭筒、不动阿波罗
    const taken = W.BattleCharacterCardStorage.take(other, e => e.source === "火龙火箭筒");
    out.takeFiltered = { taken: taken.length,
      left: (other.storedCards || []).map(e => e.source) };
    // 10 阵亡时 manual 存储牌直接入弃牌堆（不触发齐射，描述已补明）
    const dh = mkAlly("dh", 0);
    W.BattleCharacterCardStorage.store(st, dh, [{ name: "杀（普攻）", type: "slash" }],
      { source: "火龙火箭筒", ownerUid: "dh", release: "manual" });
    out.discardDead = W.BattleCharacterCardStorage.discardForDead(st, dh).length;
    // 11 战地功勋 base 口径：全库其余饰品 stats 均为空，无属性叠加冲突
    const allRelics = [W.GameDataFutureRelics, W.GameDataRelics,
      W.GameDataRuinsContent?.relics].filter(Boolean);
    out.relicStats = Object.values(Object.assign({}, ...allRelics))
      .filter(v => v && typeof v === "object" && v.stats
        && Object.keys(v.stats).length).length;

    // ---------- 玩家侧火箭筒：结束阶段挂起 / 恢复 ----------
    const p = mkAlly("p", 100);
    p.battleRelics = ["火龙火箭筒"];
    p.hand = [{ name: "杀（普攻）", type: "slash", virtual: false }];
    const b2 = { ...st.battle, allies: [p], enemies: [mkAlly("e", 100)], phase: 6,
      activeUid: "p", endPhaseUnitUid: null, endPhaseStep: null, turn: 5,
      counterTrigger: null, counterTriggerQueue: null, locked: false, animQueue: [] };
    st.battle = b2;
    const endPhase = W.BattleEndPhase({
      allUnits: bb => bb.allies.concat(bb.enemies),
      combat: { damage: () => {}, useCard: () => {}, pushFloat: () => {} },
      draw: () => {},
    });
    let pauseErr = null, pauseRet = null;
    try { pauseRet = endPhase.run(st, p); } catch (e) { pauseErr = String(e); }
    out.pause = { err: pauseErr, ret: pauseRet,
      trigger: b2.counterTrigger?.skill || null, locked: b2.locked,
      turn: b2.turn, step: b2.endPhaseStep ?? null,
      unitUid: b2.endPhaseUnitUid ?? null, stored: W.BattleCharacterCardStorage.cardsOf(p).length };

    // 12 模拟玩家点「发动」→ 面板解决 → 结束阶段从 endPhaseStep 续跑
    W.BattleCounterTriggers.resolve(st, true,
      { checkDefeat: () => {}, checkEnd: () => {} });
    const storedAfterResolve = W.BattleCharacterCardStorage.cardsOf(p).length;
    let resumeErr = null, resumeRet = null;
    try { resumeRet = endPhase.run(st, p); } catch (e) { resumeErr = String(e); }
    out.resume = { err: resumeErr, ret: resumeRet, stored: storedAfterResolve,
      turn: b2.turn, step: b2.endPhaseStep ?? null,
      unitUid: b2.endPhaseUnitUid ?? null, locked: b2.locked };
    return out;
  });

  const H = R.hell;
  check("01 英雄级=hell「英雄级」、enemyRelics=true、缩放 2100/159/150/138",
    H.name === "英雄级" && H.enemyRelics === true && H.hp === 2100
    && H.attack === 159 && H.magic === 150 && H.speed === 138, JSON.stringify(H));
  check("02 两件饰品按 enemy=tenri_jamin 挂给英雄级精英且 hasEquipped 双真",
    H.relics.includes("火龙火箭筒") && H.relics.includes("战地功勋")
    && R.equipped.rocket === true && R.equipped.merit === true, JSON.stringify(R.equipped));
  check("03 卫星射线限定技生效、标记存施加者信息、真实 UI 渲染双字 ray-mark",
    R.satellite.used === true && R.satellite.sourceUid === "j"
    && R.satellite.attack === 159 && !!R.satellite.sourceName
    && R.satellite.rayMark === true && R.satellite.text === "射线",
    JSON.stringify(R.satellite));
  check("04 射线每回合按英雄级攻击力 159 点雷伤、来源为施加者",
    JSON.stringify(R.rayBefore) === '[{"amount":159,"actorUid":"j","type":"thunder"}]',
    JSON.stringify(R.rayBefore));
  check("05 战地功勋实体牌击倒：基础 159/150 → 318/300、层数 1、快照正确",
    R.merit.attack === 318 && R.merit.magic === 300 && R.merit.stacks === 1
    && R.merit.base.attack === 159 && R.merit.base.magic === 150,
    JSON.stringify(R.merit));
  check("06 射线伤害跟随功勋后的实时攻击力 159→318",
    JSON.stringify(R.rayAfter) === "[318]", JSON.stringify(R.rayAfter));
  check("07 火龙火箭筒：敌方 ≥3 杀自动存 3 张、齐射 2 名敌方各 318 点火伤、存储清空",
    R.rocket.stored === 3 && R.rocket.storedAfter === 0 && R.rocket.hits === 2
    && JSON.stringify(R.rocket.amounts) === "[318,318]"
    && JSON.stringify(R.rocket.types) === '["fire","fire"]', JSON.stringify(R.rocket));
  check("08 离子导弹满4：全体各 318 雷伤 + 各 1 层感电 + 蓄力清零",
    R.missile.hits === 2 && JSON.stringify(R.missile.amounts) === "[318,318]"
    && JSON.stringify(R.missile.types) === '["thunder","thunder"]'
    && JSON.stringify(R.missile.shocks) === "[1,1]" && R.missile.charge === 0,
    JSON.stringify(R.missile));
  check("09 潜能爆发摸 X=2 张、淫气重置至上限、同回合限一次",
    JSON.stringify(R.potential.drawn) === "[2]" && R.potential.intent === 1
    && R.potential.usedTurn === 1, JSON.stringify(R.potential));
  check("10 存储牌冲突：任意角色回合结束只返还 anyTurnEnd，火箭筒 manual 不动",
    JSON.stringify(R.storageConflict.before) === '["魔刀阿波罗","火龙火箭筒"]'
    && JSON.stringify(R.storageConflict.after) === '["火龙火箭筒"]'
    && R.storageConflict.returnedToHand === 1, JSON.stringify(R.storageConflict));
  check("11 take 按 source 过滤：endTurn 已返还阿波罗后，只取走火箭筒 1 张、不误取其它来源",
    R.takeFiltered.taken === 1
    && JSON.stringify(R.takeFiltered.left) === "[]",
    JSON.stringify(R.takeFiltered));
  check("12 阵亡时 manual 存储牌直接入弃牌堆、不触发齐射（描述已补明）",
    R.discardDead === 1, String(R.discardDead));
  check("13 属性冲突：全库其余饰品 stats 均为空，功勋不会重复放大别件饰品加成",
    R.relicStats === 0, String(R.relicStats));
  check("14 玩家侧火箭筒：结束阶段返回 false 挂起，turn 不提前 +1、endPhaseStep 保留",
    R.pause.err === null && R.pause.ret === false
    && R.pause.trigger === "火龙火箭筒" && R.pause.locked === true
    && R.pause.turn === 5 && R.pause.step !== null
    && R.pause.unitUid === "p" && R.pause.stored === 0,
    JSON.stringify(R.pause));
  check("15 面板解决后续跑：存储牌落角色牌、turn 才 +1、endPhaseStep 清空、解锁",
    R.resume.err === null && R.resume.ret === true && R.resume.stored === 1
    && R.resume.turn === 6 && R.resume.step === null
    && R.resume.unitUid === null && R.resume.locked === false,
    JSON.stringify(R.resume));
  check("16 全程零 JS 错误", errors.length === 0, errors.slice(0, 2).join(" | "));

  await browser.close();
  const failed = results.filter(r => !r.ok);
  console.log(`英雄级杰明 · 饰品冲突实机矩阵  通过 ${results.length - failed.length} / ${results.length}`);
  failed.forEach(r => console.log(`  ❌ ${r.name}${r.detail ? " — " + r.detail : ""}`));
  process.exit(failed.length ? 1 : 0);
})().catch(e => { console.error("LIVE_FAIL", e); process.exit(1); });
