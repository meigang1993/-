// 326 严格检查：梦红判取消跳过 / 帕琦琦 AI 响应牌决策 / 敏感标记实际效果。
// vm 真实装配核心模块 + 看破链 + 自动闪链，静态契约覆盖描述副本与挂点。
const fs = require("fs");
const path = require("path");
const vm = require("vm");
const ROOT = path.resolve(__dirname, "..");
const REVERT = process.env.REVERT || "";
const raw = p => fs.readFileSync(path.join(ROOT, p), "utf8");

const REPL = {
  dreamSkipBack: ["src/original/tenri-pakiki-combat.js",
    '      const amount = C.pleasureAmount(state, unit, stat(pakiki, "magic"));',
    '      unit.skipPlayPhase = true; unit.skipPlayReason = "快乐梦境";\n      const amount = C.pleasureAmount(state, unit, stat(pakiki, "magic"));'],
  sensitiveBack: ["src/original/tenri-pakiki-cards.js",
    '    const amount = C.pleasureAmount(state, target, stat(actor, "magic"));',
    '    const amount = Math.max(0, stat(actor, "magic"));'],
  redSensitiveBack: ["src/original/tenri-pakiki-combat.js",
    '      const amount = C.pleasureAmount(state, unit, stat(pakiki, "magic"));',
    '      const amount = Math.max(0, stat(pakiki, "magic"));'],
  blackSensitiveBack: ["src/original/tenri-pakiki-combat.js",
    '      const amount = C.pleasureAmount(state, pakiki, stat(unit, "attack"));',
    '      const amount = Math.max(0, stat(unit, "attack"));'],
  deadMarkBack: ["src/original/tenri-pakiki-cards.js",
    "    if (result?.hpLoss > 0 && alive(target)) {\n      target.pakikiSensitive = 2;",
    "    if (true) {\n      target.pakikiSensitive = 2;"],
  aiDreamBack: ["src/original/tenri-pakiki-ai-response.js",
    "if (window.TenriPakikiCombat?.dreamVoidsCard?.(state, actor, target, card))",
    "if (false && window.TenriPakikiCombat?.dreamVoidsCard?.(state, actor, target, card))"],
  aiAoeBack: ["src/original/tenri-pakiki-ai-response.js",
    "if (isAoe(card) && !allySupport(state, pakiki)) return false;",
    "if (false && isAoe(card) && !allySupport(state, pakiki)) return false;"],
  counterCallBack: ["src/original/battle-card-counter-interactions.js",
    '    if (window.TenriPakikiSkills?.allowResponse?.(\n      state, actor, target, card, "counter") === false) return false;',
    "    void 0;"],
  dodgeCallBack: ["src/original/battle-damage-resolution.js",
    '      const pakikiSkip = window.TenriPakikiSkills?.allowResponse?.(\n        state, effectiveActor || actor, target, effectiveCard, "dodge") === false;',
    "      const pakikiSkip = false;"],
  docBack: ["docs/05-怪物与怪物技能与饰品.txt", "326 口径", ""],
};
const EXPECT = {
  dreamSkipBack: ["A"], sensitiveBack: ["C"], redSensitiveBack: ["C"],
  blackSensitiveBack: ["C"], deadMarkBack: ["C"], aiDreamBack: ["B"],
  aiAoeBack: ["B"], counterCallBack: ["B", "D"], dodgeCallBack: ["B", "D"],
  docBack: ["D"],
};
function src(rel) {
  let s = raw(rel);
  if (REVERT && REPL[REVERT] && REPL[REVERT][0] === rel) {
    const [, from, to] = REPL[REVERT];
    if (!s.includes(from)) throw new Error(`REVERT 锚点未命中 ${rel}: ${from.slice(0, 60)}`);
    s = s.replace(from, to, 1);
  }
  return s;
}
const results = [];
const check = (g, n, ok, d) => results.push({ g, n, ok: !!ok, d });

// ---------------- vm 真实装配 ----------------
const ctx = { console, setTimeout, clearTimeout };
ctx.window = ctx; ctx.globalThis = ctx; vm.createContext(ctx);
const logs = [];
ctx.BattleLog = { add: (s, t) => logs.push(t) };
ctx.BattleLines = { skill: () => {} };
ctx.RelicSystem = { hasEquipped: () => false };
ctx.BattleCards = {
  putMany: () => {}, put: () => {}, syncStatusCards: () => {},
  afterHandLost: () => {}, queueResponse: () => {},
  visibleHandCount: u => (u?.hand || []).length,
};
ctx.BattlePileStats = { reshuffle: () => {} };
ctx.BattleStatusCardTriggers = {
  drawJudge: (state, unit) => {
    const card = unit.deck.pop() || { suit: "♠", name: "判定" };
    return { card, success: true };
  },
};
ctx.BattleStatus = { mark: () => {} };
ctx.CardUtils = {
  isKillCard: c => c?.type === "slash" || /杀$/.test(c?.name || ""),
  isSingleKill: c => !!c && c.type === "slash" && !c.sweep,
  isCounterableTactic: c => !!(c?.type === "tactic" && !c?.ignoreResponse),
  isGroupTargetCard: c => !!(c?.sweep || c?.allTargets || c?.aoeLineShown),
  convertAs: (name, cost, extra) => ({ name, suit: cost?.suit, ...extra }),
};
ctx.GameRandom = { sample: a => a[0], id: () => "x", value: () => 0.5 };
ctx.BattleSystem = { useVirtualKill: () => {}, directDamage: () => {} };
ctx.RuinsRelicEffects = { missileLauncherBlock: () => true };
ctx.BattleWhiteLolita = () => ({ triggerWhiteLolita: () => {} });
ctx.BattleDamageResolutionModifiers = () => ({
  compute: (state, target, amount, source, actor) => ({
    amount, source, actor, effectiveActor: actor,
    tsBlocked: false, tsInStopped: false,
  }),
});
for (const f of [
  "src/original/tenri-pakiki-core-helpers.js",
  "src/original/tenri-pakiki-core.js",
  "src/original/tenri-pakiki-cards.js",
  "src/original/tenri-pakiki-combat.js",
  "src/original/tenri-pakiki-ai-response.js",
  "src/original/tenri-pakiki-skills.js",
  "src/original/battle-card-counter-interactions.js",
  "src/original/battle-damage-resolution.js",
]) vm.runInContext(src(f), ctx, { filename: f });

const S = ctx.window.TenriPakikiSkills;
const mk = (uid, side, extra = {}) => Object.assign({
  uid, side, name: uid, ref: uid, hp: 300, maxHp: 300, block: 0, intent: 2,
  gender: "female", stats: { attack: 40, magic: 52, speed: 30, maxHp: 300,
    bloodlust: 2, handLimit: 5 },
  hand: [], deck: [], discard: [], consumed: [], statuses: [], battleRelics: [],
}, extra);
const mkState = (allies, enemies, extra = {}) => ({ log: [], battle: Object.assign({
  allies, enemies, turn: 7, phase: 4, activeUid: allies[0]?.uid,
  locked: false, animQueue: [], played: [], combo: 0 }, extra) });
const pakiki = (extra = {}) => mk("p", "enemy",
  Object.assign({ ref: "tenri_pakiki", name: "帕琦琦" }, extra));

// ---------------- A 梦红判：只伤害、不跳过 ----------------
{
  const p = pakiki();
  const a = mk("a", "ally", { deck: [{ name: "红判", suit: "♥" }],
    pakikiDream: { sourceUid: "p", sourceSide: "enemy", sourceName: "帕琦琦" },
    statuses: ["梦"] });
  const st = mkState([a], [p]); ctx.state = st; logs.length = 0;
  const hits = [];
  S.prepare(st, a, { directDamage: (ss, t, amt) => hits.push({ uid: t.uid, amt }) });
  check("A", "A1 326 红判只造成魔力值快乐伤害，不写任何跳过字段",
    hits.length === 1 && hits[0].uid === "a" && hits[0].amt === 52
    && !a.skipPlayPhase && !a.skipPlayReason && a.pakikiDreamSkipTurn === undefined,
    { hits, skip: !!a.skipPlayPhase, reason: a.skipPlayReason });
  check("A", "A2 红判后「梦」标记仍在、战报不再写「跳过其出牌阶段」",
    !!a.pakikiDream && a.statuses.includes("梦")
    && !logs.some(t => /跳过其出牌阶段/.test(t)), logs.slice());
  check("A", "A3 源码描述四处 + 徽章 tip 均不含「跳过出牌阶段」",
    !/跳过其出牌阶段|并跳过出牌阶段/.test(raw("src/original/data-tenri-institute-enemies.js"))
    && !/跳过出牌阶段/.test(raw("docs/05-怪物与怪物技能与饰品.txt").split("\n")
      .find(l => l.includes("⚔️【快乐梦境】")) || "")
    && !/跳过出牌阶段/.test(raw("docs/12-新副本素材-废墟沙城.txt").split("\n")
      .find(l => l.includes("⚔️【快乐梦境】")) || "")
    && !/跳过出牌阶段/.test(raw("src/original/ui-battle-units-status.js").split("\n")
      .find(l => l.includes('status === "梦"')) || ""));
}

// ---------------- B 帕琦琦 AI 响应牌决策 ----------------
{
  const p = pakiki();
  const mate = mk("mate", "enemy");
  const a = mk("a", "ally");
  const st = mkState([a], [p]); ctx.state = st;
  const single = { name: "杀（普攻）", type: "slash" };
  const aoe = { name: "机枪扫杀", type: "slash", sweep: true, targetless: true };
  const R = {};
  // ① 出牌者带梦 + 单体打帕琦琦 → 梦会无效化，不响应
  a.pakikiDream = { sourceUid: "p" };
  R.dreamVoid = S.allowResponse(st, a, p, single, "counter");
  // ② 同样带梦但打的是帕琦琦队友（不会被无效化）→ 放行
  R.dreamOther = S.allowResponse(st, a, mate, single, "counter");
  // ③ 不带梦 → 放行
  delete a.pakikiDream;
  R.noDream = S.allowResponse(st, a, p, single, "counter");
  // ④ AOE + 帕琦琦方有其它存活友方 → 放行（值得保护全队）
  st.battle.enemies = [p, mate];
  R.aoeWithAlly = S.allowResponse(st, a, p, aoe, "counter");
  // ⑤ AOE + 帕琦琦孤身 → 留牌不响应
  st.battle.enemies = [p];
  R.aoeAlone = S.allowResponse(st, a, p, aoe, "counter");
  // ⑥ 帕琦琦不在场（其它副本）→ 一律放行
  st.battle.enemies = [mk("other", "enemy")];
  R.noPakiki = S.allowResponse(st, a, st.battle.enemies[0], aoe, "counter");
  check("B", "B1 梦无效化的牌不打响应牌、其它场景放行",
    R.dreamVoid === false && R.dreamOther === true && R.noDream === true
    && R.noPakiki === true, R);
  check("B", "B2 AOE 按帕琦琦方其它存活友方决定响应牌",
    R.aoeWithAlly === true && R.aoeAlone === false, R);
  // 真实看破链：counterTactic 端到端
  const counterLogs = [];
  const M = ctx.window.BattleCardCounterInteractions(
    { nextAnim: () => 1 }, { useCard: () => {} },
    { log: (s, t) => counterLogs.push(t) });
  const tactic = { name: "迷雾", type: "tactic" };
  const setup = (dream, alone) => {
    const p2 = pakiki({ hand: [{ name: "看破", type: "response", counterTactic: true }] });
    const enemies = alone ? [p2] : [p2, mate];
    const s = mkState([a], enemies); ctx.state = s;
    if (dream) a.pakikiDream = { sourceUid: "p2" }; else delete a.pakikiDream;
    counterLogs.length = 0;
    const ok = M.counterTactic(s, a, p2, tactic);
    return { ok, used: counterLogs.some(t => /使用看破/.test(t)),
      hand: p2.hand.length };
  };
  const c1 = setup(true, false), c2 = setup(false, false);
  check("B", "B3 真实 counterTactic：带梦无效化不用看破，不带梦正常用",
    c1.ok === false && c1.used === false && c1.hand === 1
    && c2.ok === true && c2.used === true && c2.hand === 0, { c1, c2 });
  // 真实自动闪链：BattleDamageResolution.resolveDamage
  let autoDodges = 0, hits = 0;
  const D = ctx.window.BattleDamageResolution({
    deps: { isKillCard: c => c?.type === "slash" },
    utils: { queueAttackAnim: () => {} },
    needsResponse: c => c?.type === "slash",
    canDodge: (c, resp) => resp?.name === "闪",
    getResponseApi: () => ({
      shouldManualDodge: () => false,
      queueManualDodge: () => {},
      autoDodge: () => { autoDodges += 1; return true; },
    }),
    getHitWithoutDodge: () => () => { hits += 1; return { dodged: false, hpLoss: 10 }; },
  });
  const flash = (dream) => {
    autoDodges = 0; hits = 0;
    const p3 = pakiki({ hand: [{ name: "闪", type: "response" }] });
    const s = mkState([a], [p3]); ctx.state = s;
    if (dream) a.pakikiDream = { sourceUid: "p3" }; else delete a.pakikiDream;
    D.resolveDamage(s, p3, 30, "杀", a, { name: "杀（普攻）", type: "slash" });
    return { autoDodges, hits };
  };
  const d1 = flash(true), d2 = flash(false);
  check("B", "B4 真实自动闪：梦无效化的牌不打【闪】，普通杀正常打",
    d1.autoDodges === 0 && d1.hits === 1
    && d2.autoDodges === 1 && d2.hits === 0, { d1, d2 });
}

// ---------------- C 敏感标记实际效果 ----------------
{
  const p = pakiki();
  // ①【淫杀】：第一击 52 并挂敏感 2，第二击翻倍 104
  const a = mk("a", "ally");
  const st = mkState([a], [p]); ctx.state = st;
  const hits = [];
  // 335：实体【淫杀】走统一伤害链，vm 夹具补 damage stub（返回 hpLoss 供敏感门控）。
  const api = { damage: (ss, t, amt) => { hits.push(amt); return { hpLoss: amt }; },
    directDamage: (ss, t, amt) => hits.push(amt) };
  S.usePleasureKill(st, p, a, { name: "淫杀", pleasureKill: true }, api);
  S.usePleasureKill(st, p, a, { name: "淫杀", pleasureKill: true }, api);
  check("C", "C1 【淫杀】首次 52 挂敏感 2、二次翻倍 104",
    JSON.stringify(hits) === "[52,104]" && a.pakikiSensitive === 2
    && a.statuses.includes("敏感"), hits);
  // ② 快乐梦境红判对敏感目标翻倍（此前不翻）
  const red = mk("red", "ally", { hp: 300, pakikiSensitive: 2,
    deck: [{ name: "红判", suit: "♥" }],
    pakikiDream: { sourceUid: "p", sourceName: "帕琦琦" }, statuses: ["梦", "敏感"] });
  const st2 = mkState([red], [p]); ctx.state = st2;
  const redHits = [];
  S.prepare(st2, red, { directDamage: (ss, t, amt) => redHits.push(amt) });
  // ③ 黑判：帕琦琦带敏感时对她的反噬翻倍
  const p2 = pakiki({ pakikiSensitive: 2, statuses: ["敏感"] });
  const black = mk("black", "ally", { deck: [{ name: "黑判", suit: "♠" }],
    pakikiDream: { sourceUid: "p", sourceName: "帕琦琦" }, statuses: ["梦"] });
  const st3 = mkState([black], [p2]); ctx.state = st3;
  const blackHits = [];
  S.prepare(st3, black, { directDamage: (ss, t, amt) => blackHits.push(amt) });
  check("C", "C2 326 快乐梦境红判 52→104、黑判 40→80，与描述「快乐属性伤害翻倍」一致",
    JSON.stringify(redHits) === "[104]" && JSON.stringify(blackHits) === "[80]",
    { redHits, blackHits });
  // ④ 敏感计时 + 阵亡不挂标记
  const t = mk("t", "ally", { pakikiSensitive: 2, statuses: ["敏感"], hand: [] });
  const st4 = mkState([t], [p]); ctx.state = st4;
  S.prepare(st4, t, { directDamage: () => {} });
  S.prepare(st4, t, { directDamage: () => {} });
  const victim = mk("v", "ally", { hp: 10 });
  const st5 = mkState([victim], [p]); ctx.state = st5;
  S.usePleasureKill(st5, p, victim, { name: "淫杀", pleasureKill: true },
    { damage: (ss, target, amt) => { target.hp -= amt; return { hpLoss: amt }; } });
  check("C", "C3 敏感 2 回合递减归零并清徽章；被【淫杀】打死的目标不挂敏感",
    t.pakikiSensitive === 0 && !t.statuses.includes("敏感")
    && victim.hp <= 0 && !victim.pakikiSensitive
    && !victim.statuses.includes("敏感"),
    { left: t.pakikiSensitive, dead: { hp: victim.hp, mark: victim.pakikiSensitive } });
}

// ---------------- D 静态契约 ----------------
{
  const counter = raw("src/original/battle-card-counter-interactions.js");
  const dodge = raw("src/original/battle-damage-resolution.js");
  const manifest = JSON.parse(raw("tools/publish-bundles.json"));
  const skillsBundle = manifest["battle-skills"]?.files || manifest["battle-skills"] || [];
  const notice = raw("src/original/update-notice-recent.js");
  const diary = raw("docs/开发日记.md");
  const agents = raw(".ohmyagent/AGENTS.md");
  const d05 = src("docs/05-怪物与怪物技能与饰品.txt");
  check("D", "D1 两条响应链都接入 allowResponse，自动闪连神速之翼兜底一起拦",
    /allowResponse\?\.\([\s\S]{0,120}"counter"/.test(counter)
    && /allowResponse\?\.\([\s\S]{0,120}"dodge"/.test(dodge)
    && (dodge.match(/!pakikiSkip/g) || []).length >= 2);
  check("D", "D2 AI 模块登记 manifest / runtime-globals / 聚合层导出且在 combat 之前装配",
    skillsBundle.includes("tenri-pakiki-ai-response.js")
    && skillsBundle.indexOf("tenri-pakiki-ai-response.js") < skillsBundle.indexOf("tenri-pakiki-skills.js")
    && /TenriPakikiAIResponse/.test(raw("src/original/runtime-globals.js"))
    && /allowResponse: \(\.\.\.args\)/.test(raw("src/original/tenri-pakiki-skills.js")));
  check("D", "D3 326 口径写入 docs/05 / 公告（仍 149 行）/ 开发日记 / AGENTS",
    /326 口径/.test(d05) && /326 调整/.test(notice)
    && notice.trimEnd().split("\n").length === 149
    && /§326/.test(diary) && /326/.test(agents));
  check("D", "D4 QA 目录登记 326 护栏与实机",
    /check-tenri-pakiki-326\.js/.test(raw("tools/qa-test-catalog.js"))
    && /test-tenri-pakiki-326-live\.js/.test(raw("tools/qa-test-catalog.js")));
}

const failed = results.filter(r => !r.ok);
console.log(`326 梦/AI/敏感 严格检查  通过 ${results.length - failed.length} / ${results.length}`);
failed.forEach(r => console.log(`  ❌ ${r.g} ${r.n}${r.d ? " — " + JSON.stringify(r.d) : ""}`));
if (REVERT) {
  const want = EXPECT[REVERT] || [];
  const own = failed.filter(r => want.includes(r.g)).length;
  const other = failed.filter(r => !want.includes(r.g)).length;
  console.log(`REVERT=${REVERT} ${own >= 1 && !other ? "PRECISE_OK" : "IMPRECISE"} own=${own} other=${other}`);
  process.exit(own >= 1 && !other ? 0 : 1);
}
process.exit(failed.length ? 1 : 0);
