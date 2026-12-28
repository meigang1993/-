// 708 护栏：怪盗神影手「1~4 名敌方角色各偷一张」多选 / 统一发动 / 逐敌选牌口径。
// 支持 REVERT 注入精准打红，与 681/695~707 矩阵同口径。
const fs = require("fs"), path = require("path");
const ROOT = path.resolve(__dirname, "..");
const R = process.env.REVERT;
const F = {};
Object.entries({
  skills: "src/original/chelsea-skills.js",
  picker: "src/original/chelsea-phantom-picker.js",
  manifest: "tools/publish-bundles.json",
  draw: "src/original/chelsea-draw-phase.js",
  data: "src/original/data-chelsea.js",
  controls: "src/original/ui-hand-controls.js",
  bindings: "src/original/battle-action-target-bindings.js",
  targeting: "src/original/ui-battle-targeting.js",
  responses: "src/original/battle-combat-responses.js",
  action677: "src/original/battle-action-677.js",
  selection: "src/original/battle-action-selection.js",
  catalog: "tools/qa-test-catalog.js",
  diary: "docs/开发日记.md",
  compact: "src/original/store-compact.js",
  bundle: "publish/bundles/battle-skills.min.js",
  html: "publish/index.html",
  pkg: "electron-entry/package.json",
}).forEach(([k, v]) => { const p = path.join(ROOT, v); F[k] = fs.existsSync(p) ? fs.readFileSync(p, "utf8") : ""; });
const INJECTS = {
  noSkillText: f => { f.data = f.data.replace("然后指定1至4名敌方角色，各获得其一张手牌", "然后指定敌方角色并获得手牌"); },
  noEvaluation: f => { f.data = f.data.replace("同一敌人只能选一次", "同一敌人可重复点击再取一张"); },
  noConfirmBtn: f => { f.controls = f.controls.replace('data-chelsea-phantom-confirm="1"', 'data-chelsea-phantom-x="1"'); },
  noTipSelect: f => { f.controls = f.controls.replace("选择1至4名敌方角色后统一发动", "点击敌方角色取牌"); },
  noSelectStage: f => { f.draw = f.draw.replace('stage: "select", queue: [], index: -1', 'stage: "pick", queue: [], index: -1'); },
  noToggleCancel: f => { f.skills = f.skills.replace("if (at >= 0) { victims.splice(at, 1); return true; }", "if (at >= 0) return false;"); },
  noAutoActivate: f => { f.skills = f.skills.replace("if (victims.length >= maxTargets()) window.ChelseaPhantomPicker?.activate?.(state);", "void victims;"); },
  noPickerForward: f => { f.skills = f.skills.replace("const pickerModule = () => window.ChelseaPhantomPicker;", "const pickerModule = () => null;"); },
  noBindingsStage: f => { f.bindings = f.bindings.replace('battle.chelseaPhantomHand.stage === "select"\n      && ', ""); },
  noTargetingStage: f => { f.targeting = f.targeting.replace('      && battle.chelseaPhantomHand.stage === "select"\n', ""); },
  noStageGuard: f => { f.skills = f.skills.replace('if (prompt.stage !== "select") return false;   // 逐敌选牌阶段不接受点敌人', "void prompt.stage;"); },
  noActivateQueue: f => { f.picker = f.picker.replace('prompt.stage = "pick"; prompt.queue = victims.slice(); prompt.index = -1;', 'prompt.stage = "pick"; prompt.index = -1;'); },
  noAdvance: f => { f.picker = f.picker.replace('const uid = prompt.queue?.[prompt.index];', 'const uid = null;'); },
  noClearPick: f => { f.picker = f.picker.replace("    clearPick(state, prompt);\n    if (!uid)", "    if (!uid)"); },
  noSkipPick: f => { f.responses = f.responses.replace("else window.ChelseaSkills?.skipPhantomPick?.(state);", "else void shown;"); },
  noLegacyCompat: f => { f.skills = f.skills.replace("708 兼容旧挂起态（vm 夹具 / 旧档快照）", "旧挂起态"); },
  noPickerManifest: f => { f.manifest = f.manifest.replace('"chelsea-phantom-picker.js",', '"chelsea-phantom-x.js",'); },
  noDirectQuiet: f => { f.skills = f.skills.replace("if (unit.side !== \"ally\" || state.settings?.autoEnemy || options.quiet)", "if (unit.side !== \"ally\" || state.settings?.autoEnemy)"); },
  noDex: f => { f.skills = f.skills.replace("      afterGainCard(state, unit, victim, card);", "      void card;"); },
  noSlashUids: f => { f.skills = f.skills.replace("if (isSlashCard(card)) (b.chelseaPhantomSlashUids ||= []).push(card.uid);", "void isSlashCard;"); },
  noFinishLog: f => { f.skills = f.skills.replace('C()?.record(state, `${unit?.name || "切尔西"} 的怪盗神影手结束，共获得${prompt.picks}张手牌。`);', "void prompt;"); },
  noCompactUnlock: f => { f.compact = f.compact.replace("if (eyePrompt || hadChelseaPrompt) battle.locked = false;", "if (eyePrompt) battle.locked = false;"); },
  noSkipPath: f => { f.draw = f.draw.replace('      b.locked = false;\n      core?.record(state, `${unit.name} 跳过怪盗神影手，正常摸${count}张牌。`);', '      core?.record(state, `${unit.name} 跳过怪盗神影手，正常摸${count}张牌。`);'); },
  noCatalog: f => { f.catalog = f.catalog.replace('"test-708-phantom-multi-target-live.js",', '"test-708-x-live.js",'); },
  noCheckCatalog: f => { f.catalog = f.catalog.replace('"check-708-phantom-multi-target.js",', '"check-708-x.js",'); },
  noDiary: f => { f.diary = f.diary.replace("## §708 神影手多选目标", "## §707 补记"); },
  noBundle: f => { f.bundle = f.bundle.replace(/skipPhantomPick/g, "ghostPick"); },
};
const PAIR = {
  noSkillText: "A1", noEvaluation: "A1", noConfirmBtn: "A1", noTipSelect: "A1",
  noSelectStage: "A2", noToggleCancel: "A2", noAutoActivate: "A2",
  noBindingsStage: "A2", noTargetingStage: "A2",
  noPickerForward: "A2",
  noStageGuard: "A3", noActivateQueue: "A3", noAdvance: "A3", noClearPick: "A3", noSkipPick: "A3",
  noLegacyCompat: "A3",
  noDirectQuiet: "A4", noDex: "A4", noSlashUids: "A4", noFinishLog: "A4", noSkipPath: "A4", noCompactUnlock: "A4",
  noCatalog: "A5", noCheckCatalog: "A5", noDiary: "A5", noBundle: "A5", noPickerManifest: "A5",
};
const EXPECTED = Object.fromEntries(Object.keys(INJECTS).map(k => [k, [PAIR[k]]]));
if (R) { if (!INJECTS[R]) throw new Error("未知 REVERT=" + R); INJECTS[R](F); }
const has = (s, x) => s.includes(x);
let pass = 0; const red = [];
const check = (name, ok) => { if (ok) pass += 1; else red.push(name.slice(0, 2)); };
check("A1 技能描述 / 角色评价 / 提示条 / 确定按钮统一「1~4 名敌方角色各一张」且无重复点击口径",
  has(F.data, "然后指定1至4名敌方角色，各获得其一张手牌")
  && has(F.data, "同一敌人只能选一次")
  && !has(F.data, "同一敌人可重复点击再取一张")
  && has(F.controls, 'data-chelsea-phantom-confirm="1"')
  && has(F.controls, "选择1至4名敌方角色后统一发动")
  && !has(F.controls, "同一敌人可再次点击追加取牌")
  && has(F.draw, "请选择1至4名敌方角色"));
check("A2 多选阶段：挂起初始 select、点敌人选中/取消、选满自动发动、仅 select 接管敌方点击",
  has(F.draw, 'stage: "select", queue: [], index: -1')
  && has(F.skills, "if (at >= 0) { victims.splice(at, 1); return true; }")
  && has(F.skills, "if (victims.length >= maxTargets()) window.ChelseaPhantomPicker?.activate?.(state);")
  && has(F.skills, "const pickerModule = () => window.ChelseaPhantomPicker;")
  && has(F.skills, 'core.record(state, `${unit.name}选择【${victim.name}】为怪盗神影手目标')
  && has(F.bindings, 'battle.chelseaPhantomHand.stage === "select"')
  && has(F.targeting, 'battle.chelseaPhantomHand.stage === "select"')
  && has(F.bindings, 'data-chelsea-phantom-confirm'));
check("A3 统一发动 / 逐敌选牌：名单固化队列、每敌只一张、跳过无效敌人、关闭放弃不卡死、旧挂起态兼容",
  has(F.picker, "function activate(state)")
  && has(F.picker, 'prompt.stage = "pick"; prompt.queue = victims.slice(); prompt.index = -1;')
  && has(F.picker, "function advancePick(state, given)")
  && has(F.picker, "function skipPhantomPick(state)")
  && has(F.picker, "function clearPick(state, prompt)")
  && has(F.picker, "const uid = prompt.queue?.[prompt.index];")
  && has(F.picker, "    clearPick(state, prompt);\n    if (!uid)")
  && has(F.skills, 'if (prompt.stage !== "select") return false;')
  && has(F.skills, 'prompt.stage === "pick" && Array.isArray(prompt.queue)')
  && has(F.skills, "708 兼容旧挂起态（vm 夹具 / 旧档快照）")
  && has(F.responses, "window.ChelseaSkills?.skipPhantomPick?.(state)")
  && has(F.action677, "多选 / 取消")
  && has(F.selection, "多选阶段点敌方选中 / 取消"));
check("A4 结算链不回归：quiet 即时入口 / 盗贼灵巧 / 免淫气杀 / 共获得战报 / 跳过路径解锁",
  has(F.skills, "options.quiet)\n      return resolvePhantomPick")
  && has(F.skills, "afterGainCard(state, unit, victim, card);")
  && has(F.skills, "(b.chelseaPhantomSlashUids ||= []).push(card.uid)")
  && has(F.skills, "共获得${prompt.picks}张手牌")
  && has(F.draw, "b.locked = false;\n      core?.record(state, `${unit.name} 跳过怪盗神影手")
  && has(F.skills, "b.animQueue?.push({ type: \"stealCard\"")
  && has(F.compact, "hadChelseaPrompt")
  && has(F.compact, "if (eyePrompt || hadChelseaPrompt) battle.locked = false;"));
check("A5 708 实机与护栏登记 catalog / 开发日记 §708 / bundle 含新链 / 版本戳同源",
  has(F.catalog, "test-708-phantom-multi-target-live.js")
  && has(F.catalog, "check-708-phantom-multi-target.js")
  && has(F.diary, "## §708 神影手多选目标")
  && has(F.bundle, "skipPhantomPick")
  && has(F.manifest, '"chelsea-phantom-picker.js",')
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
  console.log(`708 神影手多选目标护栏  ${pass} / 5`);
  if (red.length) { console.log("RED=" + red.join()); process.exit(1); }
}
