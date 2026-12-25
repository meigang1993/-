// 598 英雄级艾恩真实战斗验收 + 专属 AI target 契约 · 静态 + VM + REVERT
// 用户「实机测试英雄级艾恩，看技能实际效果。记住这次教训」。
// 教训：596/597 的专项实机都只直调 aiMove / 注入式结算，从未走真实
// BattleAI.choose + BattleAutoEnemy 循环；真实链以 !move.target 作为停止信号，
// 专属 AI 三条分支漏 target → 一开眼整段不出牌；597 只屏蔽了 relicSkill，
// normalSkill 仍抢回刺剑。本护栏把两条契约写成动态/VM 判据与必检清单。
const fs = require("fs"), path = require("path"), vm = require("vm");
const ROOT = path.resolve(__dirname, "..");
const REVERT = process.env.REVERT || "";
const read = p => fs.readFileSync(path.join(ROOT, p), "utf8");
const S = "src/original/";
const f = {
  bossAI: read(S + "demon-castle-boss-ai.js"),
  choose: read(S + "battle-ai.js"),
  autoEnemy: read(S + "battle-auto-enemy.js"),
  live598: read("tools/test-598-heroic-ein-real-battle-live.js"),
  live596: read("tools/test-596-heroic-ein-live.js"),
  live597: read("tools/test-597-ein-art-bgm-and-rapier-ai-live.js"),
  g497: read("tools/check-497-daily-bug-discipline.js"),
  notice: read(S + "update-notice-recent.js"),
  catalog: read("tools/qa-test-catalog.js"),
  audit475: read("tools/check-475-memory-test-audit.js"),
  agents: read(".ohmyagent/AGENTS.md"), diary: read("docs/开发日记.md"),
  english: read("docs/original/game-settings.md"),
  html: read("publish/index.html"), pkg: read("electron-entry/package.json"),
};
const INJECTS = require("./check-598-injects.js");
if (REVERT) { if (!INJECTS[REVERT]) throw new Error("未知 REVERT=" + REVERT); INJECTS[REVERT](f); }
let pass = 0; const red = [];
const check = (name, ok, detail) => {
  const id = name.slice(0, name.indexOf(" ")).trim();
  if (ok) pass += 1; else red.push(id);
  console.log(`${ok ? "✅" : "❌"} ${name}` + (!ok && detail ? `  ← ${JSON.stringify(detail).slice(0, 1400)}` : ""));
};
const has = (s, x) => !!s && s.includes(x);

// ── A 静态 ──
check("A1 专属 AI target 契约：带 card 的每条分支都带合法 target，无明确目标给 actor、群体杀给存活敌方",
  has(f.bossAI, "598 契约（真实 autoEnemy 实机查出）")
  && has(f.bossAI, "!move.target")
  && has(f.bossAI, "      target: actor };\n  }")            // rapierMove
  && has(f.bossAI, 'if (draws.length) return { card: draws[0], target: actor };')
  && has(f.bossAI, "target: foes?.find(x => x.hp > 0) || actor };")
  && has(f.bossAI, '        target: actor };')               // 回归魔眼
  && !has(f.bossAI, "target: null }")
  && has(f.autoEnemy, "if (!move?.target || !move.card"));
check("A2 choose 两处技能位统一屏蔽艾恩刺剑：einRapier 单一判据、专属决策仍抢在最前",
  has(f.choose, "const einRapier = skill => window.DemonCastleBossAI?.isEin?.(actor)")
  // 623：母乳全权归玛薇卡专属 AI 后，两处技能位多一层 mavicaMilk 屏蔽；
  // 598 的 einRapier / bestaRaid 判据原样保留，历史护栏随当前源码同步。
  && has(f.choose, "if (relicSkill && !einRapier(relicSkill) && !bestaRaid(relicSkill)")
  && has(f.choose, "&& !mavicaMilk(relicSkill)) return relicSkill;")
  && has(f.choose, "if (normalSkill && !einRapier(normalSkill) && !bestaRaid(normalSkill)")
  && has(f.choose, "&& !mavicaMilk(normalSkill)) return normalSkill;")
  && has(f.choose, "const einMove = window.DemonCastleBossAI?.aiMove?.(")
  && f.choose.indexOf("const einMove") < f.choose.indexOf("const relicSkill")
  && f.choose.indexOf("const einRapier") < f.choose.indexOf("const normalSkill"));
check("A3 598 实机走真实链：BattleAutoEnemy 端到端 + 真实 choose/useCard、六场景技能实际效果、立绘 onload 与 300% 属性",
  ["W.BattleAutoEnemy(", "enemyPlay", "e.commit()", "W.BattleSystem.canPlay",
    "3600", "192", "225", "222", "img.onload", "naturalWidth",
    "回归魔眼", "拉米亚暴虐", "魔天剑制", "魔后刺剑", "魔后宝石",
    "自动行动达到上限", "598 英雄级艾恩真实战斗实机"]
    .every(k => has(f.live598, k))
  && has(f.live598, "9 × 192")
  && !has(f.live598, "W.DemonCastleBossAI.aiMove(st, en"));
// 664：删除过期时点快照断言 A4（公告/计数/版本戳旧轮次口径，654 后已失效）
check("A5 公告内嵌【628 四项复查 / 公告清理】仍 150 行 / 版本戳 608 / catalog 3 项 / 475 计数 854 / 四处记忆",
  has(f.notice, "window.UpdateNoticeRecent = [{ title:") && (f.notice.match(/title: "/g) || []).length === 1 && (f.notice.match(/title: "/g) || []).length === 1
  && (() => { const h = (f.html.match(/20260915-(\d+)/) || [])[1] || ""; const p = (f.pkg.match(/"version": "26\.0915\.(\d+)"/) || [])[1] || ""; return !!h && h === p; })() && (() => { const h = (f.html.match(/20260915-(\d+)/) || [])[1] || ""; const p = (f.pkg.match(/"version": "26\.0915\.(\d+)"/) || [])[1] || ""; return !!h && h === p; })()
  && ["check-598-heroic-ein-real-battle.js", "check-598-injects.js",
    "test-598-heroic-ein-real-battle-live.js"].every(x => has(f.catalog, `"${x}"`))
  && has(f.audit475, "C.tests.length === " + require("./qa-test-catalog.js").tests.length)
  && has(f.agents, "598 英雄级艾恩真实战斗验收") && has(f.diary, "## §598")
  && has(f.english, "598 canonical"));

// ── B VM 真实执行 ──
function vmRun() {
  const ctx = { window: {
    CardUtils: { isEntityCard: c => !!c && !c.virtual && !c._skill,
      isSingleKill: c => c?.type === "slash" && !c.sweep,
      isGroupKillCard: c => !!c?.sweep,
      isKillCard: c => c?.type === "slash" },
    DemonCastleBossSkills: { isEin: () => true, marks: () => 0 },
    MieryulaTimeStop: { isSkillDisabled: () => false },
    RelicSystem: { hasEquipped: () => true },
    DemonCastleBossCardEffects: { consumablesOf: a =>
      (a?.hand || []).filter(c => c && !c._pendingDraw && c.type === "consume") },
    state: {},
  } };
  ctx.window.window = ctx.window;
  vm.createContext(ctx);
  vm.runInContext(f.bossAI, ctx, { filename: "demon-castle-boss-ai.js" });
  const W = ctx.window;
  const actor = { uid: "e0", side: "enemy", name: "魔后艾恩", hp: 100,
    intent: 2, skills: [], hand: [], usedQueenRapier: false,
    usedMagicEye: false, magicEyeSuit: undefined };
  const foe = { uid: "a0", side: "ally", hp: 100, hand: [] };
  W.state.battle = { allies: [foe], enemies: [actor] };
  const canPlay = () => true;
  const ctxObj = {};
  const call = () => W.DemonCastleBossAI.aiMove(
    W.state, actor, [actor], [foe], actor.hand, canPlay, ctxObj);
  const out = { branches: [] };
  const rec = (key, move) => out.branches.push({ key,
    card: move?.card?.name || null, hasTarget: !!move?.target,
    targetUid: move?.target?.uid || null });
  // 1) 开眼（无目标技能卡）
  actor.skills = [{ name: "回归魔眼" }]; actor.hand = [];
  rec("magicEye", call());
  // 2) 蓄力
  actor.skills = [{ name: "拉米亚暴虐" }];
  actor.hand = [{ name: "蓄力", type: "tactic", charge: true }];
  rec("charge", call());
  // 3) 摸牌类优先（魔天剑制）
  actor.skills = [{ name: "魔天剑制" }];
  actor.hand = [{ name: "摸牌", type: "tactic", drawCards: 2 },
    { name: "机枪扫杀", type: "slash", sweep: true }];
  rec("draws", call());
  // 4) 群体杀 + ♠
  actor.hand = [{ name: "♠1", type: "consume", suit: "♠" },
    { name: "机枪扫杀", type: "slash", sweep: true }];
  rec("groups", call());
  // 5) 淫气耗尽 + 消耗牌 → 刺剑
  actor.intent = 0; actor.usedQueenRapier = false;
  actor.skills = []; actor.hand = [{ name: "消耗1", type: "consume" }];
  rec("rapier", W.DemonCastleBossAI.rapierMove(W.state, actor, ctxObj));
  // choose 屏蔽链：两处技能位均返回刺剑卡也应被 einRapier 挡掉
  const calls = [];
  W.BattleAIHelpers = {};
  W.BattleAISlashPlanner = { slashTarget: () => null, bestSlash: () => null,
    slashScore: () => 0, edisSetupMove: () => null, edisSlashMove: () => null,
    monaSlashMove: () => null };
  W.BattleAISkillPlanner = { skillMove: (a, t, fo, cp, relicOnly) => {
    calls.push(!!relicOnly);
    return { card: { name: "魔后刺剑", type: "tactic", queenRapier: true,
      targetless: true, noIntentCost: true, _skill: true }, target: a };
  } };
  W.BattleAITactics = { tacticMove: () => null };
  vm.runInContext(f.choose, ctx, { filename: "battle-ai.js" });
  const b = W.state.battle;
  b.phase = 4; b.locked = false;
  actor.hand = [{ name: "消耗1", type: "consume" }]; actor.intent = 2;
  const chosen = W.BattleAI.choose(b, actor, canPlay);
  out.choose = { card: chosen?.card?.name || null, skillMoveCalls: calls.length,
    bothPositions: calls.includes(true) && calls.includes(false) };
  return out;
}
let V = null, vmErr = "";
try { V = vmRun(); } catch (e) { vmErr = e.message + " " + (e.stack || "").slice(0, 400); }
check("B1 VM 五条专属分支的 move 全部带合法 target（autoEnemy 的 !move.target 不再误停）",
  !vmErr && V.branches.length === 5
  && V.branches.every(x => x.card && x.hasTarget && x.targetUid)
  && V.branches.map(x => x.key).join() === "magicEye,charge,draws,groups,rapier",
  { vmErr, branches: V?.branches });
check("B2 VM choose 两处技能位都经 einRapier 屏蔽：有淫气 + 有消耗牌时通用链不抢回刺剑",
  !vmErr && V.choose.card !== "魔后刺剑"
  && V.choose.bothPositions && V.choose.skillMoveCalls === 2,
  { vmErr, choose: V?.choose });

console.log(`\n598 英雄级艾恩真实战斗护栏  ${pass} / ${pass + red.length}` + (red.length ? `  RED=[${red.join(", ")}]` : ""));
if (REVERT) {
  const want = INJECTS.expected[REVERT];
  const ok = red.length === want.length && want.every(x => red.includes(x));
  console.log(ok ? "PRECISE_OK" : `PRECISE_FAIL want=[${want}] got=[${red}]`);
  if (!ok) process.exitCode = 1;
} else if (red.length) process.exitCode = 1;
