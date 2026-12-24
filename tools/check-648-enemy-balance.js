// 648 副本推荐等级 + 怪物属性重平衡 + 远古记忆后续出牌，静态护栏（REVERT 精准打红）。
const fs = require("fs"), path = require("path");
const ROOT = path.resolve(__dirname, "..");
const S = "src/original/";
const REVERT = process.env.REVERT || "";
const read = p => fs.readFileSync(path.join(ROOT, p), "utf8");
const f = {
  world: read(S + "data-world.js"), data: read(S + "data.js"),
  team: read(S + "villa-team.js"), dungeon: read(S + "dungeon-render.js"),
  tactics: read(S + "battle-ai-tactics.js"), guyCommon: read(S + "demon-castle-guy-common.js"),
  hallCss: read("publish/villa-hall.css"), codexCss: read("publish/villa-codex.css"),
};
const INJECTS = {
  noRecommendedLevels: x => { x.world = x.world.replace('machine_factory: [1, 5], underwater_train: [6, 10], orc_dungeon: [11, 15],\n    ruins_sand_city: [16, 20], tenri_institute: [21, 25], demon_castle: [26, 30],',
    'machine_factory: [1, 5], underwater_train: [6, 10], orc_dungeon: [11, 15],\n    ruins_sand_city: [16, 20], tenri_institute: [21, 25],'); },
  noMissionAssignment: x => { x.world = x.world.replace('  mission.recommendedLevel = window.GameDataWorld.recommendedLevels[mission.id] || null;\n', ''); },
  noBalanceAssembly: x => { x.data = x.data.replace('  enemies: window.GameDataWorld.balanceEnemyStats(window.GameDataWorld.enemies),\n', ''); },
  noTeamText: x => { x.team = x.team.replace('GameData.recommendedLevelText?.(mission) || "推荐等级 —"', '"推荐等级 —"'); },
  noDungeonText: x => { x.dungeon = x.dungeon.replace('GameData.recommendedLevelText?.(mission) || "推荐等级 —"', '"推荐等级 —"'); },
  noBalanceProfile: x => { x.world = x.world.replace('normal: { hp: 0.7, attack: 0.9, magic: 0.9, speed: 0.95 },', 'normal: { hp: 0.1, attack: 0.1, magic: 0.1, speed: 0.1 },'); },
  noAncientMemoryScore: x => { x.tactics = x.tactics.replace('return Math.max(100, best + 1);', 'return 100;'); },
};
if (REVERT) { if (!INJECTS[REVERT]) throw new Error("未知 REVERT=" + REVERT); INJECTS[REVERT](f); }
let pass = 0; const red = [];
const ck = (n, ok, d) => { if (ok) pass += 1; else red.push(String(n)[0]); console.log(`${ok ? "✅" : "❌"} ${n}` + (!ok && d ? ` ← ${String(JSON.stringify(d)).slice(0, 250)}` : "")); };
const has = (s, x) => !!s && s.includes(x);

// A 推荐等级：六个副本每 5 级一档，与 30 级成长表对齐
const RANGES = ["machine_factory: [1, 5]", "underwater_train: [6, 10]", "orc_dungeon: [11, 15]",
  "ruins_sand_city: [16, 20]", "tenri_institute: [21, 25]", "demon_castle: [26, 30]"];
ck("A1 recommendedLevels 六副本区间与用户口径一致（1-5 / 6-10 / … / 26-30）",
  RANGES.every(x => has(f.world, x)) && has(f.world, "recommendedLevels: Object.freeze({"));
ck("A2 推荐等级挂到 mission 对象并有统一文案 helper",
  has(f.world, "mission.recommendedLevel = window.GameDataWorld.recommendedLevels[mission.id] || null;")
  && has(f.world, "recommendedLevelText(mission)")
  && has(f.world, "`推荐等级 ${range[0]}-${range[1]}级`"));
ck("A3 出征列表：副本区块与 5 张难度卡都显示推荐等级",
  (f.team.match(/recommendedLevelText/g) || []).length === 2
  && (f.team.match(/recommend-level/g) || []).length === 2
  && (f.team.match(/推荐等级/g) || []).length >= 3);
ck("A4 副本内页头部显示推荐等级，且 CSS 有 recommend-level 样式",
  has(f.dungeon, "recommend-level") && has(f.dungeon, "GameData.recommendedLevelText?.(mission)")
  && has(f.hallCss, ".difficulty-card .recommend-level")
  && has(f.codexCss, ".team-dungeon h3 .recommend-level"));

// B 重平衡：锚点 = 推荐上限处全角色平均属性，三档压力系数，特色权重 clamp
ck("B1 enemyBalance 三档压力系数（659 普通怪撤销 +50% 回 0.7、649 精英 3.2 / 领主 4.8 保留；输出/速度不变）",
  has(f.world, "normal: { hp: 0.7, attack: 0.9, magic: 0.9, speed: 0.95 }")
  && has(f.world, "elite: { hp: 3.2, attack: 1.0, magic: 1.0, speed: 1.0 }")
  && has(f.world, "boss: { hp: 4.8, attack: 1.1, magic: 1.1, speed: 1.05 }"));
ck("B2 balanceEnemyStats 用 CharacterProgression.statsAt 与全角色模板取锚，缺模块时原样返回",
  has(f.world, "const P = window.CharacterProgression, chars = window.GameDataCharacters")
  && has(f.world, "if (!P?.statsAt || !Array.isArray(chars) || !chars.length) return groups;")
  && has(f.world, "P.statsAt(template, level)[charKey[k]]")
  && has(f.world, "const ref = reference(range[1]);"));
ck("B3 特色权重按同副本同档均值归一并 clamp 0.8~1.25，输出整数不臆造下限",
  has(f.world, "const means = {};") && has(f.world, "Math.min(1.25, Math.max(0.8")
  && has(f.world, "Math.max(k === \"hp\" ? 10 : 1, Math.round(ref[k] * tier[k] * weight))"));
ck("B4 data.js 单一装配点应用重平衡并同步测试战斗选怪",
  has(f.data, "enemies: window.GameDataWorld.balanceEnemyStats(window.GameDataWorld.enemies)")
  && has(f.data, "window.GameData.testEnemies = Object.values(window.GameData.enemies)"));

// C 远古记忆：蓄力后必须接伤害战术牌
ck("C1 远古记忆评分动态压过手里可翻倍的最高分伤害战术牌",
  has(f.tactics, "if (card.ancientMemory) {")
  && has(f.tactics, "window.DemonCastleGuyCommon?.damageTactic?.(c)")
  && has(f.tactics, "tacticScore(ctx, actor, c, team, foes, aliveFoes, ensureSlash)")
  && has(f.tactics, "return Math.max(100, best + 1);"));
ck("C2 无可翻倍战术牌时 0 分，damageTactic 仍为 guy-common 同源判据",
  has(f.tactics, "if (!candidates.length) return 0;")
  && has(f.guyCommon, "const damageTactic = c => !!c && c.type === \"tactic\" && !c.ancientMemory")
  && has(f.guyCommon, "handLimit, activeSkill, damageTactic"));

const EXPECT = {
  noRecommendedLevels: ["A"], noMissionAssignment: ["A"], noBalanceAssembly: ["B"],
  noTeamText: ["A"], noDungeonText: ["A"], noBalanceProfile: ["B"], noAncientMemoryScore: ["C"],
};
console.log(`648 副本平衡与推荐等级护栏  ${pass} / ${pass + red.length}`);
if (REVERT) {
  const hit = red.some(r => EXPECT[REVERT]?.includes(r));
  console.log(hit ? `REVERT=${REVERT} PRECISE_OK` : `REVERT=${REVERT} PRECISE_FAIL`);
  process.exit(hit ? 0 : 1);
}
process.exit(red.length ? 1 : 0);
