// 614 专项：暗影奇袭次数口径 + 贝丝妲奇袭后 AI 出牌链 + 魔王城掉落牌 AI 登记。
// 用户「检查暗影奇袭次数是否正常，贝丝妲发动完奇袭好像没有使用牌，AI是不是有问题」。
// 静态契约 + VM 真实执行 + REVERT 反向矩阵；真实浏览器链由 test-614-besta-ai-chain-live.js 覆盖。
const fs = require("fs");
const path = require("path");
const vm = require("vm");
const ROOT = path.resolve(__dirname, "..");
const DIR = path.join(ROOT, "src", "original");
const REVERT = process.env.REVERT || "";
const read = f => fs.readFileSync(path.join(ROOT, f), "utf8");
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
  let s = read(f);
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
const REPL = {
  noPlayPhaseStart: ["demon-castle-besta-skills.js",
    "unit.shadowRaidLimit = visible(unit).filter(black).length;\n    unit.shadowRaidUses = 0;",
    "unit.shadowRaidLimit = 99;\n    unit.shadowRaidUses = 0;"],
  raidIntentGate: ["demon-castle-besta-skills.js",
    "return (actor.shadowRaidUses || 0) < limit && visible(actor).some(black);",
    "return (actor.shadowRaidUses || 0) < limit && (actor.intent || 0) > 0 && visible(actor).some(black);"],
  raidNoUses: ["demon-castle-besta-card-effects.js",
    "actor.shadowRaidUses = (actor.shadowRaidUses || 0) + 1;", "// no uses"],
  noTurnInputHook: ["battle-turn-input.js",
    "window.DemonCastleBestaSkills?.playPhaseStart?.(state, unit);", "// no besta hook"],
  // 616：专属 AI 改为「资源铺垫 → 奇袭 → 母乳 → 交回通用 AI」，
  // 反向组同步为撤掉铺垫封顶，精准打红 A5 的新口径契约。
  noResourceSetup: ["demon-castle-besta-ai.js",
    "const SETUP_CAP = 2;", "const SETUP_CAP = 0;"],
  noNewCardBranches: ["battle-ai-tactics.js", [
    ["if (card.pleasureDuel) return duelTarget(ctx, actor, foes) ? 82 : 24;", "if (false) return 0;"],
    ["if (card.pleasureParty) return aliveFoes.length >= 2 ? 96 : aliveFoes.length ? 76 : 0;", "if (false) return 0;"],
    ["if (card.organizeBox) return visible(actor) >= 2 ? 74 : 24;", "if (false) return 0;"],
    ["      return unlockable ? 86 : 0;", "      return 0;"],
    ["if (card.pleasureDuel) return duelTarget(ctx, actor, foes) || ctx.targetByPolicy(foes) || actor;", "/* no target branch */"],
    ["if (card.pleasureParty || card.organizeBox || card.iceHaLiquor) return actor;", "/* no target branch */"],
  ]],
  noCatalogLive: ["tools/qa-test-catalog.js",
    '"test-614-besta-ai-chain-live.js",', '"test-614-besta-ai-chain-liveX.js",'],
};
const EXPECT = {
  noPlayPhaseStart: ["A", "B"], raidIntentGate: ["A", "B"], raidNoUses: ["B"],
  noTurnInputHook: ["A"], noResourceSetup: ["A"],
  noNewCardBranches: ["A", "C"], noCatalogLive: ["A", "D"],
};
const results = [];
const check = (g, n, ok, d = "") => results.push({ g, n, ok: !!ok, d });

// ---------- A 静态契约 ----------
{
  const skills = src("demon-castle-besta-skills.js");
  const effects = src("demon-castle-besta-card-effects.js");
  const ai = src("demon-castle-besta-ai.js");
  const tactics = src("battle-ai-tactics.js");
  const slashPlan = src("battle-ai-slash-planner.js");
  const coverage = file("tools/check-ai-card-coverage.js");
  const hooks = ["battle-turn-input.js", "battle-share-flow.js",
    "battle-manual-continuation.js", "battle-prepare-prompts.js"]
    .map(f => [f, src(f)]);
  check("A", "A1 X = 出牌阶段开始时黑色牌数快照，uses 随阶段开始清零",
    /unit\.shadowRaidLimit = visible\(unit\)\.filter\(black\)\.length;\s*unit\.shadowRaidUses = 0;/.test(skills)
    && /function playPhaseStart\(state, unit\)/.test(skills));
  check("A", "A2 四条进入出牌阶段旁路全挂 playPhaseStart，且都在 enterPlayPhase 之后",
    hooks.every(([f, s]) => s.includes("window.DemonCastleBestaSkills?.playPhaseStart?.(state, unit);")
      && s.indexOf("enterPlayPhase") < s.indexOf("DemonCastleBestaSkills?.playPhaseStart")),
    hooks.filter(([f, s]) => !s.includes("DemonCastleBestaSkills?.playPhaseStart")).map(x => x[0]).join(","));
  check("A", "A3 raidReady 单一真相源：uses < 快照 limit + 手里有黑牌，不带淫气判据",
    /const limit = actor\.shadowRaidLimit \?\? visible\(actor\)\.filter\(black\)\.length;/.test(skills)
    && /return \(actor\.shadowRaidUses \|\| 0\) < limit && visible\(actor\)\.some\(black\);/.test(skills)
    && !/\(actor\.intent \|\| 0\) > 0/.test(skills));
  check("A", "A4 shadowRaid 每次发动 uses+1 且不扣淫气、不触发消耗淫气钩子",
    /actor\.shadowRaidUses = \(actor\.shadowRaidUses \|\| 0\) \+ 1;/.test(effects)
    && !/actor\.intent = Math\.max\(0/.test(effects)
    && !/DemonCastleSkills\?\.afterIntentSpend/.test(effects));
  check("A", "A5 616 专属 AI：偷牌/摸牌铺垫（封顶 2、复用 tacticMove）→ 奇袭 → 母乳 → 交回通用 AI",
    /const SETUP_CAP = 2;/.test(ai)
    && /const isResource = c => !!\(c && \(c\.stealCard \|\| c\.drawCards \|\| c\.drawTeam/.test(ai)
    && /window\.BattleAITactics\?\.tacticMove\?\.\(/.test(ai)
    && /canShadowRaid\(s, actor, u\)/.test(ai) && /motherMilk: true/.test(ai)
    && /return null;/.test(ai));
  check("A", "A6 614 魔王城 4 主动牌评分分支与 2 杀牌规划分支齐全",
    ["card.pleasureDuel", "card.pleasureParty", "card.organizeBox", "card.iceHaLiquor"]
      .every(k => tactics.includes(k))
    && ["card.speedKill", "card.darkAssassination"].every(k => slashPlan.includes(k)));
  check("A", "A7 AI 覆盖审计已装载 4 个魔王城数据源并锁 62 张 / 31 主动 / 24 杀",
    ["data-demon-castle-cards.js", "data-demon-castle-boss-cards.js",
      "data-demon-castle-besta-cards.js", "data-demon-castle-mavica-cards.js"]
      .every(f => coverage.includes(f))
    && /audit\.rows\.length === 62 && active\.length === 31/.test(coverage)
    && /slashes\.length === 24/.test(coverage));
}

// ---------- B VM 真实执行：X 次数矩阵 ----------
{
  const sandbox = { console, window: {} };
  sandbox.window.window = sandbox.window;
  const ctx = vm.createContext(sandbox);
  const cards = [], log = [];
  vm.runInContext(`
    window.CardUtils = { canRespondTo: (payload, c) => c?.type === "response" };
    window.BattleLines = { skill: () => {} };
    window.BattleLog = { add: (s, t) => LOGS.push(t) };
    window.BattleCards = { put: (b, u, c) => PILE.push(c),
      putMany: (b, u, cs) => PILE.push(...cs) };
    window.MieryulaTimeStop = { isSkillDisabled: () => false };
  `, ctx);
  ctx.LOGS = log; ctx.PILE = cards;
  vm.runInContext(src("demon-castle-besta-skills.js"), ctx, { filename: "besta-skills.js" });
  vm.runInContext(src("demon-castle-besta-card-effects.js"), ctx, { filename: "besta-effects.js" });
  const run = vm.runInContext(`(() => {
    const W = window, S = W.DemonCastleBestaSkills;
    const K = (s) => ({ name: "杀（普攻）", suit: s, type: "slash" });
    const mk = (blacks, reds, intent, allyHand, dodge) => {
      const actor = { uid: "e0", side: "enemy", name: "破灭者贝丝妲", ai: "breaker_besta",
        hp: 1300, intent, stats: { magic: 77 }, hand: [...blacks.map(K), ...reds.map(K)],
        skills: [{ name: "混沌之力" }, { name: "暗影奇袭" }, { name: "深渊之手" }] };
      const target = { uid: "a0", side: "ally", name: "玩家", hp: 100,
        hand: dodge ? [{ name: "闪", type: "response", suit: "♥" }] : Array(allyHand).fill("♠").map(K) };
      const battle = { turn: 1, animQueue: [], activeUid: "e0", allies: [target], enemies: [actor] };
      const state = { battle };
      W.state = state;
      return { actor, target, state, battle };
    };
    const one = (x, intent, ally, dodge) => {
      const c = mk(Array(x).fill("♠"), ["♥"], intent, ally, dodge);
      S.playPhaseStart(c.state, c.actor);
      const limit = c.actor.shadowRaidLimit, uses = [], intents = [], hands = [];
      for (let i = 0; i < 6; i++) {
        const ready = S.canShadowRaid(c.state, c.actor, c.target);
        if (!ready) break;
        S.shadowRaid(c.state, c.actor, c.target,
          { name: "暗影奇袭", type: "skill", shadowRaid: true, noIntentCost: true });
        uses.push(c.actor.shadowRaidUses); intents.push(c.actor.intent);
        hands.push(c.actor.hand.length);
      }
      return { x, limit, uses, intents, hands, finalUses: c.actor.shadowRaidUses,
        finalIntent: c.actor.intent, raidReady: S.raidReady(c.actor),
        allyHand: c.target.hand.length };
    };
    return { a: one(0, 1, 3, false), b: one(1, 1, 3, false),
      c: one(3, 1, 3, false), d: one(3, 0, 3, false),
      e: one(3, 1, 3, true) };
  })()`, ctx);
  if (process.env.DEBUG614) console.log("LOGS", JSON.stringify(log));
  check("B", "B1 X=0/1/3 时发动次数恰为 min(X, 黑牌与有牌目标存续)，limit 恒等于 X 快照",
    run.a.uses.length === 0 && run.a.limit === 0
    && run.b.uses.join() === "1" && run.b.limit === 1
    && run.c.limit === 3 && run.c.uses.join() === "1,2"
    && run.e.limit === 3 && run.e.uses.join() === "1"
    && [run.a, run.b, run.c, run.d, run.e].every(r => r.limit === r.x), JSON.stringify(run));
  check("B", "B2 每次发动 uses 递增 1、intent 恒不变（609 不消耗淫气）",
    [run.b, run.c, run.d, run.e].every(r => r.uses.every((u, i) => u === i + 1)
      && r.intents.every(v => v === r.intents[0]) && r.finalIntent === r.intents[0]),
    JSON.stringify([run.b, run.c, run.d, run.e]));
  check("B", "B3 淫气 0、X=3 仍可发动；次数用尽 raidReady 置灰、目标空手由 canShadowRaid 收口",
    run.d.uses.length === 2 && run.d.finalIntent === 0
    && [run.a, run.b].every(r => r.raidReady === false)
    && [run.c, run.d, run.e].every(r => r.allyHand === 0 && r.uses.length <= r.limit));
  check("B", "B4 闪抵消也算一次发动且照常弃黑色 cost，战报逐次写「本回合第 N 次」",
    run.e.uses.join() === "1" && run.e.hands.join() === "3"
    && log.filter(t => /发动暗影奇袭/.test(t)).length === 6
    && log.filter(t => /本回合第[12]次/.test(t)).length === 6
    && log.some(t => /抵消.*暗影奇袭/.test(t)));
}

// ---------- C 动态扫描：魔王城牌 AI 覆盖不漏登记 ----------
{
  const coverage = file("tools/check-ai-card-coverage.js");
  const tactics = src("battle-ai-tactics.js");
  const referenced = new Set([...tactics.matchAll(/card\.([A-Za-z][A-Za-z0-9_]*)/g)].map(m => m[1]));
  check("C", "C1 4 张魔王城主动牌效果字段全部被评分链引用（漏补即打红）",
    ["pleasureDuel", "pleasureParty", "organizeBox", "iceHaLiquor"]
      .every(k => referenced.has(k)), [...referenced].join(","));
  check("C", "C2 覆盖审计 A4/B3/C3/D3 四组断言锁死新增牌",
    ["A4 614 魔王城六张掉落牌", "B3 614 魔王城 4 张主动牌",
      "C3 614 魔王城 4 张主动牌", "D3 614 魔王城 4 张主动牌"]
      .every(k => coverage.includes(k)));
  check("C", "C3 616 专属 AI 前置段后交回通用 AI：暗杀仍由 slashPlanner 评分出牌（虚无暗杀同链）",
    /return null;/.test(src("demon-castle-besta-ai.js"))
    && /window\.BattleAITactics\?\.tacticMove\?\.\(/.test(src("demon-castle-besta-ai.js"))
    && /card\.darkAssassination/.test(src("battle-ai-slash-planner.js")));
}

// ---------- D 实机与计数登记 ----------
{
  const catalog = file("tools/qa-test-catalog.js");
  const audit = file("tools/check-475-memory-test-audit.js");
  const injects = file("tools/check-606-injects.js");
  check("D", "D1 614 专项实机登记 catalog，475 C1 计数同步 910 / 714",
    catalog.includes('"test-614-besta-ai-chain-live.js"')
    && /C\.tests\.length === 916/.test(audit) && /lives\.length === 716/.test(audit));
  check("D", "D2 614 描述瘦身：数据表 text / 实机 / 注入表同源，公开描述无旧文案",
    (() => {
      const boss = src("data-demon-castle-besta.js");
      const text = (boss.match(/name: "暗影奇袭"[\s\S]{0,400}?text: "([^"]+)"/) || [])[1] || "";
      return !!text && !text.includes("不消耗淫气") && !text.includes("可以使用闪抵消")
        && !boss.includes("不消耗淫气") && !boss.includes("可以使用闪抵消");
    })()
    && /614 口径/.test(file("tools/test-606-no-intent-audit-live.js"))
    && /noIntentFreeText/.test(file("tools/check-606-injects.js")));
}

const failed = results.filter(r => !r.ok);
const byGroup = {};
results.forEach(r => { (byGroup[r.g] ||= []).push(r); });
console.log(`614 贝丝妲 AI / 奇袭次数护栏  通过 ${results.length - failed.length} / ${results.length}`);
Object.keys(byGroup).sort().forEach(g =>
  console.log(`  ${g}: ${byGroup[g].filter(r => r.ok).length}/${byGroup[g].length}` +
    (REVERT && EXPECT[REVERT]?.includes(g) ? "  ← REVERT 目标组" : "")));
failed.forEach(r => console.log(`  ✘ ${r.g} ${r.n}${r.d ? " — " + r.d : ""}`));
if (REVERT) {
  const hit = failed.some(r => EXPECT[REVERT]?.includes(r.g));
  console.log(hit ? `REVERT=${REVERT} PRECISE_OK` : `REVERT=${REVERT} PRECISE_FAIL`);
  process.exit(hit ? 0 : 1);
}
process.exit(failed.length ? 1 : 0);
