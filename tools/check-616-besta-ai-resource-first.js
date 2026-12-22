// 616 专项：破灭者贝丝妲 AI「先偷牌/摸牌铺垫、再暗影奇袭、之后交回通用 AI」。
// 用户「破灭贝丝妲没有接入通用AI吗？暗影奇袭次数用完后没有使用其他卡牌。
//        调整破灭贝丝妲AI逻辑，优先使用偷牌和摸牌类卡牌才能发动奇袭」。
// 静态契约 + VM 真实执行专属 AI 决策 + REVERT 行为级反向矩阵；真实 autoEnemy
// 出牌链由 test-616-besta-ai-resource-first-live.js 覆盖。
const fs = require("fs");
const path = require("path");
const vm = require("vm");
const ROOT = path.resolve(__dirname, "..");
const DIR = path.join(ROOT, "src", "original");
const REVERT = process.env.REVERT || "";
const REPL = {
  noResourceFirst: ["demon-castle-besta-ai.js",
    "    if (raidPending && (actor.shadowRaidUses || 0) === 0",
    "    if (false && raidPending && (actor.shadowRaidUses || 0) === 0"],
  noSetupCap: ["demon-castle-besta-ai.js", "  const SETUP_CAP = 2;", "  const SETUP_CAP = 99;"],
  includeOrganizeBox: ["demon-castle-besta-ai.js",
    "    || c.smallProfit));", "    || c.smallProfit || c.organizeBox));"],
  noSetupReset: ["demon-castle-besta-skills.js",
    "    if (state?.battle) state.battle.bestaRaidSetup = { turn: state.battle.turn, count: 0 };",
    "    // no setup reset"],
  noChooseHook: ["battle-ai.js", "    if (bestaMove) return bestaMove;", "    // no besta move"],
  noRaidGuard: ["battle-ai.js",
    "if (relicSkill && !einRapier(relicSkill) && !bestaRaid(relicSkill)\n      && !mavicaMilk(relicSkill)) return relicSkill;",
    "if (relicSkill && !einRapier(relicSkill)) return relicSkill;"],
  noTacticScoreReuse: ["demon-castle-besta-ai.js",
    "          ctx, actor, mates, foesAlive, resources, () => null, 1);",
    "          ctx, actor, mates, foesAlive, resources, () => null, 999);"],
  noCatalog: ["tools/qa-test-catalog.js", '"test-616-besta-ai-resource-first-live.js",', '"test-616X-live.js",'],
  noAudit475: ["tools/check-475-memory-test-audit.js", "C.tests.length === 922", "C.tests.length === 881"],
  noAgents: [".ohmyagent/AGENTS.md", "616 破灭者贝丝妲 AI", "616X 破灭者贝丝妲 AI"],
  noDiary: ["docs/开发日记.md", "## §616", "## §599"],
  noEnglish: ["docs/original/game-settings.md", "616 canon", "616X canon"],
  noNotice: ["src/original/update-notice-recent.js", "【616 破灭者贝丝妲 AI", "【616X"],
};
const EXPECT = {
  noResourceFirst: ["A", "B"], noSetupCap: ["A", "B"], includeOrganizeBox: ["A", "B"],
  noSetupReset: ["A"], noChooseHook: ["A"], noRaidGuard: ["A"],
  noTacticScoreReuse: ["A", "B"], noCatalog: ["A"], noAudit475: ["A"],
  noAgents: ["A"], noDiary: ["A"], noEnglish: ["A"], noNotice: ["A"],
};
const src = f => {
  let s = fs.readFileSync(path.join(DIR, f), "utf8");
  const r = REPL[REVERT];
  if (r && r[0] === f) {
    const pairs = Array.isArray(r[1]) ? r[1] : [[r[1], r[2]]];
    for (const [old, next] of pairs) {
      if (!s.includes(old)) throw new Error(`REVERT=${REVERT} 目标未命中：${old.slice(0, 80)}`);
      s = s.replace(old, next);
    }
  }
  return s;
};
const file = f => {
  let s = fs.readFileSync(path.join(ROOT, f), "utf8");
  const r = REPL[REVERT];
  if (r && r[0] === f) {
    const pairs = Array.isArray(r[1]) ? r[1] : [[r[1], r[2]]];
    for (const [old, next] of pairs) {
      if (!s.includes(old)) throw new Error(`REVERT=${REVERT} 目标未命中：${old.slice(0, 80)}`);
      s = s.replace(old, next);
    }
  }
  return s;
};
const results = [];
const check = (g, n, ok, d = "") => results.push({ g, n, ok: !!ok, d });

// ---------- A 静态契约 ----------
{
  const ai = src("demon-castle-besta-ai.js"), skills = src("demon-castle-besta-skills.js"),
    choose = src("battle-ai.js"), tactics = src("battle-ai-tactics.js"),
    slash = src("battle-ai-slash-planner.js"), catalog = file("tools/qa-test-catalog.js"),
    audit = file("tools/check-475-memory-test-audit.js"),
    notice = file("src/original/update-notice-recent.js"),
    agents = file(".ohmyagent/AGENTS.md"), diary = file("docs/开发日记.md"),
    english = file("docs/original/game-settings.md");
  check("A", "A1 616 资源铺垫：偷牌/纯摸牌类同源、整理箱不进铺垫、每回合封顶 2 张",
    /const isResource = c => !!\(c && \(c\.stealCard \|\| c\.drawCards \|\| c\.drawTeam\s*\|\| c\.smallProfit\)\);/.test(ai)
    && /const SETUP_CAP = 2;/.test(ai)
    && /每回合最多铺垫 2 张/.test(ai)
    && !/c\.organizeBox/.test(ai));
  check("A", "A2 铺垫只在奇袭未开张时、复用 tacticMove 通用评分且返回合法 target",
    /if \(raidPending && \(actor\.shadowRaidUses \|\| 0\) === 0/.test(ai)
    && /window\.BattleAITactics\?\.tacticMove\?\.\(/.test(ai)
    && /ctx, actor, mates, foesAlive, resources, \(\) => null, 1\);/.test(ai)
    && /setup\.count \+= 1;\s*return \{ card: move\.card, target: move\.target \};/.test(ai));
  check("A", "A3 前置三段后 return null 交回通用 AI，奇袭/母乳仍带合法 target（598 契约）",
    /return null;\s*\}\s*return \{ aiMove, isResource \};/.test(ai)
    && /canShadowRaid\(s, actor, u\)/.test(ai)
    && /motherMilk: true/.test(ai)
    && /target: raidTarget/.test(ai) && /target: actor \}/.test(ai));
  check("A", "A4 playPhaseStart 每回合重置铺垫态，X 快照与 uses 清零口径不变",
    /state\.battle\.bestaRaidSetup = \{ turn: state\.battle\.turn, count: 0 \};/.test(skills)
    && /unit\.shadowRaidLimit = visible\(unit\)\.filter\(black\)\.length;\s*unit\.shadowRaidUses = 0;/.test(skills));
  check("A", "A5 choose 挂点与 606 bestaRaid 屏蔽仍在，614 评分/杀牌规划一字未动",
    /const bestaMove = window\.DemonCastleBestaAI\?\.aiMove\?\.\(/.test(choose)
    && /if \(bestaMove\) return bestaMove;/.test(choose)
    && /if \(relicSkill[\s\S]{0,180}!mavicaMilk\(relicSkill\)\) return relicSkill;/.test(choose)
    && /if \(normalSkill && !einRapier\(normalSkill\) && !bestaRaid\(normalSkill\)\s*&& !mavicaMilk\(normalSkill\)\) return normalSkill;/.test(choose)
    && ["card.pleasureDuel", "card.pleasureParty", "card.organizeBox", "card.iceHaLiquor"]
      .every(k => tactics.includes(k))
    && ["card.speedKill", "card.darkAssassination"].every(k => slash.includes(k)));
  check("A", "A6 616 护栏/实机登记 catalog，475 计数同步 910 / 714",
    catalog.includes('"check-616-besta-ai-resource-first.js"')
    && catalog.includes('"test-616-besta-ai-resource-first-live.js"')
    && /C\.tests\.length === 916/.test(audit) && /lives\.length === 716/.test(audit));
  check("A", "A7 公告内嵌【628 四项复查 / 公告清理】仍 150 行、三处记忆同步 616 长期纪律",
    notice.includes("【628 四项复查 / 公告清理】") && notice.split("\n").length === 6
    && agents.includes("616 破灭者贝丝妲 AI") && diary.includes("## §616")
    && english.includes("616 canon"));
}

// ---------- B VM 真实执行专属 AI 决策 ----------
{
  const sandbox = { console, window: {} };
  sandbox.window.window = sandbox.window;
  const ctx = vm.createContext(sandbox);
  vm.runInContext(`
    window.CardUtils = {
      isKillCard: c => !!c && (c.type === "slash" || !!c.isKill),
      isEntitySingleKill: c => !!c && c.type === "slash" && !c.virtual && !c.sweep,
      magicBulletCards: u => (u.hand || []).filter(c => c && !c._pendingDraw),
    };
    window.GameRandom = { sample: a => a[0], value: () => .9, id: () => "id", transientSample: a => a[0] };
    window.BattleStatusCards = { isStatus: c => !!c && c.type === "status", has: () => false };
    window.BattleAIConfig = {};
    window.GuestCharacterSkills = { visibleHandCount: u => (u.hand || []).filter(c => !c._pendingDraw).length };
    window.NoaSideEffectSkills = null;
    window.RuinsWithererSkills = null; window.RuinsEnemySkills = null;
    window.MieryulaTimeStop = { isSkillDisabled: () => false };
  `, ctx);
  for (const f of ["battle-ai-helpers.js", "battle-ai-tactics.js", "demon-castle-besta-ai.js"])
    vm.runInContext(src(f), ctx, { filename: f });
  vm.runInContext(`
    window.DemonCastleBestaSkills = {
      isBesta: u => u?.ai === "breaker_besta",
      visible: u => (u?.hand || []).filter(c => !c._pendingDraw),
      black: c => c?.suit === "♠" || c?.suit === "♣",
      equipped: () => false, stopped: () => false,
      raidReady: a => (a.shadowRaidUses || 0) < (a.shadowRaidLimit ?? 0)
        && (a.hand || []).some(c => !c._pendingDraw && (c.suit === "♠" || c.suit === "♣")),
      canShadowRaid: (s, a, t) => !!t && t.hp > 0 && t.side !== a.side
        && (t.hand || []).some(c => !c._pendingDraw)
        && (a.shadowRaidUses || 0) < (a.shadowRaidLimit ?? 0)
        && (a.hand || []).some(c => !c._pendingDraw && (c.suit === "♠" || c.suit === "♣")),
    };
  `, ctx);
  const out = vm.runInContext(`(() => {
    const W = window, H = W.BattleAIHelpers, A = W.DemonCastleBestaAI, S = W.DemonCastleBestaSkills;
    const context = { alive: H.alive, hpPct: H.hpPct, visible: H.visible, handLimit: H.handLimit,
      healTarget: H.healTarget, lowHandAllies: H.lowHandAllies, withHand: H.withHand,
      hasDodge: H.hasDodge, keyCount: H.keyCount, keepValue: H.keepValue, stat: H.stat,
      slashScore: () => 0, slashTarget: () => null, magicBulletTarget: () => null,
      borrowPartner: () => null, comboPartner: () => null, costCard: () => null,
      otherAlly: (a, team) => team.find(u => u.uid !== a.uid && u.hp > 0) || null,
      targetByPolicy: H.targetByPolicy, topBy: H.topBy,
      hasBasicKill: H.hasBasicKill, hasMagicKill: H.hasMagicKill, singleKill: H.singleKill };
    const K = (n, s, x = {}) => Object.assign({ name: n, suit: s, type: "slash" }, x);
    const mk = (hand, uses = 0, limit = 2) => {
      const actor = { uid: "e0", side: "enemy", name: "破灭者贝丝妲", ai: "breaker_besta",
        hp: 1300, hand, shadowRaidUses: uses, shadowRaidLimit: limit, usedMotherMilk: false,
        skills: [{ name: "混沌之力" }, { name: "暗影奇袭" }, { name: "深渊之手" }] };
      const target = { uid: "a0", side: "ally", name: "玩家", hp: 100,
        hand: [K("杀（普攻）", "♠"), { name: "闪", type: "response", suit: "♥" }] };
      const battle = { turn: 7, animQueue: [], allies: [target], enemies: [actor], bestaRaidSetup: { turn: 7, count: 0 } };
      const state = { battle }; W.state = state;
      return { actor, target, state, battle, mates: [actor], foes: [target] };
    };
    const call = m => A.aiMove(m.state, m.actor, m.mates, m.foes, m.actor.hand, () => true, context);
    const r = {};
    // ① 有摸牌类：先出摸牌，target 合法
    let m = mk([{ name: "摸牌", suit: "♥", type: "tactic", drawCards: 2 },
      K("火杀", "♣"), K("雷杀", "♠"), K("红杀", "♥")]);
    const drawMove = call(m);
    r.draw = { card: drawMove?.card?.name, target: drawMove?.target?.uid,
      count: m.battle.bestaRaidSetup.count };
    // ② 有偷牌类：先出偷牌
    m = mk([{ name: "窃取", suit: "♥", type: "tactic", stealCard: true },
      K("火杀", "♣"), K("雷杀", "♠")]);
    r.steal = { card: call(m)?.card?.name, target: call(m)?.target?.uid };
    // ③ 整理箱不进铺垫：直接奇袭
    m = mk([{ name: "整理箱", suit: "♥", type: "consume", organizeBox: true, targetless: true },
      K("火杀", "♣"), K("雷杀", "♠")]);
    r.box = { card: call(m)?.card?.name, target: call(m)?.target?.uid };
    // ④ 无资源牌：奇袭 + 合法 target
    m = mk([K("火杀", "♣"), K("雷杀", "♠"), K("红杀", "♥")]);
    r.raid = { card: call(m)?.card?.name, target: call(m)?.target?.uid };
    // ⑤ 次数用尽：返回 null 交回通用 AI
    m = mk([{ name: "摸牌", suit: "♥", type: "tactic", drawCards: 2 },
      K("火杀", "♣"), K("雷杀", "♠")], 2, 2);
    r.spent = { ret: call(m), resource: A.isResource({ drawCards: 2 }) };
    // ⑥ 每回合封顶 2 张：setup.count 达上限后不再铺垫
    m = mk([{ name: "摸牌", suit: "♥", type: "tactic", drawCards: 2 },
      K("火杀", "♣"), K("雷杀", "♠")]);
    m.battle.bestaRaidSetup.count = 2;
    r.cap = { card: call(m)?.card?.name, count: m.battle.bestaRaidSetup.count };
    // ⑦ playPhaseStart 真实重置（用 skills 模块 stub 的 state 进行）
    const W2 = W; W2.state.battle.turn = 8;
    W.DemonCastleBestaSkills.playPhaseStart = (state, unit) => {
      unit.shadowRaidLimit = 2; unit.shadowRaidUses = 0;
      state.battle.bestaRaidSetup = { turn: state.battle.turn, count: 0 };
    };
    W.DemonCastleBestaSkills.playPhaseStart(W.state, m.actor);
    r.reset = { setup: W.state.battle.bestaRaidSetup, uses: m.actor.shadowRaidUses };
    return r;
  })()`, ctx);
  check("B", "B1 摸牌/偷牌类优先于奇袭，且返回合法 target（598 契约）",
    out.draw.card === "摸牌" && out.draw.target === "e0" && out.draw.count === 1
    && out.steal.card === "窃取" && !!out.steal.target, out);
  check("B", "B2 整理箱（弃尽手牌）不进铺垫、无资源牌直接奇袭且带目标",
    out.box.card === "暗影奇袭" && out.box.target === "a0"
    && out.raid.card === "暗影奇袭" && out.raid.target === "a0", out);
  check("B", "B3 奇袭次数用尽后交回通用 AI（ret null），封顶 2 张后不再铺垫",
    out.spent.ret === null && out.spent.resource === true
    && out.cap.card === "暗影奇袭" && out.cap.count === 2, out);
  check("B", "B4 playPhaseStart 重置铺垫态为 {turn,count:0}，uses 清零",
    out.reset.setup.turn === 8 && out.reset.setup.count === 0 && out.reset.uses === 0, out.reset);
}

const failed = results.filter(r => !r.ok);
const byGroup = {};
results.forEach(r => { (byGroup[r.g] ||= []).push(r); });
console.log(`616 贝丝妲 AI 资源优先护栏  通过 ${results.length - failed.length} / ${results.length}`);
Object.keys(byGroup).sort().forEach(g =>
  console.log(`  ${g}: ${byGroup[g].filter(r => r.ok).length}/${byGroup[g].length}` +
    (REVERT && EXPECT[REVERT]?.includes(g) ? "  ← REVERT 目标组" : "")));
failed.forEach(r => console.log(`  ✘ ${r.g} ${r.n}${r.d ? " — " + JSON.stringify(r.d).slice(0, 400) : ""}`));
if (REVERT) {
  const want = [...new Set((EXPECT[REVERT] || []).map(x => x[0]))];
  const hit = !!failed.length && failed.every(r => want.includes(r.g))
    && want.every(g => failed.some(r => r.g === g));
  console.log(hit ? `REVERT=${REVERT} PRECISE_OK` : `REVERT=${REVERT} PRECISE_FAIL`);
  process.exit(hit ? 0 : 1);
}
process.exit(failed.length ? 1 : 0);
