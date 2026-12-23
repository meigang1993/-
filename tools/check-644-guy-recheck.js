// 644 再次复查：消重副作用是否清零 + 盖伊技能/卡牌/饰品是否还有其它 BUG。
// 本轮查出并修掉 2 个真实主链路 BUG（642 的 VM 夹具用「同一张牌对象」掩盖了它们）：
//   ① 远古记忆层数永不清零：真实伤害链的 effectiveCard 是带 _entitySourceCard 的
//      副本，consumeAncientMemory 只把 _guyMemoryConsumed 写在副本上，afterCardPlayed
//      拿到原牌看不到 → 「下一张战术牌翻倍」退化成「此后每张战术牌永久翻倍」。
//   ② 狮子奋迅抹掉外部上限加成：applyFury 覆盖 stats.handLimit / bloodlust，
//      与 attack 的增量补差口径不一致，女王调教击杀 / 凋零者长舌头 / 鲜血之忆等
//      动态加减益在下一次叠迅猛时凭空消失。
// 真实 publish 浏览器主链路 12 项 + 真实全局 28 项行为矩阵复验全绿（零 JS 错误），
// 本护栏把两处回归做成可执行断言，并按 643 纪律配 REVERT 反向验证。
const fs = require("fs"), path = require("path"), vm = require("vm");
const ROOT = path.resolve(__dirname, "..");
const S = "src/original/";
const read = p => fs.readFileSync(path.join(ROOT, p), "utf8");
const REVERT = process.env.REVERT || "";
const INJECTS = require("./check-644-injects.js");
const f = {
  common: read(S + "demon-castle-guy-common.js"),
  skills: read(S + "demon-castle-guy-skills.js"),
  cardFx: read(S + "demon-castle-guy-card-effects.js"),
  relicFx: read(S + "demon-castle-guy-relic-effects.js"),
  ai: read(S + "demon-castle-guy-ai.js"),
  playGuy: read(S + "battle-card-playability-guy.js"),
  cleanup: read(S + "battle-card-cleanup.js"),
  runner: read("tools/run-qa.js"), preload: read("tools/dedup-shared-preload.js"),
  bootstrap: read("tools/dedup-shared-bootstrap.js"), guard394: read("tools/check-394-ghoul-swarm-share.js"),
  catalog: read("tools/qa-test-catalog.js"), audit475: read("tools/check-475-memory-test-audit.js"),
  recent: read(S + "update-notice-recent.js"), agents: read(".ohmyagent/AGENTS.md"),
  diary: read("docs/开发日记.md"), english: read("docs/original/game-settings.md"),
  html: read("publish/index.html"), pkg: read("electron-entry/package.json"),
};
if (REVERT) { if (!INJECTS.injects[REVERT]) throw new Error("未知 REVERT=" + REVERT); INJECTS.injects[REVERT](f); }
let pass = 0; const red = [];
const check = (name, ok, detail) => {
  const id = name.slice(0, name.indexOf(" ")).trim();
  if (ok) pass += 1; else red.push(id);
  console.log(`${ok ? "✅" : "❌"} ${name}` + (!ok && detail ? `  ← ${String(JSON.stringify(detail)).slice(0, 400)}` : ""));
};
const has = (s, x) => !!s && s.includes(x);
const buildVersionMatches = ({ html, pkg }) => {
  const build = Number((html.match(/game-build" content="\d{8}-(\d+)"/) || [])[1]);
  const ver = Number((pkg.match(/"version": "26\.0915\.(\d+)"/) || [])[1]);
  return Number.isSafeInteger(build) && build > 0 && build === ver;
};

// ---------------------------------------------------------------- VM 装配（读注入后视图）
function boot() {
  const logs = [], lines = [];
  const W = {}; const ctx = vm.createContext({ window: W, console });
  W.BattleLog = { add: (s, t) => logs.push(t) };
  W.BattleLines = { skill: (s, u, n, t) => lines.push([u?.name, n, t?.name]) };
  W.MieryulaTimeStop = { isSkillDisabled: u => !!(u?.statuses || []).includes("时停") };
  const runtimeKeys = new Set(["_pendingDraw", "lastHpLoss", "totalHpLoss", "_countAsPlayed", "_playedFromHand"]);
  W.CardUtils = {
    isEntityCard: c => !!c && c?.type !== "skill" && !c.generatedBySkill && !c.virtual
      && (!c._skill || !!c._entityConversion || !!c._repeat),
    isKillCard: c => !!c && (c.type === "slash" || /杀/.test(c.name || "")),
    isSingleKill: c => W.CardUtils.isKillCard(c) && !c.sweep && !c.targetless && !c.allTargets,
    clean: (c, extra = {}) => {
      const out = {};
      Object.keys(c || {}).forEach(k => { if (!runtimeKeys.has(k) && !k.startsWith("_")) out[k] = c[k]; });
      return { ...out, ...extra };
    },
  };
  W.RelicSystem = { hasEquipped: (s, u, name) => (u?.battleRelics || []).includes(name) };
  W.BattleRuntimeHelpers = { handLimit: u => Math.max(0, u?.stats?.handLimit || 0) };
  W.BattlePileStats = { reshuffle: () => {} };
  W.BattleDrawFeedback = { action: (u, n, got) => `摸${(got || []).length}张牌` };
  W.BattleSystem = { draw: (u, n) => { const got = []; for (let i = 0; i < n && u.deck?.length; i += 1) got.push(u.deck.shift()); (u.hand ||= []).push(...got); return got; } };
  W.GuardKellySkills = { markFaceDown: (s, u) => { if (!u || u.hp <= 0) return false; u.faceDown = true; (u.statuses ||= []); if (!u.statuses.includes("翻面")) u.statuses.push("翻面"); return true; } };
  W.GameRandom = { sample: a => a[0] };
  [f.common, f.skills, f.cardFx, f.relicFx, f.ai, f.playGuy, f.cleanup]
    .forEach(src => vm.runInContext(src, ctx));
  return { W, logs, lines };
}
const G = boot(), W = G.W, GS = W.DemonCastleGuySkills;
const skill = n => ({ name: n, type: "passive", icon: "⭐" });
function guy(over = {}) {
  return { uid: "guy", name: "四大将盖伊", id: "four_general_guy", ai: "four_general_guy", side: "enemy",
    hp: 1000, intent: 2, skills: ["霸龙斩", "狂龙之吼", "狮子奋迅"].map(skill),
    stats: { attack: 62, magic: 51, speed: 64, handLimit: 4, bloodlust: 1 },
    hand: [], deck: [], discard: [], battleRelics: [], ...over };
}
const foe = () => ({ uid: "a1", name: "我方A", side: "ally", hp: 100, hand: [], skills: [], stats: { attack: 10, handLimit: 4, bloodlust: 1 } });
function state() {
  const g = guy(), a = foe();
  const b = { allies: [a], enemies: [g], turn: 1, activeUid: "a1", animQueue: [] };
  const st = { battle: b, log: [], lines: [] };
  return { st, b, g, a };
}

// ---- A 远古记忆：副本回写 + 收尾清层（真实伤害链同款对象关系） ----
{
  const { st, g, a } = state();
  g.guyAncientMemory = 1;
  const origin = { name: "魔法对决", type: "tactic", suit: "♠", power: 10 };
  // 模拟 battle-combat / damage-resolution 派生的 effectiveCard 副本：
  // CardUtils.clean 剥掉 _ 开头键，再由转换逻辑挂 _entitySourceCard 指回原牌。
  const copy = W.CardUtils.clean(origin, { _entitySourceCard: origin });
  const amt = GS.modifyOutgoingDamage(st, g, 10, copy);
  const consumed = GS.consumeAncientMemory(st, g, copy);
  const beforeTail = g.guyAncientMemory;
  GS.afterCardPlayed(st, g, a, origin);
  check("A1 副本命中出口回写原牌、出牌收尾才清零",
    amt === 20 && consumed === true && copy._guyMemoryConsumed === true
    && origin._guyMemoryConsumed === true && beforeTail === 1 && g.guyAncientMemory === 0,
    { amt, consumed, copy: !!copy._guyMemoryConsumed, origin: !!origin._guyMemoryConsumed, tail: g.guyAncientMemory });
}
{
  const { st, g, a } = state();
  g.guyAncientMemory = 2;
  const origin = { name: "枪林弹雨", type: "tactic", suit: "♠", sweep: true };
  const seg = [];
  for (let i = 0; i < 3; i += 1) {
    const copy = W.CardUtils.clean(origin, { _entitySourceCard: origin });
    seg.push(GS.modifyOutgoingDamage(st, g, 10, copy));
    GS.consumeAncientMemory(st, g, copy);
  }
  const beforeTail = g.guyAncientMemory;
  GS.afterCardPlayed(st, g, a, origin);
  const cleared = g.guyAncientMemory;
  g.guyAncientMemory = 2;
  GS.afterCardPlayed(st, g, a, { name: "闪", type: "response", suit: "♥" });
  check("A2 群体多段全翻倍、收尾只清一次、被抵消的牌层数保留",
    seg.every(v => v === 40) && beforeTail === 2 && cleared === 0 && g.guyAncientMemory === 2,
    { seg, beforeTail, cleared, kept: g.guyAncientMemory });
  W.BattleCardCleanup.clearPlayFlags(origin);
  check("A3 clearPlayFlags 清掉回写到原牌的标记，重洗复用不残留",
    !origin._guyMemoryConsumed && !origin._guyAncientMemoryLayers);
}

// ---- B 狮子奋迅：三项全走增量补差，不抹外部动态加减益 ----
{
  const { st, g } = state();
  g.stats = { attack: 62, handLimit: 4, bloodlust: 1 };
  g.playedSlashThisTurn = true;
  GS.lionRush(st, g);                                  // n=1，基准快照只记一次
  g.stats.attack += 30;                                // 荣誉祝福 / 强化
  g.stats.handLimit += 2;                              // 女王调教击杀 / 绿帽
  g.stats.bloodlust += 2;                              // 鲜血之忆
  GS.lionRush(st, g);                                  // n=2
  const ok = g.stats.attack === 30 + 62 + Math.round(62 * 0.4)
    && g.stats.handLimit === 6 && g.stats.bloodlust === 3;
  const n10 = (() => { for (let i = 0; i < 8; i += 1) GS.lionRush(st, g); return true; })();
  check("B1 迅猛不抹外部加成，10 层仍只净增 +1 上限",
    ok && n10 && g.guyFuryMarks === 10
    && g.stats.handLimit === 7 && g.stats.bloodlust === 4
    && g.stats.attack === 30 + 62 + Math.round(62 * 2),
    { n: g.guyFuryMarks, atk: g.stats.attack, hl: g.stats.handLimit, bl: g.stats.bloodlust });
}

// ---- C 静态契约：修复点、挂点、643 副作用无回归 ----
check("C1 两处修复点落源码且一次性标记仍登记 clearPlayFlags",
  has(f.skills, "if (origin && origin !== card) origin._guyMemoryConsumed = true;")
  && has(f.skills, "unit.guyFuryLimitBonus = gain;")
  && has(f.skills, "unit.guyFuryBloodlustBonus = gain;")
  && has(f.cleanup, '"_guyAncientMemoryLayers", "_guyMemoryConsumed"')
  && has(f.cardFx, "if (card._guyMemoryConsumed && (actor.guyAncientMemory || 0) > 0)"));
check("C2 盖伊挂点齐备、643 统一预加载与 394 护栏修复仍在",
  ["battle-combat-attack-flow.js", "battle-damage-resolution.js", "battle-damage-resolution-modifiers.js",
    "battle-damage-triggers.js", "battle-end-phase.js", "battle-combat-skill-hooks.js",
    "battle-card-resume-hooks.js", "battle-ai.js", "battle-card-playability.js"]
    .every(x => has(read(S + x), "DemonCastleGuy"))
  && has(f.runner, '"--require", PRELOAD') && has(f.preload, 'require("./dedup-shared-bootstrap").install()')
  && has(f.bootstrap, "Object.freeze([") && has(f.guard394, 'helpers: read("battle-common-helpers.js")'));
check("C3 公告 / 三处记忆 / catalog / 475 计数 / 版本戳同步本轮",
  (has(f.recent, "【644 盖伊二次复查】") || has(f.recent, "【645 盖伊英雄级复查】")) && has(f.agents, "644 盖伊二次复查")
  && has(f.diary, "## §644") && has(f.english, "644 guy recheck")
  && has(f.catalog, '"check-644-guy-recheck.js"')
  && has(f.audit475, "C.tests.length === 955")
  && buildVersionMatches(f));

console.log(`\n644 盖伊二次复查护栏  ${pass} / ${pass + red.length}` + (red.length ? `  RED=[${red.join(", ")}]` : ""));
if (REVERT) {
  const want = INJECTS.expected[REVERT];
  const ok = red.length === want.length && want.every(x => red.includes(x));
  console.log(ok ? "PRECISE_OK" : `PRECISE_FAIL want=[${want}] got=[${red}]`);
  if (!ok) process.exitCode = 1;
} else if (red.length) process.exitCode = 1;
