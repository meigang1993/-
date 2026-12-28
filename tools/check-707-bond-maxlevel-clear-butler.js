// 707 护栏：全角色羁绊池 / 满级点亮 / 全副本通关点亮 / 历史红项夹具收口。
// 支持 REVERT 注入精准打红，按 681/682/695~706 矩阵同口径。
const fs = require("fs"), path = require("path");
const ROOT = path.resolve(__dirname, "..");
const R = process.env.REVERT;
const F = {};
const read = p => fs.existsSync(path.join(ROOT, p))
  ? fs.readFileSync(path.join(ROOT, p), "utf8") : "";
Object.entries({
  bond: "src/original/bounty-task-generator.js",
  tasks: "src/original/bounty-tasks.js",
  butlerProgress: "src/original/butler-manual-progress.js",
  butlerUI: "src/original/butler-manual.js",
  feats: "src/original/butler-manual-feats.js",
  progression: "src/original/character-progression.js",
  settlement: "src/original/dungeon-settlement-actions.js",
  hist397: "tools/test-397-queen-decree-live.js",
  hist400Roman: "tools/test-400-roman-live.js",
  hist400Residue: "tools/test-400-queen-decree-residue-live.js",
  hist453: "tools/test-453-fused-girl-live.js",
  hist678: "tools/test-678-unlock-flow-butler-bond-live.js",
  hist638A: "tools/.638-eval-a-body.js",
  hist638B: "tools/.638-eval-b-body.js",
  catalog: "tools/qa-test-catalog.js",
  diary: "docs/开发日记.md",
  html: "publish/index.html",
  pkg: "electron-entry/package.json",
}).forEach(([k, v]) => F[k] = read(v));
const INJECTS = {
  noBondPool: f => { f.bond = f.bond.replace("!character.locked && !used.has", "!used.has && !used.has"); },
  noBondValid: f => { f.bond = f.bond.replace("function isUnlockedBond(state, task)", "function isUnlockedBondX(state, task)"); },
  noUsedBond: f => { f.bond = f.bond.replace('bond: new Set((state.bounties || [])', 'bond: new Set(), (state.bounties || [])'); },
  noHeroTemplates: f => { f.butlerProgress = f.butlerProgress.replace("const tpls = Array.isArray(window.GameData?.characters) ? window.GameData.characters : [];", "const tpls = [];"); },
  noMaxLevel: f => { f.progression = f.progression.replace("const maxLevel = 30;", "const maxLevel = 25;"); },
  noHeroMaxed: f => { f.butlerProgress = f.butlerProgress.replace("level, maxed: level >= cap,", "level, maxed: false,"); },
  noHeroRender: f => { f.butlerUI = f.butlerUI.replace('${h.maxed ? "maxed" : ""}', '${h.unlocked ? "" : "maxed"}'); },
  noMissions: f => { f.butlerProgress = f.butlerProgress.replace('return (window.GameData?.missions || []).filter(m => m?.kind === "dungeon" && !m?.devLocked);', 'return [];'); },
  noDiffs: f => { f.feats = f.feats.replace('const DIFFS = ["normal", "adventure", "warrior", "king", "hell"];', 'const DIFFS = ["normal"];'); },
  noRecordClear: f => { f.butlerProgress = f.butlerProgress.replace('return F.record(state, "clear", missionId, diff);', 'return false;'); },
  noQueueCompletion: f => { f.settlement = f.settlement.replace('type: "dungeonBounty", data: { run: runCopy },', 'type: "claimBounty", data: {},'); },
  noClearApply: f => { f.settlement = f.settlement.replace('return recordButlerClear(state, action.data.run);', 'return true;'); },
  noExploreRender: f => { f.butlerUI = f.butlerUI.replace('d.done ? "all-done" : ""', '"all-none"'); },
  noHist397: f => { f.hist397 = f.hist397.replace("window.BattleEffects?.restart?.(st);", "void st;"); },
  noHist400Roman: f => { f.hist400Roman = f.hist400Roman.replace("&& A.stats.attack === 7 && A.stats.maxHp === 75", "&& A.stats.attack === 5 && A.stats.maxHp === 75"); },
  noHist400Residue: f => { f.hist400Residue = f.hist400Residue.replace("/queen|decree|romanRage/i.test(k) && !!u[k]", "/queen|decree|romanRage/i.test(k)"); },
  noHist453: f => { f.hist453 = f.hist453.replace("own.s.attack === 4 && own.s.magic === 2", "own.s.attack === 4 && own.s.magic === 3"); },
  noHist678: f => { f.hist678 = f.hist678.replace("D.expected === 42 && D.total === D.expected", "D.total === 41"); },
  noHist638A: f => { f.hist638A = ""; },
  noHist638B: f => { f.hist638B = ""; },
  noCatalog: f => { f.catalog = f.catalog.replace('"test-707-bond-maxlevel-clear-butler-live.js",', '"test-707-x-live.js",'); },
  noCheckCatalog: f => { f.catalog = f.catalog.replace('"check-707-bond-maxlevel-clear-butler.js",', '"check-707-x.js",'); },
  noDiary: f => { f.diary = f.diary.replace("## §707 全角色羁绊 / 满级点亮 / 全副本通关", "## §706 补记"); },
};
const EXPECTED = {
  noBondPool: ["A1"], noBondValid: ["A1"], noUsedBond: ["A1"],
  noHeroTemplates: ["A2"], noMaxLevel: ["A2"], noHeroMaxed: ["A2"], noHeroRender: ["A2"],
  noMissions: ["A3"], noDiffs: ["A3"], noRecordClear: ["A3"],
  noQueueCompletion: ["A3"], noClearApply: ["A3"], noExploreRender: ["A3"],
  noHist397: ["A4"], noHist400Roman: ["A4"], noHist400Residue: ["A4"],
  noHist453: ["A4"], noHist678: ["A4"], noHist638A: ["A4"], noHist638B: ["A4"],
  noCatalog: ["A5"], noCheckCatalog: ["A5"], noDiary: ["A5"],
};
if (R) { if (!INJECTS[R]) throw new Error("未知 REVERT=" + R); INJECTS[R](F); }
const has = (s, x) => s.includes(x);
let pass = 0; const red = [];
const check = (name, ok) => { if (ok) pass += 1; else red.push(name.slice(0, name.indexOf(" "))); };
check("A1 羁绊任务池按 state.chars 未锁定角色动态同源、去重、任务解锁态校验同源",
  has(F.bond, "const pool = all.filter(character => !character.locked && !used.has(character.id));")
  && has(F.bond, "function isUnlockedBond(state, task)")
  && has(F.bond, 'bond: new Set((state.bounties || [])')
  && has(F.bond, 'type: "bond",')
  && has(F.tasks, "generate: generator.generate,"));
check("A2 升满级点亮：分母按角色模板、上限跟成长模块、DOM 全 maxed 与摘要同源",
  has(F.butlerProgress, "const maxLevel = () => Math.floor(Number(window.CharacterProgression?.maxLevel)) || 25;")
  && has(F.butlerProgress, "const tpls = Array.isArray(window.GameData?.characters) ? window.GameData.characters : [];")
  && has(F.butlerProgress, "level, maxed: level >= cap,")
  && has(F.progression, "const maxLevel = 30;")
  && has(F.progression, "function grant(character, amount, template)")
  && has(F.butlerUI, '${h.maxed ? "maxed" : ""}')
  && has(F.butlerUI, "已满级：${maxed} / ${list.length}"));
check("A3 全副本通关点亮：正式副本清单 / 五难度 / 真实结算链 / DOM 逐行 all-done",
  has(F.butlerProgress, '.filter(m => m?.kind === "dungeon" && !m?.devLocked);')
  && has(F.feats, 'const DIFFS = ["normal", "adventure", "warrior", "king", "hell"];')
  && has(F.butlerProgress, 'return F.record(state, "clear", missionId, diff);')
  && has(F.butlerProgress, 'F.doneDiffs(state, "clear", m.id).includes(d.id)')
  && has(F.settlement, 'type: "dungeonBounty", data: { run: runCopy },')
  && has(F.settlement, 'return recordButlerClear(state, action.data.run);')
  && has(F.butlerUI, 'd.done ? "all-done" : ""'));
check("A4 历史红项收口：5 套夹具口径同步 + 638 两段夹具随工具落盘",
  has(F.hist397, "window.BattleEffects?.restart?.(st);")
  && has(F.hist400Roman, "&& A.stats.attack === 7 && A.stats.maxHp === 75")
  && has(F.hist400Residue, "/queen|decree|romanRage/i.test(k) && !!u[k]")
  && has(F.hist453, "own.s.attack === 4 && own.s.magic === 2")
  && has(F.hist678, "D.expected === 42 && D.total === D.expected")
  && F.hist638A.length > 1000 && has(F.hist638A, 'probe("技能·人鱼悲歌♣"')
  && F.hist638B.length > 1000 && has(F.hist638B, 'B.diamond = await scene("♦");'));
check("A5 707 实机与护栏登记 catalog / 开发日记 §707 / 版本戳 html 与 electron 同源",
  has(F.catalog, "test-707-bond-maxlevel-clear-butler-live.js")
  && has(F.catalog, "check-707-bond-maxlevel-clear-butler.js")
  && has(F.diary, "## §707 全角色羁绊 / 满级点亮 / 全副本通关")
  && (() => {
    const h = (F.html.match(/20260915-(\d+)/) || [])[1] || "";
    const e = (F.pkg.match(/"version": "26\.0915\.(\d+)"/) || [])[1] || "";
    return !!h && h === e;
  })());
const want = R && EXPECTED[R];
if (R) {
  const ok = Array.isArray(want) && red.length === want.length && want.every((x, i) => red[i] === x);
  console.log(ok ? "PRECISE_OK" : `PRECISE_FAIL want=[${want}] got=[${red}]`);
  if (!ok) process.exit(1);
} else {
  console.log(`707 羁绊 / 满级点亮 / 全副本通关护栏  ${pass} / 5`);
  if (red.length) { console.log("RED=" + red.join()); process.exit(1); }
}
