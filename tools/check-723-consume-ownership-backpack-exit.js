// 723 护栏：消耗类技能归属守卫（梦穴突袭修复 + 全库消耗入口单点同口径）、
// 四次元背包 UI/AI/引擎三口径同源与离战恢复、专项实机登记 + REVERT 精准打红。
const fs = require("fs"), path = require("path");
const ROOT = path.resolve(__dirname, "..");
const R = process.env.REVERT;
const F = {};
for (const fn of fs.readdirSync(path.join(ROOT, "src", "original")).filter(x => x.endsWith(".js")))
  F[fn] = fs.readFileSync(path.join(ROOT, "src", "original", fn), "utf8");
for (const fn of ["test-723-consume-ownership-backpack-exit-live.js", "qa-test-catalog.js"])
  F[fn] = fs.readFileSync(path.join(ROOT, "tools", fn), "utf8");
F["diary"] = fs.readFileSync(path.join(ROOT, "docs", "开发日记.md"), "utf8");
F["html"] = fs.readFileSync(path.join(ROOT, "publish", "index.html"), "utf8");
F["pkg"] = fs.readFileSync(path.join(ROOT, "electron-entry", "package.json"), "utf8");
F["diagList"] = fs.readdirSync(path.join(ROOT, "tools")).filter(x => /^diag-723/.test(x)).join(",");
const INJECTS = {
  noRaidPut: f => { f["tenri-pakiki-combat.js"] = f["tenri-pakiki-combat.js"].replace(
    'if (window.BattleCards?.put) window.BattleCards.put(state.battle, actor, card, "consumed",',
    'if (false) window.BattleCards.put(state.battle, actor, card, "consumed",')
    .replace("723【消耗牌堆归属】", "旧形态"); },
  noUiBonus: f => { f["ui-common.js"] = f["ui-common.js"].replace("+ (unit?.dargalisBackpackBonus || 0);", "+ 0;"); },
  noAiBonus: f => { f["battle-ai-helpers.js"] = f["battle-ai-helpers.js"].replace(
    "+ (u?.dargalisBackpackBonus || 0);", "+ 0;"); },
  noCoreBonus: f => { f["new-character-677-core.js"] = f["new-character-677-core.js"].replace(
    "+ (unit?.dargalisBackpackBonus || 0);", "+ 0;"); },
  noOwnershipFix: f => { f["battle-cards-system.js"] = f["battle-cards-system.js"].replace(
    "window.CardOwnership?.fix?.(b, landed);", "void 0;"); },
  noS2: f => { f["test-723-consume-ownership-backpack-exit-live.js"] =
    f["test-723-consume-ownership-backpack-exit-live.js"].replace('ck("S2 严格无', 'void 0; ck("S2 移除'); },
  noS8: f => { f["test-723-consume-ownership-backpack-exit-live.js"] =
    f["test-723-consume-ownership-backpack-exit-live.js"].replace('ck("S8 四个离战出口', 'void 0; ck("S8 移除'); },
  noCatalog: f => { f["qa-test-catalog.js"] = f["qa-test-catalog.js"].replace(
    '"test-723-consume-ownership-backpack-exit-live.js",', '"test-723-x-live.js",'); },
  noCheckCatalog: f => { f["qa-test-catalog.js"] = f["qa-test-catalog.js"].replace(
    '"check-723-consume-ownership-backpack-exit.js",', '"check-723-x.js",'); },
  noDiary: f => { f["diary"] = f["diary"].replace("## §723 消耗类技能归属与四次元背包离战恢复",
    "## §722 补记"); },
  diagLeft: f => { f["diagList"] = "diag-723-probe.js"; },
};
const EXPECTED = {
  noRaidPut: ["A1"], noUiBonus: ["A3"], noAiBonus: ["A3"], noCoreBonus: ["A3"],
  noOwnershipFix: ["A2"], noS2: ["A4"], noS8: ["A4"],
  noCatalog: ["A5"], noCheckCatalog: ["A5"], noDiary: ["A5"], diagLeft: ["A5"],
};
if (R) { if (!INJECTS[R]) throw new Error("未知 REVERT=" + R); INJECTS[R](F); }
const has = (s, x) => s.includes(x);
let pass = 0; const red = [];
const check = (name, ok) => { if (ok) pass += 1; else red.push(name.slice(0, name.indexOf(" "))); };
const live = F["test-723-consume-ownership-backpack-exit-live.js"];
check("A1 723 梦穴突袭归属修复：无效化消耗牌走 BattleCards.put consumed 守卫，不再直接 push actor.consumed",
  has(F["tenri-pakiki-combat.js"], 'card._pakikiVoided = true;')
  && has(F["tenri-pakiki-combat.js"], 'if (window.BattleCards?.put) window.BattleCards.put(state.battle, actor, card, "consumed",')
  && has(F["tenri-pakiki-combat.js"], "{ skipAnim: true, skipAfterHandLost: true });")
  && has(F["tenri-pakiki-combat.js"], "723【消耗牌堆归属】")
  && has(F["tenri-pakiki-combat.js"], "window.CardOwnership?.destination?.(state.battle, actor, card)")
  && !/if \(!actor\.consumed\.includes\(card\)\) actor\.consumed\.push\(card\);/.test(F["tenri-pakiki-combat.js"]));
check("A2 全库消耗入口单点：BattleCards.put 固化归属并按 destination 归堆，主要消耗技能均转发到 put",
  has(F["battle-cards-system.js"], "window.CardOwnership?.fix?.(b, landed);")
  && has(F["battle-cards-system.js"], "window.CardOwnership?.destination?.(b, holder, landed)")
  && has(F["battle-cards-system.js"], "(zone[pile] ||= []).push(landed);")
  && has(F["battle-card-specials.js"], 'ctx.moveHand(state, actor, i, "consumed")')
  && has(F["battle-card-hand-interactions.js"], 'status ? "consumed" : "discard"')
  && has(F["battle-dodge-cards.js"], 'cut ? "consumed" : "discard"')
  && has(F["battle-void-cards.js"], 'window.BattleCards?.put(b, unit, card, "consumed")')
  && has(F["gaianis-amulet-skills.js"], 'window.BattleCards?.put?.(state.battle, holder, card, "consumed")'));
check("A3 四次元背包三口径同源：引擎 / UI / AI / 677 核心均计入战斗单位 bonus，模板 stats 不被改写",
  has(F["battle-runtime-helpers.js"], "?? Math.max(0, unit.stats.handLimit || 0)) + (unit.dargalisBackpackBonus || 0);")
  && has(F["ui-common.js"], "?? (unit.stats?.handLimit || 5)) + (unit?.dargalisBackpackBonus || 0);")
  && has(F["ui-common.js"], "723【四次元背包】")
  && has(F["battle-ai-helpers.js"], "?? (u.stats?.handLimit || 5)) + (u?.dargalisBackpackBonus || 0);")
  && has(F["new-character-677-core.js"], "+ (unit?.dargalisBackpackBonus || 0);")
  && has(F["dargalis-skills.js"], "unit.dargalisBackpackBonus = bonus;")
  && !/unit\.stats\.handLimit\s*[+*/]?=|\.stats\.handLimit\+\+/.test(F["dargalis-skills.js"]));
check("A4 723 实机 10 条：8 消耗路径 × 双归属 16 例 + 三口径同源 + 存档读档 + 4 离战出口 + 再开局恢复",
  (live.match(/ck\("S\d/g) || []).length === 10
  && has(live, 'ck("S2 严格无')
  && has(live, 'ck("S3 梦穴突袭')
  && has(live, 'ck("S6 四次元背包成长')
  && has(live, 'ck("S8 四个离战出口')
  && has(live, 'ck("S9 离战后再开一局')
  && ["put基准", "虚无牌回合结束", "判定后状态牌", "护符无效化", "梦穴突袭",
    "热血契约", "拆解状态牌", "剪切邪斩"].every(x => has(live, x + ":"))
  && has(live, '["敌方归属", "我方原生"]')
  && has(live, "W.GameStoreCompact.compactSaveData")
  && ["retreat", "backToTestConfig", "continueVictory", "returnHall"]
    .every(x => has(live, x)));
check("A5 723 登记 catalog / 日记 §723、版本戳 html 与 electron 同源、临时诊断脚本不入库、189 行约束",
  has(F["qa-test-catalog.js"], '"test-723-consume-ownership-backpack-exit-live.js",')
  && has(F["qa-test-catalog.js"], '"check-723-consume-ownership-backpack-exit.js",')
  && has(F["diary"], "## §723 消耗类技能归属与四次元背包离战恢复")
  && (() => {
    const h = (F["html"].match(/20260915-(\d+)/) || [])[1] || "";
    const p = (F["pkg"].match(/"version": "26\.0915\.(\d+)"/) || [])[1] || "";
    return !!h && h === p;
  })()
  && F["diagList"] === ""
  && ["tenri-pakiki-combat.js", "ui-common.js", "battle-ai-helpers.js",
    "new-character-677-core.js", "battle-cards-system.js"]
    .every(fn => F[fn].split("\n").length <= 189));
console.log(`723 消耗类技能归属 / 四次元背包离战恢复护栏  ${pass} / 5`);
if (R) {
  const want = EXPECTED[R] || [];
  const own = red.filter(x => want.includes(x)).length;
  const other = red.filter(x => !want.includes(x));
  console.log(`REVERT=${R} ${own >= 1 && !other.length ? "PRECISE_OK" : "IMPRECISE"} own=${own} other=${other.join(",")}`);
} else {
  console.log(`RED=${JSON.stringify(red)}`);
  if (red.length) process.exitCode = 1;
}
