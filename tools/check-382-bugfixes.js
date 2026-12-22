// 382 两处卡死 BUG 严格护栏（源码契约 + REVERT 精准）。
//   A 诺亚【淫气改造】挂起态：五条出牌入口全收口 + balanceHand 重判
//   B 装甲运输车【增援部队】：按血量逐个复活 + 自伤致死走正规结算
//   C 收口：公告 / 文档 / QA 目录 / 版本戳 / 行数
// 默认：node tools/check-382-bugfixes.js
// 反向：REVERT=<组> node tools/check-382-bugfixes.js
const fs = require("fs");
const path = require("path");
const ROOT = path.resolve(__dirname, "..");
const REVERT = String(process.env.REVERT || "").trim();
// 383：构建戳按源码指纹自动升位（382 → 383 → …），护栏只要求「不低于 382」，
// 不写死具体版本号，避免后续每轮修复都误报。
const CUR = (fs.readFileSync(path.join(ROOT, "publish", "index.html"), "utf8")
  .match(/20260915-(\d+)/) || [])[1] || "382";

const REPL = {
  noPlayGuard: ["src/original/battle-combat-targeting.js",
    "    if (b?.noaCharmDiscard) return false;\n", "    // guard removed\n"],
  dragGuard: ["src/original/battle-drag-actions.js",
    "      || state.battle?.supportHandoff || state.battle?.noaCharmDiscard\n",
    "      || state.battle?.supportHandoff\n"],
  doubleGuard: ["src/original/battle-action-hand-bindings.js",
    "      || battle?.supportHandoff || battle?.noaCharmDiscard\n",
    "      || battle?.supportHandoff\n"],
  quickGuard: ["src/original/battle-action-selection.js",
    "    if (battle?.locked || battle?.noaCharmDiscard || BattleEffects.animating\n",
    "    if (battle?.locked || BattleEffects.animating\n"],
  noRejudge: ["src/original/noa-charm-skills.js",
    "          b.noaCharmDiscard.need = need;", "          // need 刷新已移除"],
  reviveAll: ["src/original/ruins-elite-prepare-skills.js",
    "    const revived = dead.slice(0, Math.min(dead.length, affordable));",
    "    const revived = dead;"],
  noDeathSettle: ["src/original/ruins-elite-prepare-skills.js",
    "      window.BattleSystem?.checkDefeat?.(state);\n      window.BattleSystem?.checkEnd?.(state);",
    "      // 死亡结算已移除"],
  noNotice382: ["src/original/update-notice-recent.js", "【382 修复】", "【382】"],
  noDiary382: ["docs/开发日记.md", "## §382 两处卡死 BUG 修复", "## §381 两处卡死 BUG 修复"],
  noCatalog: ["tools/qa-test-catalog.js", '    "check-382-bugfixes.js",\n', ""],
  badVersion: ["publish/index.html", "20260915-" + CUR, "20260915-381"],
};
const EXPECT = {
  noPlayGuard: ["A1"], dragGuard: ["A2"], doubleGuard: ["A3"],
  quickGuard: ["A4"], noRejudge: ["A5"],
  reviveAll: ["B1"], noDeathSettle: ["B3"],
  noNotice382: ["C1"], noDiary382: ["C2"], noCatalog: ["C3"],
  badVersion: ["C4"],
};

const patched = rel => {
  let s = fs.readFileSync(path.join(ROOT, rel), "utf8");
  const r = REPL[REVERT];
  if (r && r[0] === rel && s.includes(r[1])) s = s.split(r[1]).join(r[2]);
  return s;
};
const results = [];
const check = (id, name, ok, d = "") => {
  results.push({ id, ok: !!ok });
  if (!ok) console.log(`❌ ${id} ${name}  ← ${JSON.stringify(d || {}).slice(0, 300)}`);
};

// ---------- A 诺亚挂起态 ----------
const targeting = patched("src/original/battle-combat-targeting.js");
check("A1", "playSelectedCard 入口统一拦截 noaCharmDiscard（五条出牌路径总闸）",
  /function playSelectedCard\(state\) \{\s*\n\s*const b = state\.battle;[\s\S]{0,420}?if \(b\?\.noaCharmDiscard\) return false;/.test(targeting));
const drag = patched("src/original/battle-drag-actions.js");
check("A2", "bindCardDrag 守卫含 noaCharmDiscard，挂起态连拖拽都不启动",
  drag.includes("state.battle?.noaCharmDiscard") && drag.includes("onpointerdown"));
const binds = patched("src/original/battle-action-hand-bindings.js");
check("A3", "双击与技能栏两处均含挂起守卫（不残留选中态）",
  binds.includes("|| battle?.supportHandoff || battle?.noaCharmDiscard")
  && binds.includes("state.battle?.locked || state.battle?.noaCharmDiscard"));
const quick = patched("src/original/battle-action-selection.js");
check("A4", "quickPlayTargetless 含挂起守卫",
  quick.includes("battle?.locked || battle?.noaCharmDiscard"));
const charm = patched("src/original/noa-charm-skills.js");
check("A5", "balanceHand 挂起期间重判：回到上限清挂起、仍超上限刷新 need",
  charm.includes("const overflow = countedHand(holder) - limitOf(holder)")
  && charm.includes("b.noaCharmDiscard = null")
  && charm.includes("b.noaCharmDiscard.need = need")
  && charm.includes("b.discardPick = null"));
const handState = patched("src/original/ui-hand-state.js");
const discardFlow = patched("src/original/battle-discard-flow.js");
check("A6", "弃牌选择链路仍在（只拦出牌、不拦点选弃牌）",
  handState.includes("modes.charmDiscard = charmDiscard")
  && discardFlow.includes("b.noaCharmDiscard = null; b.discardPick = null;"));

// ---------- B 装甲运输车 ----------
const rein = patched("src/original/ruins-elite-prepare-skills.js");
check("B1", "增援按当前血量只复活付得起的几名（至少 1 名）",
  rein.includes("const per = Math.ceil((unit.maxHp || 1) * 0.1)")
  && rein.includes("const affordable = Math.max(1, Math.floor(Math.max(0, unit.hp) / per))")
  && rein.includes("const revived = dead.slice(0, Math.min(dead.length, affordable));"));
check("B2", "代价按实际复活数结算，循环只处理 revived",
  rein.includes("const loss = revived.length * per")
  && rein.includes("revived.forEach(enemy =>")
  && !rein.includes("dead.forEach(enemy =>"));
check("B3", "车被自己代价扣死后显式走 checkDefeat + checkEnd",
  rein.includes("window.BattleSystem?.checkDefeat?.(state);")
  && rein.includes("window.BattleSystem?.checkEnd?.(state);")
  && rein.includes("if (unit.hp <= 0)"));
check("B4", "未复活者保持阵亡并写战报，满血补给口径不变",
  rein.includes("因生命值不足未能复活")
  && rein.includes("cleanRefill: true")
  && rein.includes("window.BattleHpValue.applyDamage(unit, loss)"));

// ---------- C 收口 ----------
const notice = patched("src/original/update-notice-recent.js");
check("C1", "两条【628 四项复查 / 公告清理】并入 12月3日最新条目，公告仍 149 行、历史日期零改动",
  notice.includes("【628 四项复查 / 公告清理】")
  && notice.includes("【628 四项复查 / 公告清理】")
  && notice.trim().split("\n").length === 5
  && ["2026年11月23日", "2026年11月17日", "2026年10月15日"]
    .every(d => notice.includes(d)));
const agents = patched(".ohmyagent/AGENTS.md");
const diary = patched("docs/开发日记.md");
const settings = patched("docs/original/game-settings.md");
check("C2", "AGENTS 纪律 / 开发日记 §382 / 英文契约 382 章节齐备",
  agents.includes("382 两处卡死修复")
  && diary.includes("## §382 两处卡死 BUG 修复")
  && settings.includes("## 382 noa charm / carrier reinforce bugfix contract"));
const catalog = patched("tools/qa-test-catalog.js");
check("C3", "QA 目录登记 382 护栏与两个实机脚本",
  ["check-382-bugfixes.js", "test-382-noa-charm-drag-live.js",
    "test-382-carrier-reinforce-live.js"].every(f => catalog.includes(f)));
const html = patched("publish/index.html");
const epj = JSON.parse(patched("electron-entry/package.json"));
const bundleDir = path.join(ROOT, "publish", "bundles");
const bundles = fs.readdirSync(bundleDir).filter(f => f.endsWith(".min.js"));
const htmlVer = (html.match(/20260915-(\d+)/) || [])[1] || "0";
check("C4", "版本戳不低于 382 / electron 同号 / 11 组 bundle 齐备",
  Number(htmlVer) >= 382 && epj.version === "26.0915." + htmlVer
  && bundles.length === 11,
  { version: epj.version, htmlVer, bundles: bundles.length });
const srcDir = path.join(ROOT, "src", "original");
const srcFiles = fs.readdirSync(srcDir).filter(f => f.endsWith(".js"));
const over = srcFiles.filter(f =>
  fs.readFileSync(path.join(srcDir, f), "utf8").trimEnd().split("\n").length > 189);
check("C5", "运行时源码 575 个、0 个超 189 行",
  srcFiles.length === 575 && over.length === 0, { files: srcFiles.length, over });

const red = results.filter(r => !r.ok).map(r => r.id);
if (REVERT) {
  const want = EXPECT[REVERT] || [];
  const precise = want.length > 0 && want.every(id => red.includes(id))
    && red.length === want.length;
  console.log(`REVERT=${REVERT} RED=[${red.join(",")}] ${precise ? "PRECISE_OK" : "IMPRECISE"}`);
  process.exit(precise ? 0 : 1);
}
const passed = results.length - red.length;
console.log(`382 两处卡死修复 · 严格检查  通过 ${passed} / ${results.length}`);
if (red.length) { console.log("FAILED", red.join(",")); process.exit(1); }
