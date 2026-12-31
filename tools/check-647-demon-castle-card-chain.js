// 647 魔王城卡牌全链静态护栏：四处装配 / 商店池 / 讨伐与羁绊 / 管家手册 /
// 通用 AI 评分覆盖（含 614 同款「审计装配清单」纪律）。REVERT 精准打红。
const fs = require("fs"), path = require("path"), vm = require("vm");
const ROOT = path.resolve(__dirname, "..");
const S = "src/original/";
const REVERT = process.env.REVERT || "";
const read = p => fs.readFileSync(path.join(ROOT, p), "utf8");
const f = {
  tactics: read(S + "battle-ai-tactics.js"),
  guyCommon: read(S + "demon-castle-guy-common.js"),
  guyAI: read(S + "demon-castle-guy-ai.js"),
  kasimCards: read(S + "data-demon-castle-kasim-cards.js"),
  guyCards: read(S + "data-demon-castle-guy-cards.js"),
  coverage: read("tools/check-ai-card-coverage.js"),
  shop: read(S + "shop.js"), commerce: read(S + "local-core-commerce.js"),
  bounty: read(S + "bounty-rewards.js"), generator: read(S + "bounty-task-generator.js"),
  butler: read(S + "butler-manual-progress.js"), setup: read(S + "battle-setup.js"),
  world: read(S + "data-world.js"), events: read(S + "dungeon-events.js"),
};
const INJECTS = {
  noMermaidFlesh: x => { x.tactics = x.tactics.replace("if (card.mermaidFlesh) return hpPct(actor) < .6 ? 82 : 0;", "if (false) return hpPct(actor) < .6 ? 82 : 0;"); },
  noMermaidHolyWater: x => { x.tactics = x.tactics.replace("if (card.mermaidHolyWater) return purifyTarget(team) ? 86 : 0;", "if (false) return purifyTarget(team) ? 86 : 0;"); },
  noAncientMemory: x => { x.tactics = x.tactics.replace("if (card.ancientMemory) {\n      const candidates", "if (false) {\n      const candidates"); },
  noCoverageRegistries: x => { x.coverage = x.coverage.replace('"data-demon-castle-kasim-cards.js", "data-demon-castle-guy-cards.js",', '"" ,"" ,'); },
};
if (REVERT) { if (!INJECTS[REVERT]) throw new Error("未知 REVERT=" + REVERT); INJECTS[REVERT](f); }
let pass = 0; const red = [];
const ck = (n, ok, d) => { if (ok) pass += 1; else red.push(String(n)[0]); console.log(`${ok ? "✅" : "❌"} ${n}` + (!ok && d ? ` ← ${String(JSON.stringify(d)).slice(0, 300)}` : "")); };
const has = (s, x) => !!s && s.includes(x);

// A 四处装配（6 组数据文件 × eliteCards / marketCards / cardCodex / eliteUnlocks）
const DATA_FILES = ["data-demon-castle-cards.js", "data-demon-castle-boss-cards.js",
  "data-demon-castle-besta-cards.js", "data-demon-castle-mavica-cards.js",
  "data-demon-castle-kasim-cards.js", "data-demon-castle-guy-cards.js"];
const mounted = DATA_FILES.map(p => read(S + p));
ck("A1 6 组魔王城卡牌数据文件都按四处同源装配",
  mounted.every(s => ["C.eliteCards.push(...cards);", "C.marketCards.push(...cards);",
    "C.cardCodex.push(...codex);", "C.eliteUnlocks."].every(x => has(s, x))));
ck("A2 12 张掉落牌与 6 个精英/领主 eliteUnlocks 一一对应",
  ["淫斗", "淫肉派对", "速杀", "整理箱", "暗杀", "冰哈酒", "风杀", "花妖秘药",
    "人鱼肉", "人鱼圣水", "远古记忆", "狂野杀"].every(n => mounted.some(s => has(s, `name: "${n}"`)))
  && ["four_general_preshi", "demon_queen_ein", "breaker_besta", "four_general_mavica",
    "four_general_kasim", "four_general_guy"].every(id => mounted.some(s => has(s, `C.eliteUnlocks.${id}`))));

// B 商店 / 公共牌库 → 怪物牌库
ck("B1 商店池按 unlockedShopCards 过滤 eliteCards，购买走 deckAdditions",
  has(f.shop, "const names = new Set(state.unlockedShopCards || [])")
  && has(f.shop, "return uniqueByName((GameData.eliteCards || []).filter(c => names.has(c.name)))")
  && has(f.commerce, "core.deckAdditions = [{ ...canonical }]"));
ck("B2 战斗敌我牌堆同源：teamPile(shuffle(battleDeck), state)",
  has(f.setup, "function battleDeck(baseDeck, earned) { return [...(baseDeck || []), ...(earned || [])]; }")
  && has(f.setup, "function teamPile(deck, state) { return { deck: shuffle(deck, state)")
  && has(f.setup, "const allyPile = teamPile(sharedDeck, state), enemyPile = teamPile(sharedDeck, state);"));

// C 讨伐 / 羁绊 / 管家手册
ck("C1 讨伐池与奖励同源 eliteUnlocks / hasHuntDrop / matchesTask",
  has(f.generator, "window.BountyRewards.hasHuntDrop(enemy.id)")
  && has(f.bounty, "const names = GameData.eliteUnlocks?.[task.targetId] || []")
  && has(f.bounty, "const names = new Set(GameData.eliteUnlocks?.[targetId] || [])"));
ck("C2 讨伐目标强制入节点、羁绊按 mission + 存活角色",
  has(f.events, "function applyBountyTargets(state, run)")
  && has(f.events, "forceEliteNode(run, pool, diff, x.target, used, x.task, state)")
  && has(f.generator, "function bondTask(state, used = new Set())")
  && has(f.generator, "const missions = availableMissions(state).map(mission => mission.id)"));
ck("C3 管家手册按 GameData.missions / enemies[missionId] 自动派生魔王城",
  has(f.butler, "window.GameData?.missions || []")
  && has(f.butler, "window.GameData?.enemies?.[missionId]")
  && has(f.world, "demon_castle: window.GameDataDemonCastleEnemies"));

// D 通用 AI 评分覆盖（647 修复点）
ck("D1 三张新牌都有评分分支且无收益给 0 分",
  has(f.tactics, "if (card.mermaidHolyWater) return purifyTarget(team) ? 86 : 0;")
  && has(f.tactics, "if (card.mermaidFlesh) return hpPct(actor) < .6 ? 82 : 0;")
  && has(f.tactics, "if (card.ancientMemory) {")
  && has(f.tactics, "return Math.max(100, best + 1);"));
ck("D2 三张新牌目标层各自有合法目标，不退化到敌方",
  has(f.tactics, "if (card.mermaidHolyWater) return purifyTarget(team) || actor;")
  && has(f.tactics, "if (card.mermaidFlesh || card.ancientMemory || card.ghoulAphrodisiac) return actor;")
  && has(f.tactics, "const purifyTarget = (team)"));
ck("D3 damageTactic 收敛到 guy-common，专属 AI 与通用评分同源",
  has(f.guyCommon, "const damageTactic = c => !!c && c.type === \"tactic\" && !c.ancientMemory")
  && has(f.guyCommon, "handLimit, activeSkill, damageTactic")
  && has(f.guyAI, "hand.find(c => C().damageTactic?.(c))"));
ck("D4 覆盖审计装配清单补齐 633/642 数据源与 guy-common / registry",
  ["data-demon-castle-kasim-cards.js", "data-demon-castle-guy-cards.js",
    "demon-castle-guy-common.js", "tenri-content-registry.js"].every(x => has(f.coverage, `"${x}"`))
  && has(f.coverage, "S10") && has(f.coverage, "audit.rows.length === 72"));

// REVERT 期望：撤掉任一评分分支 / 装配清单都会打红对应组
const EXPECT = { noMermaidFlesh: ["D"], noMermaidHolyWater: ["D"], noAncientMemory: ["D"], noCoverageRegistries: ["D"] };
console.log(`647 魔王城卡牌全链护栏  ${pass} / ${pass + red.length}`);
if (REVERT) {
  const hit = red.some(r => EXPECT[REVERT]?.includes(r));
  console.log(hit ? `REVERT=${REVERT} PRECISE_OK` : `REVERT=${REVERT} PRECISE_FAIL`);
  process.exit(hit ? 0 : 1);
}
process.exit(red.length ? 1 : 0);
