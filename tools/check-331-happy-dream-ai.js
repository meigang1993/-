// 331 严格检查：【快乐梦境】手牌不足 4 种花色时 AI 不再卡住。
// 根因：skillMove 会给 targetless 技能卡 60 分反复选中，useHappyDream 失败
// 只 log 不写限一次标记 → autoEnemy 的 while 循环打到 48 次上限（每轮 450ms）。
// 修复：① blockedByHand 4 花色置灰 ② dreamPick 共享判据 ③ 失败也写标记（双保险）
// ④ 331 安全拆分：discard + dreamPick 整体搬到 tenri-pakiki-core-helpers.js。
const fs = require("fs");
const path = require("path");
const vm = require("vm");
const ROOT = path.resolve(__dirname, "..");
const REVERT = process.env.REVERT || "";
const raw = p => fs.readFileSync(path.join(ROOT, p), "utf8");

const REPL = {
  noHandGuard: ["src/original/battle-card-playability-hand.js",
    "    if (card.pakikiHappyDream) {", "    if (false) {"],
  suitGuardOff: ["src/original/battle-card-playability-hand.js",
    '      if (suits.size < 4) return true;', '      if (false) return true;'],
  noStandardSuits: ["src/original/tenri-pakiki-core-helpers.js",
    '  const DREAM_SUITS = ["♥", "♦", "♠", "♣"];',
    '  const DREAM_SUITS = ["♥", "♦", "♠"];'],
  pendingDrawOff: ["src/original/tenri-pakiki-core-helpers.js",
    "      if (picked.length < 4 && c && !c._pendingDraw",
    "      if (picked.length < 4 && c && true"],
  noFailureMark: ["src/original/tenri-pakiki-core.js",
    "      actor.usedHappyDreamTurn = state.battle?.turn;\n      return true;",
    "      return true;"],
  aiMoveAlways: ["src/original/tenri-pakiki-core.js",
    "    if (dreamPick(actor).length >= 4 && actor.usedHappyDreamTurn !== state.battle?.turn)",
    "    if (true && actor.usedHappyDreamTurn !== state.battle?.turn)"],
  useHappyNoPick: ["src/original/tenri-pakiki-core.js",
    "    const picked = dreamPick(actor);",
    "    const picked = [];"],
  coreNoRef: ["src/original/tenri-pakiki-core.js",
    "  const { dreamPick, discard } = window.TenriPakikiCoreHelpers;",
    "  const dreamPick = () => [], discard = () => {};"],
  manifestDrop: ["tools/publish-bundles.json",
    '"tenri-pakiki-core-helpers.js",\n    "tenri-pakiki-core.js"',
    '    "tenri-pakiki-core.js"'],
  aggregateNoForward: ["src/original/tenri-pakiki-skills.js",
    "    dreamPick: C.dreamPick, discard: C.discard,", ""],
  discardNoShow: ["src/original/tenri-pakiki-core-helpers.js",
    '{ showDiscard: true });', "{});"],
  notice: ["src/original/update-notice-recent.js", "【331 修复】", "【330 修复补充】"],
  d05: ["docs/05-怪物与怪物技能与饰品.txt", "- 331 口径：", "- 330 口径（重复行，331 缺失）："],
  d12: ["docs/12-新副本素材-废墟沙城.txt", "- 331 复查：", "- 330 复查（重复行，331 缺失）："],
  settings: ["docs/original/game-settings.md", "## 331 happy-dream AI contract", "## 330 happy-dream AI contract"],
  agents: [".ohmyagent/AGENTS.md", "- **331 快乐梦境", "- **330 快乐梦境"],
  diary: ["docs/开发日记.md", "## §331", "## §330 附"],
  catalog: ["tools/qa-test-catalog.js", '"check-331-happy-dream-ai.js",', '"check-331-missing.js",'],
};
const EXPECT = {
  noHandGuard: ["A", "B"], suitGuardOff: ["A", "B"], noStandardSuits: ["A", "B"],
  pendingDrawOff: ["A", "B"], noFailureMark: ["A", "B"], aiMoveAlways: ["A", "B"],
  useHappyNoPick: ["A", "B"], coreNoRef: ["A", "B"], manifestDrop: ["A"],
  aggregateNoForward: ["A"], discardNoShow: ["A"],
  notice: ["C"], d05: ["C"], d12: ["C"], settings: ["C"],
  agents: ["C"], diary: ["C"], catalog: ["C"],
};
function src(rel) {
  let s = raw(rel);
  if (REVERT && REPL[REVERT] && REPL[REVERT][0] === rel) {
    const [, from, to] = REPL[REVERT];
    if (!s.includes(from)) throw new Error(`REVERT 锚点未命中 ${rel}: ${from.slice(0, 70)}`);
    s = s.replace(from, to, 1);
  }
  return s;
}
const results = [];
const check = (g, n, ok, d) => results.push({ g, n, ok: !!ok, d });

// ---------------- A 静态 ----------------
{
  const helpers = src("src/original/tenri-pakiki-core-helpers.js");
  const core = src("src/original/tenri-pakiki-core.js");
  const hand = src("src/original/battle-card-playability-hand.js");
  const agg = src("src/original/tenri-pakiki-skills.js");
  const manifest = JSON.parse(src("tools/publish-bundles.json"));
  const notice = src("src/original/update-notice-recent.js");
  check("A", "A1 331 安全拆分：helpers 承载 dreamPick/discard，core 无残留实现、严格引用转发",
    /function dreamPick\(actor\)/.test(helpers)
    && /const discard = \(state, unit, cards\)/.test(helpers)
    && !/function dreamPick\(|const DREAM_SUITS =/.test(core)
    && /const \{ dreamPick, discard \} = window\.TenriPakikiCoreHelpers;/.test(core)
    && /if \(!window\.TenriPakikiCoreHelpers\?\.dreamPick[\s\S]{0,120}throw new Error/.test(core));
  check("A", "A2 全库运行时源码 <=189 行；helpers 只归属一个 bundle 且排在 core 之前",
    (() => {
      const dir = path.join(ROOT, "src/original");
      const over = fs.readdirSync(dir).filter(f => f.endsWith(".js")
        && src("src/original/" + f).split("\n").length - 1 > 189);
      const owners = Object.entries(manifest)
        .filter(([, list]) => list.includes("tenri-pakiki-core-helpers.js"));
      const list = owners[0]?.[1] || [];
      return over.length === 0 && owners.length === 1
        && list.indexOf("tenri-pakiki-core-helpers.js") >= 0
        && list.indexOf("tenri-pakiki-core-helpers.js") < list.indexOf("tenri-pakiki-core.js");
    })(), (() => {
      const dir = path.join(ROOT, "src/original");
      return fs.readdirSync(dir).filter(f => f.endsWith(".js")
        && src("src/original/" + f).split("\n").length - 1 > 189);
    })());
  check("A", "A3 聚合层严格引用转发 dreamPick/discard，不复制实现",
    /dreamPick: C\.dreamPick, discard: C\.discard,/.test(agg)
    && !/function dreamPick\(/.test(agg));
  check("A", "A4 blockedByHand：快乐梦境 4 花色置灰；与 helpers 判据同口径（标准花色 + 排除待摸牌）",
    /if \(card\.pakikiHappyDream\) \{/.test(hand)
    && /suits\.size < 4\) return true;/.test(hand)
    && /\["♥", "♦", "♠", "♣"\]\.includes\(item\.suit\)/.test(hand)
    && /!item\._pendingDraw/.test(hand)
    && /\["♥", "♦", "♠", "♣"\]/.test(helpers)
    && /!c\._pendingDraw/.test(helpers));
  check("A", "A5 core：useHappyDream 用 dreamPick、失败写限一次标记；aiMove 与结算共判据",
    /const picked = dreamPick\(actor\);/.test(core)
    && /actor\.usedHappyDreamTurn = state\.battle\?\.turn;[\s\S]{0,80}return true;/.test(core)
    && /dreamPick\(actor\)\.length >= 4/.test(core)
    && !/suits\.size >= 4/.test(core));
  check("A", "A6 helpers 的 discard 仍带 showDiscard（327 出牌区轨迹不因拆分退化）",
    /showDiscard: true/.test(helpers));
}

// ---------------- B vm：真实装配 helpers + core ----------------
{
  const mk = () => {
    const ctx = { console: { warn() {} }, setTimeout, clearTimeout };
    ctx.window = ctx; ctx.globalThis = ctx; vm.createContext(ctx);
    ctx.BattleLog = { add: (s, t) => { (s.log ||= []).push(String(t)); } };
    ctx.BattleLines = { skill() {} };
    ctx.BattleCards = { putMany() {}, put() {}, syncStatusCards() {}, afterHandLost() {} };
    ctx.RelicSystem = { hasEquipped: () => false };
    ctx.GameRandom = { id: () => "x" };
    ctx.CardUtils = { fromEntity: (n, e) => ({ name: n, virtual: true, ...e }) };
    vm.runInContext(src("src/original/tenri-pakiki-core-helpers.js"), ctx,
      { filename: "tenri-pakiki-core-helpers.js" });
    vm.runInContext(src("src/original/tenri-pakiki-core.js"), ctx,
      { filename: "tenri-pakiki-core.js" });
    // 单独装配 blockedByHand 子模块（零依赖）
    const ctx2 = { console: { warn() {} } };
    ctx2.window = ctx2; ctx2.globalThis = ctx2; vm.createContext(ctx2);
    ctx2.BakarSkills = { armyOrderIndexes: () => [] };
    vm.runInContext(src("src/original/battle-card-playability-hand.js"), ctx2,
      { filename: "battle-card-playability-hand.js" });
    return { ctx, C: ctx.TenriPakikiCore, H: ctx.TenriPakikiCoreHelpers,
      block: ctx2.BattleCardPlayabilityHand.blockedByHand };
  };
  const mkState = hand => {
    const pakiki = { uid: "p", side: "enemy", ref: "tenri_pakiki",
      name: "帕琦琦", hp: 600, hand: hand.slice(), statuses: [], deck: [], discard: [] };
    const foe1 = { uid: "f1", side: "ally", hp: 100, statuses: [], hand: [] };
    const foe2 = { uid: "f2", side: "ally", hp: 100, statuses: [], hand: [] };
    const state = { battle: { turn: 3, phase: 4, allies: [foe1, foe2],
      enemies: [pakiki], animQueue: [], locked: false }, log: [] };
    return { state, pakiki, foe1, foe2 };
  };
  const CARD = s => ({ name: "牌", type: "slash", suit: s });
  const { ctx, C, H, block } = mk();

  // B1 dreamPick：4 花色 / 重复 / 待摸牌 / 非标准花色
  const b1 = [
    { label: "4 花色", hand: ["♥", "♦", "♠", "♣"].map(CARD), want: 4 },
    { label: "3 花色+重复", hand: ["♥", "♥", "♦", "♠"].map(CARD), want: 3 },
    { label: "2 花色", hand: ["♥", "♠", "♥", "♠"].map(CARD), want: 2 },
    { label: "待摸牌不算", hand: ["♥", "♦", "♠", "♣"].map(CARD)
      .map((c, i) => i === 3 ? { ...c, _pendingDraw: true } : c), want: 3 },
    { label: "非标准花色不算", hand: ["♥", "♦", "♠", "★"].map(CARD), want: 3 },
  ].map(x => ({ ...x, got: H.dreamPick({ hand: x.hand }).length }));
  check("B", "B1 dreamPick 5 组：4 花色才齐、重复/待摸牌/非标准花色不凑数",
    b1.every(x => x.got === x.want), b1.filter(x => x.got !== x.want));

  // B2 手牌不足：失败、写标记、不弃牌、不挂梦；再次发动被限一次挡住
  {
    const { state, pakiki, foe1 } = mkState(["♥", "♥", "♠", "♠"].map(CARD));
    const r1 = C.useHappyDream(state, pakiki, { pakikiHappyDream: true });
    const after1 = { r1, used: pakiki.usedHappyDreamTurn, hand: pakiki.hand.length,
      dream: !!foe1.pakikiDream,
      log: state.log.filter(t => /发动快乐梦境失败/.test(t)).length };
    const r2 = C.useHappyDream(state, pakiki, { pakikiHappyDream: true });
    const after2 = { r2, already: state.log.filter(t => /本出牌阶段已发动过/.test(t)).length };
    check("B", "B2 不足 4 花色：失败写日志 + 写限一次标记 + 不弃牌/不挂梦；二次发动被挡（双保险）",
      r1 === true && after1.used === 3 && after1.hand === 4 && !after1.dream
      && after1.log === 1 && after2.already === 1,
      { after1, after2 });
  }
  // B3 正常发动：弃 4 张、全体敌方挂梦、限一次标记
  {
    const { state, pakiki, foe1, foe2 } = mkState(["♥", "♦", "♠", "♣"].map(CARD));
    const r = C.useHappyDream(state, pakiki, { pakikiHappyDream: true });
    check("B", "B3 凑齐 4 花色：弃 4 张 + 2 名敌方各挂「梦」+ 写限一次标记",
      r === true && pakiki.hand.length === 0 && pakiki.usedHappyDreamTurn === 3
      && !!foe1.pakikiDream && !!foe2.pakikiDream
      && foe1.statuses.includes("梦") && foe2.statuses.includes("梦")
      && state.log.some(t => /弃置4张不同花色手牌/.test(t)));
  }
  // B4 aiMove：不足不选中，凑齐才优先返回快乐梦境
  {
    const short = mkState(["♥", "♥", "♠", "♠"].map(CARD));
    const a1 = C.aiMove(short.state, short.pakiki, short.state.battle.enemies,
      short.state.battle.allies, short.pakiki.hand, () => true, { slashTarget: () => short.foe1 });
    const full = mkState(["♥", "♦", "♠", "♣"].map(CARD));
    const a2 = C.aiMove(full.state, full.pakiki, full.state.battle.enemies,
      full.state.battle.allies, full.pakiki.hand, () => true, { slashTarget: () => full.foe1 });
    check("B", "B4 aiMove 与结算同判据：不足 4 花色不返回快乐梦境，凑齐才优先",
      !(a1?.card?.pakikiHappyDream) && !!a2?.card?.pakikiHappyDream,
      { a1: a1?.card?.name || null, a2: a2?.card?.name || null });
  }
  // B5 blockedByHand 直接单测
  {
    const dream = { pakikiHappyDream: true, name: "快乐梦境" };
    const cases = [
      { label: "2 花色", hand: ["♥", "♠", "♥", "♠"].map(CARD), want: true },
      { label: "3 花色+待摸", hand: ["♥", "♦", "♠", "♣"].map(CARD)
        .map((c, i) => i === 3 ? { ...c, _pendingDraw: true } : c), want: true },
      { label: "4 花色", hand: ["♥", "♦", "♠", "♣"].map(CARD), want: false },
      { label: "4 花色+非标准", hand: ["♥", "♦", "★", "♠"].map(CARD), want: true },
    ].map(x => ({ ...x, got: block({ hand: x.hand }, dream, true) }));
    check("B", "B5 玩家侧技能栏：不足 4 花色整张置灰，凑齐才可用（与 core 同口径）",
      cases.every(x => x.got === x.want), cases.filter(x => x.got !== x.want));
  }
}

// ---------------- C 文档 / 公告 / QA ----------------
{
  const notice = src("src/original/update-notice-recent.js");
  const d05 = src("docs/05-怪物与怪物技能与饰品.txt");
  const d12 = src("docs/12-新副本素材-废墟沙城.txt");
  const settings = src("docs/original/game-settings.md");
  const agents = src(".ohmyagent/AGENTS.md");
  const diary = src("docs/开发日记.md");
  const catalog = src("tools/qa-test-catalog.js");
  check("C", "C1 331 口径写入公告（仍 149 行）/ docs / 英文契约 / AGENTS / 开发日记 / QA 目录",
    (notice.match(/title: "/g) || []).length === 1 && notice.includes("window.UpdateNoticeRecent = [{ title:") && (notice.match(/title: "/g) || []).length === 1
    && /- 331 口径：/.test(d05) && /- 331 复查：/.test(d12)
    && /## 331 happy-dream AI contract/.test(settings)
    && /- \*\*331 快乐梦境/.test(agents) && /## §331/.test(diary)
    && /"check-331-happy-dream-ai\.js"/.test(catalog)
    && /"test-331-happy-dream-and-jamin-hell-live\.js"/.test(catalog)
    && fs.existsSync(path.join(ROOT, "tools/test-331-happy-dream-and-jamin-hell-live.js"))
    && !fs.existsSync(path.join(ROOT, "tools/_diag_dream_stuck.js")));
}

const failed = results.filter(r => !r.ok);
console.log(`331 快乐梦境 AI 卡住修复 / 安全拆分  严格检查  通过 ${results.length - failed.length} / ${results.length}`);
failed.forEach(r => console.log(`  ❌ ${r.g} ${r.n}${r.d ? " — " + JSON.stringify(r.d).slice(0, 500) : ""}`));
if (REVERT) {
  const want = EXPECT[REVERT] || [];
  const own = failed.filter(r => want.includes(r.g)).length;
  const other = failed.filter(r => !want.includes(r.g)).length;
  console.log(`REVERT=${REVERT} ${own >= 1 && !other ? "PRECISE_OK" : "IMPRECISE"} own=${own} other=${other}`);
  process.exit(own >= 1 && !other ? 0 : 1);
}
process.exit(failed.length ? 1 : 0);
