// 724 护栏：全库「消耗类技能与饰品」归属复查的静态覆盖 + 全库扫描「无绕过 put 直接写
// consumed 堆」+ 723 梦穴突袭修复锚点 + 实机 44 例矩阵登记 + REVERT 精准打红。
const fs = require("fs"), path = require("path");
const ROOT = path.resolve(__dirname, "..");
const R = process.env.REVERT;
const SRC = path.join(ROOT, "src", "original");
const files = fs.readdirSync(SRC).filter(x => x.endsWith(".js"));
const F = {};
for (const fn of files) F[fn] = fs.readFileSync(path.join(SRC, fn), "utf8");
for (const fn of ["test-724-all-consume-skills-relics-ownership-live.js", "qa-test-catalog.js"])
  F[fn] = fs.readFileSync(path.join(ROOT, "tools", fn), "utf8");
F["diary"] = fs.readFileSync(path.join(ROOT, "docs", "开发日记.md"), "utf8");
F["html"] = fs.readFileSync(path.join(ROOT, "publish", "index.html"), "utf8");
F["pkg"] = fs.readFileSync(path.join(ROOT, "electron-entry", "package.json"), "utf8");
F["diagList"] = fs.readdirSync(path.join(ROOT, "tools")).filter(x => /^diag-724/.test(x)).join(",");
const INJECTS = {
  noRaidFix: f => { f["tenri-pakiki-combat.js"] = f["tenri-pakiki-combat.js"].replace(
    'if (window.BattleCards?.put) window.BattleCards.put(state.battle, actor, card, "consumed",',
    'if (false) window.BattleCards.put(state.battle, actor, card, "consumed",'); },
  noPutFix: f => { f["battle-cards-system.js"] = f["battle-cards-system.js"].replace(
    "window.CardOwnership?.fix?.(b, landed);", "void 0;"); },
  noPutDest: f => { f["battle-cards-system.js"] = f["battle-cards-system.js"].replace(
    "window.CardOwnership?.destination?.(b, holder, landed)", "null"); },
  // 模拟「又出现一条绕过 put 直接写消耗堆」的同类 BUG
  directPush: f => { f["dargalis-skills.js"] = f["dargalis-skills.js"].replace(
    "unit.dargalisBackpackBonus = bonus;",
    'unit.dargalisBackpackBonus = bonus; (unit.consumed ||= []).push({ name: "绕过守卫" });'); },
  noS2: f => { f["test-724-all-consume-skills-relics-ownership-live.js"] =
    f["test-724-all-consume-skills-relics-ownership-live.js"].replace('ck("S2 严格无', 'void 0; ck("S2 移除'); },
  noS6: f => { f["test-724-all-consume-skills-relics-ownership-live.js"] =
    f["test-724-all-consume-skills-relics-ownership-live.js"].replace('ck("S6 全库清点', 'void 0; ck("S6 移除'); },
  noCatalog: f => { f["qa-test-catalog.js"] = f["qa-test-catalog.js"].replace(
    '"test-724-all-consume-skills-relics-ownership-live.js",', '"test-724-x-live.js",'); },
  noCheckCatalog: f => { f["qa-test-catalog.js"] = f["qa-test-catalog.js"].replace(
    '"check-724-all-consume-skills-relics-ownership.js",', '"check-724-x.js",'); },
  noDiary: f => { f["diary"] = f["diary"].replace("## §724 全库消耗类技能与饰品归属复查",
    "## §723 补记"); },
  diagLeft: f => { f["diagList"] = "diag-724-probe.js"; },
};
const EXPECTED = {
  noRaidFix: ["A1"], noPutFix: ["A2"], noPutDest: ["A2"], directPush: ["A5"],
  noS2: ["A3"], noS6: ["A3"],
  noCatalog: ["A4"], noCheckCatalog: ["A4"], noDiary: ["A4"], diagLeft: ["A4"],
};
if (R) { if (!INJECTS[R]) throw new Error("未知 REVERT=" + R); INJECTS[R](F); }
const has = (s, x) => s.includes(x);
let pass = 0; const red = [];
const check = (name, ok) => { if (ok) pass += 1; else red.push(name.slice(0, name.indexOf(" "))); };
const live = F["test-724-all-consume-skills-relics-ownership-live.js"];

// 全库 consumed 入堆点（pile="consumed" 的 put / putCard / putMany 链路，或改 pile 变量）
const consumeEntrypoints = files.filter(fn =>
  /"consumed"/.test(F[fn]) && !/^data-/.test(fn) && !/^check-/.test(fn));
// 直接写 consumed 堆的语句（潜在绕过守卫），逐条豁免登记。
const DIRECT_PUSH_ALLOW = new Set([
  "battle-cards-system.js",       // put 本体：(zone[pile] ||= []).push(landed)，守卫之后
  "battle-status-card-registry.js", // VM 兜底：BattleCards.put 不存在时才走
  "tenri-pakiki-combat.js",        // 723 修复的 VM 兜底：按 CardOwnership.destination 归堆
  "orc-drone-skills.js",           // 局部 consumed 数组（日志收集，非牌堆）
  "battle-save-checkpoint-snapshot.js", // unit.consumed = pile.consumed（引用还原）
  "store-compact.js",              // 存档压缩赋值
  "store-merged-skills-repair.js", // 读档修复：收集列表，不写堆
]);
const directPush = [];
for (const fn of files) {
  F[fn].split("\n").forEach((l, i) => {
    if (/(?:\.consumed|\["consumed"\]|\[pile\])\s*\|\|=|\.consumed\s*=|consumed\]\.push|\.consumed\.push|\(zone\[pile\]/.test(l)
      && !/^\s*\/\//.test(l)) directPush.push({ file: fn, line: i + 1, text: l.trim().slice(0, 100) });
  });
}
const unallowed = directPush.filter(x => !DIRECT_PUSH_ALLOW.has(x.file));

check("A1 723 梦穴突袭修复仍在位：走 BattleCards.put(consumed) 归属守卫，VM 兜底按 CardOwnership.destination 归堆",
  has(F["tenri-pakiki-combat.js"], 'if (window.BattleCards?.put) window.BattleCards.put(state.battle, actor, card, "consumed",')
  && has(F["tenri-pakiki-combat.js"], "window.CardOwnership?.destination?.(state.battle, actor, card)")
  && has(F["tenri-pakiki-combat.js"], "{ skipAnim: true, skipAfterHandLost: true });")
  && !/if \(!actor\.consumed\.includes\(card\)\) actor\.consumed\.push\(card\);/.test(F["tenri-pakiki-combat.js"]));
check("A2 归属守卫单点：put 固化 originSide 并按 destination 落堆，全库消耗入口均转发到 put 链",
  has(F["battle-cards-system.js"], "window.CardOwnership?.fix?.(b, landed);")
  && has(F["battle-cards-system.js"], "window.CardOwnership?.destination?.(b, holder, landed)")
  && has(F["battle-cards-system.js"], "(zone[pile] ||= []).push(landed);")
  && consumeEntrypoints.length >= 35
  && ["tenri-pakiki-combat.js", "battle-void-cards.js", "gaianis-amulet-skills.js",
    "catherine-skills.js", "chelsea-skills.js", "ace-skills.js", "enemy-damage-hooks.js",
    "abe-karuna-bubble-zone.js", "demon-castle-mavica-skills.js",
    "tenri-ghoul-cards.js", "battle-combat-pakiki-hooks.js"]
    .every(fn => consumeEntrypoints.includes(fn))
  // 【魔后刺剑】走 putMany(discard) 不含 "consumed" 字面，落堆仍由 put 守卫覆盖。
  && has(F["demon-castle-boss-card-effects.js"], "window.BattleCards.putMany(b, actor, consumables)"),
  { n: consumeEntrypoints.length, files: consumeEntrypoints });
check("A3 724 实机 7 条：22 条消耗入口 × 双归属 44 例、无绕过守卫、归属同源、三类消耗资产清点",
  (live.match(/ck\("S\d/g) || []).length === 7
  && has(live, 'ck("S1 全库消耗入堆入口矩阵')
  && has(live, 'ck("S2 严格无 723 同类 BUG')
  && has(live, 'ck("S6 全库清点')
  && has(live, 'for (const [name, run] of Object.entries(PATHS)) for (const kind of ["敌方归属", "我方原生"])')
  && has(live, "const origPut = W.BattleCards.put;")
  && has(live, "W.CardOwnership?.destination?.(bb, holder, card)")
  && (live.match(/"\d\d [^"]+": card =>/g) || []).length === 22
  && ["热血契约", "梦穴突袭", "剪切邪斩", "魔后刺剑", "花妖王座", "记忆泡泡", "勾爪陷阱",
    "激光射线", "神影手偷状态牌", "凯瑟琳窃取状态牌", "大便牌", "梦无效化"]
    .every(nm => has(live, nm)));
check("A4 724 登记 catalog / 日记 §724、版本戳 html 与 electron 同源、临时诊断脚本不入库",
  has(F["qa-test-catalog.js"], '"test-724-all-consume-skills-relics-ownership-live.js",')
  && has(F["qa-test-catalog.js"], '"check-724-all-consume-skills-relics-ownership.js",')
  && has(F["diary"], "## §724 全库消耗类技能与饰品归属复查")
  && (() => {
    const h = (F["html"].match(/20260915-(\d+)/) || [])[1] || "";
    const e = (F["pkg"].match(/"version": "26\.0915\.(\d+)"/) || [])[1] || "";
    return !!h && h === e;
  })()
  && F["diagList"] === "");
check("A5 全库静态扫描：无「绕过 put 直接写 consumed 堆」的产品路径（豁免项逐条登记且均有归属守卫或属存档/VM 层）",
  unallowed.length === 0 && directPush.length >= 3
  && has(F["battle-status-card-registry.js"], "window.BattleCards.put(battle, unit, card, \"consumed\",")
  && has(F["tenri-pakiki-combat.js"], "723【消耗牌堆归属】"),
  { unallowed, total: directPush.length });
check("A6 189 行硬约束：本轮相关模块与新护栏均在限内",
  ["tenri-pakiki-combat.js", "battle-cards-system.js", "ui-common.js", "battle-ai-helpers.js",
    "new-character-677-core.js", "dargalis-skills.js"]
    .every(fn => F[fn].split("\n").length <= 189)
  && F["test-724-all-consume-skills-relics-ownership-live.js"].split("\n").length <= 300);
console.log(`724 全库消耗类技能与饰品归属复查护栏  ${pass} / 6`);
if (R) {
  const want = EXPECTED[R] || [];
  const own = red.filter(x => want.includes(x)).length;
  const other = red.filter(x => !want.includes(x));
  console.log(`REVERT=${R} ${own >= 1 && !other.length ? "PRECISE_OK" : "IMPRECISE"} own=${own} other=${other.join(",")}`);
} else {
  console.log(`RED=${JSON.stringify(red)}`);
  if (red.length) process.exitCode = 1;
}
