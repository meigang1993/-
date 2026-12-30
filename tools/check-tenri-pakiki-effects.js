// 314/315 帕琦琦三技能 / 两饰品实际效果严格检查（源码 vm 运行 + 静态契约 + REVERT 矩阵）。
const fs = require("fs");
const path = require("path");
const vm = require("vm");
const ROOT = path.resolve(__dirname, "..");
const REVERT = process.env.REVERT || "";
const results = [];
const check = (group, name, ok, detail = "") => results.push({ group, name, ok: !!ok, detail });
const REPL = {
  // 326：红判跳过效果整体取消，反向验证改为「回合开始又把 skip 置回 true」。
  dreamSkip: ["src/original/battle-turn-start.js",
    "      unit.skipPlayPhase = false;\n      unit.noResponse = false;",
    "      unit.skipPlayPhase = true;\n      unit.noResponse = false;"],
  groupHit: ["src/original/tenri-pakiki-combat.js",
    "const groupHit = !!(card.sweep || card.allTargets || card.aoeLineShown",
    "const groupHit = false && !!(card.sweep || card.allTargets || card.aoeLineShown"],
  deadOwner: ["src/original/tenri-pakiki-combat.js",
    '    if (!alive(pakiki)) {\n      delete unit.pakikiDream;\n      unmark(unit, "梦");',
    '    if (false) {\n      delete unit.pakikiDream;\n      unmark(unit, "梦");'],
  gluttonyLegal: ["src/original/tenri-pakiki-cards.js",
    "    const legal = (picker.targets || []).some(t => t.uid === targetUid)\n      && C.units(state).some(u => u.uid === targetUid && u.hp > 0);",
    "    const legal = true;"],
  transferNoFallback: ["src/original/tenri-pakiki-core.js",
    "    const target = targetUid\n      ? foes.find(u => u.uid === targetUid)",
    "    const target = foes.find(u => u.uid === targetUid)\n      || foes.slice().sort((a, b) => (b.hand?.length || 0) - (a.hand?.length || 0))[0];\n    const unusedTarget = targetUid\n      ? foes.find(u => u.uid === targetUid)"],
  onceLog: ["src/original/tenri-pakiki-core.js",
    '      log(state, `${actor.name} 的快乐梦境本出牌阶段已发动过。`);', "      // removed"],
  docSync: ["docs/original/game-settings.md", "314 pakiki effect contract", ""],
  // 326：回合戳已删，反向验证改为「红判不再走敏感翻倍的单一真相源」。
  dreamTurnStamp: ["src/original/tenri-pakiki-combat.js",
    'const amount = C.pleasureAmount(state, unit, stat(pakiki, "magic"));',
    'const amount = Math.max(0, stat(pakiki, "magic"));'],
  turnStampGuard: ["src/original/battle-turn-start.js",
    "      delete unit.pakikiDreamSkipTurn;", "      void 0;"],
  sensitiveBack: ["src/original/tenri-pakiki-cards.js",
    'const amount = C.pleasureAmount(state, target, stat(actor, "magic"));',
    'const amount = Math.max(0, stat(actor, "magic"));'],
  aiDreamBack: ["src/original/tenri-pakiki-ai-response.js",
    "if (window.TenriPakikiCombat?.dreamVoidsCard?.(state, actor, target, card))",
    "if (false && window.TenriPakikiCombat?.dreamVoidsCard?.(state, actor, target, card))"],
  aiAoeBack: ["src/original/tenri-pakiki-ai-response.js",
    "if (isAoe(card) && !allySupport(state, pakiki)) return false;",
    "if (false && isAoe(card) && !allySupport(state, pakiki)) return false;"],
  foodReturn: ["src/original/tenri-pakiki-combat.js",
    "      pakiki.pakikiFood = true;\n      mark(pakiki, \"食能\");", "      // removed"],
  ownerClear: ["src/original/tenri-pakiki-combat.js",
    "    if (C.isPakiki(unit)) {", "    if (false) {"],
  deathHook: ["src/original/battle-combat-defeat.js",
    "      window.TenriPakikiSkills?.onUnitDead?.(state, u);", "      void 0;"],
  deathContract: ["docs/original/game-settings.md", "315 pakiki death contract", ""],
  guardBack: ["src/original/battle-combat-defeat.js",
    "      window.TenriPakikiSkills?.onUnitDead?.(state, u);",
    "      if (!u.pakikiFoodDeadHandled) { u.pakikiFoodDeadHandled = true; window.TenriPakikiSkills?.onUnitDead?.(state, u); }"],
  reviveResetOff: ["src/original/tenri-ghoul-revival.js",
    "    delete unit.storedDiscarded;", "    // removed"],
  safeSplitDiscipline: [".ohmyagent/AGENTS.md",
    "## 文件超行数时的安全拆分流程（316 起强制）", ""],
};
const EXPECT = {
  dreamSkip: ["A"], groupHit: ["B"], deadOwner: ["C"],
  gluttonyLegal: ["D"], transferNoFallback: ["D"], onceLog: ["E"], docSync: ["F"],
  dreamTurnStamp: ["A"], turnStampGuard: ["A"], foodReturn: ["H"],
  ownerClear: ["H"], deathHook: ["H"], deathContract: ["F"],
  guardBack: ["H"], reviveResetOff: ["H"], safeSplitDiscipline: ["F"],
  sensitiveBack: ["A"], aiDreamBack: ["A"], aiAoeBack: ["A"],
};
function src(rel) {
  let s = fs.readFileSync(path.join(ROOT, rel), "utf8");
  const r = REPL[REVERT];
  if (r && r[0] === rel) {
    if (!s.includes(r[1])) throw new Error(`REVERT=${REVERT} 目标未命中：${r[1].slice(0, 80)}`);
    s = s.replace(r[1], r[2], 1);
  }
  return s;
}
// ---------------- A 326 梦红判取消跳过 / 敏感翻倍 / AI 响应决策 ----------------
{
  const ctx = { console, setTimeout, clearTimeout };
  ctx.window = ctx; ctx.globalThis = ctx; vm.createContext(ctx);
  ctx.BattleStatusCards = { judgement: () => {} };
  ctx.BattlePreparePrompts = () => ({
    skipExtract: () => {}, resolveReckless: () => {}, triggerReckless: () => false,
    resolveJudgement: () => {}, queueRecklessPrompt: () => {}, autoReckless: () => {},
  });
  ctx.BattlePrepareSequence = () => ({
    // 326：准备阶段不再写 skipPlayPhase（真实 TenriPakikiSkills.prepare 只结算伤害）。
    // 这里额外模拟「旧存档残留」字段，检验 continueStartPhase 会无条件清掉。
    resolve: (state, unit) => {
      if (state.battle.turn === 1) {
        unit.pakikiDreamSkipTurn = state.battle.turn;
      }
      return true;
    },
  });
  ctx.UICommon = { skillsOf: () => [] };
  ctx.CatherineSkills = { syncMagic: () => {} };
  ctx.NoaSideEffectSkills = { beginPlayPhase: () => true };
  ctx.SakuraRisaSkills = {}; ctx.RuinsEnemySkills = {};
  ctx.MieryulaTimeStop = {};
  // 709 安全拆分：回合开始链依赖两个前置工厂，VM 装配需同源加载。
  vm.runInContext(src("src/original/battle-turn-start-prompt-rules.js"), ctx, { filename: "battle-turn-start-prompt-rules.js" });
  vm.runInContext(src("src/original/battle-turn-start-draw-phase.js"), ctx, { filename: "battle-turn-start-draw-phase.js" });
  vm.runInContext(src("src/original/battle-turn-start.js"), ctx, { filename: "battle-turn-start.js" });
  const unit = { uid: "a1", side: "ally", hp: 100, hand: [], stats: { speed: 10 }, skills: [],
    skipPlayPhase: true, skipPlayReason: "快乐梦境", pakikiDreamSkipTurn: 1 };
  const battle = { turn: 1, activeUid: "a1", phase: 1, allies: [unit], enemies: [],
    roundOrder: ["a1"], roundIndex: 0, locked: false };
  const state = { battle };
  const deps = {
    active: b => b.allies[0], allUnits: b => b.allies.concat(b.enemies),
    combat: { checkDefeat: () => {}, checkEnd: () => {} }, draw: () => {},
    intentMax: () => 2, nextAnim: () => 0, nextRoundUnit: () => unit,
    tempAttack: () => 10, turnDrawCount: () => 2, record: () => {},
    waitEffects: async () => {}, getFinishTurn: () => () => true,
    advanceToInput: async () => {},
  };
  const flow = vm.runInContext("window.BattleTurnStart", ctx)(deps);
  flow.continuePreparedTurn(state, unit);
  check("A", "A1 326 梦红判不再跳过：回合开始后 skipPlayPhase 为 false、reason 清空",
    unit.skipPlayPhase === false && !unit.skipPlayReason,
    `skip=${unit.skipPlayPhase} reason=${unit.skipPlayReason}`);
  battle.turn += 1;
  delete battle._startPhaseToken;
  flow.continuePreparedTurn(state, unit);
  check("A", "A3 326 跨回合仍放行，不因残留 reason 无限跳过",
    unit.skipPlayPhase === false && !unit.skipPlayReason,
    `skip=${unit.skipPlayPhase} reason=${unit.skipPlayReason}`);
  check("A", "A4 314/315 旧存档残留的一次性回合戳被清理",
    unit.pakikiDreamSkipTurn === undefined);
  const combat = src("src/original/tenri-pakiki-combat.js");
  const cards = src("src/original/tenri-pakiki-cards.js");
  const core = src("src/original/tenri-pakiki-core.js");
  const turn = src("src/original/battle-turn-start.js");
  const ai = src("src/original/tenri-pakiki-ai-response.js");
  check("A", "A5 battle-turn-input / skipExtract 仍在 continueStartPhase 之后读取 skipPlayPhase",
    /unit\.skipPlayPhase\) \{/.test(src("src/original/battle-turn-input.js"))
    && /continueStartPhase\(state, unit\);/.test(src("src/original/battle-prepare-prompts.js"))
    && /if \(unit\.skipPlayPhase\) \{/.test(src("src/original/battle-prepare-resume.js")));
  check("A", "A6 源码：combat 不再写 skip/回合戳，turn-start 无条件清 false 并清旧戳",
    !/unit\.skipPlayPhase = true/.test(combat)
    && !/unit\.pakikiDreamSkipTurn =/.test(combat)
    && /unit\.skipPlayPhase = false;/.test(turn)
    && /delete unit\.pakikiDreamSkipTurn;/.test(turn));
  check("A", "A7 326 敏感翻倍单一真相源：core.pleasureAmount + 红/黑判 + 淫杀共用",
    /function pleasureAmount\(state, unit, base\)/.test(core)
    && /C\.pleasureAmount\(state, unit, stat\(pakiki, "magic"\)\)/.test(combat)
    && /C\.pleasureAmount\(state, pakiki, stat\(unit, "attack"\)\)/.test(combat)
    && /C\.pleasureAmount\(state, target, stat\(actor, "magic"\)\)/.test(cards)
    && /if \(result\?\.hpLoss > 0 && alive\(target\)\) \{[\s\S]{0,120}target\.pakikiSensitive = 2/.test(cards));
  check("A", "A8 326 AI：带梦且本会被无效化的牌不打响应牌",
    /if \(window\.TenriPakikiCombat\?\.dreamVoidsCard\?\.\(state, actor, target, card\)\)/.test(ai)
    && /return false;/.test(ai)
    && /function dreamVoidsCard\(state, actor, target, card\)/.test(combat));
  check("A", "A9 326 AI：AOE 仅当帕琦琦方还有其它存活友方时才动用响应牌",
    /function allySupport\(state, pakiki\)/.test(ai)
    && /if \(isAoe\(card\) && !allySupport\(state, pakiki\)\) return false;/.test(ai)
    && /u\.uid !== pakiki\?\.uid/.test(ai));
  check("A", "A10 326 AI 决策同时接入看破链与自动闪链（含神速之翼兜底拦截）",
    /allowResponse\?\.\([\s\S]{0,120}"counter"/.test(src("src/original/battle-card-counter-interactions.js"))
    && /allowResponse\?\.\([\s\S]{0,120}"dodge"/.test(src("src/original/battle-damage-resolution.js"))
    && /!pakikiSkip/.test(src("src/original/battle-damage-resolution.js")));
}
// ---------------- 真实模块 vm 装配 ----------------
const Ctx = { console, setTimeout, clearTimeout };
Ctx.window = Ctx; Ctx.globalThis = Ctx; vm.createContext(Ctx);
const logs = [];
Ctx.BattleLog = { add: (s, t) => logs.push(t) };
Ctx.BattleLines = { skill: (s, u, n) => logs.push(`[台词]${u?.name}:${n}`) };
Ctx.RelicSystem = { hasEquipped: () => false };
// 723：put 改为真实落堆 stub（此前空实现会让梦穴突袭归属修复后的牌凭空消失）。
// 产品 put 走 CardOwnership.destination 归堆，夹具按 holder 落堆即可，口径同源。
Ctx.BattleCards = { putMany: () => {},
  put: (b, holder, card, pile = "discard") => {
    const zone = holder?.pileStats || holder;
    if (zone && pile) (zone[pile] ||= []).push(card);
  }, syncStatusCards: () => {}, afterHandLost: () => {} };
Ctx.BattlePileStats = { reshuffle: () => {} };
Ctx.BattleStatusCardTriggers = { drawJudge: (state, unit) => {
  const card = unit.deck.pop() || { suit: "♠", name: "判定" };
  unit.discard.push(card); return { card, success: true };
} };
Ctx.BattleCounterTriggers = { hasPromptLock: () => false };
Ctx.CardUtils = {
  isKillCard: c => c?.type === "slash" || /杀$/.test(c?.name || ""),
  isSingleKill: c => !!c && c.type === "slash" && !c.sweep,
  convertAs: (name, cost, extra) => ({ name, suit: cost?.suit, ...extra }),
};
Ctx.GameRandom = { sample: a => a[0], id: () => "x" };
for (const f of ["src/original/tenri-pakiki-core-helpers.js", "src/original/tenri-pakiki-core.js", "src/original/tenri-pakiki-cards.js",
  "src/original/tenri-pakiki-combat.js", "src/original/tenri-pakiki-skills.js"]) {
  vm.runInContext(src(f), Ctx, { filename: f });
}
const S = Ctx.TenriPakikiSkills;
const mk = (uid, side, extra = {}) => Object.assign({ uid, side, name: uid, ref: uid,
  hp: 300, maxHp: 300, block: 0, intent: 2, gender: "female",
  stats: { attack: 40, magic: 52, speed: 30, maxHp: 300, bloodlust: 2, handLimit: 5 },
  hand: [], deck: [], discard: [], consumed: [], statuses: [], battleRelics: [] }, extra);
const mkState = (allies, enemies, extra = {}) => ({ log: [], battle: Object.assign({
  allies, enemies, turn: 1, phase: 4, activeUid: allies[0]?.uid, locked: false,
  animQueue: [], played: [], combo: 0 }, extra) });
// ---------------- B 「梦」无效化覆盖群体 / 无目标牌 ----------------
{
  const p = mk("p", "enemy", { ref: "tenri_pakiki", name: "帕琦琦" });
  const a = mk("a", "ally", { pakikiDream: { sourceUid: "p" }, statuses: ["梦"] });
  const st = mkState([a], [p]); Ctx.state = st;
  const single = S.interceptCard(st, a, p, { name: "杀", type: "slash" });
  const sweepSelf = S.interceptCard(st, a, a, { name: "机枪扫杀", type: "slash", sweep: true, targetless: true });
  const noTarget = S.interceptCard(st, a, null, { name: "魔王军入侵", type: "tactic", targetless: true, demonInvasion: true });
  const virtual = S.interceptCard(st, a, p, { name: "杀", type: "slash", virtual: true });
  const selfOnly = S.interceptCard(st, a, a, { name: "蓄力", type: "tactic", targetless: true, charge: 1 });
  check("B", "B1 单体 / 群体(target=自己) / 无目标全体 / 虚拟牌全部对帕琦琦无效",
    single && sweepSelf && noTarget && virtual, { single, sweepSelf, noTarget, virtual });
  check("B", "B2 对自己用的非攻击战术牌不被误拦", !selfOnly, { selfOnly });
  check("B", "B3 群体判据用单一 CardUtils 口径且保留 targetUids 精确过滤",
    /card\.sweep \|\| card\.allTargets \|\| card\.aoeLineShown/.test(src("src/original/tenri-pakiki-combat.js"))
    && /card\.targetUids\.includes\(pakiki\.uid\)/.test(src("src/original/tenri-pakiki-combat.js")));
}
// ---------------- C 施加者离场清「梦」 ----------------
{
  const p = mk("p", "enemy", { ref: "tenri_pakiki", name: "帕琦琦", hp: 0 });
  const a = mk("a", "ally", { deck: [{ name: "红判", suit: "♥" }],
    pakikiDream: { sourceUid: "p", sourceName: "帕琦琦" }, statuses: ["梦"] });
  const st = mkState([a], [p]); Ctx.state = st; logs.length = 0;
  let settled = 0;
  S.prepare(st, a, { directDamage: () => { settled += 1; } });
  check("C", "C1 施加者阵亡后梦标记与 status 清除、不再结算伤害、不留僵尸标记",
    !a.pakikiDream && !a.statuses.includes("梦") && settled === 0
    && logs.some(t => /离场而清除/.test(t)), { settled, logs: logs.slice() });
  // 黑色判定仍清标记
  const p2 = mk("p2", "enemy", { ref: "tenri_pakiki", name: "帕琦琦" });
  const b = mk("b", "ally", { deck: [{ name: "黑判", suit: "♠" }],
    pakikiDream: { sourceUid: "p2" }, statuses: ["梦"] });
  const st2 = mkState([b], [p2]); Ctx.state = st2;
  S.prepare(st2, b, { directDamage: () => {} });
  check("C", "C2 黑色判定反噬并清除梦标记", !b.pakikiDream && !b.statuses.includes("梦"));
}
// ---------------- D 贪食之梦非法目标不偷偷换人 ----------------
{
  const p = mk("p", "enemy", { ref: "tenri_pakiki", name: "帕琦琦", pakikiFood: true, statuses: ["食能"] });
  const e1 = mk("e1", "ally", { hand: [{ name: "1" }, { name: "2" }, { name: "3" }] });
  const e2 = mk("e2", "ally", { hand: [{ name: "4" }] });
  const st = mkState([e1, e2], [p]); Ctx.state = st; logs.length = 0;
  S.transferFood(st, p, "不存在的uid");
  check("D", "D1 core 层：显式非法 uid 不 fallback 到手牌最多敌人",
    !e1.pakikiFood && !e2.pakikiFood && p.pakikiFood === true
    && logs.some(t => /失败：目标不是存活/.test(t)), { e1: !!e1.pakikiFood, e2: !!e2.pakikiFood, logs });
  st.battle.pakikiGluttonyPicker = { unitUid: "p", targets: [{ uid: "e1" }, { uid: "e2" }] };
  logs.length = 0;
  S.resolvePakikiGluttony(st, "不存在的uid");
  check("D", "D2 面板层：非法 uid 按失败处理，不改挑任何敌人",
    !e1.pakikiFood && !e2.pakikiFood && logs.some(t => /失败：目标不是存活/.test(t)), { logs });
  // 合法目标仍可转移；不传 uid（AI）仍自动挑手牌最多者
  const reset = () => {
    [p, e1, e2].forEach(u => { u.pakikiFood = false; u.statuses = []; });
    p.pakikiFood = true; p.statuses = ["食能"];
  };
  reset();
  st.battle.pakikiGluttonyPicker = { unitUid: "p", targets: [{ uid: "e1" }, { uid: "e2" }] };
  S.resolvePakikiGluttony(st, "e1");
  const legalOk = e1.pakikiFood === true && p.pakikiFood === false;
  reset();
  const autoOk = S.transferFood(st, p) === true && e1.pakikiFood === true;
  check("D", "D3 合法指定转移成功；AI 不传 uid 仍自动挑手牌最多敌人",
    legalOk && autoOk, { legalOk, autoOk, e1: !!e1.pakikiFood, e2: !!e2.pakikiFood });
  check("D", "D4 面板层静态校验：legal 必须按 picker.targets + 存活双重判定",
    /const legal = \(picker\.targets \|\| \[\]\)\.some/.test(src("src/original/tenri-pakiki-cards.js"))
    && /C\.units\(state\)\.some\(u => u\.uid === targetUid && u\.hp > 0\)/.test(src("src/original/tenri-pakiki-cards.js")));
}
// ---------------- E 限一次跨回合 + 重复点击有提示 ----------------
{
  const p = mk("p", "enemy", { ref: "tenri_pakiki", name: "帕琦琦",
    hand: ["♠", "♥", "♣", "♦"].map((x, i) => ({ name: "牌" + i, suit: x, type: "tactic" })) });
  const a = mk("a", "ally");
  const st = mkState([a], [p]); Ctx.state = st; logs.length = 0;
  S.useSkillCard(st, p, p, { name: "快乐梦境", _skill: true, pakikiHappyDream: true });
  const first = !!a.pakikiDream;
  S.useSkillCard(st, p, p, { name: "快乐梦境", _skill: true, pakikiHappyDream: true });
  const repeatLog = logs.some(t => /本出牌阶段已发动过/.test(t));
  a.pakikiDream = null;
  p.hand = ["♠", "♥", "♣", "♦"].map((x, i) => ({ name: "牌B" + i, suit: x, type: "tactic" }));
  st.battle.turn += 1;
  S.useSkillCard(st, p, p, { name: "快乐梦境", _skill: true, pakikiHappyDream: true });
  check("E", "E1 快乐梦境：同回合第二次有提示、下一回合可再发动",
    first && repeatLog && !!a.pakikiDream && p.hand.length === 0,
    { first, repeatLog, next: !!a.pakikiDream });
  check("E", "E2 手套重复发动同样有提示",
    /淫技技师手套本出牌阶段已发动过/.test(src("src/original/tenri-pakiki-cards.js")));
}
// ---------------- G 既有机制未退化 ----------------
{
  // 梦穴突袭：实体消耗牌前置拦截 + 虚拟淫杀
  const p = mk("p", "enemy", { ref: "tenri_pakiki", name: "帕琦琦" });
  const a = mk("a", "ally", { hand: [{ name: "愈魔瓶", type: "consume", suit: "♥" }] });
  const st = mkState([a], [p]); Ctx.state = st;
  const used = [];
  const res = S.interceptConsume(st, a, a, a.hand[0], {
    useVirtualKill: (ss, u, t, c) => { used.push(c); a.hp -= 10; },
  });
  check("G", "G1 梦穴突袭：实体消耗牌触发虚拟【淫杀】并无效化原牌",
    res === true && used[0]?.name === "淫杀" && used[0]?.pleasureKill
    && a.hand.length === 0 && a.consumed.length === 1);
  // 快乐玩具不吞手套技能卡、转换牌可还原
  const g = mk("g", "enemy");
  const glove = { name: "淫技技师手套", type: "tactic", pakikiGlove: true, _skill: true };
  const tactic = { name: "零头小利", type: "tactic", smallProfit: true };
  g.hand.push(glove, tactic);
  const st2 = mkState([], [g]); Ctx.state = st2;
  Ctx.RelicSystem.hasEquipped = (s, u, n) => n === "快乐玩具";
  S.beforeCardPlayed(st2, g, glove); S.beforeCardPlayed(st2, g, tactic);
  const gloveSafe = !!glove.pakikiGlove && tactic.name === "淫杀";
  S.revertCard(st2, g, g, tactic);
  check("G", "G2 快乐玩具：手套技能卡(_skill)不被吞，普通战术牌转换后离手还原",
    gloveSafe && tactic.name === "零头小利" && !!tactic.smallProfit);
  Ctx.RelicSystem.hasEquipped = () => false;
  // 食能收集
  const p2 = mk("p2", "enemy", { ref: "tenri_pakiki", name: "帕琦琦", pakikiFood: true });
  const a2 = mk("a2", "ally", { pakikiFood: true, statuses: ["食能"],
    hand: [{ name: "敌牌", type: "slash", suit: "♠" }] });
  const st3 = mkState([a2], [p2]); Ctx.state = st3;
  const card = a2.hand[0];
  S.collectFood(st3, a2);
  check("G", "G3 食能收集：帕琦琦获得全部手牌、标记转回自己",
    p2.hand.includes(card) && a2.hand.length === 0
    && !!p2.pakikiFood && !a2.pakikiFood && !a2.statuses.includes("食能"));
}
// ---------------- H 315 食能阵亡归属 + 红判一次性 ----------------
{
  vm.runInContext(src("src/original/battle-combat-defeat.js"), Ctx,
    { filename: "battle-combat-defeat.js" });
  const defeat = Ctx.BattleCombatDefeat({ deps: {},
    allUnits: b => b.allies.concat(b.enemies),
    pendingFatalAnim: () => false, clearSelection: () => {} });
  // H1 持有者阵亡
  const p = mk("p", "enemy", { ref: "tenri_pakiki", id: "tenri_pakiki",
    name: "帕琦琦", hp: 600, maxHp: 600 });
  const a1 = mk("a1", "ally", { pakikiFood: true, statuses: ["食能"], hand: [{ name: "1" }] });
  const a2 = mk("a2", "ally");
  const st = mkState([a1, a2], [p]); Ctx.state = st; logs.length = 0;
  a1.hp = 0;
  defeat.discardDeadHands(st, st.battle);
  check("H", "H1 食能持有者阵亡：尸体标记/徽章清除并立即转移回帕琦琦",
    !a1.pakikiFood && !a1.statuses.includes("食能")
    && !!p.pakikiFood && p.statuses.includes("食能")
    && logs.some(t => /转移回帕琦琦/.test(t)), logs.slice());
  // H2 之后帕琦琦仍能再发动
  logs.length = 0;
  const endRes = S.endTurn(st, p);
  check("H", "H2 标记回归后贪食之梦可再次发动，不再本场永久失效",
    endRes === true && (a2.pakikiFood || !!st.battle.pakikiGluttonyPicker),
    { endRes, a2: !!a2.pakikiFood, picker: !!st.battle.pakikiGluttonyPicker });
  // H3 幂等
  logs.length = 0;
  defeat.discardDeadHands(st, st.battle);
  check("H", "H3 阵亡清算幂等：重复结算不重复写日志、不重复挂标记",
    logs.filter(t => /食能|贪食之梦/.test(t)).length === 0
    && !a1.pakikiFood, logs.slice());
  // H4 施术者阵亡
  const p2 = mk("p2", "enemy", { ref: "tenri_pakiki", id: "tenri_pakiki",
    name: "帕琦琦", hp: 0 });
  const b1 = mk("b1", "ally", { pakikiFood: true, statuses: ["食能"] });
  const st2 = mkState([b1], [p2]); Ctx.state = st2; logs.length = 0;
  defeat.discardDeadHands(st2, st2.battle);
  check("H", "H4 施术者阵亡：全场食能清除，不留僵尸标记",
    !b1.pakikiFood && !b1.statuses.includes("食能")
    && logs.some(t => /贪食之梦失效/.test(t)), logs.slice());
  // H5 collectFood 兜底
  logs.length = 0;
  b1.pakikiFood = true; b1.statuses.push("食能");
  S.collectFood(st2, b1);
  check("H", "H5 collectFood 在施术者已阵亡时主动清标记，不再静默 return",
    !b1.pakikiFood && !b1.statuses.includes("食能")
    && logs.some(t => /阵亡而清除/.test(t)), logs.slice());
  // H6 挂点契约
  check("H", "H6 阵亡钩子接在 discardDeadHands（无持久守卫）且聚合层已导出",
    !/pakikiFoodDeadHandled/.test(src("src/original/battle-combat-defeat.js"))
    && /TenriPakikiSkills\?\.onUnitDead\?\./.test(src("src/original/battle-combat-defeat.js"))
    && /onUnitDead: B\.onUnitDead/.test(src("src/original/tenri-pakiki-skills.js"))
    && /dreamVoidsCard: B\.dreamVoidsCard/.test(src("src/original/tenri-pakiki-skills.js"))
    && /allowResponse: \(\.\.\.args\)/.test(src("src/original/tenri-pakiki-skills.js"))
    && /return \{ prepare, dreamVoidsCard, interceptCard, interceptConsume,[\s\S]{0,160}onUnitDead \};/
      .test(src("src/original/tenri-pakiki-combat.js")));
}

  check("H", "H7 316：阵亡清算不挂持久一次性守卫（复活后二次阵亡仍会清算）",
    !/pakikiFoodDeadHandled/.test(src("src/original/battle-combat-defeat.js")));
  check("H", "H8 316：两处复活均重置 deathDiscarded 与 storedDiscarded",
    ["src/original/tenri-ghoul-revival.js", "src/original/sakura-risa-lifecycle-skills.js"]
      .every(f => /delete unit\.deathDiscarded;/.test(src(f))
        && /delete unit\.storedDiscarded;/.test(src(f))));
  check("H", "H9 316：onUnitDead 自身幂等（无标记早退）且安全拆分护栏已登记",
    /if \(!unit\?\.pakikiFood\) return;/.test(src("src/original/tenri-pakiki-combat.js"))
    && /if \(!holders\.length\) return;/.test(src("src/original/tenri-pakiki-combat.js"))
    && /check-safe-split\.js/.test(src("tools/qa-test-catalog.js")));

// ---------------- F 文档 / 公告 / 版本 ----------------
{
  const notice = src("src/original/update-notice-recent.js");
  const settings = src("docs/original/game-settings.md");
  const d05 = src("docs/05-怪物与怪物技能与饰品.txt");
  const diary = src("docs/开发日记.md");
  const agents = src(".ohmyagent/AGENTS.md");
  const catalog = src("tools/qa-test-catalog.js");
// 664：删除过期时点快照断言 F1（公告/计数/版本戳旧轮次口径，654 后已失效）
  check("F", "F2 docs/05 写明群体牌无效 / 施加者离场清除 / 非法目标失败三条口径",
    /群体/.test(d05) && /离场/.test(d05) && /不是存活的敌方角色/.test(d05));
  const index = src("publish/index.html");
  const m = index.match(/20260915-(\d{3})/);
  check("F", "F3 版本戳 >=316 且公告仍 149 行",
    !!m && Number(m[1]) >= 316 && (notice.match(/title: "/g) || []).length === 1);
  check("F", "F4 316 记忆文件含「文件超行数时的安全拆分流程」强制纪律 + 安全拆分护栏已登记",
    /## 文件超行数时的安全拆分流程（316 起强制）/.test(agents)
    && /禁止靠精简注释/.test(agents)
    && /check-safe-split\.js/.test(agents)
    && /check-safe-split\.js/.test(catalog));
}
const failed = results.filter(r => !r.ok);
console.log(`帕琦琦技能 / 饰品 · 314/315/316/326 严格检查  通过 ${results.length - failed.length} / ${results.length}`);
failed.forEach(r => console.log(`  ❌ ${r.group} ${r.name}${r.detail ? " — " + JSON.stringify(r.detail) : ""}`));
if (REVERT) {
  const own = failed.filter(r => (EXPECT[REVERT] || []).includes(r.group)).length;
  const other = failed.length - own;
  console.log(`REVERT=${REVERT} ${own >= 1 && !other ? "OK" : "IMPRECISE"} own=${own} other=${other}`);
  process.exit(own >= 1 && !other ? 0 : 1);
}
process.exit(failed.length ? 1 : 0);
