// 729 护栏：敌我互相消耗 / 交牌后再消耗或转换 归属复查的静态清点 + 单点守卫 +
// REVERT 精准打红。与 723/724/725 同口径：BattleCards.put → CardOwnership
// landed/fix/destination 按阵营共享堆归堆；交牌链只补归属、不覆盖已有归属。
const fs = require("fs"), path = require("path");
const ROOT = path.resolve(__dirname, "..");
const R = process.env.REVERT;
const F = {};
const SRC = path.join(ROOT, "src", "original");
const files = fs.readdirSync(SRC).filter(x => x.endsWith(".js"));
for (const fn of files) F[fn] = fs.readFileSync(path.join(SRC, fn), "utf8");
for (const fn of ["test-729-cross-consume-transfer-ownership-live.js", "qa-test-catalog.js"])
  F[fn] = fs.readFileSync(path.join(ROOT, "tools", fn), "utf8");
F["diary"] = fs.readFileSync(path.join(ROOT, "docs", "开发日记.md"), "utf8");
F["diagList"] = fs.readdirSync(path.join(ROOT, "tools"))
  .filter(x => /^_diag_729|^diag-729/.test(x)).join(",");
const INJECTS = {
  noDestination: f => { f["battle-cards-system.js"] = f["battle-cards-system.js"].replace(
    "const owner = landed?.stolenFromUid && b?.allies.concat(b.enemies).find(u => u.uid === landed.stolenFromUid), dest = window.CardOwnership?.destination?.(b, holder, landed) || owner || holder, zone = dest?.pileStats || dest;",
    "const dest = holder, zone = dest?.pileStats || dest;"); },
  noFix: f => { f["battle-cards-system.js"] = f["battle-cards-system.js"].replace(
    "window.CardOwnership?.fix?.(b, landed);", "void 0;"); },
  noInherit: f => { f["card-utils.js"] = f["card-utils.js"].replace(
    "...(window.CardOwnership?.inheritOwnership?.(costCard) || {}),", "...{},"); },
  noKeepOwnership: f => {
    // 交牌链「只在无归属时补 stolenFromUid」的保护：删掉条件即覆盖已有归属
    f["miller-skills.js"] = f["miller-skills.js"].replace(
      "if (!c.stolenFromUid && !c.originSide) c.stolenFromUid = unit.uid;",
      "c.stolenFromUid = unit.uid;");
    f["catherine-skills.js"] = f["catherine-skills.js"].replace(
      "if (!card.stolenFromUid && !card.originSide) card.stolenFromUid = victim.uid;",
      "card.stolenFromUid = victim.uid;");
  },
  noS2: f => { f["test-729-cross-consume-transfer-ownership-live.js"] =
    f["test-729-cross-consume-transfer-ownership-live.js"].replace('ck("S2 敌我互相消耗', 'void 0; ck("X2 移除'); },
  noS7: f => { f["test-729-cross-consume-transfer-ownership-live.js"] =
    f["test-729-cross-consume-transfer-ownership-live.js"].replace('ck("S7 交到友方', 'void 0; ck("X7 移除'); },
  noS8: f => { f["test-729-cross-consume-transfer-ownership-live.js"] =
    f["test-729-cross-consume-transfer-ownership-live.js"].replace('ck("S8 32 例', 'void 0; ck("X8 移除'); },
  noS9: f => { f["test-729-cross-consume-transfer-ownership-live.js"] =
    f["test-729-cross-consume-transfer-ownership-live.js"].replace('ck("S9 convertAs', 'void 0; ck("X9 移除'); },
  noCatalog: f => { f["qa-test-catalog.js"] = f["qa-test-catalog.js"].replace(
    '"test-729-cross-consume-transfer-ownership-live.js",', '"test-729-x-live.js",'); },
  noCheckCatalog: f => { f["qa-test-catalog.js"] = f["qa-test-catalog.js"].replace(
    '"check-729-cross-consume-transfer-ownership.js",', '"check-729-x.js",'); },
  noDiary: f => { f["diary"] = f["diary"].replace(
    "## §729 敌我互相消耗 / 交牌后消耗转换归属复查", "## §728 补记"); },
  diagLeft: f => { f["diagList"] = "diag-729-probe.js"; },
};
const EXPECTED = {
  noDestination: ["A2"], noFix: ["A2"], noInherit: ["A2"], noKeepOwnership: ["A3"],
  noS2: ["A4"], noS7: ["A4"], noS8: ["A4"], noS9: ["A4"],
  noCatalog: ["A5"], noCheckCatalog: ["A5"], noDiary: ["A5"], diagLeft: ["A5"],
};
if (R) { if (!INJECTS[R]) throw new Error("未知 REVERT=" + R); INJECTS[R](F); }
const has = (s, x) => s.includes(x);
let pass = 0; const red = [];
const check = (name, ok) => { if (ok) pass += 1; else red.push(name.slice(0, name.indexOf(" "))); };
const live = F["test-729-cross-consume-transfer-ownership-live.js"];
const ownership = F["card-ownership.js"], put = F["battle-cards-system.js"];
// A1 实机规模与矩阵：22 敌方侧消耗入口 / 3 牌形态 / 5 交牌链 / 4 后续 / 66+32 例。
const mirrorNames = [...live.matchAll(/"(\d\d [^"]+)": card =>/g)].map(m => m[1]);
const transferNames = [...live.matchAll(/"([^"]+)": \(card, victim, receiver/g)]
  .map(m => m[1]);
const afterNames = [...live.matchAll(/"(put消耗|虚无重定向|convertAs后消耗|就地改写后消耗)":/g)]
  .map(m => m[1]);
check("A1 实机矩阵齐备：22 敌方侧消耗入口 × 3 牌形态 = 66 例 + 5 交牌链 / 4 后续 = 32 例",
  mirrorNames.length === 22 && transferNames.length === 5 && new Set(afterNames).size === 4
  && has(live, 'consume.length === 66') && has(live, 'transfer.length === 32')
  && has(live, '["我方归属", "我方归属离场", "敌方原生"]')
  && has(live, '["敌方牌→我方友方", "我方牌→敌方友方"]'));
// A2 单点守卫：put 归一化 landed → fix → destination；convertAs 继承归属。
check("A2 单点守卫在位：put 走 landed/fix/destination，convertAs 继承归属，交牌链无直接写堆",
  has(put, "const landed = window.CardOwnership?.landed?.(card) ?? card;")
  && has(put, "window.CardOwnership?.fix?.(b, landed);")
  && has(put, "window.CardOwnership?.destination?.(b, holder, landed)")
  && has(F["card-utils.js"], "...(window.CardOwnership?.inheritOwnership?.(costCard) || {}),")
  && has(ownership, "function destination(battle, holder, card)")
  && has(ownership, "const fixed = valid(target?.originSide);")
  && !/consumed\.push\(/.test(put));
// A3 交牌链保留已有归属（只在无归属时补），敌方侧消耗入口全走 put 守卫。
check("A3 交牌链不覆盖归属：米勒 / 凯瑟琳 / 神影手 / 米勒分享均为「无归属才补」口径",
  has(F["miller-skills.js"], "if (!c.stolenFromUid && !c.originSide) c.stolenFromUid = unit.uid;")
  && has(F["catherine-skills.js"], "if (!card.stolenFromUid && !card.originSide) card.stolenFromUid = victim.uid;")
  && mirrorNames.length === 22);
// A4 实机判据齐备：S1~S11 与落堆/dest/交牌后/convertAs/守卫同源断言。
check("A4 实机 11 条判据齐备且含 66/32 例严格落堆与守卫同源断言",
  ["S1", "S2", "S3", "S4", "S5", "S6", "S7", "S8", "S9", "S10", "S11"]
    .every(s => has(live, `ck("${s} `))
  && has(live, "consume.every(aJudge)") && has(live, "consume.every(aDest)")
  && has(live, "transfer.every(bJudge)") && has(live, "transfer.every(c => c.finalOwn && c.landedOwn"));
// A5 登记与开发日记：catalog 双登记 + 护栏登记 + 日记 §729 + 无临时诊断残留。
check("A5 catalog / 护栏 / 开发日记同步登记，无 729 临时诊断残留",
  has(F["qa-test-catalog.js"], '"test-729-cross-consume-transfer-ownership-live.js",')
  && has(F["qa-test-catalog.js"], '"check-729-cross-consume-transfer-ownership.js",')
  && has(F["qa-test-catalog.js"], '"test-729-cross-consume-transfer-ownership-live.js": 300,')
  && has(F["diary"], "## §729 敌我互相消耗 / 交牌后消耗转换归属复查")
  && F["diagList"] === "");
if (R) {
  const exp = EXPECTED[R], ok = exp.length && exp.every(x => red.includes(x))
    && red.length === exp.length;
  console.log(`${ok ? "PRECISE_OK" : "IMPRECISE"} REVERT=${R} RED=[${red}] EXPECT=[${exp}]`);
  process.exit(ok ? 0 : 1);
}
console.log(`729 敌我互相消耗 / 交牌后消耗转换归属护栏  ${pass} 通过 / ${red.length} 红项`
  + (red.length ? ` RED=[${red}]` : ""));
process.exit(red.length ? 1 : 0);
