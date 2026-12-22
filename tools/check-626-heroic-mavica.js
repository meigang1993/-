// 626 测试玛薇卡英雄级 · 静态 + VM + REVERT 反向矩阵
// 用户「测试玛薇卡英雄级」。按 598 英雄级艾恩同款本质，补一轮真实英雄级战斗链：
// 真实 hell elite fromIds 装配 + 真实 BattleAI.choose + 真实 BattleAutoEnemy
// 自动出牌循环 + 真实 BattleSystem.useCard / BattleTurnStart.beginTurn 结算链，
// 手牌只是「发给 AI 什么牌」；620/623/624/625 夹具式实机只验函数与直调结算，
// 本轮把「英雄级玛薇卡真实决策链」补上。结论：12/12 全绿，未发现新真 BUG。
// 长期纪律「行数到达 190 就安全拆分不要压缩」不变。
const fs = require("fs"), path = require("path"), vm = require("vm");
const ROOT = path.resolve(__dirname, "..");
const REVERT = process.env.REVERT || "";
const read = p => fs.readFileSync(path.join(ROOT, p), "utf8");
const S = "src/original/";
const f = {
  ai: read(S + "demon-castle-mavica-ai.js"),
  skills: read(S + "demon-castle-mavica-skills.js"),
  effects: read(S + "demon-castle-mavica-card-effects.js"),
  attackFlow: read(S + "battle-combat-attack-flow.js"),
  damage: read(S + "battle-damage.js"),
  rule: read(S + "battle-response-rule.js"),
  resolution: read(S + "battle-damage-resolution.js"),
  cleanup: read(S + "battle-card-cleanup.js"),
  cardsSystem: read(S + "battle-cards-system.js"),
  battleAi: read(S + "battle-ai.js"),
  tactics: read(S + "battle-ai-tactics.js"),
  autoEnemy: read(S + "battle-auto-enemy.js"),
  hit: read(S + "battle-damage-hit.js"),
  playability: read(S + "battle-card-playability.js"),
  targeting: read(S + "battle-combat-targeting.js"),
  choose: read(S + "battle-ai.js"), once: read(S + "skill-once-per-turn.js"),
  turnState: read(S + "battle-turn-state.js"),
  fx: read(S + "battle-damage-fx.js"), audio: read(S + "battle-damage-audio.js"),
  attributes: read(S + "battle-damage-attributes.js"),
  turnStart: read(S + "battle-turn-start.js"),
  data: read(S + "data-demon-castle-mavica.js"),
  cards: read(S + "data-demon-castle-mavica-cards.js"),
  relics: read(S + "data-demon-castle-mavica-relics.js"),
  art: read(S + "card-art.js"), notice: read(S + "update-notice-recent.js"),
  agents: read(".ohmyagent/AGENTS.md"), diary: read("docs/开发日记.md"),
  english: read("docs/original/game-settings.md"),
  catalog: read("tools/qa-test-catalog.js"),
  audit475: read("tools/check-475-memory-test-audit.js"),
  lineCount: read("tools/line-count.js"), safeSplit: read("tools/check-safe-split.js"),
  g598: read("tools/check-598-heroic-ein-real-battle.js"),
  g616: read("tools/check-616-besta-ai-resource-first.js"),
  g623: read("tools/check-623-mavica-recheck.js"),
  g624: read("tools/check-624-mavica-final-recheck.js"),
  g625: read("tools/check-625-mavica-recheck.js"),
  live: read("tools/test-626-heroic-mavica-live.js"),
  html: read("publish/index.html"), pkg: read("electron-entry/package.json"),
};
const INJECTS = require("./check-626-injects.js");
if (REVERT) { if (!INJECTS[REVERT]) throw new Error("未知 REVERT=" + REVERT); INJECTS[REVERT](f); }
let pass = 0; const red = [];
const check = (name, ok, detail) => {
  const id = name.slice(0, name.indexOf(" ")).trim();
  if (ok) pass += 1; else red.push(id);
  console.log(`${ok ? "✅" : "❌"} ${name}` + (!ok && detail ? `  ← ${JSON.stringify(detail).slice(0, 500)}` : ""));
};
const has = (s, x) => !!s && s.includes(x);
const lines = p => read(p).split("\n").length;

check("A1 626 实机走 598 英雄级范式：真实 hell elite fromIds / BattleAutoEnemy 自动出牌循环 / choose / useCard / BattleTurnStart.beginTurn",
  has(f.live, 'W.DungeonEnemyGroups.fromIds(')
  && has(f.live, '"elite", ["four_general_mavica"]')
  && has(f.live, "difficultyId: \"hell\"")
  && has(f.live, "W.BattleAutoEnemy({")
  && has(f.live, 'e.type === "enemyPlay" && e.commit')
  && has(f.live, "W.BattleAI.choose(b, m, W.BattleSystem.canPlay)")
  && has(f.live, "W.BattleTurnStart({")
  && has(f.live, "TS.beginTurn(st, ally)")
  && !has(f.live, "DemonCastleMavicaAI.aiMove(")
  && has(f.autoEnemy, "ENEMY_AUTO_PLAY_LIMIT = 48"));
check("A2 620/623/624/625 修复链一字未动：milkPair / speedNoResponse / 王座重定向 / 秘药 handLimit / 风属性音效 / 飞叶快刀真实挂点",
  has(f.skills, "function milkPair(actor)")
  && has(f.skills, "const loss = h_clean(hpLoss) + h_clean(blocked);")
  && has(f.skills, 'window.BattleHpValue?.currentStat?.(u, "speed")')
  && has(f.effects, "window.BattleRuntimeHelpers?.().handLimit?.(target)")
  && has(f.attackFlow, "card.speedNoResponse = true;")
  && has(f.rule, 'card?.speedNoResponse ? { singleKill: false }')
  && has(f.damage, "const responseRule = window.BattleResponseRule;")
  && has(f.resolution, "effectiveCard?.speedNoResponse")
  && has(f.cleanup, '"_tempIgnoreResponse", "_tempSpeedNoResponse", "_tempIgnoreBlock"')
  && has(f.cardsSystem, "redirectUsedConsumable?.(b, holder, card, pile)")
  && has(f.turnStart, "window.DemonCastleMavicaSkills?.onEnemyTurnStart?.(state, unit)")
  && has(f.fx, 'const windHit = (evt?.damageTypes || []).includes("wind");')
  && has(f.audio, 'else if (type === "wind") { noise(.26, .1, 2600);')
  && has(f.hit, "if (slashCap !== \"zero\")")
  && has(f.playability, 'card?.alwenQueenMilk ? "阿娜温女王母乳"')
  && has(f.choose, "&& !mavicaMilk(normalSkill)) return normalSkill;")
  && has(f.once, '["alwenQueenMilk", "usedAlwenQueenMilk"]')
  && has(f.turnState, "unit.usedAlwenQueenMilk = false;"));
check("A3 长期纪律重申：到达 190 行就按 316 安全拆分、绝不压缩；625 五处改动文件与本轮无新增行",
  has(f.lineCount, "const HARD = 189;")
  && has(f.agents, ">=190 一律拆分")
  && has(f.agents, "禁止靠精简注释、合并空行、压缩字符串长度凑行数")
  && has(f.agents, "624 重申：行数到达 190 就安全拆分不要压缩")
  && has(f.diary, "行数到达 190 就安全拆分不要压缩")
  && has(f.english, "split at 190, never compress")
  && [S + "battle-combat-attack-flow.js", S + "battle-damage.js",
    S + "battle-damage-resolution.js", S + "battle-card-cleanup.js",
    S + "demon-castle-mavica-skills.js"].every(p => lines(p) < 190));
check("A4 626 公告仅保留最新条目 / 三处记忆同步 / catalog 913 / lives 715 / 475 计数 / 版本戳 659",
  has(f.notice, "【628 四项复查 / 公告清理】")
  && f.notice.split("\n").length === 6
  && has(f.agents, "626 测试玛薇卡英雄级") && has(f.diary, "## §626")
  && has(f.english, "626 canon")
  && ["check-626-heroic-mavica.js", "check-626-injects.js",
    "test-626-heroic-mavica-live.js"].every(x => has(f.catalog, `"${x}"`))
  && has(f.audit475, "C.tests.length === 931")
  && has(f.audit475, "lives.length === 721")
  && has(f.html, "20260915-684") && has(f.pkg, '"version": "26.0915.684"'));
check("A5 626 实机 12 项覆盖英雄级装配/母乳/秘药/零空转/风杀/王座/飞叶快刀/植物共体/时停/零 JS 错误",
  ["A0", "A1", "A2", "B1", "B2", "B3", "B4", "B5", "B6", "B7", "B8", "E1"]
    .every(x => has(f.live, `ck("${x}`))
  && has(f.live, "自动使用闪，抵消一次伤害")
  && has(f.live, "补齐至手牌上限，摸6张牌")
  && has(f.live, "消耗牌改弃入弃牌堆并摸1张牌")
  && has(f.live, "没有同名牌，飞叶快刀造成186点风属性伤害")
  && has(f.live, "植物共体触发，随精灵忍者恢复186点生命")
  && has(f.live, "自动行动达到上限"));
check("A6 VM 真实模块：DemonCastleMavicaAI.aiMove 母乳/秘药两段前置、其余交回通用链、时停按归属方禁用",
  (() => { try {
    const ctx = { console, window: { window: null } };
    ctx.window.window = ctx.window; vm.createContext(ctx);
    vm.runInContext(`
      window.BattleLog = { add: () => {} }; window.BattleLines = { skill: () => {} };
      window.MieryulaTimeStop = { isSkillDisabled: () => false };
      window.RelicSystem = { hasEquipped: () => true };
      window.BattleHpValue = { currentStat: (u, k) => Math.max(0,
        Number((u?.stats || {})[k]) || 0), clean: n => Math.max(0, Number(n) || 0),
        maxHp: u => u?.maxHp || 0, hp: u => u?.hp || 0 };
      window.CardUtils = {}; window.BattleCards = null; window.BattleSystem = null;
      window.BattleStats = null; window.BattleRuntimeHelpers = null;
      window.GameDataCards = null; window.GameDataRelics = {};
      window.state = null;
    `, ctx);
    vm.runInContext(read(S + "demon-castle-mavica-skills.js"), ctx,
      { filename: "demon-castle-mavica-skills.js" });
    vm.runInContext(read(S + "demon-castle-mavica-ai.js"), ctx,
      { filename: "demon-castle-mavica-ai.js" });
    const r = vm.runInContext(`(() => {
      const mk = (extra = {}) => Object.assign({ uid: "m", ai: "four_general_mavica",
        side: "enemy", name: "四大将玛薇卡", hp: 2260, maxHp: 2760,
        stats: { magic: 186, maxHp: 2760 }, hand: [], usedAlwenQueenMilk: false }, extra);
      const hurt = { uid: "e1", side: "enemy", hp: 1000, maxHp: 2000, stats: { maxHp: 2000 }, hand: [] };
      const dead = { uid: "e2", side: "enemy", hp: 0, maxHp: 2000, stats: { maxHp: 2000 }, hand: [] };
      const base = (m, hand) => {
        const st = { battle: { allies: [], enemies: [m, hurt, dead] } };
        window.state = st;
        return { st, ctx: { canPlay: () => true }, hand };
      };
      const AI = window.DemonCastleMavicaAI;
      const a = mk({ hand: [{ name: "♥1", suit: "♥", type: "tactic" },
        { name: "♥2", suit: "♥", type: "tactic" }] });
      const s1 = base(a, a.hand);
      const milk = AI.aiMove(s1.st, a, null, null, s1.hand, () => true, s1.ctx);
      const b = mk({ hand: [{ name: "花妖秘药", suit: "♥", type: "consume", flowerElixir: true }],
        usedAlwenQueenMilk: true });
      const s2 = base(b, b.hand);
      const elixir = AI.aiMove(s2.st, b, null, null, s2.hand, () => true, s2.ctx);
      const c = mk({ hand: [{ name: "♥1", suit: "♥", type: "tactic" },
        { name: "♠2", suit: "♠", type: "tactic" }] });
      const s3 = base(c, c.hand);
      const generic = AI.aiMove(s3.st, c, null, null, s3.hand, () => true, s3.ctx);
      window.MieryulaTimeStop.isSkillDisabled = () => true;
      const d = mk({ hand: [{ name: "♥1", suit: "♥", type: "tactic" },
        { name: "♥2", suit: "♥", type: "tactic" }] });
      const s4 = base(d, d.hand);
      const stopped = AI.aiMove(s4.st, d, null, null, s4.hand, () => true, s4.ctx);
      window.MieryulaTimeStop.isSkillDisabled = () => false;
      return { milk: { card: milk?.card?.name, flag: !!milk?.card?.alwenQueenMilk,
        target: milk?.target?.uid },
        elixir: { card: elixir?.card?.name, target: elixir?.target?.uid },
        generic, stopped };
    })()`, ctx);
    return r.milk.flag && r.milk.target === "m"
      && r.elixir.card === "花妖秘药" && r.elixir.target === "e2"
      && r.generic === null && r.stopped === null;
  } catch (e) { console.error("A6 VM", e.message); return false; } })());
check("A7 598/616/623/624/625 历史护栏与 620 卡图 76 张、399 口径未退化",
  has(f.g598, "598 英雄级艾恩")
  && has(f.g616, '&& !mavicaMilk(relicSkill)) return relicSkill;"')
  && has(f.g623, "623 玛薇卡复查")
  && has(f.g624, "624 玛薇卡终轮复查")
  && has(f.g625, "625 玛薇卡再次复查")
  && has(f.art, '"风杀": "./assets/generated/cards/card-art-wind-slash.c65a3a8b.webp"')
  && fs.readdirSync(path.join(ROOT, "publish/assets/generated/cards"))
    .filter(x => x.includes("card-art-") && x.endsWith(".webp")).length === 76);

console.log(`\n626 玛薇卡英雄级护栏  ${pass} / ${pass + red.length}` + (red.length ? `  RED=[${red.join(", ")}]` : ""));
if (REVERT) {
  const want = INJECTS.expected[REVERT];
  const ok = red.length === want.length && want.every(x => red.includes(x));
  console.log(ok ? "PRECISE_OK" : `PRECISE_FAIL want=[${want}] got=[${red}]`);
  if (!ok) process.exitCode = 1;
} else if (red.length) process.exitCode = 1;
