// 635 convertAs 转换产物归属继承 · 静态护栏 + REVERT 反向矩阵
// 用户「convertAs 新建产物类补上，可能偷到的不是自己队伍的卡牌被转换，
// 牌库可能永久失去或增加」。结论：634 只修了就地改写类，convertAs 新建产物
// 仍不继承代价牌归属，偷来的敌方牌被转换后产物按使用者阵营入我方堆，
// 我方凭空多一张可洗回重抽的实体牌（无脑冲撞等真正入堆的路径尤甚）。
// 现 CardOwnership.inheritOwnership 单一真相源 + convertAs 挂点统一补齐，
// 代价原牌与产物同归敌方共享堆；我方原生牌无归属 → 行为不变。实机 14/14 全绿。
const fs = require("fs"), path = require("path");
const ROOT = path.resolve(__dirname, "..");
const REVERT = process.env.REVERT || "";
const read = p => fs.readFileSync(path.isAbsolute(p) ? p : path.join(ROOT, p), "utf8");
const S = "src/original/";
const f = {
  ownership: read(S + "card-ownership.js"),
  cardUtils: read(S + "card-utils.js"),
  cards: read(S + "battle-cards-system.js"),
  trail: read(S + "battle-combat-trail.js"),
  pakiki: read(S + "tenri-pakiki-cards.js"),
  carlos: read(S + "carlos-skills.js"),
  demon: read(S + "battle-card-active-relics-demon.js"),
  assassin: read(S + "battle-card-active-relics-assassin.js"),
  ram: read(S + "ruins-carrier-ram.js"),
  guest: read(S + "guest-characters-skills.js"),
  ice: read(S + "ruins-relic-ice-dagger.js"),
  bundles: read("tools/publish-bundles.json"),
  recent: read(S + "update-notice-recent.js"),
  agents: read(".ohmyagent/AGENTS.md"), diary: read("docs/开发日记.md"),
  english: read("docs/original/game-settings.md"),
  catalog: read("tools/qa-test-catalog.js"),
  audit475: read("tools/check-475-memory-test-audit.js"),
  codeload: read("/data/workspace/ops/push/verify_codeload.py"),
  live: read("tools/test-635-convert-ownership-live.js"),
  live634: read("tools/test-634-card-ownership-convert-live.js"),
  guard634: read("tools/check-634-card-ownership.js"),
  html: read("publish/index.html"), pkg: read("electron-entry/package.json"),
  lineCount: read("tools/line-count.js"),
};
const INJECTS = require("./check-635-injects.js");
if (REVERT) { if (!INJECTS[REVERT]) throw new Error("未知 REVERT=" + REVERT); INJECTS[REVERT](f); }
let pass = 0; const red = [];
const check = (name, ok, detail) => {
  const id = name.slice(0, name.indexOf(" ")).trim();
  if (ok) pass += 1; else red.push(id);
  console.log(`${ok ? "✅" : "❌"} ${name}` + (!ok && detail ? `  ← ${JSON.stringify(detail).slice(0, 400)}` : ""));
};
const has = (s, x) => !!s && s.includes(x);
// 651：时点快照改动态一致性口径（与 631 A7/A8 同源），注入仍作用于 f.*。
const snap = require("./notice-snapshot.js")(f);

check("A1 635 真 BUG 修复：CardOwnership.inheritOwnership 单一真相源与导出",
  has(f.ownership, "function inheritOwnership(costCard) {")
  && has(f.ownership, "const origin = landed(costCard);")
  && has(f.ownership, "if (origin?.stolenFromUid) out.stolenFromUid = origin.stolenFromUid;")
  && has(f.ownership, "if (origin?.originSide) out.originSide = origin.originSide;")
  && has(f.ownership, "634 续轮：convertAs 产物必须继承代价牌的阵营归属")
  && has(f.ownership, "只继承已有字段")
  && has(f.ownership, "return { sideOf, fix, destination, trailSide, landed, inheritOwnership };"));

check("A2 convertAs 挂点：继承在 extra 之前、extra 可覆盖；card-utils 守 189 行硬约束",
  has(f.cardUtils, "window.CardOwnership?.inheritOwnership?.(costCard)")
  && has(f.cardUtils, "...extra }); }")
  && has(f.cardUtils, "634 续轮：产物归属继承由 CardOwnership.inheritOwnership 单一真相源提供。")
  && f.cardUtils.trimEnd().split("\n").length <= 189
  && has(f.lineCount, "const HARD = 189;"));

check("A3 七类 convertAs 技能调用点全覆盖，产物均由同一挂点继承",
  ["pakiki", "carlos", "demon", "assassin", "ram", "guest", "ice"]
    .every(k => has(f[k], "convertAs"))
  && has(f.pakiki, "convertAs(\"淫杀\", cost,")
  && has(f.carlos, "convertAs(\n      \"机枪扫杀\", cost,")
  && has(f.demon, "convertAs(template.name, selected,")
  && (f.assassin.match(/convertAs\("魅杀"/g) || []).length === 2
  && has(f.assassin, "convertAs(\"刺杀\", source,")
  && has(f.ram, "convertAs?.(\"撞杀\", card,")
  && has(f.guest, "convertAs(\"魔杀\", card,")
  && has(f.bundles, '"card-utils.js"'));

check("A4 634 口径无回归：landed / put 同源 / 战报同源 / 634 实机 A8 已同步到继承口径",
  has(f.ownership, "const landed = card => window.CardUtils?.revertConvertedCopy?.(card) || card;")
  && has(f.cards, "const landed = window.CardOwnership?.landed?.(card) ?? card;")
  && has(f.cards, "(zone[pile] ||= []).push(landed);")
  && has(f.trail, "const landed = window.CardOwnership?.landed?.(card) ?? card;")
  && has(f.live634, "ck(\"A8 convertAs 新建产物 635 起继承归属")
  && has(f.guard634, "window.CardOwnership?.inheritOwnership?.(costCard)"));

check("A5 635 公告结构 / 三处记忆 / catalog 登记 / 475 计数动态同步 / 版本戳互校 / 实机清单",
  snap.noticeShapeOK && snap.noticeCleanOK
  && ["check-635-convert-ownership.js", "check-635-injects.js",
    "test-635-convert-ownership-live.js"].every(x => has(f.catalog, `"${x}"`))
  && has(f.audit475, snap.auditTests) && has(f.audit475, snap.auditLives)
  && has(f.audit475, "635 卡牌归属续查：登记 3 项")
  && snap.verOK
  && has(f.codeload, "公告 1 期 1 条最新内容（hall bundle）")
  && has(f.agents, "635 卡牌归属续查") && has(f.diary, "## §635")
  && has(f.english, "635 canon")
  && ["A1", "A2", "A3", "B6 无脑冲撞产物真正入堆",
    "B7 终焉鬼影斩产物继承", "C 牌库守恒总账", "D 我方原生牌", "E1"]
    .every(x => has(f.live, `ck("${x}`))
  && has(f.live, "const skills = [")
  && ["淫技技师手套", "疯狂射击", "鬼王扑克", "魅魔钢叉", "刺客胶衣", "无脑冲撞"]
    .every(x => has(f.live, x))
  && has(f.live, "635 convertAs 产物归属继承真实浏览器实机")
  && (() => { const h = (f.html.match(/20260915-(\d+)/) || [])[1] || ""; const p = (f.pkg.match(/"version": "26\.0915\.(\d+)"/) || [])[1] || ""; return !!h && h === p; })() && (() => { const h = (f.html.match(/20260915-(\d+)/) || [])[1] || ""; const p = (f.pkg.match(/"version": "26\.0915\.(\d+)"/) || [])[1] || ""; return !!h && h === p; })());

check("A6 既有纪律无回归：189 行安全拆分 / 628 公告清理 / 633 与 634 护栏在位",
  has(f.lineCount, "const HARD = 189;")
  && has(f.recent, "window.UpdateNoticeRecent = [{")
  && fs.existsSync(path.join(ROOT, "tools/check-633-kasim.js"))
  && fs.existsSync(path.join(ROOT, "tools/check-634-card-ownership.js")));

console.log(`\n635 convertAs 产物归属继承复查护栏  ${pass} / ${pass + red.length}`
  + (red.length ? `  RED=[${red.join(",")}]` : ""));
if (REVERT) {
  const want = INJECTS.expected[REVERT] || [];
  const got = red.slice().sort();
  const ok = JSON.stringify(got) === JSON.stringify(want.slice().sort());
  console.log(ok ? `PRECISE_OK ${REVERT} got=[${got.join(",")}]`
    : `PRECISE_FAIL ${REVERT} want=[${want.join(",")}] got=[${got.join(",")}]`);
  process.exitCode = ok ? 0 : 1;
} else if (red.length) process.exitCode = 1;
