// 731 护栏：火力压制效果 / 虚龙三技能效果复查的静态清点 + 单点守卫 + REVERT 精准打红。
const fs = require("fs"), path = require("path");
const ROOT = path.resolve(__dirname, "..");
const R = process.env.REVERT;
const F = {};
const SRC = path.join(ROOT, "src", "original");
for (const fn of fs.readdirSync(SRC).filter(x => x.endsWith(".js")))
  F[fn] = fs.readFileSync(path.join(SRC, fn), "utf8");
for (const fn of ["test-731-suppression-and-virtual-dragon-skills-live.js", "qa-test-catalog.js"])
  F[fn] = fs.readFileSync(path.join(ROOT, "tools", fn), "utf8");
F["diary"] = fs.readFileSync(path.join(ROOT, "docs", "开发日记.md"), "utf8");
F["diagList"] = fs.readdirSync(path.join(ROOT, "tools"))
  .filter(x => /^_diag_731|^diag-731/.test(x)).join(",");
const INJECTS = {
  noSuppressionName: f => { f["orc-combat-skills.js"] = f["orc-combat-skills.js"].replace(
    'return originalName === "杀（普攻）" && !card.virtual && !card._pendingDraw;',
    'return false;'); },
  noSuppressionFree: f => { f["battle-card-playability.js"] = f["battle-card-playability.js"].replace(
    "|| window.OrcDungeonSkills?.suppressionFreeIntent?.(actor, card)", "|| false"); },
  noChain: f => { f["virtual-dragon-sword-skills.js"] = f["virtual-dragon-sword-skills.js"].replace(
    "&& actor.virtualDragonChainName === card.name;", "&& false;"); },
  noFlashBlock: f => { f["virtual-dragon-sword-skills.js"] = f["virtual-dragon-sword-skills.js"].replace(
    "|| !core.entitySlash(card) || !(hpLoss > 0 || blockLoss > 0)) return;",
    "|| !core.entitySlash(card) || !(hpLoss > 0)) return;"); },
  noRaptorTurn: f => { f["virtual-dragon-sword-skills.js"] = f["virtual-dragon-sword-skills.js"].replace(
    "&& unit.raptorPrincessTurn === b.turn) return;", "&& false) return;"); },
  noS1: f => { f["test-731-suppression-and-virtual-dragon-skills-live.js"] =
    f["test-731-suppression-and-virtual-dragon-skills-live.js"].replace('ck("S1 火力压制', 'void 0; ck("X1'); },
  noS6: f => { f["test-731-suppression-and-virtual-dragon-skills-live.js"] =
    f["test-731-suppression-and-virtual-dragon-skills-live.js"].replace('ck("S6 虚龙连斩', 'void 0; ck("X6'); },
  noS7: f => { f["test-731-suppression-and-virtual-dragon-skills-live.js"] =
    f["test-731-suppression-and-virtual-dragon-skills-live.js"].replace('ck("S7 虚龙闪', 'void 0; ck("X7'); },
  noS8: f => { f["test-731-suppression-and-virtual-dragon-skills-live.js"] =
    f["test-731-suppression-and-virtual-dragon-skills-live.js"].replace('ck("S8 迅猛龙姬', 'void 0; ck("X8'); },
  noCatalog: f => { f["qa-test-catalog.js"] = f["qa-test-catalog.js"].replace(
    '"test-731-suppression-and-virtual-dragon-skills-live.js",', '"test-731-x-live.js",'); },
  noCheckCatalog: f => { f["qa-test-catalog.js"] = f["qa-test-catalog.js"].replace(
    '"check-731-suppression-and-virtual-dragon-skills.js",', '"check-731-x.js",'); },
  noDiary: f => { f["diary"] = f["diary"].replace(
    "## §731 火力压制效果 / 虚龙三技能效果联合复查", "## §730 补记"); },
  diagLeft: f => { f["diagList"] = "diag-731-probe.js"; },
};
const EXPECTED = {
  noSuppressionName: ["A1"], noSuppressionFree: ["A1"], noChain: ["A2"],
  noFlashBlock: ["A2"], noRaptorTurn: ["A2"],
  noS1: ["A3"], noS6: ["A3"], noS7: ["A3"], noS8: ["A3"],
  noCatalog: ["A4"], noCheckCatalog: ["A4"], noDiary: ["A4"], diagLeft: ["A4"],
};
if (R) { if (!INJECTS[R]) throw new Error("未知 REVERT=" + R); INJECTS[R](F); }
const has = (s, x) => s.includes(x);
let pass = 0; const red = [];
const check = (name, ok) => { if (ok) pass += 1; else red.push(name.slice(0, name.indexOf(" "))); };
const live = F["test-731-suppression-and-virtual-dragon-skills-live.js"];
check("A1 火力压制单点守卫：只认【杀（普攻）】、预判免淫气、转化写 sweep/原名快照、playability 同源",
  has(F["orc-combat-skills.js"], 'return originalName === "杀（普攻）" && !card.virtual && !card._pendingDraw;')
  && has(F["orc-combat-skills.js"], "card._beastOriginal = { name: card.name, text: card.text, power: card.power };")
  && has(F["orc-combat-skills.js"], "card.sweep = true;")
  && has(F["orc-combat-skills.js"], "function suppressionFreeIntent(actor, card)")
  && has(F["battle-card-playability.js"], "|| window.OrcDungeonSkills?.suppressionFreeIntent?.(actor, card)"));
check("A2 虚龙三技能单点守卫：连斩同名/闪含护甲/姬按 round+turn 守卫与结束清场",
  has(F["virtual-dragon-sword-skills.js"], "&& actor.virtualDragonChainName === card.name;")
  && has(F["virtual-dragon-sword-skills.js"], "!(hpLoss > 0 || blockLoss > 0)) return;")
  && has(F["virtual-dragon-sword-skills.js"], "&& unit.raptorPrincessTurn === b.turn) return;")
  && has(F["battle-card-playability.js"], "|| !!window.VirtualDragonSwordSkills?.noIntentCost?.(actor, card)")
  && has(F["battle-end-phase.js"], "window.VirtualDragonSwordSkills?.endTurn?.(state, unit,")
  && has(F["battle-turn-state.js"], "unit.virtualDragonSlashDamage = 0; unit.raptorPrincessActive = false;"));
check("A3 实机 10 条判据齐备：8 火力压制链 + 三技能效果/负面判据 + 零 JS 错误",
  ["S1", "S2", "S3", "S4", "S5", "S6", "S7", "S8", "S9", "S10"]
    .every(s => has(live, `ck("${s} `))
  && has(live, "hitCount(main) === 3") && has(live, "dragon.flashBefore === 27")
  && has(live, "O.suppPlayable.fire0 === false"));
check("A4 catalog / 护栏 / 开发日记同步登记，无 731 临时诊断残留",
  has(F["qa-test-catalog.js"], '"test-731-suppression-and-virtual-dragon-skills-live.js",')
  && has(F["qa-test-catalog.js"], '"check-731-suppression-and-virtual-dragon-skills.js",')
  && has(F["qa-test-catalog.js"], '"test-731-suppression-and-virtual-dragon-skills-live.js": 300,')
  && has(F["diary"], "## §731 火力压制效果 / 虚龙三技能效果联合复查")
  && F["diagList"] === "");
if (R) {
  const exp = EXPECTED[R], ok = exp.length && exp.every(x => red.includes(x))
    && red.length === exp.length;
  console.log(`${ok ? "PRECISE_OK" : "IMPRECISE"} REVERT=${R} RED=[${red}] EXPECT=[${exp}]`);
  process.exit(ok ? 0 : 1);
}
console.log(`731 火力压制 / 虚龙三技能效果护栏  ${pass} 通过 / ${red.length} 红项`
  + (red.length ? ` RED=[${red}]` : ""));
process.exit(red.length ? 1 : 0);
