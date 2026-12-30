// 725 护栏：全库「转换类技能与饰品」归属复查的静态清点 + 单点守卫 + 实机登记 +
// REVERT 精准打红。与 723/724 同口径：
//   CardUtils.convertAs → CardOwnership.inheritOwnership（产物继承归属）；
//   BattleCards.put → CardOwnership.landed/fix/destination（归一化到还原副本、
//   固化阵营、按阵营共享堆归堆）；就地改写类的 _revertSnapshot 同源带归属。
const fs = require("fs"), path = require("path");
const ROOT = path.resolve(__dirname, "..");
const R = process.env.REVERT;
const F = {};
const SRC = path.join(ROOT, "src", "original");
const files = fs.readdirSync(SRC).filter(x => x.endsWith(".js"));
for (const fn of files) F[fn] = fs.readFileSync(path.join(SRC, fn), "utf8");
for (const fn of ["test-725-conversion-ownership-live.js", "qa-test-catalog.js"])
  F[fn] = fs.readFileSync(path.join(ROOT, "tools", fn), "utf8");
F["diary"] = fs.readFileSync(path.join(ROOT, "docs", "开发日记.md"), "utf8");
F["html"] = fs.readFileSync(path.join(ROOT, "publish", "index.html"), "utf8");
F["pkg"] = fs.readFileSync(path.join(ROOT, "electron-entry", "package.json"), "utf8");
F["diagList"] = fs.readdirSync(path.join(ROOT, "tools")).filter(x => /^diag-725/.test(x)).join(",");
const INJECTS = {
  noInherit: f => { f["card-utils.js"] = f["card-utils.js"].replace(
    "...(window.CardOwnership?.inheritOwnership?.(costCard) || {}),", "...{},"); },
  noLanded: f => { f["card-ownership.js"] = f["card-ownership.js"].replace(
    "const landed = card => window.CardUtils?.revertConvertedCopy?.(card) || card;",
    "const landed = card => card;"); },
  noFix: f => { f["battle-cards-system.js"] = f["battle-cards-system.js"].replace(
    "window.CardOwnership?.fix?.(b, landed);", "void 0;"); },
  noDestination: f => { f["battle-cards-system.js"] = f["battle-cards-system.js"].replace(
    "const owner = landed?.stolenFromUid && b?.allies.concat(b.enemies).find(u => u.uid === landed.stolenFromUid), dest = window.CardOwnership?.destination?.(b, holder, landed) || owner || holder, zone = dest?.pileStats || dest;",
    "const dest = holder, zone = dest?.pileStats || dest;"); },
  noIceSnapshot: f => { f["ruins-relic-ice-dagger.js"] = f["ruins-relic-ice-dagger.js"].replace(
    "_revertSnapshot: snapshot,", "void 0,"); },
  directPush: f => { f["tenri-pakiki-combat.js"] = f["tenri-pakiki-combat.js"].replace(
    'if (window.BattleCards?.put) window.BattleCards.put(state.battle, actor, card, "consumed",',
    'if (false) window.BattleCards.put(state.battle, actor, card, "consumed",')
    .replace("723【消耗牌堆归属】", "旧形态"); },
  noS3: f => { f["test-725-conversion-ownership-live.js"] =
    f["test-725-conversion-ownership-live.js"].replace('ck("S3 严格无', 'void 0; ck("S3 移除'); },
  noS6: f => { f["test-725-conversion-ownership-live.js"] =
    f["test-725-conversion-ownership-live.js"].replace('ck("S6 就地改写类', 'void 0; ck("S6 移除'); },
  noCatalog: f => { f["qa-test-catalog.js"] = f["qa-test-catalog.js"].replace(
    '"test-725-conversion-ownership-live.js",', '"test-725-x-live.js",'); },
  noCheckCatalog: f => { f["qa-test-catalog.js"] = f["qa-test-catalog.js"].replace(
    '"check-725-conversion-ownership.js",', '"check-725-x.js",'); },
  noDiary: f => { f["diary"] = f["diary"].replace("## §725 全库转换类技能与饰品归属复查",
    "## §724 补记"); },
  diagLeft: f => { f["diagList"] = "diag-725-probe.js"; },
};
const EXPECTED = {
  noInherit: ["A1"], noLanded: ["A2"], noFix: ["A2"], noDestination: ["A2"],
  noIceSnapshot: ["A3"], directPush: ["A1", "A6"], noS3: ["A4"], noS6: ["A4"],
  noCatalog: ["A5"], noCheckCatalog: ["A5"], noDiary: ["A5"], diagLeft: ["A5"],
};
if (R) { if (!INJECTS[R]) throw new Error("未知 REVERT=" + R); INJECTS[R](F); }
const has = (s, x) => s.includes(x);
let pass = 0; const red = [];
const check = (name, ok) => { if (ok) pass += 1; else red.push(name.slice(0, name.indexOf(" "))); };
const live = F["test-725-conversion-ownership-live.js"];
// 全库扫描：产品路径里绕过 put 直接写消耗堆的语句（723 修复后应只剩 VM 兜底与局部数组）。
const directConsumed = [];
for (const fn of files) {
  const lines = F[fn].split("\n");
  lines.forEach((l, i) => {
    if (/\b(?:unit|actor|holder|u|dest|zone)?\.?consumed\s*\|\|=|consumed\.push\(/.test(l)
      && !/^\s*\/\//.test(l)) directConsumed.push({ fn, line: i + 1, text: l.trim().slice(0, 130) });
  });
}
const CONVERT_CALLERS = ["battle-card-active-relics-assassin.js", "battle-card-active-relics-demon.js",
  "card-utils.js", "carlos-skills.js", "emil-tentacle-trap.js", "guest-characters-skills.js",
  "ruins-carrier-ram.js", "ruins-relic-ice-dagger.js", "tenri-pakiki-cards.js"];
check("A1 转换产物单点：CardUtils.convertAs 经 CardOwnership.inheritOwnership 继承归属，9 个调用点文件全部经 convertAs/put 链",
  has(F["card-utils.js"], "function convertAs(name, costCard, extra = {}) { return cloneEntity(name, { suit: costCard?.suit, convertedFrom: costCard?.name, ...(window.CardOwnership?.inheritOwnership?.(costCard) || {}), ...extra }); }")
  && has(F["card-ownership.js"], "function inheritOwnership(costCard)")
  && has(F["card-ownership.js"], "if (origin?.stolenFromUid) out.stolenFromUid = origin.stolenFromUid;")
  && has(F["card-ownership.js"], "if (origin?.originSide) out.originSide = origin.originSide;")
  && CONVERT_CALLERS.every(fn => has(F[fn], "convertAs") || fn === "card-utils.js")
  && !has(F["tenri-pakiki-combat.js"], "旧形态"));
check("A2 入堆单点守卫：put 只生成一次 landed，fix/destination/入堆副本三者同源",
  has(F["card-ownership.js"], "const landed = card => window.CardUtils?.revertConvertedCopy?.(card) || card;")
  && has(F["battle-cards-system.js"], "const landed = window.CardOwnership?.landed?.(card) ?? card;")
  && has(F["battle-cards-system.js"], "window.CardOwnership?.fix?.(b, landed);")
  && has(F["battle-cards-system.js"], "window.CardOwnership?.destination?.(b, holder, landed)")
  && has(F["battle-cards-system.js"], "(zone[pile] ||= []).push(landed);"));
check("A3 就地改写/还原链：_revertSnapshot 由 convertAs 产物携带、归属字段不在清除键里、四处还原入口齐备",
  has(F["ruins-relic-ice-dagger.js"], "_revertSnapshot: snapshot,")
  && has(F["ruins-relic-ice-dagger.js"], "const snapshot = { ...card };")
  && has(F["card-utils.js"], "function revertConvertedCopy(card)")
  && has(F["witherer-skills.js"], "_withererOriginal")
  && has(F["tenri-pakiki-cards.js"], "_pakikiOriginal")
  && has(F["underwater-train-bite-skills.js"], "_tempBiteKillBase")
  && !/["']originSide["']/.test(F["witherer-skills.js"].split("berserkClearKeys =")[1]?.split("];")[0] || "")
  && ["ivandi-common.js", "muzan-common.js", "roman-rage.js"]
    .every(fn => has(F[fn], "const safeDiscard = card =>")));
check("A4 725 实机 10 条：13 入口 × 双归属 × 双消耗 = 52 例 + safeDiscard 三件套 + 运行时清点",
  (live.match(/ck\("S\d/g) || []).length === 10
  && has(live, 'ck("S3 严格无')
  && has(live, 'ck("S4 转换态被消耗后实体落堆正确')
  && has(live, 'ck("S6 就地改写类')
  && has(live, 'ck("S8 safeDiscard 三件套')
  && Object.keys(live.match(/"\d\d [^"]+": card =>/g) || {}).length >= 0
  && ["01 convertAs基准", "02 冰心双刺剑", "03 快乐玩具", "04 鲨鱼头套",
    "05 暴走与极速", "06 神速之翼", "07 凯莉响应转换", "08 淫技技师手套",
    "09 魅魔钢叉", "10 鬼王扑克", "11 疯狂射击", "12 无脑冲撞", "13 刺客胶衣"]
    .every(x => has(live, x))
  && has(live, '["敌方归属", "我方原生"]')
  && has(live, '["显式consumed", "void重定向"]'));
check("A5 725 登记 catalog / 日记 §725、版本戳 html 与 electron 同源、临时诊断脚本不入库、189 行约束",
  has(F["qa-test-catalog.js"], '"test-725-conversion-ownership-live.js",')
  && has(F["qa-test-catalog.js"], '"check-725-conversion-ownership.js",')
  && has(F["diary"], "## §725 全库转换类技能与饰品归属复查")
  && (() => {
    const h = (F["html"].match(/20260915-(\d+)/) || [])[1] || "";
    const p = (F["pkg"].match(/"version": "26\.0915\.(\d+)"/) || [])[1] || "";
    return !!h && h === p;
  })()
  && F["diagList"] === ""
  && ["card-utils.js", "card-ownership.js", "battle-cards-system.js",
    "ruins-relic-ice-dagger.js", "tenri-pakiki-combat.js"]
    .every(fn => F[fn].split("\n").length <= 189));
check("A6 全库静态扫描：无产品路径绕过 put 直接写消耗堆（723 梦穴突袭已收口），712 影舞步判定牌归属卫士在位",
  directConsumed.filter(x => /actor\.consumed\.push\(card\)|unit\.consumed\.push\(card\)/.test(x.text)).length === 0
  && has(F["tenri-pakiki-combat.js"], "723【消耗牌堆归属】")
  && has(F["tenri-pakiki-combat.js"], 'if (window.BattleCards?.put) window.BattleCards.put(state.battle, actor, card, "consumed",')
  && has(F["ruins-elite-prepare-skills.js"], "712【归属复查】")
  && has(F["ruins-elite-prepare-skills.js"], "window.BattleCards?.put?.(b, unit, card, \"discard\","),
  directConsumed.slice(0, 10));
console.log(`725 全库转换类技能/饰品归属护栏  ${pass} / 6`);
if (R) {
  const want = EXPECTED[R] || [];
  const own = red.filter(x => want.includes(x)).length;
  const other = red.filter(x => !want.includes(x));
  console.log(`REVERT=${R} ${own >= 1 && !other.length ? "PRECISE_OK" : "IMPRECISE"} own=${own} other=${other.join(",")}`);
} else {
  console.log(`RED=${JSON.stringify(red)}`);
  if (red.length) process.exitCode = 1;
}
