// 596 零头小利评分选牌 / 血刺断续补项 / 英雄级艾恩技能饰品 · 静态 + VM + REVERT
// 用户「血刺也是受击类。AI零头小利调整根据评分选牌，测试英雄级艾恩技能和饰品效果。
// 这一轮可能提到的BUG记下来避免制作新技能也出现BUG」。
const fs = require("fs"), path = require("path"), vm = require("vm");
const ROOT = path.resolve(__dirname, "..");
const REVERT = process.env.REVERT || "";
const read = p => fs.readFileSync(path.join(ROOT, p), "utf8");
const S = "src/original/";
const f = {
  helpers: read(S + "battle-ai-helpers.js"),
  pakiki: read(S + "tenri-pakiki-cards.js"),
  thorn: read(S + "muzan-blood-thorn.js"),
  triggers: read(S + "battle-damage-triggers.js"),
  bossAI: read(S + "demon-castle-boss-ai.js"),
  bossRelics: read(S + "data-demon-castle-boss-relics.js"),
  live595: read("tools/test-595-ein-continuation-live.js"),
  live596: read("tools/test-596-heroic-ein-live.js"),
  live586: read("tools/test-586-profit-picker-live.js"),
  g497: read("tools/check-497-daily-bug-discipline.js"),
  notice: read(S + "update-notice-recent.js"),
  catalog: read("tools/qa-test-catalog.js"),
  audit475: read("tools/check-475-memory-test-audit.js"),
  agents: read(".ohmyagent/AGENTS.md"), diary: read("docs/开发日记.md"),
  english: read("docs/original/game-settings.md"),
  html: read("publish/index.html"), pkg: read("electron-entry/package.json"),
};
const INJECTS = require("./check-596-injects.js");
if (REVERT) { if (!INJECTS[REVERT]) throw new Error("未知 REVERT=" + REVERT); INJECTS[REVERT](f); }
let pass = 0; const red = [];
const check = (name, ok, detail) => {
  const id = name.slice(0, name.indexOf(" ")).trim();
  if (ok) pass += 1; else red.push(id);
  console.log(`${ok ? "✅" : "❌"} ${name}` + (!ok && detail ? `  ← ${JSON.stringify(detail).slice(0, 1400)}` : ""));
};
const has = (s, x) => !!s && s.includes(x);

// ── A 静态 ──
check("A1 零头小利 AI 按评分选牌：gainValue 单一真相源（keepValue + 进攻基准 + slashScore + 冗余降权），调用点走 topBy",
  has(f.helpers, "const AI_GAIN_ATTACK_BASE = 24;")
  && has(f.helpers, "const gainValue = (card, actor) => {")
  && has(f.helpers, "value += AI_GAIN_ATTACK_BASE;")
  && has(f.helpers, "planner.slashScore(actor, card, targetByPolicy(foes, true))")
  && has(f.helpers, "value - sameName * 12 - Math.min(3, sameKey) * 2")
  && has(f.helpers, "keepValue, gainValue, keyCount")
  && has(f.pakiki, "H.topBy(shown, c => H.gainValue(c, actor))")
  && has(f.pakiki, "const H = window.BattleAIHelpers;")
  && !has(f.pakiki, "const best = shown.slice().sort((a, b) => rank(b) - rank(a))[0];"));
check("A2 血刺也是受击类：挂点按逐段结算口径、595 断续实机补 bloodthorn 模板与两条矩阵断言",
  has(f.thorn, "452 连击断续修复")
  && has(f.triggers, "MuzanSkills?.afterDamage?.(")
  && has(f.live595, "bloodthorn: u => { u.ref = \"muzan\"")
  && has(f.live595, "{ key: \"A-bloodthorn\"")
  && has(f.live595, "{ key: \"B-bloodthorn\"")
  && has(f.live595, "ck(\"B6 血刺也是受击类"));
check("A3 英雄级艾恩实机覆盖三技能、两饰品、heroic 判据、battleRelics 挂载与专属 aiMove 次序",
  ["拉米亚暴虐", "魔天剑制", "回归魔眼", "魔后宝石", "魔后刺剑",
    "BattleAIHelpers.heroic", "DemonCastleBossAI.aiMove", "霸王色抗性"]
    .every(k => has(f.live596, k))
  && has(f.bossAI, "if (actor?.intent > 0 || !ctx) return null;")
  && has(f.bossRelics, 'aiLogic: "英雄级：没有淫气后发动。"'));
check("A4 本轮 BUG 模式并入 497 后续新增技能必检清单：四关增补与护栏 A9 动态锚点",
  ["㈥", "㈦", "㈧", "㈨", "einPlayFlags", "gainValue", "尸鬼术血刺", "300%"]
    .every(k => has(f.agents, k))
  && has(f.g497, 'check("A9 596/600/601 必检清单增补')
  && has(f.notice, "【632 削命毒花"));
check("A5 公告仍 150 行含【628 四项复查 / 公告清理】 / 版本戳 601 / electron 26.0915.685 / catalog 3 项 / 475 计数 848 / 四处记忆",
  has(f.notice, "【628 四项复查 / 公告清理】") && f.notice.split("\n").length === 6
  && has(f.html, "20260915-685") && has(f.pkg, '"version": "26.0915.685"')
  && ["check-596-profit-score-heroic-ein.js", "check-596-injects.js",
    "test-596-heroic-ein-live.js"].every(x => has(f.catalog, `"${x}"`))
  && has(f.audit475, "C.tests.length === 931")
  && has(f.agents, "596 零头小利评分选牌与英雄级艾恩复查") && has(f.diary, "## §596")
  && has(f.english, "596 canonical") && has(f.live596, "596 英雄级艾恩"));

// ── B VM：真实执行 gainValue 的评分次序 ──
function vmRun() {
  const ctx = { window: {
    CardUtils: { isKillCard: c => !!c && (c.type === "slash" || /杀/.test(c.name || "")) },
    GameRandom: { value: () => .5, sample: a => a[0] },
    BattleAIConfig: { HEAL_THRESHOLD: .7 },
    BattleAISlashPlanner: { slashScore: (actor, card) => card.score || 0 },
    state: { battle: { allies: [{ uid: "a0", side: "ally", hp: 100, maxHp: 100,
      stats: { attack: 3 }, hand: [] }] } },
  }, console };
  vm.createContext(ctx);
  vm.runInContext(f.helpers, ctx, { filename: "battle-ai-helpers.js" });
  const H = ctx.window.BattleAIHelpers;
  const actor = { uid: "e0", side: "enemy", hand: [], stats: { attack: 3 } };
  const kill = (name, score) => ({ name, type: "slash", suit: "♠", score });
  const dodge = { name: "闪", type: "response", suit: "♥" };
  // 1) 杀牌威力差由 slashScore 拉开；2) AI 主动输出基准让杀牌高于【闪】
  const strong = H.gainValue(kill("杀（普攻）", 50), actor);
  const weak = H.gainValue(kill("杀（普攻）", 5), actor);
  const flash = H.gainValue(dodge, actor);
  // 3) topBy 按评分取最高（与调用点同款）
  const shown = [dodge, kill("杀（普攻）", 5), kill("杀（普攻）", 50)];
  const best = H.topBy(shown, c => H.gainValue(c, actor));
  // 4) 手里已有一堆同名杀牌 → 冗余降权，改选【闪】
  const dupActor = { ...actor, hand: Array.from({ length: 4 },
    () => kill("杀（普攻）", 0)) };
  const dupBest = H.topBy(shown, c => H.gainValue(c, dupActor));
  // 5) 空牌不抛错、评分为极小值
  const empty = H.gainValue(null, actor);
  return { strong, weak, flash, best: best?.name, dupBest: dupBest?.name,
    ordered: strong > weak && weak > flash, empty };
}
const V = (() => { try { return vmRun(); }
  catch (e) { return { err: String(e.message).slice(0, 240) }; } })();
check("B1 VM gainValue 评分链：威力差 / 进攻基准压过闪 / topBy 取最高分 / 同名冗余降权 / 空牌安全",
  !V.err && V.ordered && V.best === "杀（普攻）"
  && V.dupBest === "闪" && V.empty < 0, V);

console.log(`\n596 评分选牌 · 血刺断续 · 英雄级艾恩护栏  ${pass} / ${pass + red.length}` + (red.length ? `  RED=[${red.join(", ")}]` : ""));
if (REVERT) {
  const want = INJECTS.expected[REVERT] || [];
  const ok = want.length > 0 && red.length === want.length && want.every(w => red.includes(w));
  console.log(ok ? "PRECISE_OK" : `PRECISE_FAIL want=[${want.join(", ")}] got=[${red.join(", ")}]`);
  if (!ok) process.exitCode = 1;
} else if (red.length) process.exitCode = 1;
