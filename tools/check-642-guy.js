// 642 四大将盖伊 · 三技能 / 两卡 / 两饰品真实执行护栏（VM 装配全部盖伊模块）
// 目的：不靠静态字符串猜口径，真实调用模块导出函数，覆盖霸龙斩 / 狂龙之吼 /
// 狮子奋迅 / 远古记忆 / 狂野杀 / 龙眼双刃斧 / 霸龙女王母乳 / 专属 AI / 置灰。
const fs = require("fs"), path = require("path"), vm = require("vm");
const ROOT = path.resolve(__dirname, "..");
const S = "src/original/";
const read = p => fs.readFileSync(path.join(ROOT, p), "utf8");
const f = {
  elite: read(S + "data-demon-castle-guy.js"),
  cards: read(S + "data-demon-castle-guy-cards.js"),
  relics: read(S + "data-demon-castle-guy-relics.js"),
  common: read(S + "demon-castle-guy-common.js"),
  skills: read(S + "demon-castle-guy-skills.js"),
  cardFx: read(S + "demon-castle-guy-card-effects.js"),
  relicFx: read(S + "demon-castle-guy-relic-effects.js"),
  ai: read(S + "demon-castle-guy-ai.js"),
  playGuy: read(S + "battle-card-playability-guy.js"),
  bundles: read("tools/publish-bundles.json"),
  catalog: read("tools/qa-test-catalog.js"),
};
let pass = 0; const red = [];
const check = (name, ok, detail) => {
  const id = name.slice(0, name.indexOf(" ")).trim();
  if (ok) pass += 1; else red.push(id);
  console.log(`${ok ? "✅" : "❌"} ${name}` + (!ok && detail ? `  ← ${JSON.stringify(detail).slice(0, 500)}` : ""));
};
const has = (s, x) => !!s && s.includes(x);

// ---------------------------------------------------------------- VM 夹具
function boot() {
  const logs = [], lines = [];
  const W = {};
  const ctx = vm.createContext({ window: W, console });
  W.BattleLog = { add: (s, t) => logs.push(t) };
  W.BattleLines = { skill: (s, u, n, t) => lines.push({ u: u?.name, n, t: t?.name }) };
  W.MieryulaTimeStop = { isSkillDisabled: u => !!u?.timeStopped };
  const runtimeKeys = new Set(["_pendingDraw", "lastHpLoss", "totalHpLoss", "_countAsPlayed",
    "_playedFromHand", "_playedFlightDone", "_playedTargetUid", "_playedDamageSkipped"]);
  W.CardUtils = {
    isEntityCard: c => !!c && c?.type !== "skill" && !c.generatedBySkill && !c.virtual
      && (!c._skill || !!c._entityConversion || !!c._repeat),
    isKillCard: c => !!c && (c.type === "slash" || /杀/.test(c.name || "")),
    isSingleKill: c => W.CardUtils.isKillCard(c) && !c.sweep && !c.targetless && !c.allTargets,
    clean: (c, extra = {}) => {
      const out = {};
      Object.keys(c || {}).forEach(k => {
        if (!runtimeKeys.has(k) && !k.startsWith("_")) out[k] = c[k];
      });
      return { ...out, ...extra };
    },
  };
  W.RelicSystem = { hasEquipped: (s, u, name) => (u?.relics || []).includes(name) };
  W.BattleRuntimeHelpers = { handLimit: u => Math.max(0, u?.stats?.handLimit || 0) };
  W.BattlePileStats = { reshuffle: u => { u.reshuffled = (u.reshuffled || 0) + 1; } };
  W.BattleDrawFeedback = { action: (u, n, got) => `摸${(got || []).length}张牌` };
  W.BattleSystem = { draw: (u, n, b) => {
    const got = [];
    for (let i = 0; i < n && u.deck?.length; i++) got.push(u.deck.shift());
    (u.hand ||= []).push(...got);
    return got;
  } };
  W.GuardKellySkills = { markFaceDown: (s, u) => {
    if (!u || u.hp <= 0) return false;
    u.faceDown = true; (u.statuses ||= []); if (!u.statuses.includes("翻面")) u.statuses.push("翻面");
    return true;
  } };
  W.GameRandom = { sample: (a) => a[0] };
  [f.common, f.skills, f.cardFx, f.relicFx, f.ai, f.playGuy]
    .forEach(src => vm.runInContext(src, ctx));
  return { W, logs, lines };
}
const G = boot();
const skill = (name, type = "passive") => ({ name, type, icon: "⭐" });
const guySkills = [skill("霸龙斩"), skill("狂龙之吼"), skill("狮子奋迅")];
function guy(over = {}) {
  return {
    uid: "guy", name: "四大将盖伊", id: "four_general_guy", ai: "four_general_guy",
    side: "enemy", hp: 1000, intent: 2, skills: guySkills.map(s => ({ ...s })),
    stats: { attack: 62, magic: 51, speed: 64, handLimit: 4, bloodlust: 1 },
    hand: [], deck: [], discard: [], relics: [], ...over,
  };
}
function foe(over = {}) {
  return { uid: "a1", name: "我方A", side: "ally", hp: 100,
    hand: [], skills: [], stats: { attack: 10, handLimit: 4, bloodlust: 1 }, ...over };
}
const card = (name, over = {}) => ({ name, type: "slash", suit: "♠", ...over });
function state(b, over = {}) {
  G.W.state = { battle: b, ...over };
  return G.W.state;
}
function battle(over = {}) {
  const g = guy(), a = foe();
  const b = { allies: [a], enemies: [g], turn: 1, activeUid: "a1",
    animQueue: [], hitFxId: 0, ...over };
  return b;
}
const clear = () => { G.logs.length = 0; G.lines.length = 0; };
const GS = G.W.DemonCastleGuySkills, GC = G.W.DemonCastleGuyCommon;

// ---------------------------------------------------------------- B 霸龙斩
{
  const b = battle(); clear(); state(b);
  const g = b.enemies[0], a = b.allies[0], k = card("杀");
  g.hand = [card("杀", { suit: "♠" }), card("杀", { suit: "♣" }), card("杀", { suit: "♥" }), k];
  a.hand = [card("闪", { type: "response", suit: "♠" })];
  // 黑牌数（排除正在用的牌）：盖伊 2 黑 vs 目标 1 黑（闪也算手牌）
  check("B1 霸龙斩黑牌压制不可响应：逐目标实时判、排除正在用的牌",
    GS.suppressesResponse(G.W.state, g, a, k) === true
    && GS.suppressesResponse(G.W.state, g, { ...a, hand: [
      card("闪", { suit: "♠" }), card("闪", { suit: "♣" }), card("闪", { suit: "♠" })] }, k) === false);
  // 红牌数压制 → 打 noIntentCost（不改淫气，由 spendIntent 消费）
  g.hand = [card("杀", { suit: "♥" }), card("杀", { suit: "♦" }), k];
  a.hand = [card("闪", { suit: "♥" })];
  clear();
  const ok = GS.markFreeIntent(G.W.state, g, a, k);
  check("B2 霸龙斩红牌压制打 noIntentCost 且写台词/战报",
    ok === true && k.noIntentCost === true
    && G.logs.some(t => t.includes("红色牌数压制")) && G.lines.some(x => x.n === "霸龙斩"));
  delete k.noIntentCost;
  // 目标未被压制 + 淫气耗尽 → 拒用
  g.intent = 0; g.hand = [card("杀", { suit: "♠" }), k]; a.hand = [];
  clear();
  check("B3 淫气耗尽且红牌数未压制时判使用失败（不白打一张杀）",
    GS.markFreeIntent(G.W.state, g, a, k) === false && k.noIntentCost !== true
    && GS.rejectUnpaidSlash(G.W.state, g, a, k) === true
    && G.logs.some(t => t.includes("使用杀失败")));
  // 有淫气时不误拒
  g.intent = 1;
  check("B4 有淫气时不误拒、canPlay 存在性放行不塞进 hasNoIntentCost",
    GS.rejectUnpaidSlash(G.W.state, g, a, k) === false
    && GS.freeIntentPossible(g, k, b) === false
    && has(f.common, "const activeSkill"));
  // 存在可压制目标时 canPlay 放行
  g.hand = [card("杀", { suit: "♥" }), card("杀", { suit: "♥" }), k]; a.hand = [];
  g.intent = 0;
  check("B5 淫气耗尽但存在可压制目标时 canPlay 放行",
    GS.freeIntentPossible(g, k, b) === true
    && GS.freeIntent(g, a, k) === true);
  // canPlay 传入的 battle 必须成为判据口径（不能用默认 window.state.battle 漂移）
  const other = battle(); other.allies = [foe({ uid: "x", hand: [] })];
  check("B7 freeIntentPossible 按传入 battle 判敌方目标",
    GS.freeIntentPossible(g, k, other) === true
    && GS.freeIntentPossible(g, k, { allies: [], enemies: [] }) === false);
  // 时停失效
  g.timeStopped = true;
  check("B6 时停时霸龙斩全部判据失效",
    GS.suppressesResponse(G.W.state, g, a, k) === false
    && GS.freeIntent(g, a, k) === false && GS.freeIntentPossible(g, k, b) === false);
}

// ---------------------------------------------------------------- C 狂龙之吼
{
  const b = battle(); clear(); state(b);
  const g = b.enemies[0], a = b.allies[0];
  g.hand = [card("杀"), card("闪", { type: "response" })]; // 手牌数 2
  const entity = card("与我一战", { type: "tactic" });
  const hit = () => GS.afterDamage(G.W.state, a, g, entity, 5, 0, {});
  check("C1 狂龙之吼达手牌数才翻面、每回合只翻一次",
    hit() === false && !a.faceDown
    && hit() === true && a.faceDown === true && a.statuses.includes("翻面")
    && hit() === false);
  check("C2 计数桶按 (turn, 盖伊uid) 分桶，回合切换自动失效", (() => {
    b.turn = 2; a.faceDown = false; a.statuses = [];
    GS.afterDamage(G.W.state, a, g, entity, 5, 0, {});
    return !a.faceDown && GS.afterDamage(G.W.state, a, g, entity, 5, 0, {}) && a.faceDown;
  })());
  // 非敌方回合 / 非实体牌 / 被时停 / 无伤害 都不计数
  const b2 = battle(); state(b2); clear();
  const g2 = b2.enemies[0], a2 = b2.allies[0];
  g2.hand = [card("杀")]; b2.activeUid = "guy";
  const ent2 = card("战术牌", { type: "tactic" });
  GS.afterDamage(G.W.state, a2, g2, ent2, 5, 0, {});
  {
    const b3 = battle(); state(b3); clear();
    const g3 = b3.enemies[0], a3 = b3.allies[0];
    g3.hand = [card("杀"), card("闪", { type: "response" })];
    const repeat = card("魔法对决", { type: "tactic", _skill: true, _repeat: true });
    check("C4 额外结算的实体战术牌计入受击次数（不被 _repeat 误排除）",
      GS.afterDamage(G.W.state, a3, g3, repeat, 5, 0, {}) === false
      && (b3.guyRoar?.counts?.guy || 0) === 1
      && GS.afterDamage(G.W.state, a3, g3, repeat, 5, 0, {}) === true
      && a3.faceDown === true);
  }
  check("C3 己方回合 / 技能牌 / 零伤害 / 时停均不累计",
    !a2.faceDown && (b2.guyRoar?.counts?.guy || 0) === 0
    && (GS.afterDamage(G.W.state, a2, g2, { name: "灼烧", type: "skill" }, 5, 0, {}) === false)
    && (GS.afterDamage(G.W.state, a2, g2, ent2, 0, 0, {}) === false)
    && (g2.timeStopped = true, GS.afterDamage(G.W.state, a2, g2, ent2, 5, 0, {}) === false)
    && (b2.guyRoar?.counts?.guy || 0) === 0);
}

// ---------------------------------------------------------------- D 狮子奋迅
{
  const b = battle(); clear(); state(b);
  const g = b.enemies[0];
  g.playedSlashThisTurn = true;
  const atk0 = g.stats.attack;
  check("D1 用过杀才叠迅猛、攻击力线性 +10%（658 口径）、上限每 10 枚 +1",
    GS.endTurn(G.W.state, g) === true && g.guyFuryMarks === 1
    && g.stats.attack === Math.round(atk0 * 1.1)
    && (() => { for (let i = 0; i < 9; i++) GS.lionRush(G.W.state, g); return true; })()
    && g.guyFuryMarks === 10 && g.stats.attack === Math.round(atk0 * 2)
    && g.stats.handLimit === 5 && g.stats.bloodlust === 2);
  const b2 = battle(); state(b2); const g2 = b2.enemies[0];
  check("D2 未用杀 / 时停 / 阵亡均不叠标记",
    GS.endTurn(G.W.state, g2) === true && !g2.guyFuryMarks
    && (g2.playedSlashThisTurn = true, g2.timeStopped = true,
      GS.lionRush(G.W.state, g2) === false && !g2.guyFuryMarks)
    && (g2.timeStopped = false, g2.hp = 0, GS.lionRush(G.W.state, g2) === false));
}

// ---------------------------------------------------------------- E 远古记忆
{
  const b = battle(); clear(); state(b);
  const g = b.enemies[0], a = b.allies[0];
  const api = { repeatTactic: (s, u, t, c) => { api.repeatCalls.push(c); }, repeatCalls: [] };
  const mem = card("远古记忆", { type: "tactic", ancientMemory: true, targetless: true, _playedFromHand: true });
  check("E1 远古记忆可叠层且专用结算转发原牌给额外结算（不吞克罗研究记录）",
    GS.handleSkillCard(G.W.state, g, g, mem, api) === true
    && g.guyAncientMemory === 1 && api.repeatCalls.length === 1
    && api.repeatCalls[0] === mem
    && GS.handleSkillCard(G.W.state, g, g, mem, api) === true
    && g.guyAncientMemory === 2 && api.repeatCalls.length === 2);
  const tactic = card("魔法对决", { type: "tactic", power: 10 });
  check("E2 两层远古记忆使战术牌伤害 ×4、层数不由数值链清零",
    GS.modifyOutgoingDamage(G.W.state, g, 10, tactic) === 40
    && g.guyAncientMemory === 2 && tactic._guyAncientMemoryLayers === 2);
  g.guyAncientMemory = 2;
  const t2 = { ...tactic };
  check("E4 命中出口只标记不早清、同牌幂等不重复播台词，收尾才清零",
    GS.consumeAncientMemory(G.W.state, g, t2) === true
    && g.guyAncientMemory === 2 && t2._guyMemoryConsumed === true
    && GS.consumeAncientMemory(G.W.state, g, t2) === false
    && G.logs.filter(t => t.includes("远古记忆生效")).length === 1
    && (GS.afterCardPlayed(G.W.state, g, g, t2), g.guyAncientMemory === 0));
  // 二轮复查：群体战术牌逐段走数值链，第一段命中不得提前吃掉层数
  const sweep = card("枪林弹雨", { type: "tactic", hybridAttack: true, sweep: true, targetless: true, power: 10 });
  g.guyAncientMemory = 2;
  const seg = [];
  for (let i = 0; i < 3; i++) {
    seg.push(GS.modifyOutgoingDamage(G.W.state, g, 10, sweep));
    GS.consumeAncientMemory(G.W.state, g, sweep);
  }
  check("E6 群体战术牌三段全部 ×4、收尾只清一次、被抵消的牌层数保留",
    seg.every(v => v === 40) && g.guyAncientMemory === 2
    && (GS.afterCardPlayed(G.W.state, g, g, sweep), g.guyAncientMemory === 0)
    && (g.guyAncientMemory = 2,
      GS.afterCardPlayed(G.W.state, g, g, card("普通战术", { type: "tactic" })),
      g.guyAncientMemory === 2));
  // 自身牌不会被翻倍
  g.guyAncientMemory = 3;
  check("E5 远古记忆自身牌不参与翻倍、非实体牌不参与",
    GS.modifyOutgoingDamage(G.W.state, g, 10, mem) === 10
    && GS.modifyOutgoingDamage(G.W.state, g, 10, { ...tactic, virtual: true }) === 10
    && GS.modifyOutgoingDamage(G.W.state, g, 10, card("杀")) === 10);
}

// ---------------------------------------------------------------- F 狂野杀
{
  const b = battle(); clear(); state(b);
  const g = b.enemies[0], a = b.allies[0];
  const wild = card("狂野杀", { wildSlash: true, scale: "attack" });
  g.deck = [card("闪", { type: "response", suit: "♥" }),
    card("杀", { suit: "♣" }), card("闪", { type: "response", suit: "♦" })];
  G.W.DemonCastleGuySkills.afterCardPlayed(G.W.state, g, a, wild);
  check("F1 狂野杀使用后从摸牌堆摸一张【杀】、非杀牌进弃牌堆、带动画落位标记",
    g.hand.length === 1 && G.W.CardUtils.isKillCard(g.hand[0])
    && g.hand[0]._pendingDraw === true && g.discard.length === 1
    && b.animQueue.some(e => e.type === "gainCards" && e.cards.includes(g.hand[0]))
    && g.reshuffled === 1);
  // 造成伤害回淫气、未命中不回、不超上限
  g.intent = 0; clear();
  check("F2 狂野杀造成生命/护甲伤害后恢复 1 点淫气且不超上限",
    GS.afterDamage(G.W.state, g, a, wild, 8, 0, {}) === true && g.intent === 1
    && GS.afterDamage(G.W.state, g, a, wild, 0, 3, {}) === true && g.intent === 1
    && GS.afterDamage(G.W.state, g, a, wild, 0, 0, {}) === false);
  // 无杀牌不报错
  const b2 = battle(); state(b2); const g2 = b2.enemies[0];
  g2.deck = [card("闪", { type: "response" })];
  clear();
  GS.afterCardPlayed(G.W.state, g2, g2, wild);
  check("F3 摸牌堆无【杀】牌时只写战报不报错、不误加手牌",
    g2.hand.length === 0 && G.logs.some(t => t.includes("已无【杀】牌")));
}

// ---------------------------------------------------------------- H 双饰品
{
  const b = battle(); clear(); state(b);
  const g = b.enemies[0];
  g.relics = ["龙眼双刃斧", "霸龙女王母乳"];
  const src = card("狂野杀", { wildSlash: true, suit: "♥" });
  g.hand = [src];
  check("H1 龙眼双刃斧限一次判据、复制临时牌（temporary/void/noIntentCost）",
    GS.canDragonEyeAxe(G.W.state, g) === true
    && (() => { const c = GS.copySlash(G.W.state, g, src); return c.temporary === true
      && c.void === true && c.noIntentCost === true
      && c.generatedBySkill === "龙眼双刃斧" && c.suit === "♥"
      && c._pendingDraw === true; })()
    && g.usedDragonEyeAxe === true
    && GS.canDragonEyeAxe(G.W.state, g) === false);
  // 敌方 AI 侧自动选、玩家侧开选牌器、chooseAxe 共用入口
  g.usedDragonEyeAxe = false;
  const fake = { name: "龙眼双刃斧", type: "tactic", _skill: true,
    dragonEyeAxe: true, targetless: true, noIntentCost: true };
  check("H2 敌方 AI 侧直接自动选牌复制（不开弹窗）",
    GS.handleSkillCard(G.W.state, g, g, fake) === true
    && !b.guyAxePicker && g.hand.length === 3);
  const b3 = battle(); state(b3); const ally = b3.allies[0];
  ally.id = "four_general_guy"; ally.ai = "four_general_guy"; ally.skills = guySkills.map(s => ({ ...s }));
  ally.relics = ["龙眼双刃斧"]; ally.hand = [card("杀", { suit: "♥" })];
  check("H3 玩家侧开选牌器、选项按手牌原索引、点选后清弹窗并复制",
    GS.handleSkillCard(G.W.state, ally, ally, fake) === true
    && b3.guyAxePicker?.uid === ally.uid
    && GS.axeOptions(G.W.state, ally).length === 1
    && GS.chooseAxe(G.W.state, ally, 0) === true
    && !b3.guyAxePicker && ally.hand.length === 2
    && ally.hand[1].temporary === true);
  // 霸龙女王母乳
  const b4 = battle(); state(b4); const g4 = b4.enemies[0];
  g4.relics = ["霸龙女王母乳"];
  g4.deck = [card("闪", { type: "response" }), card("杀"), card("杀"), card("杀"), card("杀")];
  const milk = { name: "霸龙女王母乳", type: "tactic", _skill: true,
    dragonQueenMilk: true, targetless: true, noIntentCost: true };
  clear();
  check("H4 霸龙女王母乳手中无杀才摸 X=手牌上限、限一次",
    GS.canDragonQueenMilk(G.W.state, g4) === true
    && GS.handleSkillCard(G.W.state, g4, g4, milk, { draw: G.W.BattleSystem.draw }) === true
    && g4.hand.length === 4 && g4.usedDragonQueenMilk === true
    && GS.canDragonQueenMilk(G.W.state, g4) === false);
}

// ---------------------------------------------------------------- I AI / 置灰
{
  const b = battle(); clear(); state(b);
  const g = b.enemies[0];
  g.relics = ["龙眼双刃斧", "霸龙女王母乳"];
  g.deck = [card("杀", { suit: "♠" }), card("杀", { suit: "♥" }),
    card("闪", { type: "response" }), card("闪", { type: "response" })];
  const ctx = { canPlay: () => true };
  const moves = [];
  for (let i = 0; i < 6; i++) {
    const m = G.W.DemonCastleGuyAI.aiMove(G.W.state, g, [g], b.allies, g.hand, ctx.canPlay, ctx);
    if (!m) break;
    moves.push(m);
    G.W.DemonCastleGuySkills.handleSkillCard(G.W.state, g, m.target, m.card,
      { draw: G.W.BattleSystem.draw, repeatTactic: () => {} });
  }
  check("I1 专属 AI 每条返回都带合法 target 且不空转（限次收敛）",
    moves.every(m => m.card && m.target && m.target.hp > 0)
    && moves.length <= 4 && moves.some(m => m.card.dragonQueenMilk)
    && moves.some(m => m.card.dragonEyeAxe), { moves: moves.map(m => m.card.name),
      hand: g.hand.map(c => c.name), axe: g.usedDragonEyeAxe, milk: g.usedDragonQueenMilk });
  // 置灰
  const b2 = battle(); state(b2); const g2 = b2.enemies[0];
  g2.relics = ["龙眼双刃斧", "霸龙女王母乳"];
  g2.hand = [card("杀")];
  check("I2 置灰子模块与判据同源（有杀时斧可用/母乳置灰，反之亦然）",
    G.W.BattleCardPlayabilityGuy.blocked(g2, { dragonEyeAxe: true }, b2) === false
    && G.W.BattleCardPlayabilityGuy.blocked(g2, { dragonQueenMilk: true }, b2) === true
    && (g2.hand = [], G.W.BattleCardPlayabilityGuy.blocked(g2, { dragonEyeAxe: true }, b2) === true)
    && G.W.BattleCardPlayabilityGuy.blocked(g2, { dragonQueenMilk: true }, b2) === false);
  check("I3 通用饰品/技能位屏蔽两张主动饰品卡（避免抢回空卡）",
    GC.activeSkill(g2, { dragonEyeAxe: true }) === true
    && GC.activeSkill(g2, { dragonQueenMilk: true }) === true
    && GC.activeSkill(g2, card("杀")) === false
    && has(f.bundles, '"demon-castle-guy-ai.js"'));
check("A4 二轮复查修复口径：远古记忆收尾清零（命中出口不清）",
  !has(f.skills, "    actor.guyAncientMemory = 0;\n    line(state, actor, \"远古记忆\");")
  && has(f.cardFx, "card._guyMemoryConsumed && (actor.guyAncientMemory || 0) > 0"));
check("A3 三处复查修复口径：canPlay 传 battle / _repeat 计入 / 迅猛增量补差",
  read(S + "battle-card-playability.js").includes("freeIntentPossible?.(actor, card, battle)")
  && !has(f.skills, "|| !entityCard(card) || card._repeat")
  && has(f.skills, "unit.guyFuryAttackBonus = bonus"));
}

// ---------------------------------------------------------------- A 静态装配
check("A1 数据四处同源 / 精英组 / bundle 六模块 + 置灰子模块",
  has(f.elite, 'id: "four_general_guy"') && has(f.elite, "window.GameDataDemonCastleGuyGroup")
  && has(f.cards, "C.eliteUnlocks.four_general_guy")
  && has(f.relics, '"龙眼双刃斧"') && has(f.relics, '"霸龙女王母乳"')
  && ["data-demon-castle-guy.js", "data-demon-castle-guy-cards.js",
    "data-demon-castle-guy-relics.js", "demon-castle-guy-common.js",
    "demon-castle-guy-skills.js", "demon-castle-guy-card-effects.js",
    "demon-castle-guy-relic-effects.js", "demon-castle-guy-ai.js",
    "battle-card-playability-guy.js"].every(x => has(f.bundles, `"${x}"`)));
check("A2 挂点齐备：专用结算 / 续跑 / 伤害 / 修正链 / 结束阶段 / AI / 置灰 / 限次 / 回合清零",
  ["battle-combat-skill-hooks.js", "battle-card-resume-hooks.js", "battle-damage-triggers.js",
    "battle-damage-resolution-modifiers.js", "battle-end-phase.js", "battle-ai.js",
    "battle-card-playability.js", "skill-once-per-turn.js", "battle-turn-state.js"]
    .every(x => {
      const src = read(S + x);
      return src.includes("DemonCastleGuy")
        || (x === "skill-once-per-turn.js" && src.includes('["dragonEyeAxe", "usedDragonEyeAxe"]'))
        || (x === "battle-turn-state.js" && src.includes("unit.usedDragonEyeAxe = false"));
    }));

console.log(`\n642 盖伊真实执行护栏  ${pass} / ${pass + red.length}` + (red.length ? `  RED=[${red.join(", ")}]` : ""));
if (red.length) process.exitCode = 1;
