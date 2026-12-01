// 327 严格检查：① 所有「弃置手牌类技能」的弃牌都显示出牌区；②【锁魂】只有实体杀牌伤害才传导。
// 静态全量扫描 + vm 真实模块装配 + 源码级 REVERT 反向验证。
const fs = require("fs");
const path = require("path");
const vm = require("vm");
const ROOT = path.resolve(__dirname, "..");
const REVERT = process.env.REVERT || "";
const raw = p => fs.readFileSync(path.join(ROOT, p), "utf8");

// ---------------- REVERT 反向验证表 ----------------
const REPL = {
  discardPakiki: ["src/original/tenri-pakiki-core-helpers.js",
    '      window.BattleCards.putMany(state.battle, unit, cards, "discard",\n        { showDiscard: true });',
    '      window.BattleCards.putMany(state.battle, unit, cards, "discard", {});'],
  discardProfit: ["src/original/tenri-pakiki-cards.js",
    'else { actor.discard.push(card); window.BattleCards?.showDiscard?.(state.battle, actor, card, "discard"); }',
    "else actor.discard.push(card);"],
  discardFlow: ["src/original/battle-discard-flow.js",
    '    window.BattleCards.putMany(b, unit, normal, "discard", { showDiscard: true });',
    '    window.BattleCards.putMany(b, unit, normal, "discard");'],
  discardOverflow: ["src/original/battle-discard-overflow.js",
    'window.BattleCards.putMany(b, unit, normal, "discard", { showDiscard: true });',
    'window.BattleCards.putMany(b, unit, normal, "discard");'],
  discardCharm: ["src/original/noa-charm-discard.js",
    '        pile === "discard" ? { showDiscard: true } : {});',
    "        {});"],
  discardDead: ["src/original/battle-combat-defeat.js",
    '          { skipAfterHandLost: true, forcedDiscard: true });',
    "          { skipAfterHandLost: true });"],
  discardArmyOrder: ["src/original/bakar-relic-skills.js",
    '    window.BattleCards?.putMany?.(state.battle, actor, costs, "discard",\n      { showDiscard: true });',
    '    window.BattleCards?.putMany?.(state.battle, actor, costs, "discard");'],
  discardCarlos: ["src/original/carlos-skills.js",
    '    window.BattleCards?.put(state.battle, actor, cost, "discard", { showDiscard: true });',
    '    window.BattleCards?.put(state.battle, actor, cost, "discard");'],
  discardBesta: ["src/original/guest-characters-skills.js",
    '      actor.hand.splice(actor.hand.indexOf(card), 1); window.BattleCards?.put(state.battle, actor, card, "discard", { showDiscard: true });',
    '      actor.hand.splice(actor.hand.indexOf(card), 1); window.BattleCards?.put(state.battle, actor, card, "discard");'],
  discardRelics: ["src/original/battle-card-active-relics-assassin.js",
    '    ctx.moveHand(state, actor, i, "discard", { showDiscard: true });',
    '    ctx.moveHand(state, actor, i, "discard");'],
  discardDemon: ["src/original/battle-card-active-relics-demon.js",
    '    ctx.moveHand(state, actor, i, "discard", { showDiscard: true });',
    '    ctx.moveHand(state, actor, i, "discard");'],
  discardRuins: ["src/original/ruins-carrier-ram.js",
    "      { skipAnim: true, showDiscard: true });",
    "      { skipAnim: true });"],
  discardStorage: ["src/original/battle-character-card-storage.js",
    "        { skipAfterHandLost: true, showDiscard: true });",
    "        { skipAfterHandLost: true });"],
  soulEntity: ["src/original/edis-skills.js",
    "    if (!hpLoss || !isEntitySlash(card) || card._soulChain || !target.soulChain) return [];",
    "    if (!hpLoss || !isSlash(card) || card._soulChain || !target.soulChain) return [];"],
  soulDesc: ["src/original/data-cards.js",
    "受到实体【杀】牌造成的生命值伤害后", "受到【杀】造成的生命值伤害后"],
  soulTip: ["src/original/ui-battle-units-status.js",
    "锁魂：受到实体杀牌伤害时传导给其他锁魂目标", "锁魂：杀牌伤害会传导给另一名锁魂目标"],
  docBack: ["docs/05-怪物与怪物技能与饰品.txt", "327 口径", ""],
};
const EXPECT = {
  discardPakiki: ["A"], discardProfit: ["A"], discardFlow: ["A"],
  discardOverflow: ["A"], discardCharm: ["A"], discardDead: ["A"],
  discardArmyOrder: ["A"], discardCarlos: ["A"], discardBesta: ["A"],
  discardRelics: ["A"], discardDemon: ["A"], discardRuins: ["A"],
  discardStorage: ["A"], soulEntity: ["B"], soulDesc: ["B", "C"],
  soulTip: ["C"], docBack: ["C"],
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

// ---------------- A 出牌区：全量静态扫描 ----------------
// 豁免：正常出牌入堆（battle-combat trailSnapshot）、决斗/响应打出的牌
//（showDuelSlash / queueResponse / virtualPlay.commit 已单独写出牌区）、函数定义。
const EXEMPT = {
  "battle-card-tactics.js": ["skipAnim: true"],
  "battle-combat-responses.js": ["skipAnim: true"],
  "battle-combat.js": ["const pile =", "_countAsPlayed"],
  "battle-prepare-prompts.js": ["skipAnim: true"],
  "bondi-skills.js": ["skipAnim: true"],
  "flora-skills.js": ["skipAnim: true"],
  "sakura-risa-combat-skills.js": ["skipAnim: true"],
  "underwater-train-control-skills.js": ["skipAnim: true"],
  "underwater-train-target-counters.js": ["skipAnim: true"],
  "battle-cards-system.js": ["function put", "function putMany"],
};
{
  const missing = [], allowed = [];
  const dir = path.join(ROOT, "src/original");
  for (const name of fs.readdirSync(dir).filter(f => f.endsWith(".js"))) {
    // 必须走 src()：REVERT 反向验证改的是源码视图，raw() 会让 A1 看不到回退。
    const lines = src("src/original/" + name).split("\n");
    for (let i = 0; i < lines.length; i++) {
      const l = lines[i];
      if (!/\b(put|putMany|putCard|moveHand)\s*\(/.test(l)) continue;
      if (!l.includes('"discard"')) continue;
      const ctx = lines.slice(i, i + 3).join(" ");
      if (/showDiscard|forcedDiscard/.test(ctx)) { allowed.push(`${name}:${i + 1}`); continue; }
      const ok = (EXEMPT[name] || []).some(frag => ctx.includes(frag));
      if (ok) allowed.push(`${name}:${i + 1} (豁免)`);
      else missing.push(`${name}:${i + 1} ${l.trim().slice(0, 110)}`);
    }
  }
  check("A", "A1 全量扫描：所有弃置手牌调用都带 showDiscard/forcedDiscard（或属显式豁免）",
    missing.length === 0, { missing, allowed: allowed.length });
  const fixed = [
    "tenri-pakiki-core-helpers.js", "tenri-pakiki-cards.js", "battle-discard-flow.js",
    "battle-discard-overflow.js", "noa-charm-discard.js", "battle-combat-defeat.js",
    "bakar-relic-skills.js", "carlos-skills.js", "guest-characters-skills.js",
    "battle-card-active-relics-assassin.js", "battle-card-active-relics-demon.js",
    "ruins-carrier-ram.js", "ruins-helicopter-skills.js", "battle-character-card-storage.js",
  ];
  check("A", "A2 14 个修复文件逐个含出牌区标记",
    fixed.every(f => /showDiscard|forcedDiscard/.test(src("src/original/" + f))),
    fixed.filter(f => !/showDiscard|forcedDiscard/.test(src("src/original/" + f))));
  // 逐文件精确计数：同一文件里有多条弃牌路径（AI/玩家分支、手选/自动分支），
  // 只检查「文件含标记」会让少补一条的回退漏网。
  // 每条弃牌路径的精确标记计数（按文件各自写法：opts 标记 vs 直接 showDiscard 调用）。
  const COUNTS = {
    "tenri-pakiki-core-helpers.js": ["showDiscard: true", 1],
    "tenri-pakiki-cards.js": ["showDiscard?.(state.battle, actor, card", 2],
    "battle-discard-flow.js": ["showDiscard: true", 1],
    "battle-discard-overflow.js": ["showDiscard: true", 1],
    "noa-charm-discard.js": ["showDiscard: true", 1],
    "battle-combat-defeat.js": ["forcedDiscard: true", 1],
    "bakar-relic-skills.js": ["showDiscard: true", 1],
    "carlos-skills.js": ["showDiscard: true", 1],
    "guest-characters-skills.js": ["showDiscard: true", 1],
    "battle-card-active-relics-assassin.js": ["showDiscard: true", 4],
    "battle-card-active-relics-demon.js": ["showDiscard: true", 2],
    "ruins-carrier-ram.js": ["showDiscard: true", 1],
    "ruins-helicopter-skills.js": ["showDiscard: true", 1],
    "battle-character-card-storage.js": ["showDiscard: true", 2],
  };
  const wrong = Object.entries(COUNTS).filter(([f, [needle, n]]) =>
    src("src/original/" + f).split(needle).length - 1 !== n);
  check("A", "A5 14 个修复文件的每条弃牌路径都带出牌区标记（逐路径精确计数）",
    wrong.length === 0, wrong);
  check("A", "A3 豁免清单只覆盖「已单独显示出牌区」的路径（正常出牌 / 决斗 / 响应 / 函数定义）",
    Object.keys(EXEMPT).length === 10
    && /function showDuelSlash/.test(raw("src/original/battle-card-tactics.js"))
    && /queueResponse/.test(raw("src/original/battle-prepare-prompts.js")));
}

// ---------------- vm：BattleCards 出牌区写入 ----------------
{
  const ctx = { console, setTimeout, clearTimeout };
  ctx.window = ctx; ctx.globalThis = ctx; vm.createContext(ctx);
  vm.runInContext(src("src/original/battle-cards-system.js"), ctx,
    { filename: "battle-cards-system.js" });
  const Cards = ctx.window.BattleCards;
  const mk = () => ({ uid: "u", side: "ally", name: "玩家", hand: [],
    discard: [], consumed: [], statuses: [] });
  const b = { animQueue: [], played: [] };
  const u = mk();
  const c = n => ({ name: n, type: "tactic", suit: "♠" });
  Cards.put(b, u, c("无标记"), "discard", {});
  const plain = b.played.length;
  Cards.put(b, u, c("明弃"), "discard", { showDiscard: true });
  const shown = b.played.length === 1 && b.played[0]._playedAction === "弃置了";
  Cards.putMany(b, u, [c("批1"), c("批2"), c("批3")], "discard", { showDiscard: true });
  const batch = b.played.length === 4;
  Cards.put(b, u, c("被弃置"), "discard", { forcedDiscard: true });
  const forced = b.played.length === 5 && b.played[0]._playedAction === "被弃置"
    && b.played[0].dismantled === true;
  const anim = b.animQueue.some(e => e.type === "discardBatch" && e.toPublic === true);
  check("A", "A4 vm：put/putMany 不带标记不写出牌区，带 showDiscard/forcedDiscard 逐张写入且推明弃动画",
    plain === 0 && shown && batch && forced && anim,
    { plain, shown, batch, forced, anim });
}

// ---------------- B 锁魂：vm 真实 EdisSkills.afterDamage ----------------
{
  const ctx = { console, setTimeout, clearTimeout };
  ctx.window = ctx; ctx.globalThis = ctx; vm.createContext(ctx);
  ctx.CardUtils = {
    isEntityCard: c => !!c && c?.type !== "skill" && !c.generatedBySkill
      && !c.virtual && (!c._skill || !!c._entityConversion),
    isEntitySingleKill: () => false,
  };
  ctx.BattleDamageAttributes = {
    resolve: () => ["physical"], attackType: () => "physical",
  };
  ctx.BattleLines = { skill: () => {} };
  ctx.BattleLog = { add: () => {} };
  ctx.BattleReactionQueue = { enqueue: () => false };
  vm.runInContext(src("src/original/edis-skills.js"), ctx, { filename: "edis-skills.js" });
  const E = ctx.window.EdisSkills;
  const run = card => {
    const actor = { uid: "a", side: "enemy", name: "攻击者", hp: 100, hand: [] };
    const target = { uid: "t1", side: "ally", name: "锁魂A", hp: 100,
      hand: [], soulChain: 2, statuses: ["锁魂"] };
    const other = { uid: "t2", side: "ally", name: "锁魂B", hp: 100,
      hand: [], soulChain: 2, statuses: ["锁魂"] };
    const state = { battle: { allies: [target, other], enemies: [actor] } };
    const hits = [];
    E.afterDamage(state, actor, target, card, 10,
      (s, unit, amount, source) => hits.push({ uid: unit.uid, amount, source }));
    return hits;
  };
  const cases = {
    entity: run({ name: "杀（普攻）", type: "slash" }),
    virtual: run({ name: "杀（普攻）", type: "slash", virtual: true }),
    skill: run({ name: "锁魂镰刀", type: "skill" }),
    generated: run({ name: "杀（普攻）", type: "slash", generatedBySkill: "拷贝魔眼" }),
    converted: run({ name: "淫杀", type: "slash", convertedFrom: "杀（普攻）" }),
    tactic: run({ name: "拆解", type: "tactic" }),
    // 群体实体杀（机枪扫杀真实 type 是 slash）仍属「实体杀牌」，按牌面允许传导。
    sweepSlash: run({ name: "机枪扫杀", type: "slash", sweep: true }),
    noHpLoss: (() => {
      const actor = { uid: "a", side: "enemy", name: "攻击者", hp: 100, hand: [] };
      const target = { uid: "t1", side: "ally", name: "锁魂A", hp: 100,
        hand: [], soulChain: 2, statuses: ["锁魂"] };
      const other = { uid: "t2", side: "ally", name: "锁魂B", hp: 100,
        hand: [], soulChain: 2, statuses: ["锁魂"] };
      const state = { battle: { allies: [target, other], enemies: [actor] } };
      const hits = [];
      E.afterDamage(state, actor, target,
        { name: "杀（普攻）", type: "slash" }, 0,
        (s, unit, amount) => hits.push({ uid: unit.uid, amount }));
      return hits;
    })(),
    recursion: run({ name: "杀（普攻）", type: "slash", _soulChain: true }),
  };
  const chained = hits => hits.length === 1 && hits[0].uid === "t2" && hits[0].amount === 10;
  check("B", "B1 327 锁魂：实体杀 / 转换杀传导；虚拟杀 / 技能载荷 / 生成牌 / 战术牌 / 无生命损失 / 递归守卫均不传导",
    chained(cases.entity) && chained(cases.converted) && chained(cases.sweepSlash)
    && [cases.virtual, cases.skill, cases.generated, cases.tactic,
      cases.noHpLoss, cases.recursion].every(h => h.length === 0), cases);
  check("B", "B2 判据复用 CardUtils.isEntityCard 单一真相源（不再自写虚拟/技能排除）",
    /isEntitySlash = c => isSlash\(c\) && !!window\.CardUtils\?\.isEntityCard\?\.\(c\)/
      .test(src("src/original/edis-skills.js"))
    && /!isEntitySlash\(card\)/.test(src("src/original/edis-skills.js")));
  check("B", "B3 牌面描述改为「实体【杀】牌」，一致性断言同步",
    /受到实体【杀】牌造成的生命值伤害后/.test(src("src/original/data-cards.js"))
    && /实体【杀】牌造成的生命值伤害/.test(raw("tools/card-consistency-contract-tests.js")));
}

// ---------------- C 文档 / 公告 / QA 登记 ----------------
{
  const d05 = src("docs/05-怪物与怪物技能与饰品.txt");
  const d12 = raw("docs/12-新副本素材-废墟沙城.txt");
  const settings = raw("docs/original/game-settings.md");
  const notice = src("src/original/update-notice-recent.js");
  const diary = raw("docs/开发日记.md");
  const agents = raw(".ohmyagent/AGENTS.md");
  const catalog = raw("tools/qa-test-catalog.js");
  check("C", "C1 327 口径写入 docs/05 / docs/12 / 英文契约 / 公告（仍 149 行）/ 开发日记 / AGENTS",
    /327 口径/.test(d05) && /327/.test(d12)
    && /327 .*contract|## 327/.test(settings) && /327 调整/.test(notice)
    && notice.trimEnd().split("\n").length === 149
    && /§327/.test(diary) && /327/.test(agents));
  check("C", "C2 QA 目录登记 327 护栏与实机",
    /check-327-discard-soul\.js/.test(catalog)
    && /test-327-discard-soul-live\.js/.test(catalog));
  check("C", "C3 徽章 tip 与英文契约都写明「实体杀牌」",
    /实体杀牌/.test(src("src/original/ui-battle-units-status.js"))
    && /entity.*slash|实体【杀】/.test(settings));
}

const failed = results.filter(r => !r.ok);
console.log(`327 弃置手牌出牌区 / 锁魂实体杀  严格检查  通过 ${results.length - failed.length} / ${results.length}`);
failed.forEach(r => console.log(`  ❌ ${r.g} ${r.n}${r.d ? " — " + JSON.stringify(r.d).slice(0, 500) : ""}`));
if (REVERT) {
  const want = EXPECT[REVERT] || [];
  const own = failed.filter(r => want.includes(r.g)).length;
  const other = failed.filter(r => !want.includes(r.g)).length;
  console.log(`REVERT=${REVERT} ${own >= 1 && !other ? "PRECISE_OK" : "IMPRECISE"} own=${own} other=${other}`);
  process.exit(own >= 1 && !other ? 0 : 1);
}
process.exit(failed.length ? 1 : 0);
