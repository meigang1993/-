// 706 护栏：命运邪眼敌方牌改判 / 触手陷阱敌方牌代价 / 神影手流程的归属与挂点。
// 支持 REVERT 注入精准打红，按 681/682/695/697/704/705 矩阵同口径。
const fs = require("fs"), path = require("path");
const ROOT = path.resolve(__dirname, "..");
const R = process.env.REVERT;
const F = {};
const read = p => fs.readFileSync(path.join(ROOT, p), "utf8");
Object.entries({
  eye: "src/original/emil-fate-eye.js",
  intercept: "src/original/emil-fate-eye-intercept.js",
  trap: "src/original/emil-tentacle-trap.js",
  ownership: "src/original/card-ownership.js",
  cardUtils: "src/original/card-utils.js",
  cards: "src/original/battle-cards-system.js",
  handlers: "src/original/battle-effect-handlers.js",
  handlersJudgement: "src/original/battle-effect-handlers-judgement.js",
  chelsea: "src/original/chelsea-draw-phase.js",
  finish: "src/original/chelsea-draw-phase.js",
  scene: "src/original/ui-battle-scene.js",
  bindings: "src/original/battle-action-677.js",
  compact: "src/original/store-compact.js",
  catalog: "tools/qa-test-catalog.js",
  diary: "docs/开发日记.md",
  html: "publish/index.html",
  pkg: "electron-entry/package.json",
}).forEach(([k, v]) => F[k] = read(v));
const INJECTS = {
  noEyePut: f => { f.eye = f.eye.replace("window.BattleCards?.put?.(b, emil, chosen, \"discard\", { skipAnim: true });", "emil.discard.push(chosen);"); },
  noSettlePut: f => { f.intercept = f.intercept.replace("window.BattleCards?.put?.(b, emil, chosen, \"discard\", { skipAnim: true });", "emil.discard.push(chosen);"); },
  noOrigPutStatus: f => { f.eye = f.eye.replace(/window\.BattleCards\?\.put\?\.\(b, unit, original,\s*"discard", \{ skipAnim: true, skipAfterHandLost: true \}\);/, "unit.discard.push(original);"); },
  noOrigPutChain: f => { f.intercept = f.intercept.replace(/window\.BattleCards\?\.put\?\.\(b, unit, original,\s*"discard", \{ skipAnim: true, skipAfterHandLost: true \}\);/, "unit.discard?.push?.(original);"); },
  noReplacementList: f => { f.intercept = f.intercept.replace("(b._fateEyeReplacementUids ||= []).push(chosen.uid);", "void chosen.uid;"); },
  noDiscardGuard: f => { f.handlersJudgement = f.handlersJudgement.replace("&& !window.EmilFateEyeIntercept?.isReplacement?.(state, evt.card)) evt.discardTo.push(evt.card);", ") evt.discardTo.push(evt.card);"); },
  noTrapCostPut: f => { f.trap = f.trap.replace("window.BattleCards?.put?.(b, actor, cost, \"discard\", { showDiscard: true });", "actor.discard.push(cost);"); },
  noTrapProductPut: f => { f.trap = f.trap.replace("window.BattleCards?.put?.(b, actor, trap, \"discard\", { skipAnim: true });", "actor.discard.push(trap);"); },
  noConvertInherit: f => { f.cardUtils = f.cardUtils.replace("window.CardOwnership?.inheritOwnership?.(costCard)", "void costCard"); },
  noOwnershipFix: f => { f.cards = f.cards.replace("window.CardOwnership?.fix?.(b, landed);", "void landed;"); },
  noCompactFix: f => { f.compact = f.compact.replace("fixBattleOwnership(data);", "void data;"); },
  noFinishPrepare: f => { f.finish = f.finish.split("finishPrepare").join("prepDoneX"); },
  noUiPointer: f => { f.scene = f.scene.split("handSharing").join("pointerSharingX"); },
  noRender677: f => { f.bindings = f.bindings.replace("render()", "void 0"); },
  noCatalog: f => { f.catalog = f.catalog.replace('"test-706-emil-enemy-card-ownership-phantom-live.js",', '"test-706-x-live.js",'); },
  noCheckCatalog: f => { f.catalog = f.catalog.replace('"check-706-emil-enemy-card-ownership.js",', '"check-706-x.js",'); },
  noDiary: f => { f.diary = f.diary.replace("## §706 埃米尔敌方牌归属", "## §705 补记"); },
};
const EXPECTED = {
  noEyePut: ["A1"], noSettlePut: ["A1"],
  noOrigPutStatus: ["A2"], noOrigPutChain: ["A2"],
  noReplacementList: ["A1"], noDiscardGuard: ["A1"], noOwnershipFix: ["A1"],
  noCompactFix: ["A1"],
  noTrapCostPut: ["A3"], noTrapProductPut: ["A3"], noConvertInherit: ["A3"],
  noFinishPrepare: ["A4"], noUiPointer: ["A4"], noRender677: ["A4"],
  noCatalog: ["A5"], noCheckCatalog: ["A5"], noDiary: ["A5"],
};
if (R) { if (!INJECTS[R]) throw new Error("未知 REVERT=" + R); INJECTS[R](F); }
const has = (s, x) => s.includes(x);
let pass = 0; const red = [];
const check = (name, ok) => { if (ok) pass += 1; else red.push(name.slice(0, name.indexOf(" "))); };
check("A1 命运邪眼改判牌：status/chain 两分支都走 BattleCards.put 归属守卫，压缩前固化、动画 commit 不重复入堆",
  has(F.eye, 'window.BattleCards?.put?.(b, emil, chosen, "discard", { skipAnim: true });')
  && has(F.intercept, 'window.BattleCards?.put?.(b, emil, chosen, "discard", { skipAnim: true });')
  && has(F.intercept, "(b._fateEyeReplacementUids ||= []).push(chosen.uid);")
  && has(F.intercept, "delete e.discardTo;")
  && has(F.handlersJudgement, "!window.EmilFateEyeIntercept?.isReplacement?.(state, evt.card)) evt.discardTo.push(evt.card);")
  && has(F.cards, "window.CardOwnership?.fix?.(b, landed);")
  && has(F.compact, "fixBattleOwnership(data);")
  && has(F.ownership, "function inheritOwnership(costCard)"));
check("A2 706 修复：原判定牌归堆也走归属守卫（status 的 pick 与 chain 的 guardDraw 同源），我方来源牌不串敌方",
  (F.eye.match(/skipAfterHandLost: true/g) || []).length === 1
  && (F.intercept.match(/skipAfterHandLost: true/g) || []).length === 1
  && has(F.eye, 'const original = unit.deck.pop() || { suit: "♠", name: "判定" };')
  && has(F.intercept, "const original = unit.deck?.pop();")
  && !has(F.eye, "unit.discard.push(original)")
  && !has(F.intercept, "unit.discard?.push?.(original)"));
check("A3 触手陷阱：敌方来源代价牌与 convertAs 产物都按归属落堆，产物继承阵营归属",
  has(F.trap, 'window.BattleCards?.put?.(b, actor, cost, "discard", { showDiscard: true });')
  && has(F.trap, "window.CardUtils?.convertAs?.(d.COST_CARD, cost,")
  && has(F.trap, 'window.BattleCards?.put?.(b, actor, trap, "discard", { skipAnim: true });')
  && has(F.cardUtils, "window.CardOwnership?.inheritOwnership?.(costCard)")
  && has(F.ownership, "if (origin?.originSide) out.originSide = origin.originSide;"));
check("A4 神影手流程：摸牌阶段询问 / finishPrepare 收口 / 界面按钮可点 / 点敌人后 render / 挂起态清单登记",
  has(F.chelsea, "chelseaPhantomChoice")
  && has(F.finish, "finishPrepare")
  && has(F.scene, "handSharing")
  && has(F.bindings, "render()")
  && has(F.compact, '"chelseaPhantomHand", "chelseaPhantomChoice"'));
check("A5 706 实机与护栏登记 catalog / 开发日记 §706 / 版本戳 html 与 electron 同源",
  has(F.catalog, "test-706-emil-enemy-card-ownership-phantom-live.js")
  && has(F.catalog, "check-706-emil-enemy-card-ownership.js")
  && has(F.diary, "## §706 埃米尔敌方牌归属")
  && (() => {
    const h = (F.html.match(/20260915-(\d+)/) || [])[1] || "";
    const e = (F.pkg.match(/"version": "26\.0915\.(\d+)"/) || [])[1] || "";
    return !!h && h === e;
  })());
const want = R && EXPECTED[R];
if (R) {
  const ok = want && red.length === want.length && want.every((x, i) => red[i] === x);
  console.log(ok ? "PRECISE_OK" : `PRECISE_FAIL want=[${want}] got=[${red}]`);
  if (!ok) process.exit(1);
} else {
  console.log(`706 埃米尔敌方牌归属 / 神影手流程护栏  ${pass} / 5`);
  if (red.length) { console.log("RED=" + red.join()); process.exit(1); }
}
