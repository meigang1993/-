// 【魔王军枪炮师杰明】实机矩阵：真实浏览器跑 trues 渲染 / 勾玉蓄力 UI /
// 数据表与掉落注册 / AI 决策 / 技能卡执行 / 特殊对话 / 存储牌 / 战地功勋。
// 复用 run-live-suite 的 boot 范式；不依赖 dev 服务，file:// 打开 publish/index.html。
const fs = require("fs");
const path = require("path");
const { chromium } = require("playwright");

const ROOT = path.resolve(__dirname, "..");
const URL = "file://" + path.join(ROOT, "publish/index.html");
const results = [];
const check = (name, ok, detail = "") => results.push({ name, ok: !!ok, detail });

(async () => {
  const browser = await chromium.launch({ headless: true, args: ["--no-sandbox"] });
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  const errors = [];
  page.on("pageerror", e => errors.push(String(e)));
  await page.context().setOffline(true);
  await page.addInitScript(() => {
    try {
      Object.defineProperty(navigator, "onLine", { get: () => false, configurable: true });
    } catch (e) { /* navigator 不可重定义时忽略 */ }
  });
  await page.goto(URL, { waitUntil: "domcontentloaded" });
  await page.waitForFunction(() => !!window.GameBundles && !!window.GameData,
    null, { timeout: 30000 });
  // battle-skills / battle-ai / hall 是按需加载，必须显式装配才有杰明模块与掉落系统。
  await page.evaluate(() => Promise.all([
    window.GameBundles.load("battle"),
    window.GameBundles.load("hall"),
  ]));
  await page.waitForFunction(() => !!window.TenriJaminSkills
    && !!window.TenriJaminChargeIcon && !!window.BountyRewards,
    null, { timeout: 30000 });
  await page.waitForTimeout(300);

  const boot = await page.evaluate(() => ({
    hasJamin: (window.GameData?.enemies?.tenri_institute || [])
      .some(e => e.id === "tenri_jamin" && e.type === "elite"),
    skills: (window.GameData?.enemies?.tenri_institute || [])
      .find(e => e.id === "tenri_jamin")?.skills.map(s => s.name) || [],
    cards: (window.GameData?.eliteCards || []).filter(c => ["嘲讽", "支援"].includes(c.name)).length,
    cardNames: [...new Set((window.GameData?.eliteUnlocks?.tenri_jamin || []))],
    relics: window.RelicSystem?.enemyRelics?.("tenri_jamin") || [],
    huntDrop: !!window.BountyRewards?.hasHuntDrop?.("tenri_jamin"),
    hasIcon: !!window.TenriJaminChargeIcon,
    hasSkills: !!window.TenriJaminSkills,
    svgOnly: window.TenriJaminChargeIcon?.svg?.() || "",
    hasBadge: typeof window.TenriJaminChargeIcon?.badge,
    skillHtml: (() => {
      const esc = s => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;");
      const U = window.UICommonSkills({ esc, classToken: t => t || "passive" });
      const jamin = (window.GameData?.enemies?.tenri_institute || [])
        .find(e => e.id === "tenri_jamin");
      const missile = (jamin?.skills || []).find(x => x.name === "离子导弹");
      // 模拟技能栏真实调用：clickable = skillState.usable（满 4 点时为 true）
      return U.skillName(missile, 1, true, false, true, false, { reason: "实机" }, null);
    })(),
  }));
  check("01 精英怪已入研究所池且三技能齐备",
    boot.hasJamin && JSON.stringify(boot.skills) === JSON.stringify(["潜能爆发", "离子导弹", "卫星射线"]),
    `skills=${boot.skills}`);
  check("02 两张掉落战术牌已展开进 eliteCards（8 花色实例）",
    boot.cards >= 8 && boot.cardNames.includes("嘲讽") && boot.cardNames.includes("支援"),
    `cards=${boot.cards} unlocks=${boot.cardNames}`);
  check("03 两饰品登记且讨伐任务 hasHuntDrop 命中",
    boot.relics.length === 2 && boot.huntDrop, `relics=${boot.relics}`);
  check("04 勾玉图标模块与聚合模块已装配", boot.hasIcon && boot.hasSkills);
  check("05 323 勾玉模块只提供 SVG、不再导出头像旁 badge",
    /^<svg class="jamin-magatama"/.test(boot.svgOnly)
    && /jamin-magatama-hole/.test(boot.svgOnly)
    && boot.hasBadge === "undefined");
  check("06 技能栏【离子导弹】按钮真实渲染勾玉 SVG、不出现 ⚔️",
    /<svg class="jamin-magatama"/.test(boot.skillHtml)
    && /class="skill-magatama"/.test(boot.skillHtml)
    && !/⚔️/.test(boot.skillHtml));
  check("07 技能栏按钮带 data-skill-index（唯一点击入口）",
    /data-skill-index="1"/.test(boot.skillHtml));

  // 真实 vm 链路：蓄力 +1 / 满 4 不溢出 / 导弹自身不计 / 潜能爆发摸牌重置淫气
  const chain = await page.evaluate(() => {
    const S = window.TenriJaminSkills;
    const state = { battle: { allies: [], enemies: [], turn: 1, animQueue: [] }, log: [] };
    window.BattleLog = { add: (_s, t) => state.log.push(t) };
    window.BattleLines = { skill: () => {} };
    window.BattleCards = { syncStatusCards: () => {} };
    const actor = { ai: "tenri_jamin", id: "tenri_jamin", uid: "j1", side: "enemy",
      name: "魔王军枪炮师杰明", hp: 700, maxHp: 700, jaminCharge: 0, intent: 0,
      stats: { attack: 53, magic: 50, bloodlust: 1 }, hand: [],
      skills: [{ name: "离子导弹" }, { name: "潜能爆发" }] };
    const slash = { name: "杀（普攻）", type: "slash", suit: "♠" };
    const log0 = state.log.length;
    for (let i = 0; i < 6; i++) S.afterCardPlayed(state, actor, null, slash);
    const after6 = actor.jaminCharge;
    S.afterCardPlayed(state, actor, null, { name: "离子导弹", _jaminMissile: true,
      type: "skill" });
    return { after6, afterMissile: actor.jaminCharge, logGrowth: state.log.length - log0,
      U: !!window.CardUtils?.isKillCard };
  });
  check("08 真实 afterCardPlayed：连出 6 张杀蓄力封顶 4、不溢出",
    chain.after6 === 4, `charge=${chain.after6}`);
  check("09 离子导弹自身不重复累计蓄力", chain.afterMissile === 4 && chain.logGrowth === 4);

  // 潜能爆发：摸 X 张 + 淫气重置 + 同回合限一次
  const pot = await page.evaluate(() => {
    const S = window.TenriJaminSkills;
    let drawn = 0;
    const state = { battle: { allies: [], enemies: [], turn: 7 }, log: [] };
    window.BattleLog = { add: () => {} };
    window.BattleLines = { skill: () => {} };
    const actor = { ai: "tenri_jamin", id: "tenri_jamin", name: "杰明", hp: 700,
      intent: 0, stats: { bloodlust: 1 }, skills: [{ name: "潜能爆发" }],
      hand: [{ name: "杀（普攻）", type: "slash" }, { name: "雷杀", type: "slash" },
        { name: "闪", type: "response" }] };
    const api = { deps: { draw: (_u, n) => { drawn += n; } } };
    S.useSkillCard(state, actor, null, { jaminPotential: true }, api);
    const first = { drawn, intent: actor.intent };
    S.useSkillCard(state, actor, null, { jaminPotential: true }, api);
    return { first, drawnAfterSecond: drawn };
  });
  check("10 潜能爆发摸 X=2 张并重置淫气、同回合限一次",
    pot.first.drawn === 2 && pot.first.intent === 1 && pot.drawnAfterSecond === 2,
    JSON.stringify(pot));

  // 卫星射线：限定技 + 射线标记 + 死亡转移
  const ray = await page.evaluate(() => {
    const S = window.TenriJaminSkills;
    const state = { battle: { allies: [{ uid: "a1", side: "ally", hp: 100, name: "A",
      statuses: [], hand: [] }, { uid: "a2", side: "ally", hp: 80, name: "B", statuses: [], hand: [] }],
      enemies: [], turn: 1 }, log: [] };
    window.BattleLog = { add: (_s, t) => state.log.push(t) };
    window.BattleLines = { skill: () => {} };
    const actor = { ai: "tenri_jamin", id: "tenri_jamin", uid: "j1", side: "enemy",
      name: "杰明", stats: { attack: 53 }, hand: [], skills: [] };
    S.useSkillCard(state, actor, null, { jaminSatellite: true });
    const firstTarget = state.battle.allies.find(u => u.jaminRay)?.uid;
    S.useSkillCard(state, actor, null, { jaminSatellite: true });
    const markedCount = state.battle.allies.filter(u => u.jaminRay).length;
    state.battle.allies[0].hp = 0;
    S.transferRay(state, state.battle.allies[0]);
    return { firstTarget, markedCount, after: state.battle.allies.find(u => u.jaminRay)?.uid,
      used: !!actor.usedSatellite };
  });
  check("11 卫星射线首用标记最高血目标、限定技只一次",
    ray.firstTarget === "a1" && ray.markedCount === 1 && ray.used);
  check("12 射线目标死亡自动转移至另一名存活敌方", ray.after === "a2");

  // 火龙火箭筒：复用存储牌模块、release=manual、准备阶段弃置齐射
  const rocket = await page.evaluate(() => {
    const S = window.TenriJaminSkills;
    const state = { battle: { allies: [{ uid: "a1", side: "ally", hp: 100, name: "A", hand: [] }],
      enemies: [{ uid: "j1", side: "enemy", hp: 700, name: "杰明" }], turn: 3, animQueue: [] }, log: [] };
    window.BattleLog = { add: (_s, t) => state.log.push(t) };
    window.BattleLines = { skill: () => {} };
    window.BattleCards = { syncStatusCards: () => {}, putMany: () => {} };
    window.BattleCharacterCardStorage = window.BattleCharacterCardStorage || {};
    const holder = { uid: "a1", side: "ally", name: "A", stats: { attack: 20 },
      hand: [{ name: "杀（普攻）", type: "slash" }, { name: "雷杀", type: "slash" }],
      skills: [], hp: 100 };
    // 直接调 resolveRocket（模拟通用面板点「发动」）
    const storedBefore = window.BattleCharacterCardStorage?.count?.(holder) || 0;
    S.resolveRocket(state, holder);
    const storedAfter = window.BattleCharacterCardStorage?.count?.(holder) || 0;
    const handAfter = holder.hand.length;
    let dmg = [];
    const damage = { directDamage: (_s, t, amount) => dmg.push([t.uid, amount]) };
    S.prepare(state, holder, damage);
    return { storedBefore, storedAfter, handAfter, dmg,
      hasTake: typeof window.BattleCharacterCardStorage?.take,
      storedFinal: window.BattleCharacterCardStorage?.count?.(holder) || 0 };
  });
  check("13 火龙火箭筒把 2 张杀存进角色牌（复用存储模块）、离手",
    rocket.storedAfter === 2 && rocket.handAfter === 0 && rocket.hasTake === "function",
    JSON.stringify(rocket));
  check("14 下个准备阶段弃置存储牌并对敌方全体造成攻击力火伤",
    rocket.storedFinal === 0 && rocket.dmg.length === 1 && rocket.dmg[0][1] === 20,
    JSON.stringify(rocket));

  // 战地功勋：两次独立实体牌击杀叠加、对尸体不重复、虚拟牌不触发，
  // 且加成落在基础 stats 上，跨 resetBeginTurn / cleanupTurn 不蒸发（310 修真）。
  const merit = await page.evaluate(() => {
    const S = window.TenriJaminSkills;
    const state = { battle: { allies: [], enemies: [], turn: 1 }, log: [] };
    window.BattleLog = { add: () => {} };
    const actor = { uid: "a1", stats: { attack: 30, magic: 25 },
      tempAttack: 0, tempMagic: 0, battleRelics: ["战地功勋"] };
    const entity = { name: "杀（普攻）", type: "slash", virtual: false };
    const virtual = { name: "杀（普攻）", type: "slash", virtual: true };
    const snap = () => [actor.stats.attack, actor.stats.magic,
      actor.jaminMeritStacks || 0, actor.tempAttack, actor.tempMagic];
    const d1 = { hp: 0, name: "X1" }, d2 = { hp: 0, name: "X2" }, d3 = { hp: 0, name: "X3" };
    S.afterDamage(state, actor, d1, entity, 100);
    const one = snap();
    S.afterDamage(state, actor, d2, entity, 60);
    const two = snap();
    d2.hp = -30;
    S.afterDamage(state, actor, d2, entity, 30);
    const afterRepeat = snap();
    S.afterDamage(state, actor, d3, virtual, 50);
    const afterVirtual = snap();
    window.BattleTurnState.resetBeginTurn(actor, state.battle, 1);
    const afterReset = snap();
    window.BattleTurnState.cleanupTurn(state.battle, actor, true, [actor]);
    const afterCleanup = snap();
    return { one, two, afterRepeat, afterVirtual, afterReset, afterCleanup };
  });
  check("15 战地功勋 +100% 落基础 stats：两次击杀 ×3、跨回合不蒸发、尸体/虚拟牌不叠加",
    JSON.stringify(merit.one) === "[60,50,1,0,0]" && JSON.stringify(merit.two) === "[90,75,2,0,0]"
    && JSON.stringify(merit.afterRepeat) === "[90,75,2,0,0]"
    && JSON.stringify(merit.afterVirtual) === "[90,75,2,0,0]"
    && JSON.stringify(merit.afterReset) === "[90,75,2,0,0]"
    && JSON.stringify(merit.afterCleanup) === "[90,75,2,0,0]", JSON.stringify(merit));

  // AI 四级优先
  const ai = await page.evaluate(() => {
    const S = window.TenriJaminSkills;
    const foes = [{ uid: "a1", hp: 100, side: "ally" }, { uid: "a2", hp: 300, side: "ally" }];
    const hand = [{ name: "杀（普攻）", type: "slash" }, { name: "蓄力", charge: 1, type: "tactic" }];
    const canPlay = () => true;
    const ctx = { slashTarget: () => foes[0], slashScore: () => 1 };
    const state = { battle: { turn: 1 } };
    const mk = o => ({ ai: "tenri_jamin", id: "tenri_jamin", intent: 1, charge: 0, hand, ...o });
    const a1 = S.aiMove(state, mk({}), null, foes, hand, canPlay, ctx);
    const a2 = S.aiMove(state, mk({ usedSatellite: true, jaminCharge: 4 }), null, foes, hand, canPlay, ctx);
    const a3 = S.aiMove(state, mk({ usedSatellite: true, jaminCharge: 0, intent: 0 }), null, foes, hand, canPlay, ctx);
    const a4 = S.aiMove(state, mk({ usedSatellite: true, jaminCharge: 0, intent: 1 }), null, foes, hand, canPlay, ctx);
    return { a1: a1?.card?.name, a1Target: a1?.target?.uid,
      a2: a2?.card?.name, a3: a3?.card?.name, a4: a4?.card?.name };
  });
  check("16 AI 一级：首回合卫星射线指定最高血目标", ai.a1 === "卫星射线" && ai.a1Target === "a2", JSON.stringify(ai));
  check("17 AI 二级：蓄力满 4 立即离子导弹；三级：淫气耗尽先潜能爆发",
    ai.a2 === "离子导弹" && ai.a3 === "潜能爆发");
  check("18 AI 四级：常规优先蓄力后集中出杀", ai.a4 === "蓄力", JSON.stringify(ai));

  // 19 研究所怪池（347 起）：4 普通 + 2 精英 + 2 领主，杰明两饰品只挂 tenri_jamin
  const pool = await page.evaluate(() => {
    const list = window.GameData?.enemies?.tenri_institute || [];
    return { total: list.length, types: list.map(e => e.type),
      elites: list.filter(e => e.type === "elite").map(e => e.id),
      relics: window.RelicSystem?.enemyRelics?.("tenri_jamin") || [] };
  });
  check("19 研究所怪池 4 普通 + 2 精英 + 2 领主、杰明两饰品按 enemy 字段只挂杰明",
    pool.total === 8 && pool.types.filter(t => t === "normal").length === 4
    && pool.types.filter(t => t === "elite").length === 2
    && pool.types.filter(t => t === "boss").length === 2
    && pool.elites.includes("tenri_jamin") && pool.elites.includes("tenri_pakiki")
    && pool.relics.includes("火龙火箭筒") && pool.relics.includes("战地功勋"),
    JSON.stringify(pool));

  // 310 严格复查：真实浏览器里的徽章 / 元素属性 / 实时伤害 / 勾玉 / 敌方饰品 / 转移后徽章
  const deep = await page.evaluate(() => {
    const W = window, S = W.TenriJaminSkills, U = { esc: s => String(s ?? "") };
    W.BattleLog = { add: () => {} };
    const out = {};

    // 20 卫星射线专属标记徽章（真实 UI 模块 + 真实 CSS）
    const marked = { uid: "v", side: "ally", name: "目标", statuses: ["射线"],
      jaminRay: { sourceUid: "j", attack: 53 }, hand: [], skills: [] };
    const badgeHtml = W.GameUIBattleUnitStatus(U).statusIcons(marked);
    const holder = document.createElement("div");
    holder.innerHTML = badgeHtml; document.body.appendChild(holder);
    const el = holder.querySelector(".status-icon.ray-mark");
    out.badge = el ? { text: el.textContent, title: el.title,
      bg: getComputedStyle(el).backgroundImage, cls: el.className } : null;
    holder.remove();

    // 21 离子导弹真实载荷：雷属性 + 感电 + 蓄力清零
    const j = { uid: "j", side: "enemy", name: "杰明", hp: 700,
      ai: "tenri_jamin", jaminCharge: 4, stats: { attack: 53, magic: 50, bloodlust: 1 },
      skills: [{ name: "离子导弹" }, { name: "卫星射线" }], hand: [], statuses: [] };
    const a1 = { uid: "a1", side: "ally", hp: 300, stats: { attack: 10 }, hand: [], statuses: [], skills: [] };
    const a2 = { uid: "a2", side: "ally", hp: 200, stats: { attack: 10 }, hand: [], statuses: [], skills: [] };
    const st = { battle: { allies: [a1, a2], enemies: [j], turn: 1 }, log: [] };
    const missileCards = [], missileAmounts = [];
    S.useSkillCard(st, j, j, { name: "离子导弹", jaminMissile: true, _jaminMissile: true },
      { damage: { directDamage: (s, t, amount, source, actor, delay, card) => {
        missileCards.push(card); missileAmounts.push(amount); return { hpLoss: amount }; } } });
    out.missile = { cards: missileCards.map(c => W.BattleDamageAttributes.resolve(c, "离子导弹", null)),
      amounts: missileAmounts, shocks: [a1.shock || 0, a2.shock || 0], charge: j.jaminCharge };

    // 22 卫星射线：限定技 / 标记 / 每回合伤害跟随实时攻击力 / 雷属性 / 来源为施加者
    S.useSkillCard(st, j, a2, { name: "卫星射线", jaminSatellite: true });
    const victim = st.battle.allies.find(u => u.jaminRay);
    S.useSkillCard(st, j, a1, { name: "卫星射线", jaminSatellite: true });
    const rayHits = [];
    const fake = { directDamage: (s, t, amount, source, actor, delay, card) => {
      rayHits.push({ amount, card, actorUid: actor?.uid ?? null }); return { hpLoss: amount }; } };
    S.prepare(st, victim, fake);
    j.stats.attack = 106;
    S.prepare(st, victim, fake);
    out.ray = { marked: victim?.uid, status: victim?.statuses.includes("射线"),
      rayCount: st.battle.allies.filter(u => u.jaminRay).length,
      amounts: rayHits.map(x => x.amount),
      types: rayHits.map(x => W.BattleDamageAttributes.resolve(x.card, "卫星射线", null)),
      actorUids: rayHits.map(x => x.actorUid) };

    // 23 323 技能栏唯一入口：数据表 card / canPlay 满点守门 / 头像旁无徽章
    const jamin = (W.GameData?.enemies?.tenri_institute || []).find(e => e.id === "tenri_jamin");
    const missile = (jamin?.skills || []).find(x => x.name === "离子导弹");
    const esc = s => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;");
    const UV = W.UICommonSkills({ esc, classToken: t => t || "passive" });
    out.charge = {
      card: !!missile?.card && missile.card.jaminMissile === true
        && missile.card.targetless === true,
      svg: /^<svg class="jamin-magatama"/.test(W.TenriJaminChargeIcon.svg()),
      noBadge: typeof W.TenriJaminChargeIcon.badge === "undefined",
      statusNoBadge: !/chargeBadge|jamin-charge-skill/.test(
        W.GameUIBattleUnitStatus?.statusIcons?.(
          { ai: "tenri_jamin", jaminCharge: 4, statuses: [],
            skills: [{ name: "离子导弹" }] }, { esc }) || ""),
      btn: /data-skill-index="1"/.test(UV.skillName(missile, 1, true, false, true, false,
        { reason: "实机" }, null)),
      bindFn: typeof W.BattleActionHandBindings?.bindSkills,
    };

    // 24 敌方饰品挂载（地狱难度 enemyRelics=true 时由 dungeon-enemies 挂两件）
    out.relics = { list: W.RelicSystem?.enemyRelics?.("tenri_jamin") || [],
      hell: !!W.GameData?.difficulties?.hell?.enemyRelics,
      normal: !!W.GameData?.difficulties?.normal?.enemyRelics };

    // 25 射线死亡转移后，新目标仍有「射线」statuses 且能渲染出专属徽章
    victim.hp = 0;
    S.transferRay(st, victim);
    const next = st.battle.allies.find(u => u.jaminRay && u.hp > 0);
    out.transfer = { deadStatuses: victim.statuses.slice(),
      nextUid: next?.uid || null, nextStatus: next?.statuses.includes("射线") || false,
      nextBadge: next ? /ray-mark/.test(W.GameUIBattleUnitStatus(U).statusIcons(next)) : false };
    return out;
  });
  check("20 卫星射线有专属标记徽章（真实 DOM：双字 + ray-mark + 说明 + 蓝色渐变）",
    deep.badge && deep.badge.text === "射线" && /ray-mark/.test(deep.badge.cls)
    && /每回合准备阶段/.test(deep.badge.title) && /linear-gradient/.test(deep.badge.bg),
    JSON.stringify(deep.badge));
  check("21 离子导弹载荷显式雷属性、全体 53 点、各 1 层感电、蓄力清零",
    JSON.stringify(deep.missile.cards) === '[["thunder"],["thunder"]]'
    && JSON.stringify(deep.missile.amounts) === "[53,53]"
    && JSON.stringify(deep.missile.shocks) === "[1,1]" && deep.missile.charge === 0,
    JSON.stringify(deep.missile));
  check("22 卫星射线限定技只一次、标记在位、伤害 53→106 实时跟随、雷属性、来源为施加者",
    deep.ray.marked === "a2" && deep.ray.status === true && deep.ray.rayCount === 1
    && JSON.stringify(deep.ray.amounts) === "[53,106]"
    && JSON.stringify(deep.ray.types) === '[["thunder"],["thunder"]]'
    && deep.ray.actorUids.every(u => u === "j"), JSON.stringify(deep.ray));
  check("23 323 离子导弹只走技能栏点击：技能卡 / 勾玉 SVG / 头像旁无徽章 / 按钮可点",
    deep.charge.card && deep.charge.svg && deep.charge.noBadge
    && deep.charge.statusNoBadge && deep.charge.btn
    && deep.charge.bindFn === "function", JSON.stringify(deep.charge).slice(0, 300));
  check("24 两件饰品按 enemy 字段挂给杰明（地狱难度开关；普通难度不挂是既有难度机制）",
    deep.relics.list.includes("火龙火箭筒") && deep.relics.list.includes("战地功勋")
    && deep.relics.hell === true && deep.relics.normal === false,
    JSON.stringify(deep.relics));
  check("25 射线死亡转移后，新目标仍带「射线」标记且渲染出专属徽章",
    deep.transfer.deadStatuses.indexOf("射线") === -1
    && deep.transfer.nextUid === "a1" && deep.transfer.nextStatus === true
    && deep.transfer.nextBadge === true, JSON.stringify(deep.transfer));

  // 26/27 310 二轮复查：施加者阵亡/离场时来源不丢、非法目标不消耗限定技
  const deep2 = await page.evaluate(() => {
    const W = window, S = W.TenriJaminSkills;
    W.BattleLog = { add: () => {} };
    const mk = (uid, side, extra) => Object.assign({ uid, side, name: uid, ref: uid,
      hp: 300, maxHp: 300, stats: { attack: 53, magic: 50, bloodlust: 1 },
      skills: [{ name: "卫星射线" }], hand: [], statuses: [], battleRelics: [] }, extra || {});
    const out = {};
    const run = remove => {
      const c = mk("c", "enemy", { name: "杰明", hp: 0, stats: { attack: 88, magic: 50, bloodlust: 1 } });
      const v = mk("v", "ally", { statuses: ["射线"],
        jaminRay: { sourceUid: "c", sourceSide: "enemy", sourceName: "杰明", attack: 53 } });
      const st = { battle: { allies: [v], enemies: remove ? [] : [c], turn: 9 }, log: [] };
      const hits = [];
      S.prepare(st, v, { directDamage: (s, t, amount, source, actor) => {
        hits.push({ amount, uid: actor?.uid ?? null, name: actor?.name ?? null,
          side: actor?.side ?? null, self: actor === v }); return { hpLoss: amount }; } });
      return hits[0] || null;
    };
    out.dead = run(false); out.removed = run(true);
    const j = mk("j", "enemy", { ai: "tenri_jamin" });
    const friend = mk("fr", "enemy", {}), foe = mk("fo", "ally", {});
    const st2 = { battle: { allies: [foe], enemies: [j, friend], turn: 11 }, log: [] };
    S.useSkillCard(st2, j, friend, { name: "卫星射线", jaminSatellite: true });
    out.illegal = { used: !!j.usedSatellite, ray: !!foe.jaminRay };
    S.useSkillCard(st2, j, foe, { name: "卫星射线", jaminSatellite: true });
    out.legal = { used: !!j.usedSatellite, ray: foe.jaminRay };
    return out;
  });
  check("26 施加者阵亡/离场：射线伤害仍有主（名字/阵营/uid），不伪造自己，88→53 快照回退正确",
    deep2.dead && deep2.dead.amount === 88 && deep2.dead.name === "杰明"
    && deep2.dead.side === "enemy" && !deep2.dead.self
    && deep2.removed && deep2.removed.amount === 53 && deep2.removed.name === "杰明"
    && !deep2.removed.self, JSON.stringify(deep2));
  check("27 卫星射线指定友方直接失败、限定技不消耗；再指定合法敌人才落标记并存施加者信息",
    deep2.illegal.used === false && deep2.illegal.ray === false
    && deep2.legal.used === true && !!deep2.legal.ray
    && deep2.legal.ray.sourceSide === "enemy" && deep2.legal.ray.sourceName === "j",
    JSON.stringify(deep2));

  check("28 全程零 JS 错误", errors.length === 0, errors.slice(0, 2).join(" | "));
  await browser.close();
  const failed = results.filter(r => !r.ok);
  console.log(`魔王军枪炮师杰明 · 实机矩阵  通过 ${results.length - failed.length} / ${results.length}`);
  failed.forEach(r => console.log(`  ❌ ${r.name}${r.detail ? " — " + r.detail : ""}`));
  process.exit(failed.length ? 1 : 0);
})().catch(e => { console.error("LIVE_FAIL", e); process.exit(1); });
