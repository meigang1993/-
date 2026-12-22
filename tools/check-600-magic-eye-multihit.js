// 600 回归魔眼实际效果 + 多段断续复查 · 静态 + VM + REVERT
// 用户「检查回归魔眼实际效果，还有受到连击或多段攻击有没有断续BUG」。
// 结论：断续链无 BUG（4 段连击逐段各夺一次、反击面板打断后 3 段全续跑、
// 【闪】抵消一段不算吞段）；查出并修掉一处真口径 BUG：【回归魔眼】只按
// hpLoss>0 判命中，同花色实体牌伤害被护甲全额吸收时白吞一次夺牌，
// 而 594【魔后宝石】/ 581 拳斗杀 / 狂战标记 / 596 血刺早已统一为
// 「生命值或护甲值伤害」的真实命中口径；EnemyDamageHooks.afterDamage
// 明明有 blockLoss 参数却没透传。
const fs = require("fs"), path = require("path"), vm = require("vm");
const ROOT = path.resolve(__dirname, "..");
const REVERT = process.env.REVERT || "";
const read = p => fs.readFileSync(path.join(ROOT, p), "utf8");
const S = "src/original/";
const f = {
  hooks: read(S + "enemy-damage-hooks.js"),
  skills: read(S + "demon-castle-boss-skills.js"),
  hit: read(S + "battle-damage-hit.js"),
  triggers: read(S + "battle-damage-triggers.js"),
  queue: read(S + "battle-reaction-queue.js"),
  resume: read(S + "battle-manual-hit-resume.js"),
  live600: read("tools/test-600-magic-eye-multihit-live.js"),
  g497: read("tools/check-497-daily-bug-discipline.js"),
  notice: read(S + "update-notice-recent.js"),
  catalog: read("tools/qa-test-catalog.js"),
  audit475: read("tools/check-475-memory-test-audit.js"),
  agents: read(".ohmyagent/AGENTS.md"), diary: read("docs/开发日记.md"),
  english: read("docs/original/game-settings.md"),
  html: read("publish/index.html"), pkg: read("electron-entry/package.json"),
};
const INJECTS = require("./check-600-injects.js");
if (REVERT) { if (!INJECTS[REVERT]) throw new Error("未知 REVERT=" + REVERT); INJECTS[REVERT](f); }
let pass = 0; const red = [];
const check = (name, ok, detail) => {
  const id = name.slice(0, name.indexOf(" ")).trim();
  if (ok) pass += 1; else red.push(id);
  console.log(`${ok ? "✅" : "❌"} ${name}` + (!ok && detail ? `  ← ${JSON.stringify(detail).slice(0, 1100)}` : ""));
};
const has = (s, x) => !!s && s.includes(x);

// ── A 静态 ──
check("A1 blockLoss 透传单一链：hit→triggers→hooks→afterDamageTaken，判据按真实命中口径且保留 entity/花色守卫",
  has(f.hit, "getTriggers().afterDamage(\n        state, effectiveActor, target, card, hpLoss, blocked, actor)")
  && has(f.triggers, "function afterDamage(state, actor, target, card, hpLoss, blockLoss, cardUser = actor)")
  && has(f.hooks, "function afterDamage(state, actor, target, card, hpLoss, damage, cardUser = actor, directDamage = null, blockLoss = 0)")
  && has(f.hooks, "600：回归魔眼按全库真实命中口径把护甲值伤害一并计入")
  && has(f.hooks, "state, actor, target, card, hpLoss, blockLoss)")
  && has(f.skills, "function afterDamageTaken(state, actor, target, card, hpLoss, blockLoss = 0)")
  && has(f.skills, "!(hpLoss > 0 || blockLoss > 0)")
  && has(f.skills, "if (!entity(card) ||")
  && has(f.skills, "|| card.suit !== owner.magicEyeSuit) return;")
  && has(f.skills, "600 真实命中口径"));
check("A2 兼容与零回归：默认 blockLoss=0 让历史直调 API 行为不变、魔后宝石命中记录仍走 hpLoss||blockLoss、595 断续锚点继承不丢花色",
  has(f.skills, "blockLoss = 0")
  && has(f.skills, "默认 0 时行为与旧版逐字等价")
  && has(f.hooks, "if (hpLoss || blockLoss) window.DemonCastleBossSkills?.recordHit?.")
  && has(f.queue, "card: { ...card, ...(battle.einPlayFlags || {}) }")
  && has(f.resume, "const hitCard = { ...pending.card };")
  && has(f.resume, "const hitCard = { ...targetCard };"));
check("A3 600 实机走真实链与断续矩阵：13 项断言、真实 useCard / captureHitContinuation / resumeInterruptedActions、夹具残留防护",
  ["W.BattleSystem.useCard", "BattleCounterTriggers", "resumeInterruptedActions",
    "gatlingRepeats: 4", "fixedRepeats: 2", "dropAnims", "manualDodgeResume",
    "block: 9999", "600 回归魔眼实际效果与多段断续实机",
    "护甲全额/部分吸收", "真实反击面板打断", "夹具残留防护"]
    .every(k => has(f.live600, k))
  && has(f.live600, "await W.BattleSystem.resumeInterruptedActions(st)")
  && has(f.live600, "b.victoryScreen = null")
  && (f.live600.match(/ck\("/g) || []).length === 13);
check("A4 497 必检清单增补㈫：受击类技能真实命中口径 + 多段/断续验收写入 AGENTS 与公告内嵌【628 四项复查 / 公告清理】",
  has(f.agents, "600 回归魔眼实际效果与多段断续复查")
  && has(f.agents, "blockLoss")
  && has(f.agents, "㈫")
  && has(f.g497, "㈫")
  && has(f.notice, "【628 四项复查 / 公告清理】") && f.notice.split("\n").length === 6
  && has(f.notice, "blockLoss") && has(f.notice, "断续"));
check("A5 版本戳与 electron 一致 / catalog 3 项 / 475 计数 860 / 四处记忆",
  (() => {
    const V = (f.html.match(/20260915-\d+/) || [])[0];
    return !!V && has(f.pkg, `"version": "26.0915.${V.split("-")[1]}"`);
  })()
  && ["check-600-magic-eye-multihit.js", "check-600-injects.js",
    "test-600-magic-eye-multihit-live.js"].every(x => has(f.catalog, `"${x}"`))
  && has(f.audit475, "C.tests.length === 922")
  && has(f.agents, "600 回归魔眼实际效果与多段断续复查") && has(f.diary, "## §600")
  && has(f.english, "600 canonical"));

// ── B VM 真实执行 ──
function vmRun() {
  const ctx = { window: {}, console };
  const W = ctx.window;
  W.BattleLog = { add: (s, t) => (W.__logs ||= []).push(t) };
  W.BattleLines = { skill: (s, u, n) => (W.__lines ||= []).push(n) };
  // 与 CardUtils.isEntityCard 真实判据逐字对齐（含 _entityConversion / _repeat 例外）
  W.CardUtils = { isEntityCard: c => !!c && c?.type !== "skill"
    && !c.generatedBySkill && !c.virtual
    && (!c._skill || !!c._entityConversion || !!c._repeat),
    isSingleKill: c => c?.type === "slash" && !c.sweep,
    isGroupKillCard: c => !!c?.sweep };
  W.MieryulaTimeStop = { isSkillDisabled: () => false };
  W.BattleCards = { syncStatusCards: () => {}, afterHandLost: () => {} };
  W.RelicSystem = { hasEquipped: () => false };
  W.BattleStatusCardTriggers = { drawJudge: () => ({ card: { suit: "♠", name: "判定" } }) };
  W.BattleSystem = { draw: () => 1 };
  W.DemonCastleBossCardEffects = {};
  W.__logs = []; W.__lines = [];
  vm.createContext(ctx);
  vm.runInContext(f.skills, ctx, { filename: "demon-castle-boss-skills.js" });
  vm.runInContext(f.hooks, ctx, { filename: "enemy-damage-hooks.js" });
  const K = W.DemonCastleBossSkills;
  const mk = () => {
    const ein = { uid: "e0", side: "enemy", name: "魔后艾恩", hp: 3600,
      hand: [], magicEyeSuit: "♠", usedMagicEye: true,
      skills: [{ name: "回归魔眼" }, { name: "拉米亚暴虐" }, { name: "魔天剑制" }] };
    const foes = [0, 1, 2].map(i => ({ uid: "a" + i, side: "ally", hp: 9000,
      hand: [{ name: `p${i}`, type: "tactic", suit: "♥" },
        { name: `q${i}`, type: "tactic", suit: "♥" }] }));
    const st = { battle: { allies: foes, enemies: [ein], animQueue: [] } };
    return { st, ein, foes };
  };
  const call = (st, ein, card, hpLoss, blockLoss, withBlock) => {
    W.__logs.length = 0; W.__lines.length = 0;
    if (withBlock) K.afterDamageTaken(st, ein, ein, card, hpLoss, blockLoss);
    else K.afterDamageTaken(st, ein, ein, card, hpLoss);
    return { n: W.__logs.filter(x => /回归魔眼触发/.test(x)).length,
      hand: ein.hand.length, foes: ein.hp, anim: st.battle.animQueue.length,
      lines: W.__lines.length };
  };
  const card = (x = {}) => Object.assign({ name: "杀（普攻）", suit: "♠",
    type: "slash" }, x);
  const out = { cases: {} };
  { const { st, ein } = mk();
    out.cases.fullBlock = call(st, ein, card(), 0, 20, true); }
  { const { st, ein } = mk();
    out.cases.partBlock = call(st, ein, card(), 5, 15, true); }
  { const { st, ein } = mk(); out.cases.oldNoBlock = call(st, ein, card(), 0, 0, false); }
  { const { st, ein } = mk(); out.cases.hpOnly = call(st, ein, card(), 20, 0, true); }
  for (const [k, c] of Object.entries({
    wrongSuit: card({ suit: "♥" }), virtual: card({ virtual: true }),
    skillPayload: { name: "魔王千影杀", suit: "♠", type: "skill" },
    generated: { name: "物资补给", suit: "♠", type: "tactic", generatedBySkill: true },
  })) { const { st, ein } = mk(); out.cases[k] = call(st, ein, c, 0, 20, true); }
  // 时停 / 无记录花色
  { const { st, ein } = mk();
    W.MieryulaTimeStop.isSkillDisabled = u => u === ein;
    out.cases.stopped = call(st, ein, card(), 20, 0, true);
    W.MieryulaTimeStop.isSkillDisabled = () => false; }
  { const { st, ein } = mk(); ein.magicEyeSuit = undefined;
    out.cases.noSuit = call(st, ein, card(), 20, 0, true); }
  // B3：真实执行 EnemyDamageHooks.afterDamage，验证 blockLoss 从挂点链
  // 透传到 afterDamageTaken（不是只验源码字符串）。
  const hooks = W.EnemyDamageHooks({ hasSkill: () => false,
    machine: { afterDamage: () => {} }, discardOne: () => null,
    status: { shockDamage: () => 1, addShock: () => {},
      addHolyScar: () => {}, addPoison: () => {} } });
  const chain = (hpLoss, blockLoss) => {
    const { st, ein } = mk();
    const actor = st.battle.allies[0];
    W.__logs.length = 0; W.__lines.length = 0;
    hooks.afterDamage(st, actor, ein, card(), hpLoss, () => ({ hpLoss: 0 }),
      actor, null, blockLoss);
    return { n: W.__logs.filter(x => /回归魔眼触发/.test(x)).length,
      hand: ein.hand.length };
  };
  out.chain = { block: chain(0, 20), noHit: chain(0, 0), hp: chain(20, 0) };
  return out;
}
let V = null, vmErr = "";
try { V = vmRun(); } catch (e) { vmErr = e.message + " " + (e.stack || "").slice(0, 400); }
check("B1 VM 真实命中口径：护甲全额/部分吸收与纯生命值伤害都夺 3 张；历史 5 参直调（blockLoss 默认 0）行为不变",
  !vmErr && V.cases.fullBlock.n === 1 && V.cases.fullBlock.hand === 3
  && V.cases.fullBlock.anim === 3 && V.cases.fullBlock.lines === 1
  && V.cases.partBlock.n === 1 && V.cases.partBlock.hand === 3
  && V.cases.hpOnly.n === 1 && V.cases.hpOnly.hand === 3
  && V.cases.oldNoBlock.n === 0 && V.cases.oldNoBlock.hand === 0,
  { vmErr, cases: V?.cases });
check("B2 VM 六类负向零误夺：异花色 / 虚拟牌 / 技能载荷 / 技能生成牌 / 时停 / 未记录花色",
  !vmErr && ["wrongSuit", "virtual", "skillPayload", "generated", "stopped", "noSuit"]
    .every(k => V.cases[k].n === 0 && V.cases[k].hand === 0),
  { vmErr, neg: V && Object.fromEntries(["wrongSuit", "virtual", "skillPayload",
    "generated", "stopped", "noSuit"].map(k => [k, V.cases[k]])) });

check("B3 VM 真实挂点链：EnemyDamageHooks.afterDamage 把 blockLoss 传给 afterDamageTaken，护甲吸收夺牌、零命中不夺",
  !vmErr && V.chain.block.n === 1 && V.chain.block.hand === 3
  && V.chain.noHit.n === 0 && V.chain.noHit.hand === 0
  && V.chain.hp.n === 1 && V.chain.hp.hand === 3,
  { vmErr, chain: V?.chain });

console.log(`\n600 回归魔眼实际效果与多段断续护栏  ${pass} / ${pass + red.length}` + (red.length ? `  RED=[${red.join(", ")}]` : ""));
if (REVERT) {
  const want = INJECTS.expected[REVERT];
  const ok = red.length === want.length && want.every(x => red.includes(x));
  console.log(ok ? "PRECISE_OK" : `PRECISE_FAIL want=[${want}] got=[${red}]`);
  if (!ok) process.exitCode = 1;
} else if (red.length) process.exitCode = 1;
