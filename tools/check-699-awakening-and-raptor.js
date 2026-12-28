// 699 护栏：迅猛龙姬额外回合重判 / 艾琳觉醒态读档不半回滚 / 觉醒态不写模板。
// 支持 REVERT 注入精准打红，按 698/680 矩阵同口径。
const fs = require("fs"), path = require("path");
const ROOT = path.resolve(__dirname, "..");
const R = process.env.REVERT;
const F = {};
const read = p => fs.readFileSync(path.join(ROOT, p), "utf8");
Object.entries({
  sword: "src/original/virtual-dragon-sword-skills.js",
  aileng: "src/original/guest-aileng-skills.js",
  repair: "src/original/store-merged-skills-repair.js",
  turnState: "src/original/battle-turn-state.js",
  compact: "src/original/store-compact.js",
  setup: "src/original/battle-setup.js",
  catalog: "tools/qa-test-catalog.js",
  diary: "docs/开发日记.md",
  html: "publish/index.html",
  pkg: "electron-entry/package.json",
}).forEach(([k, v]) => F[k] = read(v));
const INJECTS = {
  // 恢复「只按 roundNo 幂等」→ A1 红
  noTurnGuard: f => { f.sword = f.sword.replace("    if (unit.raptorPrincessRound === b.roundNo\n      && unit.raptorPrincessTurn === b.turn) return;", "    if (unit.raptorPrincessRound === b.roundNo) return;"); },
  noTurnAssign: f => { f.sword = f.sword.replace("    unit.raptorPrincessTurn = b.turn;\n", ""); },
  noFirstAlly: f => { f.sword = f.sword.replace("unit.raptorPrincessActive = firstAlly === unit.uid;", "unit.raptorPrincessActive = true;"); },
  noTurnClear: f => { f.turnState = f.turnState.replace("unit.virtualDragonSlashDamage = 0; unit.raptorPrincessActive = false;", "unit.virtualDragonSlashDamage = 0;"); },
  // 摘掉任一觉醒标记 → A2 红
  noMarkSuccess: f => { f.aileng = f.aileng.replace('    actor.ailengAwakened = "success";\n', ""); },
  noMarkFail: f => { f.aileng = f.aileng.replace('    actor.ailengAwakened = "fail";', "void 0;"); },
  // 读档照旧按模板补齐 → A3 红
  noSkip: f => { f.repair = f.repair.replace("&& !ailengAwakened(unit)) {", "&& true) {"); },
  noInfer: f => { f.repair = f.repair.replace('return !names.includes("征服欲望")\n      && (names.includes("战斗之勇") || names.includes("充能精华"));', "return false;"); },
  noStaleRepair: f => { f.repair = f.repair.replace("    unit.ailengAwakened = \"fail\";\n    window.GuestAilengSkills", "    window.GuestAilengSkills"); },
  // 觉醒写回角色模板 → A4 红
  noTemplateDiscipline: f => { f.aileng = f.aileng.replace("  // 觉醒只改战斗单位，绝不回写 state.chars。", "  // 仅战斗单位"); },
  // 漏登记 / 漏日记 → A5 红
  noCatalog: f => { f.catalog = f.catalog.replace('"test-699-awakening-raptor-live.js",', '"test-699-x-live.js",'); },
  noCheckCatalog: f => { f.catalog = f.catalog.replace('"check-699-awakening-and-raptor.js",', '"check-699-x.js",'); },
  noDiary: f => { f.diary = f.diary.replace("## §699 觉醒态读档半回滚", "## §698 补记"); },
};
const EXPECTED = {
  noTurnGuard: ["A1"], noTurnAssign: ["A1"], noFirstAlly: ["A1"], noTurnClear: ["A1"],
  noMarkSuccess: ["A2"], noMarkFail: ["A2"],
  noSkip: ["A3"], noInfer: ["A3"], noStaleRepair: ["A3"],
  noTemplateDiscipline: ["A4"],
  noCatalog: ["A5"], noCheckCatalog: ["A5"], noDiary: ["A5"],
};
if (R) { if (!INJECTS[R]) throw new Error("未知 REVERT=" + R); INJECTS[R](F); }
const has = (s, x) => s.includes(x);
let pass = 0; const red = [];
const check = (name, ok) => { if (ok) pass += 1; else red.push(name.slice(0, name.indexOf(" "))); };
check("A1 迅猛龙姬额外回合重判：幂等守卫含 b.turn、每回合写 raptorPrincessTurn、先手判据同源、回合开始仍清 active",
  has(F.sword, "unit.raptorPrincessRound === b.roundNo\n      && unit.raptorPrincessTurn === b.turn")
  && has(F.sword, "unit.raptorPrincessTurn = b.turn;")
  && has(F.sword, "unit.raptorPrincessActive = firstAlly === unit.uid;")
  && has(F.sword, "!!actor?.raptorPrincessActive")
  && has(F.turnState, "unit.virtualDragonSlashDamage = 0; unit.raptorPrincessActive = false;"));
check("A2 艾琳觉醒态显式标记：成功 / 失败两分支都落 ailengAwakened 且只改战斗单位",
  has(F.aileng, 'actor.ailengAwakened = "success"')
  && has(F.aileng, 'actor.ailengAwakened = "fail"')
  && has(F.aileng, "replaceSkill(actor, [\"征服欲望\"]")
  && has(F.aileng, "replaceSkill(actor, [\"征服欲望\", \"计算下注\"]"));
check("A3 读档不半回滚：觉醒态跳过模板补全 / 旧档技能组反推 / 半回滚旧档按失败态重建",
  has(F.repair, "function ailengAwakened(unit)")
  && has(F.repair, "function repairStaleAileng(unit)")
  && has(F.repair, "&& !ailengAwakened(unit)) {")
  && has(F.repair, 'return !names.includes("征服欲望")')
  && has(F.repair, 'names.includes("充能精华") || !names.includes("征服欲望")')
  && has(F.repair, "if (repairStaleAileng(unit)) changed = true;")
  && has(F.repair, 'unit.ailengAwakened = "fail";')
  && has(F.repair, "window.GuestAilengSkills?.normalizeSkills?.(unit);"));
check("A4 觉醒态不写模板：chars 压缩不存 skills、开战由模板新建单位、模块纪律注释在位",
  has(F.compact, "return { id:c.id, locked:!!c.locked, level:safeNumber(c.level), exp:safeNumber(c.exp), hp:safeNumber(c.hp), enhance };")
  && has(F.setup, "skills: [...(c.skills || [])]")
  && has(F.aileng, "  // 觉醒只改战斗单位，绝不回写 state.chars。")
  && has(F.repair, "只改战斗单位"));
check("A5 699 专项实机与护栏登记 catalog / 开发日记 §699 / 版本戳 html 与 electron 同源",
  has(F.catalog, "test-699-awakening-raptor-live.js")
  && has(F.catalog, "check-699-awakening-and-raptor.js")
  && has(F.diary, "## §699 觉醒态读档半回滚")
  && (() => {
    const h = (F.html.match(/20260915-(\d+)/) || [])[1] || "";
    const p = (F.pkg.match(/"version": "26\.0915\.(\d+)"/) || [])[1] || "";
    return !!h && h === p;
  })());
const want = R && EXPECTED[R];
if (R) {
  const ok = want && red.length === want.length && want.every((x, i) => red[i] === x);
  console.log(ok ? "PRECISE_OK" : `PRECISE_FAIL want=[${want}] got=[${red}]`);
  if (!ok) process.exit(1);
} else {
  console.log(`699 觉醒态读档 / 迅猛龙姬额外回合护栏  ${pass} / 5`);
  if (red.length) { console.log("RED=" + red.join()); process.exit(1); }
}
