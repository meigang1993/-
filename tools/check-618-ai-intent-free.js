// 618 专项：通用 AI 免淫气识别护栏（用户「检查通用AI知不知道免淫气效果和有免淫气卡牌」）。
// 结论：通用 AI 知道免淫气效果（5 类形态全选出）与免淫气卡牌（冰哈酒 86 分先手），
// 但查出并修掉 1 处决策真 BUG：冰哈酒评分只读 actor.hand 的 type/noIntentCost，
// 与 canPlay 单一真相源漂移，且无收益给 24 分会在 fallbackTactic 抢在 ensureSlash
// 之前白喝。现改为「现在打不出、给 1 点淫气就打得出」的解锁判据 + 无收益 0 分。
// 静态契约 + VM 真实执行 + REVERT 行为级反向矩阵；真实浏览器链由
// test-618-ai-intent-free-live.js 覆盖（10/10）。
const fs = require("fs");
const path = require("path");
const vm = require("vm");
const ROOT = path.resolve(__dirname, "..");
const DIR = path.join(ROOT, "src", "original");
const REVERT = process.env.REVERT || "";
const REPL = {
  noCanPlayHook: ["battle-ai.js", "      alive,\n      canPlay,\n      hpPct,", "      alive,\n      hpPct,"],
  noUnlockableGuard: ["battle-ai-tactics.js",
    "        && !ctx.canPlay(actor, c) && ctx.canPlay({ ...actor, intent: 1 }, c));",
    "        && !c.noIntentCost);"],
  restore24Fallback: ["battle-ai-tactics.js",
    "      return unlockable ? 86 : 0;", "      return unlockable ? 86 : 24;"],
  noIntentGuard: ["battle-ai-tactics.js",
    "      if ((actor.intent || 0) > 0 || actor.iceHaNoIntent || actor.frozenSlash",
    "      if (false || actor.iceHaNoIntent || actor.frozenSlash"],
  noIceHaStateGuard: ["battle-ai-tactics.js",
    "      if ((actor.intent || 0) > 0 || actor.iceHaNoIntent || actor.frozenSlash",
    "      if ((actor.intent || 0) > 0 || false || actor.frozenSlash"],
  noFrozenGuard: ["battle-ai-tactics.js",
    "      if ((actor.intent || 0) > 0 || actor.iceHaNoIntent || actor.frozenSlash",
    "      if ((actor.intent || 0) > 0 || actor.iceHaNoIntent || false"],
  noCoverageStub: ["tools/check-ai-card-coverage.js",
    "      canPlay: (a, c) => !!c && !(c.type === \"slash\" && !c.noIntentCost\n        && (a.intent || 0) <= 0),",
    "      canPlay: () => false,"],
  noCatalog: ["tools/qa-test-catalog.js", '"test-618-ai-intent-free-live.js",', '"test-618X-live.js",'],
  noAudit475: ["tools/check-475-memory-test-audit.js", "C.tests.length === 922", "C.tests.length === 881"],
  no617Sync: ["tools/check-617-ice-ha-liquor.js", "/unlockable \\? 86 : 0/.test(tactics)", "/false/.test(tactics)"],
  no614Sync: ["tools/check-614-besta-ai-and-raid-count.js",
    '["      return unlockable ? 86 : 0;", "      return 0;"],', '["/*noop*/", "/*noop*/"],'],
  noAgents: [".ohmyagent/AGENTS.md", "618 通用 AI 免淫气识别", "618X 通用 AI 免淫气识别"],
  noDiary: ["docs/开发日记.md", "## §618", "## §599"],
  noEnglish: ["docs/original/game-settings.md", "618 canon", "618X canon"],
  noNotice: ["src/original/update-notice-recent.js", "【618 通用 AI 免淫气识别】", "【618X"],
};
const EXPECT = {
  noCanPlayHook: ["A"], noUnlockableGuard: ["A", "B"],
  restore24Fallback: ["A", "B"], noIntentGuard: ["A"],
  noIceHaStateGuard: ["A", "B"], noFrozenGuard: ["A"],
  noCoverageStub: ["A"], noCatalog: ["A"], noAudit475: ["A"],
  no617Sync: ["A"], no614Sync: ["A"], noAgents: ["A"], noDiary: ["A"],
  noEnglish: ["A"], noNotice: ["A"],
};
const src = f => {
  let s = fs.readFileSync(path.join(DIR, f), "utf8");
  const r = REPL[REVERT];
  if (r && r[0] === f && !f.includes("/")) {
    const pairs = Array.isArray(r[1]) ? r[1] : [[r[1], r[2]]];
    for (const [old, next] of pairs) {
      if (!s.includes(old)) throw new Error(`REVERT=${REVERT} 目标未命中：${old.slice(0, 80)}`);
      // 618 出包轮夹具同步：记忆回执可能在 AGENTS/日记里二次提及锚点，
    // 注入必须全局替换才能真实模拟「该轮结论完全缺失」，否则 A7 假绿。
    s = s.split(old).join(next);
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
      s = s.split(old).join(next);
    }
  }
  return s;
};
const results = [];
const check = (g, n, ok, d = "") => results.push({ g, n, ok: !!ok, d });

// ---------- A 静态契约 ----------
{
  const tactics = src("battle-ai-tactics.js"), choose = src("battle-ai.js"),
    coverage = file("tools/check-ai-card-coverage.js"),
    g617 = file("tools/check-617-ice-ha-liquor.js"),
    g614 = file("tools/check-614-besta-ai-and-raid-count.js"),
    catalog = file("tools/qa-test-catalog.js"), audit = file("tools/check-475-memory-test-audit.js"),
    notice = file("src/original/update-notice-recent.js"),
    agents = file(".ohmyagent/AGENTS.md"), diary = file("docs/开发日记.md"),
    english = file("docs/original/game-settings.md"),
    play = src("battle-card-playability.js"), turn = src("battle-turn-state.js"),
    ai = src("demon-castle-besta-ai.js");
  check("A", "A1 618 冰哈酒评分与 canPlay 同源：只认「现在打不出、给 1 点淫气就打得出」的杀牌、无收益 0 分",
    /if \(card\.iceHaLiquor\) \{/.test(tactics)
    && /if \(\(actor\.intent \|\| 0\) > 0 \|\| actor\.iceHaNoIntent \|\| actor\.frozenSlash\s*\|\| !ctx\.canPlay\) return 0;/.test(tactics)
    && /!ctx\.canPlay\(actor, c\) && ctx\.canPlay\(\{ \.\.\.actor, intent: 1 \}, c\)/.test(tactics)
    && /return unlockable \? 86 : 0;/.test(tactics));
  check("A", "A2 choose 的 context 透传 canPlay（评分唯一真相源接线）",
    /const context = \{\s*alive,\s*canPlay,/.test(choose)
    && /window\.BattleAITactics\.tacticMove\(\s*context, actor, team, foes, hand, ensureSlash, 70\)/.test(choose));
  check("A", "A3 覆盖审计 VM 装配同源 canPlay stub，冰哈酒 hit1/hit70 不空",
    /canPlay: \(a, c\) => !!c && !\(c\.type === "slash" && !c\.noIntentCost\s*&& \(a\.intent \|\| 0\) <= 0\),/.test(coverage)
    && /"冰哈酒"/.test(coverage));
  check("A", "A4 617/614 历史护栏与 REVERT 注入同步 618 新评分（漏同步即打红）",
    g617.includes("/unlockable \\? 86 : 0/")
    && g614.includes('["      return unlockable ? 86 : 0;", "      return 0;"],')
    && g617.includes("noTacticScore") && g614.includes("noNewCardBranches"));
  check("A", "A5 免淫气长期口径不动：hasNoIntentCost 同源、回合清零、冰哈酒不进 616 资源铺垫",
    /card\?\.type === "slash" && !!actor\?\.iceHaNoIntent/.test(play)
    && /unit\.iceHaNoIntent = false;/.test(turn)
    && !/iceHaLiquor/.test(ai));
  check("A", "A6 618 护栏/实机登记 catalog，475 计数同步 910 / 714",
    catalog.includes('"check-618-ai-intent-free.js"')
    && catalog.includes('"test-618-ai-intent-free-live.js"')
    && /C\.tests\.length === 916/.test(audit) && /lives\.length === 716/.test(audit));
  check("A", "A7 公告内嵌【628 四项复查 / 公告清理】仍 150 行、三处记忆同步 618 修复结论",
    notice.includes("【628 四项复查 / 公告清理】") && notice.split("\n").length === 6
    && agents.includes("618 通用 AI 免淫气识别") && diary.includes("## §618")
    && english.includes("618 canon"));
}

// ---------- B VM 真实执行评分矩阵 ----------
{
  const sandbox = { console, window: {} };
  sandbox.window.window = sandbox.window;
  const ctx = vm.createContext(sandbox);
  vm.runInContext(`
    window.CardUtils = { isKillCard: c => !!c && (c.type === "slash" || !!c.isKill),
      isEntitySingleKill: c => !!c && c.type === "slash" && !c.virtual && !c.sweep,
      magicBulletCards: u => (u.hand || []).filter(c => c && !c._pendingDraw) };
    window.BattleStatusCards = { isStatus: c => !!(c && c.type === "status"), has: () => false };
    window.GameRandom = { sample: a => a[0], value: () => .9 };
    window.BattleAIConfig = {};
    window.RuinsWithererSkills = null; window.GuestCharacterSkills = null;
    window.NoaSideEffectSkills = null; window.RuinsEnemySkills = null;
    window.MieryulaTimeStop = { isSkillDisabled: () => false };
  `, ctx);
  for (const f of ["battle-ai-helpers.js", "battle-ai-tactics.js"])
    vm.runInContext(src(f), ctx, { filename: f });
  const out = vm.runInContext(`(() => {
    const W = window, T = W.BattleAITactics;
    const slash = { name: "杀（普攻）", suit: "♠", type: "slash" };
    const ice = { name: "冰哈酒", type: "consume", iceHaLiquor: true, targetless: true };
    const foe = { uid: "a0", side: "ally", hp: 100, maxHp: 100, hand: [], stats: {} };
    const canPlay = (a, c) => !!c && !(c.type === "slash" && !c.noIntentCost
      && !(c.rageKill && a.hp < a.maxHp) && (a.intent || 0) <= 0)
      && !a.frozenSlash;
    const mk = o => Object.assign({ uid: "e0", side: "enemy", name: "敌人", hp: 440,
      maxHp: 440, intent: 0, stats: { attack: 20 }, hand: [ice, slash],
      iceHaNoIntent: false, frozenSlash: false }, o);
    const ctx2 = { alive: us => us.filter(u => u.hp > 0), canPlay,
      visible: u => u.hand.filter(c => !c._pendingDraw).length, handLimit: () => 4,
      hpPct: u => u.hp / u.maxHp, stat: u => u.stats?.attack || 0,
      slashScore: () => 40, slashTarget: () => foe, targetByPolicy: us => us[0] || null,
      topBy: (a, f) => a.slice().sort((x, y) => f(y) - f(x))[0] || null,
      hasDodge: () => false, keyCount: () => 0, keepValue: () => 6,
      healTarget: () => null, lowHandAllies: () => [], withHand: () => null,
      otherAlly: () => null, borrowPartner: () => null, comboPartner: () => null,
      magicBulletTarget: () => null, hasBasicKill: () => false,
      hasMagicKill: () => false, singleKill: c => !!c && c.type === "slash" };
    const move = (o, min) => {
      const a = mk(o);
      const m = T.tacticMove(ctx2, a, [a], [foe], [ice], () => null, min);
      return { card: m?.card?.name || null, target: m?.target?.uid || null,
        score: m?.score ?? 0 };
    };
    return {
      normal: move({}, 70),
      normalFallback: move({}, 1),
      noSlash: move({ hand: [ice] }, 1),
      freeSlash: move({ hand: [ice, { ...slash, noIntentCost: true }] }, 1),
      frozen: move({ frozenSlash: true }, 1),
      stateOn: move({ iceHaNoIntent: true }, 1),
      intent1: move({ intent: 1 }, 1),
      rageFree: move({ hp: 200, hand: [ice, { ...slash, rageKill: true }] }, 1),
      pending: move({ hand: [ice, { ...slash, _pendingDraw: true }] }, 1),
      noCanPlay: (() => { const c = { ...ctx2, canPlay: null }; const a = mk({});
        return T.tacticMove(c, a, [a], [foe], [ice], () => null, 1)?.card?.name || null; })(),
    };
  })()`, ctx);
  check("B", "B1 VM 正常需扣淫气杀：冰哈酒 86 分跨 70 门槛、目标为自己（617 口径不退化）",
    out.normal.card === "冰哈酒" && out.normal.score === 86 && out.normal.target === "e0"
    && out.normalFallback.card === "冰哈酒", out);
  check("B", "B2 VM 无收益一律 0 分：无杀牌 / 免淫气杀 / 态已开 / 淫气 1 / 怒杀残血 / 无 canPlay 接线",
    ["noSlash", "freeSlash", "stateOn", "intent1", "rageFree"].every(k => out[k].card === null)
    && out.noCanPlay === null, out);
  check("B", "B3 VM 与 canPlay 同源守卫：frozenSlash 不白喝、待播杀牌仍可解锁",
    out.frozen.card === null && out.pending.card === "冰哈酒"
    && out.pending.score === 86, out);
}

const failed = results.filter(r => !r.ok);
const byGroup = {};
results.forEach(r => { (byGroup[r.g] ||= []).push(r); });
console.log(`618 通用 AI 免淫气识别护栏  通过 ${results.length - failed.length} / ${results.length}`);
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
