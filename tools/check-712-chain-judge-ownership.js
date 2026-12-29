// 712 护栏：连续判定（影舞步 / 红缨连鬼斩）× 命运邪眼改判的卡牌归属口径，
// 以及「带归属的判定牌」正常揭牌 / 暂存档按归属归堆、动画 commit 不一牌两堆。
// 支持 REVERT 注入精准打红，按 101+48 矩阵同口径。
const fs = require("fs"), path = require("path");
const ROOT = path.resolve(__dirname, "..");
const R = process.env.REVERT;
const F = {};
Object.entries({
  shadow: "src/original/ruins-elite-prepare-skills.js",
  triggers: "src/original/battle-status-card-triggers.js",
  eye: "src/original/emil-fate-eye.js",
  intercept: "src/original/emil-fate-eye-intercept.js",
  handlers: "src/original/battle-effect-handlers-judgement.js",
  ownership: "src/original/card-ownership.js",
  cards: "src/original/battle-cards-system.js",
  bundles: "tools/publish-bundles.json",
  catalog: "tools/qa-test-catalog.js",
  diary: "docs/开发日记.md",
}).forEach(([k, v]) => F[k] = fs.readFileSync(path.join(ROOT, v), "utf8"));
const INJECTS = {
  noShadowOwned: f => { f.shadow = f.shadow.replace("if (!card.originSide && !card.stolenFromUid)", "if (true)"); },
  noShadowPut: f => { f.shadow = f.shadow.replace(/window\.BattleCards\?\.put\?\.\(b, unit, card, "discard",\s*\{ skipAnim: true, skipAfterHandLost: true \}\);/, "unit.discard.push(card);"); },
  noShadowDiscardTo: f => { f.shadow = f.shadow.replace("            delete e.discardTo;", "            void e.card;"); },
  noTriggerOwned: f => { f.triggers = f.triggers.replace("const owned = !!(card.originSide || card.stolenFromUid);", "const owned = false;"); },
  noTriggerPut: f => { f.triggers = f.triggers.replace(/if \(owned\) window\.BattleCards\?\.put\?\.\(b, unit, card, "discard",\s*\{ skipAnim: true, skipAfterHandLost: true \}\);/, "if (owned) unit.discard.push(card);"); },
  noTriggerDiscardTo: f => { f.triggers = f.triggers.replace("if (owned) delete event.discardTo;", "void owned;"); },
  noEyePut: f => { f.eye = f.eye.replace('window.BattleCards?.put?.(b, emil, chosen, "discard", { skipAnim: true });', "emil.discard.push(chosen);"); },
  noOrigPut: f => { f.intercept = f.intercept.replace(/window\.BattleCards\?\.put\?\.\(b, unit, original,\s*"discard", \{ skipAnim: true, skipAfterHandLost: true \}\);/, "unit.discard?.push?.(original);"); },
  noCommitGuard: f => { f.handlers = f.handlers.replace("&& !window.EmilFateEyeIntercept?.isReplacement?.(state, evt.card)) evt.discardTo.push(evt.card);", ") evt.discardTo.push(evt.card);"); },
  noOwnershipFix: f => { f.cards = f.cards.replace("window.CardOwnership?.fix?.(b, landed);", "void landed;"); },
  noAssembly: f => { f.bundles = f.bundles.replace('    "ruins-elite-prepare-skills.js",\n', ""); },
  noCatalog: f => { f.catalog = f.catalog.replace('"test-712-chain-judge-ownership-live.js",', '"test-712-x-live.js",'); },
  noCheckCatalog: f => { f.catalog = f.catalog.replace('"check-712-chain-judge-ownership.js",', '"check-712-x.js",'); },
  noDiary: f => { f.diary = f.diary.replace("## §712 鬼斩/影舞步连续判定改判归属复查", "## §711 补记"); },
};
const EXPECTED = {
  noShadowOwned: ["A1"], noShadowPut: ["A1"], noShadowDiscardTo: ["A1"],
  noTriggerOwned: ["A2"], noTriggerPut: ["A2"], noTriggerDiscardTo: ["A2"],
  noEyePut: ["A3"], noOrigPut: ["A3"], noCommitGuard: ["A3"], noOwnershipFix: ["A3"],
  noAssembly: ["A4"],
  noCatalog: ["A5"], noCheckCatalog: ["A5"], noDiary: ["A5"],
};
if (R) { if (!INJECTS[R]) throw new Error("未知 REVERT=" + R); INJECTS[R](F); }
const has = (s, x) => s.includes(x);
let pass = 0; const red = [];
const check = (name, ok) => { if (ok) pass += 1; else red.push(name.slice(0, name.indexOf(" "))); };
check("A1 影舞步暂存判定牌按归属归堆：带归属走 BattleCards.put 并摘掉对应判定事件 discardTo，无归属维持原口径",
  has(F.shadow, "if (!card.originSide && !card.stolenFromUid) { unit.discard.push(card); return; }")
  && has(F.shadow, 'window.BattleCards?.put?.(b, unit, card, "discard",')
  && has(F.shadow, "skipAfterHandLost: true });")
  && has(F.shadow, 'e?.type === "judgement" && e.skill === "影舞步" && e.card === card')
  && has(F.shadow, "            delete e.discardTo;")
  && has(F.shadow, "const gain = window.CardUtils?.copyPlayable?.(card,"));
check("A2 统一判定源正常揭牌按归属归堆：owned 判据 + put + 摘 discardTo，无归属维持 unit.discard.push",
  has(F.triggers, "const owned = !!(card.originSide || card.stolenFromUid);")
  && has(F.triggers, 'if (owned) window.BattleCards?.put?.(b, unit, card, "discard",')
  && has(F.triggers, "else unit.discard.push(card);")
  && has(F.triggers, "if (owned) delete event.discardTo;")
  && has(F.triggers, "return I?.guardDraw ? I.guardDraw(state, unit, skill, resume, run) : run(null);"));
check("A3 706/697 既有归属纪律未回归：改判牌 / 被替换原判定牌都走归属守卫，动画 commit 跳过已归堆牌",
  has(F.eye, 'window.BattleCards?.put?.(b, emil, chosen, "discard", { skipAnim: true });')
  && has(F.eye, 'window.BattleCards?.put?.(b, unit, original,')
  && has(F.intercept, 'window.BattleCards?.put?.(b, emil, chosen, "discard", { skipAnim: true });')
  && has(F.intercept, 'window.BattleCards?.put?.(b, unit, original,')
  && has(F.intercept, "delete e.discardTo;")
  && has(F.handlers, "&& !window.EmilFateEyeIntercept?.isReplacement?.(state, evt.card)) evt.discardTo.push(evt.card);")
  && has(F.cards, "window.CardOwnership?.fix?.(b, landed);")
  && has(F.ownership, "function destination(battle, holder, card)"));
const order = JSON.parse(F.bundles)["battle-skills"].indexOf("ruins-elite-prepare-skills.js");
const trg = JSON.parse(F.bundles)["battle-rules"].indexOf("battle-status-card-triggers.js");
const intr = JSON.parse(F.bundles)["battle-rules"].indexOf("emil-fate-eye-intercept.js");
check("A4 装配顺序与 189 行硬约束：影舞步模块在 battle-skills、拦截层先于统一判定源，源码行数合规",
  order >= 0 && intr >= 0 && intr < trg
  && F.shadow.split("\n").length <= 189 && F.triggers.split("\n").length <= 189);
check("A5 712 实机 / 护栏登记 catalog 与开发日记 §712",
  has(F.catalog, '"test-712-chain-judge-ownership-live.js",')
  && has(F.catalog, '"check-712-chain-judge-ownership.js",')
  && has(F.diary, "## §712 鬼斩/影舞步连续判定改判归属复查"));
console.log(`712 连续判定改判归属 / 判定牌归属护栏  ${pass} / 5`);
if (R) {
  const own = red.filter(x => (EXPECTED[R] || []).includes(x)).length;
  const other = red.filter(x => !(EXPECTED[R] || []).includes(x));
  console.log(`REVERT=${R} ${own >= 1 && !other.length ? "PRECISE_OK" : "IMPRECISE"} own=${own} other=${other.join(",")}`);
} else console.log(`RED=${JSON.stringify(red)}`);
