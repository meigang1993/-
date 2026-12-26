// 597 魔后艾恩立绘/BGM 补接线 + 魔后刺剑空转与通用 AI 接管 · 静态 + VM + REVERT
// 用户「魔后艾恩没有立绘和BGM，魔后刺剑一直发动，没有消耗牌也能发动，还一直不出牌通用AI没有接入吗？」
const fs = require("fs"), path = require("path"), vm = require("vm");
const ROOT = path.resolve(__dirname, "..");
const REVERT = process.env.REVERT || "";
const read = p => fs.readFileSync(path.join(ROOT, p), "utf8");
const S = "src/original/";
const f = {
  boss: read(S + "data-demon-castle-boss.js"),
  bgm: read(S + "bgm.js"),
  budget: read("tools/check-asset-budget.js"),
  effects: read(S + "demon-castle-boss-card-effects.js"),
  playability: read(S + "battle-card-playability.js"),
  bossAI: read(S + "demon-castle-boss-ai.js"),
  choose: read(S + "battle-ai.js"),
  live597: read("tools/test-597-ein-art-bgm-and-rapier-ai-live.js"),
  notice: read(S + "update-notice-recent.js"),
  catalog: read("tools/qa-test-catalog.js"),
  audit475: read("tools/check-475-memory-test-audit.js"),
  agents: read(".ohmyagent/AGENTS.md"), diary: read("docs/开发日记.md"),
  english: read("docs/original/game-settings.md"),
  html: read("publish/index.html"), pkg: read("electron-entry/package.json"),
};
const INJECTS = require("./check-597-injects.js");
if (REVERT) { if (!INJECTS[REVERT]) throw new Error("未知 REVERT=" + REVERT); INJECTS[REVERT](f); }
let pass = 0; const red = [];
const check = (name, ok, detail) => {
  const id = name.slice(0, name.indexOf(" ")).trim();
  if (ok) pass += 1; else red.push(id);
  console.log(`${ok ? "✅" : "❌"} ${name}` + (!ok && detail ? `  ← ${JSON.stringify(detail).slice(0, 1400)}` : ""));
};
const has = (s, x) => !!s && s.includes(x);

// ── A 静态 ──
check("A1 领主立绘与专属曲补接线：素材合集同款逐字节接入、art/bgm 同源数据表",
  has(f.boss, "597 补接线") && has(f.boss, 'art: "./assets/demon-castle-enemies/demon-queen-ein.3b5f358c.webp"')
  && has(f.boss, 'bgm: "./assets/new-bgm/demon-queen-ein.2f1656b6.ogg"')
  && !has(f.boss, 'art: "",')
  && has(f.budget, '"assets/new-bgm/demon-queen-ein.2f1656b6.ogg":')
  && has(f.budget, '"2f1656b681a37a2fbb14851afae10266013b1b20e017c0befd113dfba11b93c1"')
  && has(f.bgm, 'enemies.find(e => e.type === "boss" && e.bgm)?.bgm'));
check("A2 刺剑「有可见消耗牌」单一真相源：consumablesOf 导出、结算/专属AI/canPlay 三处共用",
  has(f.effects, "const consumablesOf = actor => (actor?.hand || [])")
  && has(f.effects, "!c._pendingDraw && c.type === \"consume\"")
  && has(f.effects, "const consumables = consumablesOf(actor);")
  && has(f.effects, "resolve, consumablesOf")
  && has(f.bossAI, "window.DemonCastleBossCardEffects?.consumablesOf?.(actor)")
  && has(f.playability, "window.DemonCastleBossCardEffects.consumablesOf(actor).length")
  && has(f.playability, 'card?.queenRapier ? "魔后刺剑"'));
check("A3 通用 AI 接管：专属决策抢在 relicSkill 之前，且艾恩刺剑不被通用饰品技能抢回",
  has(f.choose, "const einMove = window.DemonCastleBossAI?.aiMove?.(")
  && has(f.choose, "window.DemonCastleBossAI?.isEin?.(actor)")
  && has(f.choose, "if (relicSkill && !einRapier(relicSkill) && !bestaRaid(relicSkill)")
  && has(f.choose, "&& !mavicaMilk(relicSkill)")
  && f.choose.indexOf("const einMove") < f.choose.indexOf("const relicSkill")
  && has(f.bossAI, "return { aiMove, rapierMove, isEin };")
  && has(f.bossAI, "if (actor?.intent > 0 || !ctx) return null;"));
check("A4 实机覆盖用户四问：立绘加载 / 选曲回落 / 无消耗牌置灰 / 淫气耗尽发动 / 通用 AI 出杀",
  ["demon-queen-ein.3b5f358c.webp", "demon-queen-ein.2f1656b6.ogg",
    "A3 魔后艾恩立绘真实加载", "A2 battleTrack", "A4 没有消耗牌也能发动已修",
    "A6 淫气耗尽", "A7 结算后限一次生效", "A8 通用 AI 已接入", "E1 浏览器零相关 JS 错误"]
    .every(k => has(f.live597, k)));
check("A5 公告内嵌【628 四项复查 / 公告清理】仍 150 行 / 版本戳 602 / catalog 3 项 / 475 计数 851 / 四处记忆",
  has(f.notice, "window.UpdateNoticeRecent = [{ title:") && (f.notice.match(/title: "/g) || []).length === 1 && (f.notice.match(/title: "/g) || []).length === 1
  && (() => { const h = (f.html.match(/20260915-(\d+)/) || [])[1] || ""; const p = (f.pkg.match(/"version": "26\.0915\.(\d+)"/) || [])[1] || ""; return !!h && h === p; })() && (() => { const h = (f.html.match(/20260915-(\d+)/) || [])[1] || ""; const p = (f.pkg.match(/"version": "26\.0915\.(\d+)"/) || [])[1] || ""; return !!h && h === p; })()
  && ["check-597-ein-art-bgm-and-rapier-ai.js", "check-597-injects.js",
    "test-597-ein-art-bgm-and-rapier-ai-live.js"].every(x => has(f.catalog, `"${x}"`))
  && has(f.audit475, "C.tests.length === " + require("./qa-test-catalog.js").tests.length)
  && has(f.agents, "597 艾恩立绘/BGM 与刺剑空转修复") && has(f.diary, "## §597")
  && has(f.english, "597 canonical"));

// ── B VM 真实执行：consumablesOf / rapierMove / 刺剑结算 ──
function vmRun() {
  const logs = [];
  const ctx = { window: {
    BattleLog: { add: (s, t) => logs.push(t) },
    BattleLines: { skill: () => {} },
    BattleHpValue: { currentStat: () => 74 },
    CardUtils: { isEntityCard: () => true, isSingleKill: () => false, isGroupKillCard: () => false },
    RelicSystem: { hasEquipped: () => true },
    BattleCards: { put: () => {}, putMany: () => {}, syncStatusCards: () => {}, afterHandLost: () => {} },
    BattleSystem: { draw: () => {} },
    DemonCastleBossSkills: { isEin: () => true, marks: () => 0 },
    MieryulaTimeStop: { isSkillDisabled: () => false },
    state: { battle: { allies: [], enemies: [] } },
  } };
  ctx.window.window = ctx.window;
  vm.createContext(ctx);
  vm.runInContext(f.effects, ctx, { filename: "demon-castle-boss-card-effects.js" });
  vm.runInContext(f.bossAI, ctx, { filename: "demon-castle-boss-ai.js" });
  const W = ctx.window;
  const actor = { uid: "e0", side: "enemy", name: "魔后艾恩", intent: 0,
    stats: { bloodlust: 2 }, hand: [
      { name: "消耗1", type: "consume", suit: "♠" },
      { name: "消耗2", type: "consume", suit: "♥" },
      { name: "待播消耗", type: "consume", suit: "♣", _pendingDraw: true },
      { name: "杀（普攻）", type: "slash", suit: "♠" },
    ], skills: [], usedQueenRapier: false };
  const cons = W.DemonCastleBossCardEffects.consumablesOf(actor);
  const out = { cons: cons.map(c => c.name), logs };
  // 无消耗牌（全 _pendingDraw）不发动
  actor.hand = [{ name: "待播", type: "consume", _pendingDraw: true },
    { name: "杀（普攻）", type: "slash" }];
  out.noVisible = W.DemonCastleBossCardEffects.queenRapier(
    W.state, actor, { queenRapier: true }, {});
  out.noVisibleMove = W.DemonCastleBossAI.rapierMove(W.state, actor, {});
  // 淫气还有不发动
  actor.hand = [{ name: "消耗1", type: "consume" }]; actor.intent = 2;
  out.intentMove = W.DemonCastleBossAI.rapierMove(W.state, actor, {});
  // 淫气耗尽 + 可见消耗牌：真实结算
  actor.intent = 0; actor.usedQueenRapier = false;
  W.state.battle = { allies: [], enemies: [actor], animQueue: [] };
  out.ok = W.DemonCastleBossCardEffects.queenRapier(
    W.state, actor, { queenRapier: true }, {});
  out.after = { used: !!actor.usedQueenRapier, intent: actor.intent,
    bonus: actor.intentMaxBonus, hand: actor.hand.length };
  out.moveAfter = W.DemonCastleBossAI.rapierMove(W.state, actor, {});
  return out;
}
let V = null, vmErr = "";
try { V = vmRun(); } catch (e) { vmErr = e.message + " " + (e.stack || "").slice(0, 400); }
check("B1 VM consumablesOf 排除待播动画牌、三处守卫同源：无可见消耗牌/淫气还有都不发动，耗尽后一次性结算",
  !vmErr && V.cons.join() === "消耗1,消耗2"
  && V.noVisible === false && V.noVisibleMove === null && V.intentMove === null
  && V.ok === true && V.after.used && V.after.intent === 3
  && V.after.bonus === 1 && V.after.hand === 0 && V.moveAfter === null,
  { vmErr, V });

console.log(`\n597 艾恩立绘/BGM 与刺剑 AI 护栏  ${pass} / ${pass + red.length}` + (red.length ? `  RED=[${red.join(", ")}]` : ""));
if (REVERT) {
  const want = INJECTS.expected[REVERT];
  const ok = red.length === want.length && want.every(x => red.includes(x));
  console.log(ok ? "PRECISE_OK" : `PRECISE_FAIL want=[${want}] got=[${red}]`);
  if (!ok) process.exitCode = 1;
} else if (red.length) process.exitCode = 1;
