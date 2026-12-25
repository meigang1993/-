// 651 复查护栏：628/629/630/634/635 的 7 条时点快照红项已批量动态化；
// 研究所卡 AI 审计补齐、【媚药】评分真 BUG 修复。含 REVERT 反向矩阵。
const fs = require("fs"), path = require("path");
const ROOT = path.resolve(__dirname, "..");
const REVERT = process.env.REVERT || "";
const read = p => fs.readFileSync(path.join(ROOT, p), "utf8");
const S = "src/original/";
const GUARDS = ["check-628-four-recheck.js", "check-629-mavica-recheck.js",
  "check-630-mavica-ai-milk.js", "check-634-card-ownership.js", "check-635-convert-ownership.js"];
const f = {
  snap: read("tools/notice-snapshot.js"),
  tactics: read(S + "battle-ai-tactics.js"),
  coverage: read("tools/check-ai-card-coverage.js"),
  live: read("tools/test-651-tenri-cards-ai-and-shop-live.js"),
  html: read("publish/index.html"), pkg: read("electron-entry/package.json"),
};
GUARDS.forEach(g => { f[g] = read("tools/" + g); });
const INJECTS = {
  noSnapModule: x => { x.snap = x.snap.replace("module.exports = function noticeSnapshot(f)", "module.exports = function noticeSnapshotOff(f)"); },
  noDynamicUse: x => { x["check-628-four-recheck.js"] = x["check-628-four-recheck.js"]
    .replace('&& has(f.audit475, snap.auditTests) && has(f.audit475, snap.auditLives)', '&& has(f.audit475, "C.tests.length === " + require("./qa-test-catalog.js").tests.length)'); },
  noGhoulScore: x => { x.tactics = x.tactics.replace("    if (card.ghoulAphrodisiac) {", "    if (false) {"); },
  noGhoulTarget: x => { x.tactics = x.tactics.replace(" || card.ghoulAphrodisiac) return actor;", ") return actor;"); },
  noTenriMount: x => { x.coverage = x.coverage.replace('"data-tenri-pakiki-content.js", "data-tenri-eva-content.js", "data-tenri-ghoul-content.js",', ""); },
  noRegressionAssert: x => { x.live = x.live.replace('ck(\'09 651 真 BUG 回归点', 'ckX(\'09 651 真 BUG 回归点'); },
  noVersionSync: x => { x.html = x.html.replace(/20260915-\d+/, "20260915-1"); },
};
if (REVERT) { if (!INJECTS[REVERT]) throw new Error("未知 REVERT=" + REVERT); INJECTS[REVERT](f); }
let pass = 0; const red = [];
const ck = (n, ok, d) => { const id = n.slice(0, n.indexOf(" ")).trim(); if (ok) pass += 1; else red.push(id);
  console.log(`${ok ? "✅" : "❌"} ${n}` + (!ok && d ? `  ← ${JSON.stringify(d).slice(0, 400)}` : "")); };
const has = (s, x) => !!s && s.includes(x);

// A 动态化口径
ck("A1 五个护栏统一挂 notice-snapshot 动态快照且使用 snap.* 判据",
  GUARDS.every(g => has(f[g], 'require("./notice-snapshot.js")(f)') && /snap\.(auditTests|auditLives|verOK|noticeShapeOK)/.test(f[g])),
  GUARDS.filter(g => !has(f[g], 'require("./notice-snapshot.js")(f)')));
ck("A2 五护栏零写死时点计数 / 版本戳 / 本轮公告内嵌条目",
  GUARDS.every(g => !/C\.tests\.length === (?:931|941|955)/.test(f[g])
    && !/lives\.length === (?:721|728)/.test(f[g])
    && !/20260915-(?:691|696|719)/.test(f[g])
    && !has(f[g], '"【628 四项复查 / 公告清理】"')
    && !has(f[g], '"【631 等级上限 30 级"') && !has(f[g], '"【632 削命毒花"')),
  GUARDS.filter(g => /C\.tests\.length === (?:931|941|955)|20260915-(?:691|696|719)/.test(f[g])));
ck("A3 notice-snapshot 用 catalog 实测 / lives 实测 / 版本戳互校 / 公告结构四类动态量",
  has(f.snap, 'require("./qa-test-catalog.js").tests.length')
  && has(f.snap, 'startsWith("test-")')
  && has(f.snap, 'verOK: !!htmlVer && htmlVer === pkgVer')
  && has(f.snap, 'noticeShapeOK: titles === 1 && noticeItems === 1')
  && has(f.snap, 'noticeCleanOK')
  && has(f.snap, 'module.exports = function noticeSnapshot(f)'));
const htmlVer = (f.html.match(/20260915-(\d+)/) || [])[1] || "";
const pkgVer = (f.pkg.match(/"version": "26\.0915\.(\d+)"/) || [])[1] || "";
ck("A4 当前版本戳两处互校且不低于 651 轮基线 720",
  !!htmlVer && htmlVer === pkgVer && Number(htmlVer) >= 720, { htmlVer, pkgVer });

// B 研究所卡 AI 真 BUG 修复
ck("B1 媚药 ghoulAphrodisiac 评分分支跨过 70 门槛且淫气上限封顶守卫在位",
  has(f.tactics, "if (card.ghoulAphrodisiac) {") && has(f.tactics, "return cap < 99 ? 72 : 0;")
  && has(f.tactics, "cap = Math.min(99"));
ck("B2 媚药 tacticTarget 归自身（targetless 不退化到敌方）",
  has(f.tactics, "card.mermaidFlesh || card.ancientMemory || card.ghoulAphrodisiac) return actor;"));
ck("B3 全库 AI 覆盖护栏装配补齐研究所三组 content、场景 11 组、计数 72/37/28",
  ["data-tenri-pakiki-content.js", "data-tenri-eva-content.js", "data-tenri-ghoul-content.js"]
    .every(x => has(f.coverage, `"${x}"`))
  && has(f.coverage, "audit.sceneIds.length === 11")
  && has(f.coverage, "audit.rows.length === 72 && active.length === 37")
  && has(f.coverage, 'noGhoulAphrodisiac: ["C", "D"]'));
ck("B4 651 实机覆盖两问且媚药回归断言在位",
  has(f.live, "ck('09 651 真 BUG 回归点") && has(f.live, "【媚药】被通用 AI 选中")
  && has(f.live, "魔王城卡在 40 次真实刷新中全部出现")
  && has(f.live, "研究所 8 张牌通用 AI 不空转"));

const EXPECT = { noSnapModule: ["A3"], noDynamicUse: ["A2"], noGhoulScore: ["B1"],
  noGhoulTarget: ["B2"], noTenriMount: ["B3"], noRegressionAssert: ["B4"], noVersionSync: ["A4"] };
console.log(`651 时点快照动态化 / 研究所卡 AI 护栏  ${pass} / ${pass + red.length}`);
if (REVERT) {
  const want = EXPECT[REVERT];
  const ok = red.length === want.length && want.every(x => red.includes(x));
  console.log(ok ? `REVERT=${REVERT} PRECISE_OK` : `REVERT=${REVERT} PRECISE_FAIL want=[${want}] got=[${red}]`);
  process.exit(ok ? 0 : 1);
}
process.exit(red.length ? 1 : 0);
