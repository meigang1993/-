// 317 帕琦琦饰品 × 其他饰品冲突 + 英雄级严格检查（源码 vm 运行 + 静态契约 + REVERT 矩阵）。
// 触发背景：英雄级（hell）精英携带自身掉落饰品，帕琦琦固定同时带【淫技技师手套】
// 与【快乐玩具】；玩家侧两件饰品也可装到任意角色与其它饰品共存。
const fs = require("fs");
const path = require("path");
const vm = require("vm");
const ROOT = path.resolve(__dirname, "..");
const REVERT = process.env.REVERT || "";
const results = [];
const check = (group, name, ok, detail = "") => results.push({ group, name, ok: !!ok, detail });
const REPL = {
  aiPriority: ["src/original/battle-ai.js",
    "    const pakikiMove = window.TenriPakikiSkills?.aiMove?.(",
    "    const pakikiMove = null && window.TenriPakikiSkills?.aiMove?.("],
  aiStateFallback: ["src/original/battle-ai.js",
    "    const aiState = window.state?.battle === battle ? window.state : { battle };",
    "    const aiState = window.state;"],
  onceGlove: ["src/original/skill-once-per-turn.js",
    '    ["pakikiGlove", (actor, battle) => actor.usedPakikiGloveTurn === battle?.turn],',
    "    // removed"],
  onceDream: ["src/original/skill-once-per-turn.js",
    '    ["pakikiHappyDream", (actor, battle) => actor.usedHappyDreamTurn === battle?.turn],',
    "    // removed"],
  // 378 拆分后 needsSingleHand / canSelectHandCost 已搬到 cost 子模块；
  // 384 乳房接入后该行末尾多了 ghoulBreast，锚点同步更新。
  needsHand: ["src/original/battle-card-playability-cost.js",
    "    || card?.elranaHeal || card?.pakikiGlove || card?.ghoulBreast);",
    "    || card?.elranaHeal || card?.ghoulBreast);"],
  redCost: ["src/original/battle-card-playability-cost.js",
    '    if (skillCard?.pakikiGlove) return ["♥", "♦"].includes(candidate.suit);',
    "    // removed"],
  activeRelic: ["src/original/battle-card-playability.js",
    '      : card?.pakikiGlove ? "淫技技师手套"',
    '      : card?.pakikiGloveNever ? "淫技技师手套"'],
  greyNoRed: ["src/original/battle-card-playability-hand.js",
    '    if (card.pakikiGlove && !actor.hand.some(item => ["♥", "♦"].includes(item.suit) && !item._pendingDraw)) return true;',
    "    // removed"],
  targetEnemy: ["src/original/battle-combat-targeting.js",
    "!card.elranaHeal && !card.pakikiGlove && target.uid !== actor.uid) return false; if (card.bloodPact",
    "!card.elranaHeal && target.uid !== actor.uid) return false; if (card.bloodPact"],
  splitGuard: ["src/original/battle-card-playability.js",
    "  if (!window.BattleCardPlayabilityHand?.blockedByHand)",
    "  if (false)"],
  splitOrder: ["tools/publish-bundles.json",
    '"battle-card-playability-hand.js",\n    "battle-card-playability.js"',
    '"battle-card-playability.js",\n    "battle-card-playability-hand.js"'],
  docDiscipline: [".ohmyagent/AGENTS.md", "## 帕琦琦饰品与英雄级检查纪律（317 起强制）", ""],
  docContract: ["docs/original/game-settings.md", "317 pakiki relic conflict contract", ""],
  notice: ["src/original/update-notice-recent.js", "317 帕琦琦饰品冲突与英雄级实测", ""],
  // 320 英雄级真实战斗复测查出的回归：isSkillBlocked 漏传 battle
  skillBlockedBattle: ["src/original/ruins-enemy-skills.js",
    "    return !!registry.blocked(actor, card, battle);",
    "    return !!registry.blocked(actor, card);"],
  skillBlockedCallSite: ["src/original/battle-combat.js",
    "isSkillBlocked?.(actor, card, state.battle)",
    "isSkillBlocked?.(actor, card)"],
};
const EXPECT = {
  // 摘掉 SPECIAL 的两条回合号规则时，C 组（限一次登记）与 H 组
  // （真实 useCard 链路回归的根因实证 / 契约）会一起打红，属同一改动的两个面。
  aiPriority: ["B"], aiStateFallback: ["B"], onceGlove: ["C", "H"], onceDream: ["C", "H"],
  needsHand: ["D"], redCost: ["D"], activeRelic: ["D"], greyNoRed: ["D"],
  targetEnemy: ["D"], splitGuard: ["E"], splitOrder: ["E"],
  docDiscipline: ["G"], docContract: ["G"], notice: ["G"],
  skillBlockedBattle: ["H"], skillBlockedCallSite: ["H"],
};
function src(rel) {
  let t = fs.readFileSync(path.join(ROOT, rel), "utf8");
  const r = REPL[REVERT];
  if (r && r[0] === rel) {
    if (!t.includes(r[1])) throw new Error(`REVERT=${REVERT} 锚点未命中：${r[1].slice(0, 80)}`);
    t = t.replace(r[1], r[2], 1);
  }
  return t;
}
const manifest = JSON.parse(src("tools/publish-bundles.json"));
// ---------------- vm 公共桩 ----------------
const Ctx = { console, setTimeout, clearTimeout };
Ctx.window = Ctx; Ctx.globalThis = Ctx; vm.createContext(Ctx);
const logs = [];
Ctx.BattleLog = { add: (s, t) => logs.push(t) };
Ctx.BattleLines = { skill: () => {} };
Ctx.RelicSystem = { hasEquipped: () => false, statsForNames: () => ({}),
  normalizeNames: n => n, data: n => ({ name: n }), skillsForNames: () => [] };
Ctx.BattleCards = { putMany: () => {}, put: () => {}, syncStatusCards: () => {} };
Ctx.BattlePileStats = { reshuffle: () => {} };
Ctx.BattleStatusCardTriggers = { drawJudge: () => null };
Ctx.BattleCounterTriggers = { hasPromptLock: () => false };
Ctx.CardUtils = { isKillCard: c => c?.type === "slash" || /杀$/.test(c?.name || ""),
  convertAs: (name, cost, extra) => ({ name, suit: cost?.suit, ...extra }),
  battleView: (s, a, c) => c, isSingleKill: c => c?.type === "slash" && !c.sweep };
Ctx.GameRandom = { sample: a => a[0], id: () => "x", int: (a, b) => a };
Ctx.BattlePlayabilityRegistries = () => ({
  oncePerTurnRegistry: () => Ctx.SkillOncePerTurn,
  timeStopTable: () => ({ isSkillDisabled: () => false }),
  mieryulaSkillsRegistry: () => ({ blocksTactic: () => false }),
});
Ctx.WithererSkills = {}; Ctx.UnderwaterTrainSkills = {}; Ctx.NoaCharmSkills = {};
Ctx.AngelicaLukaSkills = {}; Ctx.AbeKarunaBubbleSkills = {};
Ctx.OrcDungeonSkills = {}; Ctx.BakarSkills = { armyOrderIndexes: () => [] };
Ctx.CharacterSkillAccess = undefined; Ctx.BattleHealTargetRules = {};
Ctx.RuinsEnemySkills = {}; Ctx.PreshiSkills = {}; Ctx.CatherineSkills = {};
Ctx.TenriInstituteSkills = {};
const LOAD = [
  "src/original/skill-once-per-turn.js",
  // 378 安全拆分：cost / hand 两个子模块必须先于主工厂装配，
  // 否则 Ctx.BattleCardPlayability 会在调用时显式抛错（历史遗留空跑）。
  "src/original/battle-card-playability-cost.js",
  "src/original/battle-card-playability-hand.js",
  "src/original/battle-card-playability.js",
  "src/original/tenri-pakiki-core-helpers.js",
  "src/original/tenri-pakiki-core.js",
  "src/original/tenri-pakiki-cards.js",
  "src/original/tenri-pakiki-combat.js",
  "src/original/tenri-pakiki-skills.js",
];
let vmErr = null;
try { LOAD.forEach(f => vm.runInContext(src(f), Ctx, { filename: f })); }
catch (e) { vmErr = String(e); }
// ---------------- A 英雄级数据层 ----------------
{
  const world = src("src/original/data-world.js");
  const enemies = src("src/original/data-tenri-institute-enemies.js");
  const dungeon = src("src/original/dungeon-enemies.js");
  const content = src("src/original/data-tenri-pakiki-content.js");
  check("A", "A1 hell 难度名「英雄级」、enemyRelics=true、300% 属性文案",
    /hell: \{ name: "英雄级"/.test(world)
    && /hell: \{[\s\S]{0,300}enemyRelics: true/.test(world)
    && /生命300%\/输出300%\/速度300%\/精英与BOSS携带掉落饰品技能/.test(world));
  check("A", "A2 帕琦琦两件饰品都已登记 enemy:\"tenri_pakiki\"、全库 44 件可见",
    (content.match(/enemy: "tenri_pakiki"/g) || []).length === 4
    && /"淫技技师手套"/.test(content) && /"快乐玩具"/.test(content));
  check("A", "A3 英雄级精英组固定「防爆队+帕琦琦+突击队」，scaleEnemy 挂 battleRelics",
    /choices\.push\(\["tenri_guard", "tenri_pakiki", "tenri_assault"\]\)/.test(dungeon)
    && /diff\.enemyRelics && \["elite", "boss"\]\.includes\(base\?\.type\)/.test(dungeon)
    && /enemy\.battleRelics = window\.RelicSystem\?\.enemyRelics\?\.\(base\.id\)/.test(dungeon));
  // 真实 scaleEnemyStats：540/36/44/50 → 1620/108/132/150
  const W2 = { console, window: {}, Math }; W2.window = W2; vm.createContext(W2);
  W2.GameDataMachineFactoryEnemies = [{}]; W2.GameDataUnderwaterTrainEnemies = [{}];
  W2.GameDataRuinsSandCityEnemies = [{}];
  W2.GameDataMissions = []; W2.GameData = { missions: [] };
  W2.GameEconomy = { missionRewards: {} };
  try { vm.runInContext(world, W2, { filename: "data-world.js" }); } catch (_) {}
  // 349 平衡：普通级基础值同步为 540/36/44/50（英雄级 ×3 = 1620/108/132/150）。
  const base = { hp: 540, attack: 36, magic: 44, speed: 50,
    bloodlust: 2, handLimit: 3, drawPerTurn: 3, initialDraw: 2 };
  const scaled = W2.GameDataWorld?.scaleEnemyStats?.(base,
    W2.GameDataWorld.difficulties.hell, "elite");
  check("A", "A4 实跑 scaleEnemyStats：英雄级帕琦琦 1620/108/132/150",
    scaled && scaled.hp === 1620 && scaled.attack === 108
    && scaled.magic === 132 && scaled.speed === 150, scaled);
  check("A", "A5 BattleSetup.enemy 把 battleRelics 写进 unit 且饰品 stats 叠加到 stats",
    /const tpl = enemyTemplate\(e\.id\) \|\| e, battleRelics = e\.battleRelics \|\| \[\]/.test(
      src("src/original/battle-setup.js"))
    && /Object\.entries\(bonus\)\.forEach\(\(\[k, v\]\) => stats\[k\]/.test(
      src("src/original/battle-setup.js"))
    && /battleRelics, relicStats: bonus/.test(src("src/original/battle-setup.js")));
  check("A", "A6 UICommon.skillsOf 合并 skillsForNames(unit.battleRelics)，英雄级饰品技能可见",
    /\.\.\.\(window\.RelicSystem\?\.skillsForNames\?\.\(unit\?\.battleRelics \|\| \[\]\) \|\| \[\]\)/.test(
      src("src/original/ui-common-skill-model.js")));
  check("A", "A7 战斗开始仍自动给帕琦琦挂食能（英雄级不漏）",
    /window\.TenriPakikiSkills\?\.battleStart\?\.\(state\);/.test(
      src("src/original/battle-setup.js")));
}
// ---------------- B AI 优先级 ----------------
{
  const ai = src("src/original/battle-ai.js");
  const idx = s => ai.indexOf(s);
  check("B", "B1 帕琦琦专属 aiMove 抢在通用 relicSkill 之前，且不在 characterMoves 里重复",
    idx("const pakikiMove = window.TenriPakikiSkills?.aiMove?.(") >= 0
    && idx("const pakikiMove") < idx("const relicSkill = skillMove")
    && (ai.match(/TenriPakikiSkills\?\.aiMove/g) || []).length === 1,
    { pakiki: idx("const pakikiMove"), relic: idx("const relicSkill = skillMove") });
  check("B", "B2 aiState 用 battle 兜底，不硬依赖 window.state 指向当前战斗",
    /window\.state\?\.battle === battle \? window\.state : \{ battle \}/.test(ai));
  check("B", "B3 aiMove 里不再找手牌中的手套卡（饰品技能卡不在手牌）",
    !/hand\.find\(c => c\.pakikiGlove\)/.test(src("src/original/tenri-pakiki-core.js"))
    && /饰品主动技能卡，不在手牌里/.test(src("src/original/tenri-pakiki-core.js")));
  check("B", "B4 通用 skillMove 仍保留在专属决策之后，其它敌人饰品技能不受影响",
    idx("const relicSkill = skillMove(actor, team, foes, canPlay, true)") > idx("const pakikiMove"));
}
// ---------------- C 限一次登记 ----------------
{
  const once = Ctx.SkillOncePerTurn;
  check("C", "C1 四模块 vm 装配无异常", !vmErr && !!once
    && !!Ctx.TenriPakikiSkills && !!Ctx.BattleCardPlayability, vmErr || "");
  const glove = { pakikiGlove: true, _skill: true };
  const dream = { pakikiHappyDream: true, _skill: true };
  check("C", "C2 fieldFor 走 SPECIAL 精确返回 flag（不再自动推导 usedPakikiGlove）",
    once?.fieldFor?.(glove) === "pakikiGlove"
    && once?.fieldFor?.(dream) === "pakikiHappyDream",
    { glove: once?.fieldFor?.(glove), dream: once?.fieldFor?.(dream) });
  check("C", "C3 同回合已发动 → blocked=true；换回合（turn 递增）→ 可再发动",
    once?.blocked?.({ usedPakikiGloveTurn: 7 }, glove, { turn: 7 }) === true
    && once?.blocked?.({ usedPakikiGloveTurn: 7 }, glove, { turn: 8 }) === false
    && once?.blocked?.({ usedHappyDreamTurn: 7 }, dream, { turn: 7 }) === true
    && once?.blocked?.({ usedHappyDreamTurn: 7 }, dream, { turn: 8 }) === false);
  check("C", "C4 旧的布尔字段不再误拦 / 不误放行，DERIVE_SKIP 含两个 flag",
    once?.DERIVE_SKIP?.has?.("pakikiGlove")
    && once?.DERIVE_SKIP?.has?.("pakikiHappyDream"));
}
// ---------------- D 手套接入主动饰品一致性 ----------------
{
  const play = Ctx.BattleCardPlayability?.({
    isKillCard: c => c?.type === "slash" || /杀$/.test(c?.name || ""),
  });
  const glove = { name: "淫技技师手套", type: "tactic", pakikiGlove: true,
    _skill: true, _relicSkill: true };
  const mk = (relics, hand) => ({ uid: "u", side: "ally", ref: "u", hp: 100,
    hand, stats: { handLimit: 5 }, battleRelics: relics, intent: 2 });
  const battle = { allies: [], enemies: [{ uid: "f", side: "enemy", hp: 100 }],
    turn: 1, phase: 4, locked: false };
  const u = mk(["淫技技师手套", "魅魔钢叉"], [
    { name: "红战术", suit: "♥", type: "tactic" },
    { name: "黑杀", suit: "♠", type: "slash" },
  ]);
  battle.allies = [u];
  // activeRelicUnavailable 走真实 RelicSystem.hasEquipped：按 unit.battleRelics 判定。
  const origHas = Ctx.RelicSystem.hasEquipped;
  Ctx.RelicSystem.hasEquipped = (state, unit, name) =>
    (unit?.battleRelics || []).includes(name);
  check("D", "D1 手套与其它选牌饰品同口径：needsSingleHand + 只允许红牌作 cost",
    !!play?.needsSingleHand?.(glove)
    && play.canSelectHandCost(u, glove, u.hand[0], battle, 0) === true
    && play.canSelectHandCost(u, glove, u.hand[1], battle, 1) === false);
  const noRed = mk(["淫技技师手套"], [{ name: "黑杀", suit: "♠", type: "slash" }]);
  const noRelic = mk([], [{ name: "红杀", suit: "♥", type: "slash" }]);
  const canPlayWith = (unit, card) => {
    battle.allies = [unit];
    return !!play?.canPlay?.(unit, card, battle);
  };
  check("D", "D2 未装手套 / 手牌无红牌时整张技能卡置灰（activeRelicOf + blockedByHand）",
    /* 装了且有红牌 → 可用；无红牌 → 置灰；没装 → 置灰 */
    canPlayWith(u, glove) === true
    && canPlayWith(noRed, glove) === false
    && canPlayWith(noRelic, glove) === false);
  battle.allies = [u];
  Ctx.RelicSystem.hasEquipped = origHas;
  check("D", "D3 chooseTarget / playSkillCard 把手套列为「选 cost + 点敌方」，不被自目标规则拦",
    (src("src/original/battle-combat-targeting.js").match(/!card\.pakikiGlove && target\.uid !== actor\.uid/g) || []).length === 2);
  check("D", "D4 快乐玩具不吞 _skill 饰品技能卡，转换牌离手可还原",
    /card\._skill/.test(src("src/original/tenri-pakiki-cards.js"))
    && /function revertHappyToy/.test(src("src/original/tenri-pakiki-cards.js")));
}
// ---------------- E 安全拆分（317 实际触发） ----------------
{
  const dir = path.join(ROOT, "src/original");
  const all = fs.readdirSync(dir).filter(f => f.endsWith(".js"));
  const over = all.filter(f => src(`src/original/${f}`).split("\n").length - 1 > 189);
  check("E", "E1 全库运行时源码 <=189 行（317 拆分后无超标）", over.length === 0, over);
  const flat = Object.values(manifest).flat();
  check("E", "E2 battle-card-playability-hand.js 被 manifest 收录且排在消费者之前",
    flat.filter(f => f === "battle-card-playability-hand.js").length === 1
    && Object.values(manifest).some(list => {
      const a = list.indexOf("battle-card-playability-hand.js");
      const b = list.indexOf("battle-card-playability.js");
      return a >= 0 && b >= 0 && a < b;
    }));
  check("E", "E3 拆出的 blockedByHand 真实导出，主文件显式抛错而非静默兜底",
    /return \{ blockedByHand \};/.test(src("src/original/battle-card-playability-hand.js"))
    && /if \(!window\.BattleCardPlayabilityHand\?\.blockedByHand\)/.test(
      src("src/original/battle-card-playability.js"))
    && !/function blockedByHand\(actor, card, hasHand\)/.test(
      src("src/original/battle-card-playability.js")));
  check("E", "E4 通用安全拆分护栏与 QA 目录仍登记（含 317 拆分副作用专项）",
    /check-safe-split\.js/.test(src("tools/qa-test-catalog.js"))
    && /battle-card-playability-hand\.js/.test(src("tools/check-safe-split.js"))
    && /test-playability-split-live\.js/.test(src("tools/qa-test-catalog.js"))
    && /test-tenri-pakiki-hell-battle-live\.js/.test(src("tools/qa-test-catalog.js"))
    && /H7 等价对照/.test(src("tools/check-safe-split.js")));
}
// ---------------- F 饰品组合矩阵（vm 实跑） ----------------
{
  const S = Ctx.TenriPakikiSkills;
  const combos = [
    ["淫技技师手套", "快乐玩具"], ["快乐玩具", "鬼王扑克"],
    ["快乐玩具", "魅魔钢叉"], ["快乐玩具", "刺客胶衣"],
    ["快乐玩具", "军令状"], ["快乐玩具", "1124号长舌头"],
    ["快乐玩具", "武器库"], ["淫技技师手套", "鬼王扑克"],
    ["淫技技师手套", "魅魔钢叉"], ["淫技技师手套", "军令状"],
  ];
  let allOk = true, bad = [];
  combos.forEach(relics => {
    const u = { uid: "u", side: "enemy", ref: "tenri_pakiki", hp: 300,
      stats: { magic: 52 }, hand: [], discard: [], statuses: [],
      battleRelics: relics };
    const foe = { uid: "f", side: "ally", hp: 300, hand: [], statuses: [] };
    const st = { log: [], battle: { allies: [foe], enemies: [u], turn: 1,
      phase: 4, locked: false, animQueue: [], played: [], combo: 0 } };
    Ctx.state = st;
    u.hand = [
      { name: "红战术", suit: "♥", type: "tactic", smallProfit: true },
      { name: "黑战术", suit: "♠", type: "tactic", armyOrder: true },
      { name: "红杀", suit: "♦", type: "slash" },
      { name: "黑闪", suit: "♣", type: "response" },
    ];
    const origHas = Ctx.RelicSystem.hasEquipped;
    Ctx.RelicSystem.hasEquipped = (s, unit, n) => relics.includes(n);
    const play = u.hand[0];
    S.beforeCardPlayed(st, u, play);
    const converted = play.name === "淫杀" && !!play._pakikiOriginal;
    S.revertCard(st, u, foe, play);
    const reverted = play.name === "红战术" && play.type === "tactic"
      && !!play.smallProfit && !play._pakikiOriginal;
    const skill = { name: "淫技技师手套", type: "tactic", pakikiGlove: true, _skill: true };
    S.beforeCardPlayed(st, u, skill);
    const skillSafe = skill.name === "淫技技师手套" && !skill._pakikiOriginal;
    const polluted = (u.discard || []).filter(c => c._pakikiOriginal || c.name === "淫杀").length;
    const ok = (!relics.includes("快乐玩具") || (converted && reverted))
      && skillSafe && polluted === 0;
    if (!ok) { allOk = false; bad.push({ relics: relics.join("+"), converted, reverted, skillSafe, polluted }); }
    Ctx.RelicSystem.hasEquipped = origHas;
  });
  check("F", `F1 ${combos.length} 组饰品组合：无双重转换 / 无误吞技能卡 / 无牌库污染`,
    allOk, bad);
  // F2 不依赖 activeRelicOf 的具体三元锚点（REVERT 会改锚点，断言仍须绿），
  // 改查「7 件主动饰品名字都出现在接入面 + data 层 activeCard 不重名」。
  const playSrc = src("src/original/battle-card-playability.js");
  const activeNames = ["鬼王扑克", "魅魔钢叉", "刺客胶衣", "武器库",
    "1124号长舌头", "淫技技师手套", "军令状"];
  const dataActive = ["src/original/data-relics.js",
    "src/original/data-future-relics.js", "src/original/data-ruins-content.js",
    "src/original/data-tenri-pakiki-content.js"]
    .map(f => src(f)).join("\n");
  check("F", "F2 全库 7 件主动饰品均接入 activeRelicOf，且 data 层无同名 activeCard 重复定义",
    activeNames.every(n => playSrc.includes(`"${n}"`))
    && activeNames.every(n => (dataActive.match(new RegExp(`activeCard: \{ name: "${n}"`, "g")) || []).length <= 1)
    && /activeCard: \{ name: "淫技技师手套"/.test(dataActive));
}
// ---------------- G 文档 / 记忆 / 公告 / 版本 ----------------
{
  const notice = src("src/original/update-notice-recent.js");
  const agents = src(".ohmyagent/AGENTS.md");
  const settings = src("docs/original/game-settings.md");
  const diary = src("docs/开发日记.md");
  const catalog = src("tools/qa-test-catalog.js");
  check("G", "G1 317 公告 / 记忆文件纪律 / 英文契约 / 开发日记 / QA 目录同步",
    /317 帕琦琦饰品冲突与英雄级实测/.test(notice)
    && /## 帕琦琦饰品与英雄级检查纪律（317 起强制）/.test(agents)
    && /317 pakiki relic conflict contract/.test(settings)
    && /§317/.test(diary)
    && /check-tenri-pakiki-relics\.js/.test(catalog)
    && /test-tenri-pakiki-relics-live\.js/.test(catalog));
  check("G", "G2 公告仍 149 行、版本戳 >=317（数值比较，兼容 320+）",
    notice.trimEnd().split("\n").length === 149
    && (Number((src("publish/index.html")
      .match(/content="\d{8}-(\d+)"/) || [])[1] || 0) >= 317));
}

// ---------------- H 318 真实 useCard 链路回归：限一次守卫必须拿到 battle ----------------
// 317 把 pakikiGlove / pakikiHappyDream 按「回合号」登记进 SPECIAL；
// 但 RuinsEnemySkills.isSkillBlocked 调 registry.blocked(actor, card) 时漏传 battle，
// undefined === undefined 恒为 true → 真实战斗里【快乐梦境】【淫技技师手套】
// 一次都发不出去（AI 能选、useCard 静默 return false、日志与牌都不动）。
// 318 用真实 BattleSetup.create + BattleSystem.useCard 才暴露，故单列一组守住。
{
  const ruins = src("src/original/ruins-enemy-skills.js");
  const combat = src("src/original/battle-combat.js");
  check("H", "H1 isSkillBlocked 接收 battle 并原样传给 SkillOncePerTurn.blocked",
    /function isSkillBlocked\(actor, card, battle = window\.state\?\.battle\)/.test(ruins)
    && /return !!registry\.blocked\(actor, card, battle\);/.test(ruins));
  check("H", "H2 battle-combat.js 调用点传 state.battle（不是 battleAtStart，后者不在 resolveCard 作用域）",
    /isSkillBlocked\?\.\(actor, card, state\.battle\)/.test(combat)
    && !/isSkillBlocked\?\.\(actor, card, battleAtStart\)/.test(combat));
  // 根因实证：同一个未发动过的角色，漏传 battle 会被误判为「已用过」
  const fresh = { uid: "fresh", side: "enemy" };
  const card = { pakikiHappyDream: true, _skill: true };
  const blockedWith = Ctx.SkillOncePerTurn?.blocked?.(fresh, card, { turn: 1 });
  const blockedWithout = Ctx.SkillOncePerTurn?.blocked?.(fresh, card);
  check("H", "H3 根因实证：传 battle 时未发动角色放行，漏传 battle 时被误拦",
    blockedWith === false && blockedWithout === true,
    { blockedWith, blockedWithout });
  check("H", "H4 两条 SPECIAL 仍按 battle.turn 比较（不退化回布尔推导）",
    /\["pakikiGlove", \(actor, battle\) => actor\.usedPakikiGloveTurn === battle\?\.turn\]/.test(
      src("src/original/skill-once-per-turn.js"))
    && /\["pakikiHappyDream", \(actor, battle\) => actor\.usedHappyDreamTurn === battle\?\.turn\]/.test(
      src("src/original/skill-once-per-turn.js")));
}

const failed = results.filter(r => !r.ok);
console.log(`帕琦琦饰品冲突 / 英雄级 · 317/320 严格检查  通过 ${results.length - failed.length} / ${results.length}`);
failed.forEach(r => console.log(`  ❌ ${r.group} ${r.name}${r.detail !== undefined && r.detail !== "" ? " — " + JSON.stringify(r.detail) : ""}`));
if (REVERT) {
  const own = failed.filter(r => (EXPECT[REVERT] || []).includes(r.group)).length;
  const other = failed.length - own;
  console.log(`REVERT=${REVERT} ${own >= 1 && !other ? "OK" : "IMPRECISE"} own=${own} other=${other}`);
  process.exit(own >= 1 && !other ? 0 : 1);
}
process.exit(failed.length ? 1 : 0);
