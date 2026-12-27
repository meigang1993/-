// 【魔王军枪炮师杰明】310 严格复查：三技能 + 两饰品「实际效果」vm 真实模块矩阵。
// 不靠静态字符串猜结论：真实加载产品源码，跑伤害属性 / 加成持久 / 徽章 / 点击 /
// 蓄力 / 摸牌 / 限定技 / 存储齐射 / AI 决策。REVERT=<组> 5 组精准打红。
const fs = require("fs");
const path = require("path");
const vm = require("vm");

const ROOT = path.resolve(__dirname, "..");
const DIR = path.join(ROOT, "src", "original");
const REVERT = process.env.REVERT || "";
const raw = p => fs.readFileSync(path.join(ROOT, p), "utf8");
const src = n => fs.readFileSync(path.join(DIR, n), "utf8");

const REPL = {
  badge: ["ui-battle-units-status.js", ': status === "射线" ? "射线"', ': status === "射线" ? "射"'],
  attr: ["tenri-jamin-core.js", '    damageTypes: ["thunder"], skipDamageModify: true, skipCriticalFx: true });',
    '    skipDamageModify: true, skipCriticalFx: true });'],
  merit: ["tenri-jamin-combat.js", '    actor.stats.attack = base.attack * times;',
    '    actor.tempAttack = (actor.tempAttack || 0) + base.attack;'],
  // 323：头像旁徽章已取消，反向验证改为「抽掉技能栏满点守门」。
  charge: ["battle-card-playability.js",
    'if (card.jaminMissile && (Number(actor.jaminCharge) || 0)',
    'if (false && card.jaminMissile && (Number(actor.jaminCharge) || 0)'],
  realtime: ["tenri-jamin-combat.js", '    const amount = Math.max(0, stat(caster, "attack"));',
    '    const amount = Math.max(0, Number(ray.attack) || 0);'],
  caster: ["tenri-jamin-combat.js", '    const caster = source || {', '    const caster = source;'],
  satTarget: ["tenri-jamin-core.js",
    '      ? (alive(target) && target.side !== actor.side ? target : null)',
    '      ? (alive(target) && target.side !== actor.side ? target : topHp(foesOf(state, actor)))'],
};
const EXPECT = { badge: ["M"], attr: ["M"], merit: ["M", "N"], charge: ["M"], realtime: ["M"], caster: ["M"], satTarget: ["M"] };
const patched = name => {
  let s = src(name);
  const r = REPL[REVERT];
  if (r && r[0] === name) {
    if (!s.includes(r[1])) throw new Error(`REVERT=${REVERT} 目标未命中：${r[1].slice(0, 60)}`);
    s = s.replace(r[1], r[2]);
  }
  return s;
};
const results = [];
const check = (g, n, ok, d = "") => results.push({ g, n, ok: !!ok, d });

const sandbox = {
  console, Math, Number, Array, Object, JSON, String, Set, Map, RegExp, Date,
  window: {}, document: null,
};
sandbox.window.window = sandbox.window;
const ctx = vm.createContext(sandbox);
const load = (name, text) => vm.runInContext(text, ctx, { filename: name });

try {
  // 真实依赖（改动点全部走 patched，REVERT 生效）
  load("card-utils.js", src("card-utils.js"));
  // 642 二轮抽出的共用 helper（jamin 命名空间）是 core/combat 的加载期依赖。
  load("battle-common-helpers.js", src("battle-common-helpers.js"));
  load("battle-damage-attributes.js", src("battle-damage-attributes.js"));
  load("battle-turn-state.js", src("battle-turn-state.js"));
  load("ui-battle-units-status.js", patched("ui-battle-units-status.js"));
  load("tenri-jamin-charge-icon.js", patched("tenri-jamin-charge-icon.js"));
  load("tenri-jamin-core.js", patched("tenri-jamin-core.js"));
  load("tenri-jamin-combat.js", patched("tenri-jamin-combat.js"));
  load("tenri-jamin-skills.js", src("tenri-jamin-skills.js"));

  // 最小外部依赖桩
  vm.runInContext(`
    window.BattleLog = { add: (s, t) => { (s.log ||= []).push(t); } };
    window.BattleLines = { skill: () => {} };
    window.RelicSystem = { hasEquipped: (_s, u, n) => (u?.battleRelics || []).includes(n) };
    window.EnemySkills = { addShock: (_s, t, n) => { t.shock = (t.shock || 0) + n; t.statuses ||= []; if (!t.statuses.includes("感电")) t.statuses.push("感电"); } };
    window.BattleCards = { put: () => {}, putMany: () => {}, syncStatusCards: () => {}, afterHandLost: () => {} };
    window.BattleCounterTriggers = { open: () => true };
    window.BattleAIHelpers = { topBy: (items, f) => items.slice().sort((a,b) => f(b)-f(a))[0] || null };
    window.__store = [];
    window.BattleCharacterCardStorage = {
      store: (_s, _u, cards, meta) => { window.__store.push(...cards.map(card => ({ card, ...meta }))); },
      take: (unit, filter) => { const hit = window.__store.filter(filter); window.__store = window.__store.filter(e => !filter(e)); return hit; },
      cardsOf: unit => window.__store.filter(e => e.ownerUid === unit.uid).map(e => e.card),
      count: unit => window.__store.filter(e => e.ownerUid === unit.uid).length,
      endTurn: () => {}, discardForDead: () => {}, clear: () => {}, release: () => {},
    };
    window.U = { esc: s => String(s ?? "") };
    window.__binds = null;
    window.__mk = (uid, side, hp, extra) => Object.assign({
      uid, side, name: uid, hp, maxHp: hp, intent: 1,
      stats: { attack: 53, magic: 50, bloodlust: 1 }, skills: [],
      hand: [], statuses: [], block: 0,
    }, extra || {});
  `, ctx);

  vm.runInContext(`window.__src = ${JSON.stringify({
    gate: patched("battle-card-playability.js"),
    data: patched("data-tenri-institute-enemies.js"),
    status: patched("ui-battle-units-status.js"),
    icon: patched("tenri-jamin-charge-icon.js"),
  })};`, ctx);
  const R = vm.runInContext(`(() => {
    const W = window, S = W.TenriJaminSkills, Attr = W.BattleDamageAttributes;
    const out = {};

    // ---- M 三技能 + 两饰品静态可观测的实际效果 ----
    // 1) 离子导弹：真实 useSkillCard 捕获伤害载荷与感电，验证雷属性 + 全体 + 蓄力清零
    const j = W.__mk("j", "enemy", 700, { ai: "tenri_jamin", jaminCharge: 4,
      skills: [{ name: "潜能爆发" }, { name: "离子导弹" }, { name: "卫星射线" }] });
    const a1 = W.__mk("a1", "ally", 300), a2 = W.__mk("a2", "ally", 200);
    const st = { battle: { allies: [a1, a2], enemies: [j], turn: 1 }, log: [] };
    const missileHits = [];
    S.useSkillCard(st, j, j, { name: "离子导弹", jaminMissile: true, _jaminMissile: true },
      { damage: { directDamage: (s, t, amount, source, actor, delay, card) => {
        missileHits.push({ target: t.uid, amount, card }); return { hpLoss: amount }; } } });
    out.missile = { hits: missileHits.length, amounts: missileHits.map(x => x.amount),
      types: missileHits.map(x => Attr.resolve(x.card, "离子导弹", null)),
      shocks: [a1.shock, a2.shock], charge: j.jaminCharge };

    // 2) 卫星射线：限定技只一次、标记落 statuses、伤害为雷属性
    const before = a1.statuses.slice();
    S.useSkillCard(st, j, a2, { name: "卫星射线", jaminSatellite: true });
    const rayMarked = st.battle.allies.concat(st.battle.enemies).find(u => u.jaminRay);
    S.useSkillCard(st, j, a1, { name: "卫星射线", jaminSatellite: true });
    out.satellite = { before, marked: rayMarked?.uid,
      status: rayMarked?.statuses.includes("射线"),
      rayCount: st.battle.allies.concat(st.battle.enemies).filter(u => u.jaminRay).length,
      used: !!j.usedSatellite };

    // 3) 射线徽章：真实 statusIcons 渲染
    out.badge = W.GameUIBattleUnitStatus(W.U).statusIcons(rayMarked);

    // 4) 射线每回合伤害：施加者攻击力翻倍后是否同步放大 + 载荷雷属性
    const rayHits = [];
    const fakeDamage = { directDamage: (s, t, amount, source, actor, delay, card) => {
      rayHits.push({ amount, card, actorUid: actor?.uid ?? null }); return { hpLoss: amount }; } };
    S.prepare(st, rayMarked, fakeDamage);
    j.stats.attack = 106;
    S.prepare(st, rayMarked, fakeDamage);
    out.rayTick = { amounts: rayHits.map(x => x.amount),
      types: rayHits.map(x => Attr.resolve(x.card, "卫星射线", null)),
      actorUids: rayHits.map(x => x.actorUid) };

    // 5) 战地功勋：两次实体牌击杀线性叠加，且跨回合不清零
    const killer = W.__mk("k", "ally", 100, { stats: { attack: 30, magic: 25, bloodlust: 1 },
      battleRelics: ["战地功勋"] });
    const entity = { name: "杀（普攻）", type: "slash", virtual: false };
    S.afterDamage(st, killer, { name: "X", hp: 0 }, entity, 100);
    const afterOne = [killer.stats.attack, killer.stats.magic, killer.jaminMeritStacks];
    S.afterDamage(st, killer, { name: "Y", hp: 0 }, entity, 100);
    const afterTwo = [killer.stats.attack, killer.stats.magic, killer.jaminMeritStacks];
    W.BattleTurnState.resetBeginTurn(killer, st.battle, 1);
    const afterReset = [killer.stats.attack, killer.stats.magic, killer.tempAttack, killer.tempMagic];
    W.BattleTurnState.cleanupTurn(st.battle, killer, true, [killer]);
    const afterCleanup = [killer.stats.attack, killer.stats.magic];
    out.merit = { afterOne, afterTwo, afterReset, afterCleanup };

    // 6) 火龙火箭筒：结束阶段存全部杀牌（敌方 ≥3 才发动）、准备阶段弃置 + 火属性全体伤害
    const holder = W.__mk("h", "enemy", 100, { battleRelics: ["火龙火箭筒"],
      hand: [
        { name: "杀（普攻）", type: "slash", virtual: false },
        { name: "杀（普攻）", type: "slash", virtual: false },
        { name: "杀（普攻）", type: "slash", virtual: false },
      ] });
    const foe1 = W.__mk("f1", "ally", 100), foe2 = W.__mk("f2", "ally", 100);
    const st2 = { battle: { allies: [foe1, foe2], enemies: [holder], turn: 2 }, log: [] };
    S.endTurn(st2, holder);
    const stored = W.BattleCharacterCardStorage.count(holder);
    const rocketHits = [];
    S.prepare(st2, holder, { directDamage: (s, t, amount, source, actor, delay, card) => {
      rocketHits.push({ target: t.uid, amount, card }); return { hpLoss: amount }; } });
    out.rocket = { stored, handAfter: holder.hand.length,
      storedAfter: W.BattleCharacterCardStorage.count(holder),
      hits: rocketHits.length, amounts: rocketHits.map(x => x.amount),
      types: rocketHits.map(x => Attr.resolve(x.card, "火龙火箭筒", null)) };

    // 7) 潜能爆发：摸 X 张（X=手里杀牌数）+ 重置淫气 + 同回合限一次
    const pot = W.__mk("p", "enemy", 100, { intent: 0, hand: [
      { name: "杀（普攻）", type: "slash", virtual: false },
      { name: "杀（普攻）", type: "slash", virtual: false },
      { name: "闪", type: "response", virtual: false },
    ] });
    const drawn = [];
    const st3 = { battle: { allies: [], enemies: [pot], turn: 5 }, log: [] };
    S.useSkillCard(st3, pot, pot, { name: "潜能爆发", jaminPotential: true },
      { deps: { draw: (u, n) => { drawn.push(n); for (let i = 0; i < n; i++) u.hand.push({ name: "摸牌" }); } } });
    const first = { drawn: drawn.slice(), intent: pot.intent, turn: pot.usedPotentialTurn };
    S.useSkillCard(st3, pot, pot, { name: "潜能爆发", jaminPotential: true },
      { deps: { draw: (u, n) => { drawn.push(n); } } });
    out.potential = { first, secondDrawn: drawn.length, finalIntent: pot.intent };

    // 8) 勾玉徽章：敌方纯展示、玩家侧满点可点，且绑定代码存在
    // 323：勾玉 SVG 只在技能栏按钮里，头像旁无徽章；技能卡满点守门是唯一入口。
    const svg = W.TenriJaminChargeIcon.svg();
    out.charge = {
      svgOnly: /^<svg class="jamin-magatama"/.test(svg)
        && typeof W.TenriJaminChargeIcon.badge === "undefined",
      noAvatarBadge: !/chargeBadge/.test(W.__src.status)
        && !/jamin-charge-skill/.test(W.__src.icon),
      skillCard: W.__src.data.includes('card: { name: "离子导弹", type: "skill", jaminMissile: true'),
      gate: W.__src.gate.includes('if (card.jaminMissile && (Number(actor.jaminCharge) || 0)')
        && W.__src.gate.includes('TenriJaminSkills?.MAX_CHARGE ?? 4'),
    };

    // 9) AI 四级决策
    const aiActor = W.__mk("ai", "enemy", 700, { ai: "tenri_jamin",
      intent: 1, skills: [{ name: "潜能爆发" }, { name: "离子导弹" }, { name: "卫星射线" }],
      hand: [{ name: "蓄力", type: "tactic", charge: true }, { name: "杀（普攻）", type: "slash" }] });
    const aiFoes = [W.__mk("x1", "ally", 100), W.__mk("x2", "ally", 500)];
    const canPlay = () => true;
    const aiCtx = { slashTarget: () => aiFoes[0], slashScore: () => 40 };
    const ai1 = S.aiMove(st, aiActor, [aiActor], aiFoes, aiActor.hand, canPlay, aiCtx);
    aiActor.usedSatellite = true; aiActor.jaminCharge = 4;
    const ai2 = S.aiMove(st, aiActor, [aiActor], aiFoes, aiActor.hand, canPlay, aiCtx);
    aiActor.jaminCharge = 0; aiActor.intent = 0;
    const ai3 = S.aiMove(st, aiActor, [aiActor], aiFoes, aiActor.hand, canPlay, aiCtx);
    aiActor.intent = 1;
    const ai4 = S.aiMove(st, aiActor, [aiActor], aiFoes, aiActor.hand, canPlay, aiCtx);
    out.ai = { a1: ai1?.card?.name, a1Target: ai1?.target?.uid,
      a2: ai2?.card?.name, a3: ai3?.card?.name, a4: ai4?.card?.name };

    // 10) 施加者阵亡 / 离场：射线伤害仍要有主，不能无名、不能伪造自己
    const casterCases = [];
    const mkCase = (removeCaster) => {
      const c = W.__mk("c", "enemy", 0, { name: "杰明", stats: { attack: 88, magic: 50, bloodlust: 1 },
        skills: [{ name: "卫星射线" }] });
      const v = W.__mk("v2", "ally", 200, { statuses: ["射线"],
        jaminRay: { sourceUid: "c", sourceSide: "enemy", sourceName: "杰明", attack: 53 } });
      const s = { battle: { allies: [v], enemies: removeCaster ? [] : [c], turn: 9 }, log: [] };
      const hits = [];
      S.prepare(s, v, { directDamage: (st, t, amount, source, actor, delay, card) => {
        hits.push({ amount, actorUid: actor?.uid ?? null, actorName: actor?.name ?? null,
          actorSide: actor?.side ?? null, actorIsVictim: actor === v }); return { hpLoss: amount }; } });
      return hits[0] || null;
    };
    casterCases.push({ tag: "deadInArray", hit: mkCase(false) });
    casterCases.push({ tag: "removed", hit: mkCase(true) });
    out.caster = casterCases;

    // 11) 卫星射线：非法目标不消耗限定技，合法目标才落标记并存施加者信息
    const sj = W.__mk("sj", "enemy", 700, { ai: "tenri_jamin",
      skills: [{ name: "卫星射线" }] });
    const friend = W.__mk("fr", "enemy", 100);
    const foe = W.__mk("fo", "ally", 300);
    const sf = { battle: { allies: [foe], enemies: [sj, friend], turn: 11 }, log: [] };
    S.useSkillCard(sf, sj, friend, { name: "卫星射线", jaminSatellite: true });
    const afterIllegal = { used: !!sj.usedSatellite, ray: !!foe.jaminRay };
    S.useSkillCard(sf, sj, foe, { name: "卫星射线", jaminSatellite: true });
    out.satTarget = { afterIllegal, used: !!sj.usedSatellite,
      ray: foe.jaminRay ? { sourceUid: foe.jaminRay.sourceUid,
        sourceSide: foe.jaminRay.sourceSide, sourceName: foe.jaminRay.sourceName } : null };
    return out;
  })()`, ctx);


  // ---- M 断言 ----
  check("M", "M1 离子导弹满 4 全体雷伤 + 各 1 层感电 + 蓄力清零 + damageTypes=thunder",
    R.missile.hits === 2 && R.missile.amounts.every(a => a === 53)
    && R.missile.types.every(t => JSON.stringify(t) === '["thunder"]')
    && R.missile.shocks.every(s => s === 1) && R.missile.charge === 0,
    JSON.stringify(R.missile));
  check("M", "M2 卫星射线限定技只一次、标记写入 statuses（徽章可读）",
    R.satellite.status === true && R.satellite.rayCount === 1
    && R.satellite.used === true, JSON.stringify(R.satellite));
  check("M", "M3 卫星射线有专属标记徽章（双字 + ray-mark + 效果说明）",
    /ray-mark/.test(R.badge) && />射线</.test(R.badge)
    && /每回合准备阶段受到施加者攻击力的雷属性伤害/.test(R.badge),
    R.badge.slice(0, 260));
  check("M", "M4 射线每回合伤害跟随施加者实时攻击力、载荷为雷属性、来源不伪造自己",
    JSON.stringify(R.rayTick.amounts) === "[53,106]"
    && R.rayTick.types.every(t => JSON.stringify(t) === '["thunder"]')
    && R.rayTick.actorUids.every(u => u === "j"), JSON.stringify(R.rayTick));
  check("M", "M5 323 离子导弹只走技能栏点击：SVG 单一源 / 头像旁无徽章 / 技能卡 + 满点守门",
    R.charge.svgOnly && R.charge.noAvatarBadge
    && R.charge.skillCard && R.charge.gate,
    JSON.stringify(R.charge));
  check("M", "M6 火龙火箭筒：敌方 ≥3 存牌、准备阶段弃置并对全体造成火属性伤害",
    R.rocket.stored === 3 && R.rocket.handAfter === 0
    && R.rocket.storedAfter === 0 && R.rocket.hits === 2
    && R.rocket.amounts.every(a => a === 53)
    && R.rocket.types.every(t => JSON.stringify(t) === '["fire"]'),
    JSON.stringify(R.rocket));
  check("M", "M7 潜能爆发摸 X=2 张、重置淫气、同回合限一次",
    JSON.stringify(R.potential.first.drawn) === "[2]" && R.potential.first.intent === 1
    && R.potential.first.turn === 5 && R.potential.secondDrawn === 1
    && R.potential.finalIntent === 1, JSON.stringify(R.potential));
  check("M", "M8 AI 四级：卫星射线最高血 → 满 4 导弹 → 淫气耗尽潜能爆发 → 蓄力",
    R.ai.a1 === "卫星射线" && R.ai.a1Target === "x2"
    && R.ai.a2 === "离子导弹" && R.ai.a3 === "潜能爆发"
    && R.ai.a4 === "蓄力", JSON.stringify(R.ai));

  // ---- N 战地功勋跨回合持久 ----
  check("N", "N1 战地功勋 +100% 落基础 stats：两次击杀 ×3、resetBeginTurn / cleanupTurn 后不蒸发",
    JSON.stringify(R.merit.afterOne) === "[60,50,1]"
    && JSON.stringify(R.merit.afterTwo) === "[90,75,2]"
    && JSON.stringify(R.merit.afterReset) === "[90,75,0,0]"
    && JSON.stringify(R.merit.afterCleanup) === "[90,75]", JSON.stringify(R.merit));

  check("M", "M9 施加者阵亡/离场：射线伤害仍有主（uid/名字/阵营），不伪造被标记者自己，数值取实时或快照",
    R.caster.length === 2
    && R.caster[0].hit && R.caster[0].hit.amount === 88
    && R.caster[0].hit.actorUid === "c" && R.caster[0].hit.actorName === "杰明"
    && R.caster[0].hit.actorSide === "enemy" && !R.caster[0].hit.actorIsVictim
    && R.caster[1].hit && R.caster[1].hit.amount === 53
    && R.caster[1].hit.actorUid === "c" && R.caster[1].hit.actorName === "杰明"
    && R.caster[1].hit.actorSide === "enemy" && !R.caster[1].hit.actorIsVictim,
    JSON.stringify(R.caster));
  check("M", "M10 卫星射线非法目标（友方）不消耗限定技、不落标记；合法目标才落并存 sourceSide/sourceName",
    R.satTarget.afterIllegal.used === false && R.satTarget.afterIllegal.ray === false
    && R.satTarget.used === true && R.satTarget.ray
    && R.satTarget.ray.sourceUid === "sj" && R.satTarget.ray.sourceSide === "enemy"
    && R.satTarget.ray.sourceName === "sj", JSON.stringify(R.satTarget));
} catch (e) {
  check("M", "M0 vm 链路", false, String(e && e.stack || e).slice(0, 300));
}

const failed = results.filter(r => !r.ok);
const flat = results.reduce((m, r) => (m[r.g] = (m[r.g] || 0) + 1, m), {});
console.log(`杰明技能/饰品实际效果 · 310 严格检查  通过 ${results.length - failed.length} / ${results.length}（${Object.keys(flat).length} 组）`);
failed.forEach(r => console.log(`  ❌ ${r.g} ${r.n}${r.d ? " — " + r.d : ""}`));
if (REVERT) {
  const want = EXPECT[REVERT] || [];
  const own = failed.filter(r => want.includes(r.g)).length;
  const other = failed.filter(r => !want.includes(r.g)).length;
  console.log(`REVERT=${REVERT} ${own > 0 && other === 0 ? "OK" : "IMPRECISE"} own=${own} other=${other}`);
  process.exit(own > 0 && other === 0 ? 0 : 1);
}
process.exit(failed.length ? 1 : 0);
