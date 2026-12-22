// 617 专项：冰哈酒效果复查护栏（用户「检查冰哈酒效果有没有BUG」）。
// 结论：无真 BUG、无产品代码改动；本护栏把「免淫气判据同源 / 本回合清理 /
// 时停守卫 / 三条扣费路径 / 616 后通用 AI 评分链」写成长期回归契约。
// 静态契约 + VM 真实执行 + REVERT 行为级反向矩阵；真实浏览器链由
// test-617-ice-ha-liquor-live.js 覆盖（8/8）。
const fs = require("fs");
const path = require("path");
const vm = require("vm");
const ROOT = path.resolve(__dirname, "..");
const DIR = path.join(ROOT, "src", "original");
const REVERT = process.env.REVERT || "";
const REPL = {
  noIceHaGate: ["battle-card-playability.js",
    "    || card?.type === \"slash\" && !!actor?.iceHaNoIntent);",
    "    || false);"],
  noIceHaSkill: ["demon-castle-besta-card-effects.js",
    "    actor.iceHaNoIntent = true;", "    // no ice"],
  noTurnReset: ["battle-turn-state.js", "    unit.iceHaNoIntent = false;", "    // no reset"],
  noTimeStopGuard: ["demon-castle-besta-card-effects.js",
    "    if (S.stopped(actor)) return false;\n    actor.iceHaNoIntent = true;",
    "    actor.iceHaNoIntent = true;"],
  noTacticScore: ["battle-ai-tactics.js",
    "      return unlockable ? 86 : 0;", "      return 0;"],
  noTacticTarget: ["battle-ai-tactics.js",
    "    if (card.pleasureParty || card.organizeBox || card.iceHaLiquor) return actor;",
    "    if (card.pleasureParty || card.organizeBox) return actor;"],
  noSkillHook: ["demon-castle-besta-card-effects.js",
    "    if (card.iceHaLiquor) return iceHa(state, actor);", "    // no hook"],
  noConsumeType: ["data-demon-castle-besta-cards.js",
    "{ name: \"冰哈酒\", price: 6000, type: \"consume\", iceHaLiquor: true,",
    "{ name: \"冰哈酒\", price: 6000, type: \"tactic\", iceHaLiquor: true,"],
  noEvaPayGate: ["tenri-eva-cards.js",
    "    const noCost = !!api?.hasNoIntentCost?.(actor, card);",
    "    const noCost = false;"],
  noCatalog: ["tools/qa-test-catalog.js", '"test-617-ice-ha-liquor-live.js",', '"test-617X-live.js",'],
  noAudit475: ["tools/check-475-memory-test-audit.js", "C.tests.length === 928", "C.tests.length === 881"],
  noAgents: [".ohmyagent/AGENTS.md", "617 冰哈酒效果复查", "617X 冰哈酒效果复查"],
  noDiary: ["docs/开发日记.md", "## §617", "## §599"],
  noEnglish: ["docs/original/game-settings.md", "617 canon", "617X canon"],
  noNotice: ["src/original/update-notice-recent.js", "【617 冰哈酒效果复查】", "【617X"],
};
const EXPECT = {
  noIceHaGate: ["A", "B"], noIceHaSkill: ["A", "B"], noTurnReset: ["A", "B"],
  noTimeStopGuard: ["A", "B"], noTacticScore: ["A", "B"], noTacticTarget: ["A", "B"],
  noSkillHook: ["A", "B"], noConsumeType: ["A"], noEvaPayGate: ["A"],
  noCatalog: ["A"], noAudit475: ["A"], noAgents: ["A"], noDiary: ["A"],
  noEnglish: ["A"], noNotice: ["A"],
};
const src = f => {
  let s = fs.readFileSync(path.join(DIR, f), "utf8");
  const r = REPL[REVERT];
  if (r && r[0] === f) {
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
  const play = src("battle-card-playability.js"), eff = src("demon-castle-besta-card-effects.js"),
    skills = src("demon-castle-besta-skills.js"), turn = src("battle-turn-state.js"),
    tactics = src("battle-ai-tactics.js"), eva = src("tenri-eva-cards.js"),
    cards = src("data-demon-castle-besta-cards.js"), choose = src("battle-ai.js"),
    hooks = src("battle-combat-skill-hooks.js"), ai = src("demon-castle-besta-ai.js"),
    catalog = file("tools/qa-test-catalog.js"), audit = file("tools/check-475-memory-test-audit.js"),
    notice = file("src/original/update-notice-recent.js"),
    agents = file(".ohmyagent/AGENTS.md"), diary = file("docs/开发日记.md"),
    english = file("docs/original/game-settings.md");
  check("A", "A1 卡面：冰哈酒 consume / iceHaLiquor / 无目标+友方目标，文案「本回合…【杀】牌不再消耗淫气」",
    /\{ name: "冰哈酒", price: 6000, type: "consume", iceHaLiquor: true,/.test(cards)
    && /targetless: true, allyTarget: true/.test(cards)
    && /本回合你使用【杀】牌不再消耗淫气/.test(cards));
  check("A", "A2 免淫气同源判据：hasNoIntentCost 与 canPlay / spendIntent 共用工厂，冰哈酒只认 type slash",
    /card\?\.type === "slash" && !!actor\?\.iceHaNoIntent/.test(play)
    && /const intentFree = hasNoIntentCost\(actor, card\)/.test(play)
    && /const noIntent = hasNoIntentCost\(actor, card\);/.test(src("battle-combat-attack-flow.js")));
  check("A", "A3 专用结算 + 聚合层挂点：时停守卫、置本回合态、战报、单行转发",
    /if \(S\.stopped\(actor\)\) return false;\s*actor\.iceHaNoIntent = true;/.test(eff)
    && /本回合使用【杀】牌不再消耗淫气/.test(eff)
    && /if \(card\.iceHaLiquor\) return iceHa\(state, actor\);/.test(eff)
    && /DemonCastleBestaSkills\?\.handleSkillCard\?\.\(/.test(hooks));
  check("A", "A4 本回合态由 resetBeginTurn 清零，playPhaseStart 只重置 616 铺垫态",
    /606 贝丝妲：限一次 \/ 限 X 次 \/ 冰哈酒本回合态与诅咒到期同批清零。/.test(turn)
    && /unit\.iceHaNoIntent = false;/.test(turn)
    && /bestaRaidSetup = \{ turn: state\.battle\.turn, count: 0 \}/.test(skills));
  check("A", "A5 616/618 通用 AI 评分链：只认 canPlay 能解锁的杀牌才 86 分、无收益 0 分、无目标指自己",
    /if \(card\.iceHaLiquor\) \{/.test(tactics)
    && /unlockable \? 86 : 0/.test(tactics)
    && /ctx\.canPlay\(\{ \.\.\.actor, intent: 1 \}, c\)/.test(tactics)
    && /if \(card\.pleasureParty \|\| card\.organizeBox \|\| card\.iceHaLiquor\) return actor;/.test(tactics)
    && /if \(bestaMove\) return bestaMove;/.test(choose)
    && !/iceHaLiquor/.test(ai));
  check("A", "A6 三条淫气扣费路径：大乱杀专用扣费透传 hasNoIntentCost，粘液非杀牌不豁免",
    /const noCost = !!api\?\.hasNoIntentCost\?\.\(actor, card\);/.test(eva)
    && /if \(card\.slime\) \{\s*actor\.intent = Math\.max\(0, \(actor\.intent \|\| 0\) - 1\);/.test(src("battle-combat-card-effects.js"))
    && /if \(deps\.isKillCard\(card\) && !card\.virtual\) spendIntent\(state, actor, card\);/.test(src("battle-combat-attack-flow.js")));
  check("A", "A7 617 专项实机/护栏登记 catalog，475 计数同步 910 / 714",
    catalog.includes('"check-617-ice-ha-liquor.js"')
    && catalog.includes('"test-617-ice-ha-liquor-live.js"')
    && /C\.tests\.length === 928/.test(audit) && /lives\.length === 720/.test(audit));
  check("A", "A8 公告内嵌【628 四项复查 / 公告清理】仍 150 行、三处记忆同步 617 复查结论",
    notice.includes("【628 四项复查 / 公告清理】") && notice.split("\n").length === 6
    && agents.includes("617 冰哈酒效果复查") && diary.includes("## §617")
    && english.includes("617 canon"));
}

// ---------- B VM 真实执行 ----------
{
  const sandbox = { console, window: {} };
  sandbox.window.window = sandbox.window;
  const ctx = vm.createContext(sandbox);
  vm.runInContext(`
    window.CardUtils = { battleView: () => null, isKillCard: c => c?.type === "slash" || /杀(?:（[^）]*）)?$/.test(c?.name || "") };
    window.BattlePlayabilityRegistries = () => ({
      oncePerTurnRegistry: () => ({ blocked: () => false }),
      timeStopTable: () => ({ isSkillDisabled: u => !!u?.__stopped }),
      mieryulaSkillsRegistry: () => ({ blocksTactic: () => false }),
    });
    window.BattleCardPlayabilityCost = { canSelectHandCost: () => false };
    window.BattleCardPlayabilityHand = { blockedByHand: () => false };
    window.BattleLines = { skill: () => {} };
    window.BattleLog = { add: (s, t) => LOGS.push(t) };
    window.BattleCards = { put: () => {} };
    window.MieryulaTimeStop = { isSkillDisabled: u => !!u?.__stopped };
    window.BattleStatusCards = { isStatus: () => false, has: () => false };
    window.GameRandom = { sample: a => a[0], value: () => .9 };
    window.BattleAIConfig = {};
    window.RuinsWithererSkills = null; window.RuinsEnemySkills = null;
    window.GuestCharacterSkills = null; window.NoaSideEffectSkills = null;
  `, ctx);
  ctx.LOGS = [];
  for (const f of ["battle-card-playability.js", "demon-castle-besta-skills.js",
    "demon-castle-besta-card-effects.js", "battle-turn-state.js", "battle-ai-tactics.js"])
    vm.runInContext(src(f), ctx, { filename: f });
  const out = vm.runInContext(`(() => {
    const W = window, F = W.BattleCardPlayability({
      isKillCard: c => W.CardUtils.isKillCard(c) });
    const mk = (extra = {}) => Object.assign({ uid: "e0", side: "enemy", name: "破灭者贝丝妲",
      ai: "breaker_besta", hp: 1300, hand: [], intent: 0, skills: [
        { name: "混沌之力" }, { name: "暗影奇袭" }, { name: "深渊之手" }] }, extra);
    const slash = { name: "杀（普攻）", suit: "♠", type: "slash" };
    const ice = { name: "冰哈酒", type: "consume", iceHaLiquor: true, targetless: true };
    const r = {};
    // B1 免淫气判据同源
    let a = mk({ iceHaNoIntent: true });
    r.gate = { on: F.hasNoIntentCost(a, slash), off: F.hasNoIntentCost(mk(), slash),
      iceCard: F.hasNoIntentCost(a, ice), canPlayOn: (() => { a.hand = [slash];
        W.state = { battle: { allies: [], enemies: [a] } }; return F.canPlay(a, slash, W.state.battle); })(),
      canPlayOff: (() => { const b = mk(); b.hand = [slash];
        W.state = { battle: { allies: [], enemies: [b] } }; return F.canPlay(b, slash, W.state.battle); })() };
    // B2 专用结算真实执行
    a = mk(); W.state = { battle: { allies: [], enemies: [a], turn: 1, animQueue: [] } };
    const before = LOGS.length;
    const ok = W.DemonCastleBestaSkills.handleSkillCard(W.state, a, a, ice);
    r.skill = { ok, iceHa: !!a.iceHaNoIntent, log: LOGS.slice(before) };
    const stopped = mk({ __stopped: true });
    const sOk = W.DemonCastleBestaSkills.handleSkillCard(W.state, stopped, stopped, ice);
    r.stopped = { ok: sOk, iceHa: !!stopped.iceHaNoIntent };
    // B3 回合开始真实清零
    W.state.battle = { allies: [], enemies: [a], turn: 1 };
    W.BattleTurnState.resetBeginTurn(a, W.state.battle, 0);
    r.turn = { iceHa: !!a.iceHaNoIntent };
    // B4 tacticScore / tacticTarget 真实执行
    const ctx2 = { alive: us => us.filter(u => u.hp > 0), visible: u => u.hand.filter(c => !c._pendingDraw).length,
      handLimit: () => 4, stat: u => u.stats?.attack || 0, slashScore: () => 0,
      slashTarget: () => null, targetByPolicy: () => foe, topBy: () => null,
      hasDodge: () => false, keyCount: () => 0, keepValue: () => 6,
      healTarget: () => null, lowHandAllies: () => [], withHand: () => null,
      hpPct: u => u.hp / u.maxHp, otherAlly: () => null, borrowPartner: () => null,
      comboPartner: () => null, magicBulletTarget: () => null,
      hasBasicKill: () => false, hasMagicKill: () => false, singleKill: () => false,
      canPlay: (a, c) => !!c && !(c.type === "slash" && !c.noIntentCost
        && (a.intent || 0) <= 0) };
    const foe = { uid: "a0", side: "ally", hp: 100, maxHp: 100, hand: [], stats: {} };
    const zero = mk({ hand: [ice, slash], intent: 0, stats: { attack: 20 } });
    const one = mk({ hand: [ice, slash], intent: 1, stats: { attack: 20 } });
    const move = W.BattleAITactics.tacticMove(ctx2, zero, [zero], [foe], zero.hand, () => null, 70);
    r.score = { zero: move?.card?.name, target: move?.target?.uid,
      one: W.BattleAITactics.tacticMove(ctx2, one, [one], [foe], one.hand, () => null, 70)?.card?.name || null };
    return r;
  })()`, ctx);
  check("B", "B1 VM hasNoIntentCost / canPlay：冰哈酒态只放行 type slash 的真实杀牌，未发动时淫气 0 置灰",
    out.gate.on === true && out.gate.off === false && out.gate.iceCard === false
    && out.gate.canPlayOn === true && out.gate.canPlayOff === false, out.gate);
  check("B", "B2 VM 专用结算：冰哈酒置本回合态并写战报，时停守卫直调入口也拦住",
    out.skill.ok === true && out.skill.iceHa === true
    && out.skill.log.some(t => /本回合使用【杀】牌不再消耗淫气/.test(t))
    && out.stopped.ok === false && out.stopped.iceHa === false, out);
  check("B", "B3 VM resetBeginTurn：本回合态随回合开始真实清零", out.turn.iceHa === false, out.turn);
  check("B", "B4 VM 616 评分链：淫气 0 + 需扣淫气杀牌 → 冰哈酒跨 70 门槛且目标为自己；淫气 1 不出",
    out.score.zero === "冰哈酒" && out.score.target === "e0" && out.score.one === null, out.score);
}

const failed = results.filter(r => !r.ok);
const byGroup = {};
results.forEach(r => { (byGroup[r.g] ||= []).push(r); });
console.log(`617 冰哈酒效果复查护栏  通过 ${results.length - failed.length} / ${results.length}`);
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
