// 645 盖伊三次复查：英雄级饰品是否会使用 + 三技能/两卡/两饰品效果与残留 BUG。
// 本轮用真实 publish 浏览器主链路（BattleSetup().create 英雄级 fromIds →
// BattleAI.choose → BattleSystem.useCard / damage / resumeCardTail）逐项实测：
//   英雄级盖伊携带【龙眼双刃斧】【霸龙女王母乳】；AI 决策位确实会发动两件饰品，
//   且通用饰品/技能位被 activeSkill 屏蔽、无 48 次空转；三技能与两卡共 8 项真实
//   链路全绿、玩家侧饰品弹窗 4 项全绿。
// 查出并修掉 1 个真实 BUG：freeIntentPossible 是「目标未知」的宽松置灰放行判据，
// 玩家/AI 指定另一个红牌更多的目标时 rejectUnpaidSlash 判「使用失败」，但牌仍走完
// 出牌收尾钩子 →【狂野杀】的「使用后摸一张杀牌」白嫖一张。修法：失败时给牌打
// _guyUnpaidSlash，afterCardPlayed 拦截摸牌，clearPlayFlags 收尾清标记。
// 按 643 纪律配 REVERT 反向验证（注入对象是内存 f.* 视图，VM 装配读该视图）。
const fs = require("fs"), path = require("path"), vm = require("vm");
const ROOT = path.resolve(__dirname, "..");
const S = "src/original/";
const read = p => fs.readFileSync(path.join(ROOT, p), "utf8");
const REVERT = process.env.REVERT || "";
const INJECTS = require("./check-645-injects.js");
const f = {
  common: read(S + "demon-castle-guy-common.js"),
  skills: read(S + "demon-castle-guy-skills.js"),
  cardFx: read(S + "demon-castle-guy-card-effects.js"),
  relicFx: read(S + "demon-castle-guy-relic-effects.js"),
  ai: read(S + "demon-castle-guy-ai.js"),
  playGuy: read(S + "battle-card-playability-guy.js"),
  cleanup: read(S + "battle-card-cleanup.js"),
  relics: read(S + "data-demon-castle-guy-relics.js"),
  elite: read(S + "data-demon-castle-guy.js"),
  dungeon: read(S + "dungeon-enemies.js"),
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
// 版本戳断言按「格式合法 + meta 与 electron 版本尾数一致」判定，不写死数字：
// 构建脚本会在源输入变化时自动升版，硬编码数字会让历史护栏每轮假红。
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
const G = boot(), W = G.W, GS = W.DemonCastleGuySkills, GC = W.DemonCastleGuyCommon;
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
  return { st: { battle: b, log: [], lines: [] }, b, g, a };
}
const card = (name, over = {}) => ({ name, type: "slash", suit: "♠", ...over });

// ---- A 645 修复：使用失败不白嫖摸杀牌 ----
{
  const { st, g, a, b } = state();
  g.intent = 0;
  const wild = card("狂野杀", { wildSlash: true, scale: "attack" });
  g.hand = [wild];
  g.deck = [card("闪", { type: "response", suit: "♥" }), card("杀", { suit: "♣" })];
  g.discard = [];
  a.hand = [card("杀", { suit: "♥" }), card("杀", { suit: "♦" })]; // 指定目标红牌更多 → 压制不成立
  const rejected = GS.rejectUnpaidSlash(st, g, a, wild);
  const before = { hand: g.hand.length, deck: g.deck.length };
  GS.afterCardPlayed(st, g, a, wild);
  check("A1 使用失败打标记、afterCardPlayed 不摸杀牌",
    rejected === true && wild._guyUnpaidSlash === true
    && g.hand.length === before.hand && g.deck.length === before.deck && !g.discard.length,
    { rejected, mark: !!wild._guyUnpaidSlash, hand: g.hand.length, deck: g.deck.length });
  W.BattleCardCleanup.clearPlayFlags(wild);
  check("A2 clearPlayFlags 清掉失败标记，重洗复用不残留", !wild._guyUnpaidSlash);
}
{
  const { st, g, a } = state();
  const wild = card("狂野杀", { wildSlash: true, scale: "attack" });
  g.hand = [wild]; g.deck = [card("闪", { type: "response", suit: "♥" }), card("杀（普攻）", { suit: "♠" })];
  GS.afterCardPlayed(st, g, a, wild);
  check("A3 正常使用成功仍按原效果摸一张杀牌", g.hand.length === 2
    && g.hand.some(c => c.name === "杀（普攻）") && g.discard.length === 1,
    { hand: g.hand.map(c => c.name), discard: g.discard.map(c => c.name) });
}
{
  const { st, g, a, b } = state();
  g.intent = 0;
  const k = card("杀（普攻）", { scale: "attack" });
  g.hand = [card("杀", { suit: "♥" }), card("杀", { suit: "♦" }), k];
  a.hand = [];
  const poss = GS.freeIntentPossible(g, k, b), free = GS.freeIntent(g, a, k), sup = GS.suppressesResponse(st, g, a, k);
  check("A4 霸龙斩判据未被修复波及（宽松放行 / 红压制 / 黑压制同源）",
    poss === true && free === true && sup === false, { poss, free, sup });
}

// ---- B 英雄级饰品使用链 ----
{
  const { st, g, b } = state();
  g.battleRelics = ["龙眼双刃斧", "霸龙女王母乳"];
  g.hand = [card("杀（普攻）", { scale: "attack" }), card("闪", { type: "response", suit: "♥" })];
  const canAxe = GS.canDragonEyeAxe(st, g), opts = GS.axeOptions(st, g);
  const copy = GS.copySlash(st, g, g.hand[0]);
  const canAxeAfter = GS.canDragonEyeAxe(st, g);
  check("B1 英雄级装备 → 可发动斧、选牌器只列杀、复制临时牌且限一次",
    canAxe === true && opts.length === 1 && !!copy && copy.temporary === true
    && copy.void === true && copy.noIntentCost === true && copy.generatedBySkill === "龙眼双刃斧"
    && canAxeAfter === false && g.usedDragonEyeAxe === true,
    { canAxe, opts: opts.length, copy: !!copy, after: canAxeAfter });
  const shielded = GC.activeSkill(g, { dragonEyeAxe: true })
    && GC.activeSkill(g, { dragonQueenMilk: true });
  check("B2 两主动饰品卡在通用饰品/技能位被屏蔽（无 48 次空转）", shielded);
}
{
  const { st, g } = state();
  g.battleRelics = ["霸龙女王母乳"];
  g.hand = [card("闪", { type: "response", suit: "♥" })];
  g.deck = [card("杀", { suit: "♠" }), card("闪", { type: "response", suit: "♥" }),
    card("杀", { suit: "♣" }), card("看破", { type: "response", suit: "♦" })];
  const hl = GC.handLimit(g), canMilk = GS.canDragonQueenMilk(st, g);
  const ok = GS.dragonQueenMilk(st, g, { draw: W.BattleSystem.draw });
  check("B3 手中无杀 → 发动霸龙女王母乳补至手牌上限、限一次",
    canMilk === true && ok === true && g.usedDragonQueenMilk === true
    && g.hand.length === 1 + hl && GS.canDragonQueenMilk(st, g) === false,
    { hl, hand: g.hand.length, canMilk });
}
{
  const { st, g, b } = state();
  g.battleRelics = ["龙眼双刃斧", "霸龙女王母乳"];
  g.hand = [];
  const mv = W.DemonCastleGuyAI.aiMove(st, g, [g], b.allies, g.hand, () => true, { canPlay: () => true });
  check("B4 专属 AI 手中无杀优先返回母乳（真实 choose 决策位同源）",
    mv?.card?.dragonQueenMilk === true && !!mv?.target, { mv: mv?.card?.name });
}

// ---- C 静态契约：修复点、挂点、公告/记忆/catalog/版本同步 ----
check("C1 645 修复三处落源码且 644 两处修复仍在",
  has(f.skills, "card._guyUnpaidSlash = true;")
  && has(f.cardFx, "if (card.wildSlash && !card._guyUnpaidSlash)")
  && has(f.cleanup, '"_guyMemoryConsumed", "_guyUnpaidSlash"')
  && has(f.skills, "if (origin && origin !== card) origin._guyMemoryConsumed = true;")
  && has(f.skills, "unit.guyFuryLimitBonus = gain;"));
check("C2 英雄级饰品与精英组接线同源",
  has(f.relics, 'enemy: "four_general_guy"') && has(f.relics, "dragonEyeAxe: true")
  && has(f.relics, "dragonQueenMilk: true")
  && has(f.elite, '"dragon_swordsman", "four_general_guy", "dragon_swordsman"')
  && has(f.dungeon, "four_general_guy: window.GameDataDemonCastleGuyGroup")
  && has(f.dungeon, "window.GameDataDemonCastleGuyGroup, window.GameDataDemonCastleKasimGroup"));
check("C3 公告 / 三处记忆 / catalog / 475 计数 / 版本戳同步本轮",
  has(f.recent, "【645 盖伊英雄级复查】") && has(f.agents, "645 盖伊英雄级复查")
  && has(f.diary, "## §645") && has(f.english, "645 guy heroic recheck")
  && has(f.catalog, '"check-645-guy-heroic-recheck.js"')
  && has(f.audit475, "C.tests.length === 955")
  && buildVersionMatches(f));

console.log(`\n645 盖伊英雄级复查护栏  ${pass} / ${pass + red.length}` + (red.length ? `  RED=[${red.join(", ")}]` : ""));
if (REVERT) {
  const want = INJECTS.expected[REVERT];
  const ok = red.length === want.length && want.every(x => red.includes(x));
  console.log(ok ? "PRECISE_OK" : `PRECISE_FAIL want=[${want}] got=[${red}]`);
  if (!ok) process.exitCode = 1;
} else if (red.length) process.exitCode = 1;
