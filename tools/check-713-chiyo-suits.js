// 713 护栏：入侵者橘千樱鬼斩改判归属挂点 + 全库掉落/赏金/商店花色随机性挂点。
// 支持 REVERT 注入精准打红，按 101+48 矩阵同口径。
const fs = require("fs"), path = require("path");
const ROOT = path.resolve(__dirname, "..");
const R = process.env.REVERT;
const F = {};
Object.entries({
  chiyoData: "src/original/data-machine-factory-enemies.js",
  killHooks: "src/original/enemy-kill-hooks.js",
  triggers: "src/original/battle-status-card-triggers.js",
  intercept: "src/original/emil-fate-eye-intercept.js",
  eye: "src/original/emil-fate-eye.js",
  settlement: "src/original/local-core-dungeon-settlement.js",
  commerce: "src/original/local-core-commerce.js",
  bounty: "src/original/bounty-rewards.js",
  utils: "src/original/local-core-utils.js",
  dataCards: "src/original/data-cards.js",
  schema: "src/original/store-save-schema.js",
  catalog: "tools/qa-test-catalog.js",
  diary: "docs/开发日记.md",
}).forEach(([k, v]) => F[k] = fs.readFileSync(path.join(ROOT, v), "utf8"));
const INJECTS = {
  noChiyoData: f => { f.chiyoData = f.chiyoData.replace('"invader_chiyo"', '"invader_chiyo_x"'); },
  noChiyoLoop: f => { f.killHooks = f.killHooks.replace("function chiyoJudgeLoop(state, actor, target, card)", "function chiyoJudgeLoopRemoved(state, actor, target, card)"); },
  noTriggerOwned: f => { f.triggers = f.triggers.replace("const owned = !!(card.originSide || card.stolenFromUid);", "const owned = false;"); },
  noInterceptPut: f => { f.intercept = f.intercept.replace(/window\.BattleCards\?\.put\?\.\(b, unit, original,\s*"discard", \{ skipAnim: true, skipAfterHandLost: true \}\);/, "unit.discard?.push?.(original);"); },
  noEyePut: f => { f.eye = f.eye.replace('window.BattleCards?.put?.(b, emil, chosen, "discard", { skipAnim: true });', "emil.discard.push(chosen);"); },
  noRareSample: f => { f.settlement = f.settlement.split('const card = sample((GameData.eliteCards || []).filter(item => names.includes(item.name)), core);').join('const card = (GameData.eliteCards || []).filter(item => names.includes(item.name))[0];'); },
  noShopSuits: f => { f.commerce = f.commerce.replace('suit: sample(suits, core)', 'suit: "♠"'); },
  noShopManual: f => { f.commerce = f.commerce.replace("for (let attempt = 0; attempt < 8; attempt += 1) {", "for (let attempt = 0; attempt < 1; attempt += 1) {"); },
  noBountySample: f => { f.bounty = f.bounty.replace('const card = sample(GameData.eliteCards || [], state);', 'const card = (GameData.eliteCards || [])[0];'); },
  noSuitsDef: f => { f.utils = f.utils.replace('const suits = ["♠", "♥", "♣", "♦"];', 'const suits = ["♠"];'); },
  noSchemaSuits: f => { f.schema = f.schema.replace('const suits = new Set(["♠", "♥", "♣", "♦"]);', 'const suits = new Set(["♠"]);'); },
  noCatalog: f => { f.catalog = f.catalog.replace('"test-713-chiyo-suits-live.js",', '"test-713-x-live.js",'); },
  noCheckCatalog: f => { f.catalog = f.catalog.replace('"check-713-chiyo-suits.js",', '"check-713-x.js",'); },
  noDiary: f => { f.diary = f.diary.replace("## §713 橘千樱鬼斩改判归属 / 掉落与商店花色随机性", "## §712 补记"); },
};
const EXPECTED = {
  noChiyoData: ["A1"], noChiyoLoop: ["A1"], noTriggerOwned: ["A2"],
  noInterceptPut: ["A2"], noEyePut: ["A2"],
  noRareSample: ["A3"], noBountySample: ["A3"], noSuitsDef: ["A3"],
  noShopSuits: ["A4"], noShopManual: ["A4"],
  noSchemaSuits: ["A5"],
  noCatalog: ["A5"], noCheckCatalog: ["A5"], noDiary: ["A5"],
};
if (R) { if (!INJECTS[R]) throw new Error("未知 REVERT=" + R); INJECTS[R](F); }
const has = (s, x) => s.includes(x);
let pass = 0; const red = [];
const check = (name, ok) => { if (ok) pass += 1; else red.push(name.slice(0, name.indexOf(" "))); };
check("A1 橘千樱真实 elite 数据与鬼斩逐张判定循环齐备",
  has(F.chiyoData, 'id: "invader_chiyo"')
  && has(F.chiyoData, "红缨连鬼斩")
  && has(F.chiyoData, "心眼拔刀术")
  && has(F.killHooks, "function chiyoJudgeLoop(state, actor, target, card)")
  && has(F.killHooks, "drawJudge(state.battle, actor, \"红缨连鬼斩\", item => !black(item), step)")
  && has(F.killHooks, "step();  // 下一张判定：再次询问"));
check("A2 712 归属纪律未回归：带归属判定牌、改判牌、被替换原判定牌都走归属守卫",
  has(F.triggers, "const owned = !!(card.originSide || card.stolenFromUid);")
  && has(F.triggers, 'if (owned) window.BattleCards?.put?.(b, unit, card, "discard",')
  && has(F.triggers, "if (owned) delete event.discardTo;")
  && has(F.intercept, 'window.BattleCards?.put?.(b, emil, chosen, "discard", { skipAnim: true });')
  && has(F.intercept, 'window.BattleCards?.put?.(b, unit, original,')
  && has(F.eye, 'window.BattleCards?.put?.(b, emil, chosen, "discard", { skipAnim: true });'));
check("A3 掉落 / 赏金卡牌花色随机：都从 eliteCards 单张实例池 GameRandom.sample，花色集合 4 种",
  has(F.settlement, "const card = sample((GameData.eliteCards || []).filter(item => names.includes(item.name)), core);")
  && has(F.settlement, "if (card) result.cards.push({ ...card });")
  && has(F.bounty, "const card = sample(GameData.eliteCards || [], state);")
  && has(F.bounty, "const card = sample((GameData.eliteCards || []).filter(c => names.includes(c.name)), state);")
  && has(F.utils, 'const suits = ["♠", "♥", "♣", "♦"];')
  && has(F.dataCards, "const makeDeck = defs => defs.flatMap(d => Object.entries(d.suits)"));
check("A4 商店随机刷新：shopRefresh 每个槽随机 4 花色，手动 refreshShop 最多重摇 8 次避免同库存",
  has(F.commerce, 'core.shopCards = pool.length ? Array.from({ length: size }, () => ({ card: { ...sample(pool, core), suit: sample(suits, core) }, sold: false })) : [];')
  && has(F.commerce, "for (let attempt = 0; attempt < 8; attempt += 1) {")
  && has(F.commerce, "if (stockKey(core) !== before) { changed = true; break; }")
  && has(F.commerce, "core.lastShopRefresh = { cost, stock: (core.shopCards || []).length };"));
check("A5 存档校验仅认 4 花色合法值（不限制卡牌允许花色），713 实机/护栏/日记登记齐全",
  has(F.schema, 'const suits = new Set(["♠", "♥", "♣", "♦"]);')
  && has(F.schema, "if (!source || !suits.has(card.suit)) return null;")
  && has(F.catalog, '"test-713-chiyo-suits-live.js",')
  && has(F.catalog, '"check-713-chiyo-suits.js",')
  && has(F.diary, "## §713 橘千樱鬼斩改判归属 / 掉落与商店花色随机性"));
console.log(`713 橘千樱鬼斩改判归属 / 掉落与商店花色随机性护栏  ${pass} / 5`);
if (R) {
  const own = red.filter(x => (EXPECTED[R] || []).includes(x)).length;
  const other = red.filter(x => !(EXPECTED[R] || []).includes(x));
  console.log(`REVERT=${R} ${own >= 1 && !other.length ? "PRECISE_OK" : "IMPRECISE"} own=${own} other=${other.join(",")}`);
} else console.log(`RED=${JSON.stringify(red)}`);
