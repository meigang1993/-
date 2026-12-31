// 730 护栏：虚龙剑三技能「回合结束后清除本回合态」+ 异次元搬运限一次 的
// 静态清点 / 单点守卫 / 实机登记 + REVERT 精准打红。与 723~729 同口径。
const fs = require("fs"), path = require("path");
const ROOT = path.resolve(__dirname, "..");
const R = process.env.REVERT;
const F = {};
const SRC = path.join(ROOT, "src", "original");
for (const fn of fs.readdirSync(SRC).filter(x => x.endsWith(".js")))
  F[fn] = fs.readFileSync(path.join(SRC, fn), "utf8");
for (const fn of ["test-730-virtual-dragon-turn-clear-and-carry-once-live.js", "qa-test-catalog.js"])
  F[fn] = fs.readFileSync(path.join(ROOT, "tools", fn), "utf8");
F["diary"] = fs.readFileSync(path.join(ROOT, "docs", "开发日记.md"), "utf8");
F["diagList"] = fs.readdirSync(path.join(ROOT, "tools"))
  .filter(x => /^_diag_730|^diag-730/.test(x)).join(",");
const INJECTS = {
  noSwordClear: f => { f["battle-turn-state.js"] = f["battle-turn-state.js"].replace(
    'if (unit?.ref === "virtual_dragon_sword" || unit?.id === "virtual_dragon_sword") {\n      unit.virtualDragonChainName = null; unit.virtualDragonChainTurn = null;\n      unit.virtualDragonSlashDamage = 0; unit.raptorPrincessActive = false;\n      delete unit.raptorPrincessRound; delete unit.raptorPrincessTurn;\n    }',
    'void 0;'); },
  noCarryClear: f => { f["battle-turn-state.js"] = f["battle-turn-state.js"].replace(
    'if (unit?.ref === "dargalis" || unit?.id === "dargalis") unit.usedDargalisCarry = false;',
    'void 0;'); },
  noBeginTurnClear: f => { f["battle-turn-state.js"] = f["battle-turn-state.js"].replace(
    '    unit.virtualDragonChainName = null; unit.virtualDragonChainTurn = null;\n    b.chelseaPhantomSlashUids',
    '    void 0;\n    b.chelseaPhantomSlashUids'); },
  noCarryGuard: f => { f["dargalis-skills.js"] = f["dargalis-skills.js"].replace(
    '|| actor.usedDargalisCarry) return false;', '|| false) return false;'); },
  noCarryRegistry: f => { f["skill-once-per-turn.js"] = f["skill-once-per-turn.js"].replace(
    '["dargalisCarry", "usedDargalisCarry"],', ''); },
  noS3: f => { f["test-730-virtual-dragon-turn-clear-and-carry-once-live.js"] =
    f["test-730-virtual-dragon-turn-clear-and-carry-once-live.js"].replace('ck("S3 730 修复点', 'void 0; ck("X3'); },
  noS4: f => { f["test-730-virtual-dragon-turn-clear-and-carry-once-live.js"] =
    f["test-730-virtual-dragon-turn-clear-and-carry-once-live.js"].replace('ck("S4 无「', 'void 0; ck("X4'); },
  noS7: f => { f["test-730-virtual-dragon-turn-clear-and-carry-once-live.js"] =
    f["test-730-virtual-dragon-turn-clear-and-carry-once-live.js"].replace('ck("S7 异次元搬运', 'void 0; ck("X7'); },
  noS10: f => { f["test-730-virtual-dragon-turn-clear-and-carry-once-live.js"] =
    f["test-730-virtual-dragon-turn-clear-and-carry-once-live.js"].replace('ck("S10 跨回合', 'void 0; ck("X10'); },
  noCatalog: f => { f["qa-test-catalog.js"] = f["qa-test-catalog.js"].replace(
    '"test-730-virtual-dragon-turn-clear-and-carry-once-live.js",', '"test-730-x-live.js",'); },
  noCheckCatalog: f => { f["qa-test-catalog.js"] = f["qa-test-catalog.js"].replace(
    '"check-730-virtual-dragon-turn-clear-and-carry-once.js",', '"check-730-x.js",'); },
  noDiary: f => { f["diary"] = f["diary"].replace(
    "## §730 虚龙三技能回合结束清场 / 异次元搬运限一次", "## §729 补记"); },
  diagLeft: f => { f["diagList"] = "diag-730-probe.js"; },
};
const EXPECTED = {
  noSwordClear: ["A2"], noCarryClear: ["A2"], noBeginTurnClear: ["A2"],
  noCarryGuard: ["A3"], noCarryRegistry: ["A3"],
  noS3: ["A4"], noS4: ["A4"], noS7: ["A4"], noS10: ["A4"],
  noCatalog: ["A5"], noCheckCatalog: ["A5"], noDiary: ["A5"], diagLeft: ["A5"],
};
if (R) { if (!INJECTS[R]) throw new Error("未知 REVERT=" + R); INJECTS[R](F); }
const has = (s, x) => !!s && s.includes(x);
let pass = 0; const red = [];
const check = (name, ok) => { if (ok) pass += 1; else red.push(name.slice(0, name.indexOf(" "))); };
const live = F["test-730-virtual-dragon-turn-clear-and-carry-once-live.js"];
const turn = F["battle-turn-state.js"];
// A1 实机规模：A 组真实结束出牌链 + B 组真实搬运链，11 条断言。
check("A1 实机矩阵：真实结束出牌链 / 三技能置起 / 虚拟杀越回合泄漏 / 连点 3 次搬运 / 跨回合重发动",
  has(live, '[data-end-play]') && has(live, 'W.VirtualDragonSwordSkills.beginTurn(st, S)')
  && has(live, 'W.VirtualDragonSwordSkills.afterCardPlayed(st, S, c1)')
  && has(live, 'useVirtualKill(st, S, E[0], v)')
  && has(live, 'attempt(["A1", "A2"], [0])')
  && has(live, 'waitActive("dargalis")')
  && (live.match(/ck\("[XS]\d/g) || []).length === 11);
// A2 单点守卫：清场在 cleanupTurn（唯一收口点）+ resetBeginTurn 兜底。
check("A2 单点守卫在位：cleanupTurn 清虚龙四态与搬运限次标记，resetBeginTurn 保留回合开始兜底",
  has(turn, 'if (unit?.ref === "virtual_dragon_sword" || unit?.id === "virtual_dragon_sword")')
  && has(turn, 'unit.virtualDragonChainName = null; unit.virtualDragonChainTurn = null;\n      unit.virtualDragonSlashDamage = 0; unit.raptorPrincessActive = false;')
  && has(turn, 'delete unit.raptorPrincessRound; delete unit.raptorPrincessTurn;')
  && has(turn, 'if (unit?.ref === "dargalis" || unit?.id === "dargalis") unit.usedDargalisCarry = false;')
  && has(turn, '    unit.virtualDragonChainName = null; unit.virtualDragonChainTurn = null;\n    b.chelseaPhantomSlashUids')
  && has(turn, 'unit.usedDargalisCarry = false;  // 687 出牌阶段限一次，随回合开始清零。'));
// A3 限一次三重同源：登记表 / 纵深拒绝 / 回合清零。
check("A3 异次元搬运限一次三处同源：登记表 / carry 纵深拒绝 / 回合清零",
  has(F["skill-once-per-turn.js"], '["dargalisCarry", "usedDargalisCarry"],')
  && has(F["dargalis-skills.js"], '|| actor.usedDargalisCarry) return false;')
  && has(F["dargalis-skills.js"], 'actor.usedDargalisCarry = true;')
  && has(turn, 'unit.usedDargalisCarry = false;'));
// A4 实机 11 条判据齐备且含清场 / 泄漏 / 限次 / 跨回合断言。
check("A4 实机 11 条判据齐备：清场 cleaned() / 虚拟杀 ignoreResponse / 连点 3 次 / 跨回合",
  ["S1", "S2", "S3", "S4", "S5", "S6", "S7", "S8", "S9", "S10", "S11"]
    .every(s => has(live, `ck("${s} `))
  && has(live, 'cleaned(A.after)') && has(live, 'A.virtual.afterIgnore === false')
  && has(live, 'B.triple[0].played === true')
  && has(live, 'B.afterTurn.usedCarry === false'));
// A5 登记与开发日记：catalog 双登记 + 护栏登记 + 日记 §730 + 无临时诊断残留。
check("A5 catalog / 护栏 / 开发日记同步登记，无 730 临时诊断残留",
  has(F["qa-test-catalog.js"], '"test-730-virtual-dragon-turn-clear-and-carry-once-live.js",')
  && has(F["qa-test-catalog.js"], '"check-730-virtual-dragon-turn-clear-and-carry-once.js",')
  && has(F["qa-test-catalog.js"], '"test-730-virtual-dragon-turn-clear-and-carry-once-live.js": 600,')
  && has(F["diary"], "## §730 虚龙三技能回合结束清场 / 异次元搬运限一次")
  && F["diagList"] === "");
if (R) {
  const exp = EXPECTED[R], ok = exp.length && exp.every(x => red.includes(x))
    && red.length === exp.length;
  console.log(`${ok ? "PRECISE_OK" : "IMPRECISE"} REVERT=${R} RED=[${red}] EXPECT=[${exp}]`);
  process.exit(ok ? 0 : 1);
}
console.log(`730 虚龙回合结束清场 / 搬运限一次护栏  ${pass} 通过 / ${red.length} 红项`
  + (red.length ? ` RED=[${red}]` : ""));
process.exit(red.length ? 1 : 0);
