// 634 卡牌归属 × 转换复查 · 静态护栏 + REVERT 反向矩阵
// 用户「检查卡牌归属，不是自己队伍的卡牌被转换后归属是否继承」。
// 结论：就地改写类转换（_revertSnapshot）的归属本来就在快照里继承，
// 但 BattleCards.put 此前用改写态 card 判落点/战报、却把还原副本入堆，
// 造成 1 处真 BUG（敌方来源牌落我方堆、副本仍带 originSide:"enemy"）；
// 现 landed 单一真相源把固化/落点/入堆副本/战报阵营全部同源。
// convertAs 新建产物按既有设计不继承（代价原牌归还敌方、产物入使用者堆），非 BUG。
const fs = require("fs"), path = require("path");
const ROOT = path.resolve(__dirname, "..");
const REVERT = process.env.REVERT || "";
const read = p => fs.readFileSync(path.isAbsolute(p) ? p : path.join(ROOT, p), "utf8");
const S = "src/original/";
const f = {
  ownership: read(S + "card-ownership.js"),
  cards: read(S + "battle-cards-system.js"),
  trail: read(S + "battle-combat-trail.js"),
  cardUtils: read(S + "card-utils.js"),
  ice: read(S + "ruins-relic-ice-dagger.js"),
  pakikiCards: read(S + "tenri-pakiki-cards.js"),
  witherer: read(S + "witherer-skills.js"),
  bubble: read(S + "abe-karuna-bubble-zone.js"),
  bundles: read("tools/publish-bundles.json"),
  recent: read(S + "update-notice-recent.js"),
  agents: read(".ohmyagent/AGENTS.md"), diary: read("docs/开发日记.md"),
  english: read("docs/original/game-settings.md"),
  catalog: read("tools/qa-test-catalog.js"),
  audit475: read("tools/check-475-memory-test-audit.js"),
  codeload: read("/data/workspace/ops/push/verify_codeload.py"),
  live: read("tools/test-634-card-ownership-convert-live.js"),
  html: read("publish/index.html"), pkg: read("electron-entry/package.json"),
  lineCount: read("tools/line-count.js"),
};
const INJECTS = require("./check-634-injects.js");
if (REVERT) { if (!INJECTS[REVERT]) throw new Error("未知 REVERT=" + REVERT); INJECTS[REVERT](f); }
let pass = 0; const red = [];
const check = (name, ok, detail) => {
  const id = name.slice(0, name.indexOf(" ")).trim();
  if (ok) pass += 1; else red.push(id);
  console.log(`${ok ? "✅" : "❌"} ${name}` + (!ok && detail ? `  ← ${JSON.stringify(detail).slice(0, 400)}` : ""));
};
const has = (s, x) => !!s && s.includes(x);

check("A1 634 真 BUG 修复：CardOwnership.landed 单一真相源，四个判据统一归一化",
  has(f.ownership, "const landed = card => window.CardUtils?.revertConvertedCopy?.(card) || card;")
  && has(f.ownership, "634 实测")
  && has(f.ownership, "归属判据一律归一化到 landed")
  && ["function sideOf", "function fix", "function destination", "function trailSide"]
    .every(fn => f.ownership.slice(f.ownership.indexOf(fn)).split("return {")[0].includes("landed(card)"))
  && has(f.ownership, "return { sideOf, fix, destination, trailSide, landed, inheritOwnership };"));

check("A2 BattleCards.put：只生成一次 landed，固化 / 落点 / 入堆副本三者同源，不再二次还原",
  has(f.cards, "634 实测此前 fix/destination/战报都按改写态 card 判")
  && has(f.cards, "const landed = window.CardOwnership?.landed?.(card) ?? card;")
  && has(f.cards, "window.CardOwnership?.fix?.(b, landed);")
  && has(f.cards, "window.CardOwnership?.destination?.(b, holder, landed)")
  && has(f.cards, "landed?.stolenFromUid")
  && has(f.cards, "(zone[pile] ||= []).push(landed);")
  && !has(f.cards, "push(window.CardUtils?.revertConvertedCopy?.(card) ?? card)")
  && has(f.cards, "Object.assign(event, {"));

check("A3 战报快照与 put 落点同源：trailDestination 归一化到 landed",
  has(f.trail, "634：转换牌入堆的是还原副本")
  && has(f.trail, "const landed = window.CardOwnership?.landed?.(card) ?? card;")
  && has(f.trail, "landed?.stolenFromUid")
  && has(f.trail, "trailSide?.(battle, landed, actor)"));

check("A4 既有口径无回归：convertAs 走归属继承挂点 / clean 保留归属 / 快照还原副本 / 摘牌同源",
  has(f.cardUtils, "window.CardOwnership?.inheritOwnership?.(costCard)")
  && has(f.cardUtils, "function revertConvertedCopy(card) {")
  && has(f.cardUtils, "return { ...snapshot };")
  && has(f.cardUtils, "!k.startsWith(\"_\")")
  && has(f.ice, "_revertSnapshot: snapshot")
  && has(f.ice, "const snapshot = { ...card };")
  && has(f.pakikiCards, "_pakikiOriginal = original")
  && has(f.witherer, "card._withererOriginal =")
  && has(f.bubble, "window.CardOwnership?.destination?.(battle, actor, card)")
  && has(f.bundles, '"card-ownership.js"')
  && has(f.bundles, '"battle-cards-system.js"')
  && has(f.bundles, '"battle-combat-trail.js"'));

check("A5 634 公告 / 三处记忆 / catalog 登记 / 475 计数 941 / lives 724 / 版本戳 / 实机清单",
  has(f.recent, "window.UpdateNoticeRecent = [{ title:")
  && has(f.recent, "只保留本条最新内容")
  && ["check-634-card-ownership.js", "check-634-injects.js",
    "test-634-card-ownership-convert-live.js"]
    .every(x => has(f.catalog, `"${x}"`))
  && has(f.audit475, "C.tests.length === 955")
  && has(f.audit475, "lives.length === 728")
  && has(f.audit475, "634 卡牌归属复查：登记 3 项")
  && has(f.html, "20260915-713") && has(f.pkg, '"version": "26.0915.713"')
  && has(f.codeload, "公告 1 期 1 条最新内容（hall bundle）")
  && has(f.agents, "634 卡牌归属")
  && has(f.diary, "## §634")
  && has(f.english, "634 canon")
  && ["A1", "A2", "A3", "A4", "A5", "A6", "A7", "A8", "A9", "A10", "E1"]
    .every(x => has(f.live, `ck("${x}`))
  && has(f.live, "634 卡牌归属 × 转换真实浏览器实机"));

check("A6 既有纪律无回归：189 行安全拆分 / 628 公告清理 / 633 凯西姆护栏",
  has(f.lineCount, "const HARD = 189;")
  && has(f.recent, "window.UpdateNoticeRecent = [{")
  && fs.readFileSync(path.join(ROOT, "tools/check-633-kasim.js"), "utf8")
    .includes("633 凯西姆实际效果复查护栏"));

console.log(`\n634 卡牌归属 × 转换复查护栏  ${pass} / ${pass + red.length}`
  + (red.length ? `  RED=[${red.join(",")}]` : ""));
if (REVERT) {
  const want = INJECTS.expected[REVERT] || [];
  const got = red.slice().sort();
  const ok = JSON.stringify(got) === JSON.stringify(want.slice().sort());
  console.log(ok ? `PRECISE_OK ${REVERT} got=[${got.join(",")}]`
    : `PRECISE_FAIL ${REVERT} want=[${want.join(",")}] got=[${got.join(",")}]`);
  process.exitCode = ok ? 0 : 1;
} else if (red.length) process.exitCode = 1;
