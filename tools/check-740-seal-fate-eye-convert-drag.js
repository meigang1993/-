// 740 护栏：四项修复的产品锚点 + 专项实机矩阵 + catalog/回执，REVERT 精准打红。
const fs = require("fs"), path = require("path");
const ROOT = path.resolve(__dirname, "..");
const R = process.env.REVERT;
const F = {};
const SRC = path.join(ROOT, "src", "original");
for (const fn of fs.readdirSync(SRC).filter(x => x.endsWith(".js")))
  F[fn] = fs.readFileSync(path.join(SRC, fn), "utf8");
for (const fn of ["test-740-seal-fate-eye-convert-drag-live.js",
  "check-740-seal-fate-eye-convert-drag.js", "qa-test-catalog.js"])
  F[fn] = fs.readFileSync(path.join(ROOT, "tools", fn), "utf8");
F["diary"] = fs.readFileSync(path.join(ROOT, "docs", "开发日记.md"), "utf8");
F["agents"] = fs.readFileSync(path.join(ROOT, ".ohmyagent", "AGENTS.md"), "utf8");
F["settings"] = fs.readFileSync(path.join(ROOT, "docs", "original", "game-settings.md"), "utf8");
F["diagList"] = fs.readdirSync(path.join(ROOT, "tools"))
  .filter(x => /^_diag_740/.test(x)).join(",");
const rep = (f, name, a, b) => {
  if (!f[name].includes(a)) throw new Error("注入锚点缺失 " + name + " :: " + a.slice(0, 80));
  f[name] = f[name].replace(a, b);
};
const INJECTS = {
  noSealGuard: f => rep(f, "chelsea-draw-phase.js",
    "    if (unit.skipDrawPhase) return false;\n", ""),
  noSettleGuard: f => rep(f, "chelsea-draw-phase.js",
    "    if (unit.skipDrawPhase) { b.locked = false; return true; }\n", ""),
  noVisibleFilter: f => rep(f, "emil-core.js",
    "    && !window.BattleStatusCardRegistry?.isStatus?.(c));", ");"),
  noCostStatus: f => rep(f, "battle-card-playability-cost.js",
    "    if (CONVERSION_COST_FLAGS.some(flag => skillCard?.[flag])\n      && window.BattleStatusCardRegistry?.isStatus?.(candidate)) return false;\n", ""),
  noFateEyeGrey: f => rep(f, "ui-hand-view.js",
    "      const fateEyePickable = modes.fateEye && !card._pendingDraw && !isStatusCard;",
    "      const fateEyePickable = modes.fateEye && !card._pendingDraw;"),
  noFateEyeDisabled: f => rep(f, "ui-hand-view.js",
    "          || modes.fateEye && isStatusCard,", ","),
  noDragGuard: f => rep(f, "battle-drag-actions.js",
    "      || state.battle?.selectedSkillCard\n", ""),
  noElranaHealCost: f => rep(f, "battle-combat-targeting.js",
    "if (!selected && !canSelectHandCost(actor, b.selectedSkillCard, source, b, cardIndex)) return false; b.selectedCardIndex = selected ? null : cardIndex;",
    "b.selectedCardIndex = b.selectedCardIndex === cardIndex ? null : cardIndex;"),
  noS1: f => rep(f, "test-740-seal-fate-eye-convert-drag-live.js",
    'ck("S1 修复组', 'void 0; ck("X1'),
  noS2: f => rep(f, "test-740-seal-fate-eye-convert-drag-live.js",
    'ck("S2 命运邪眼挂起', 'void 0; ck("X2'),
  noS3: f => rep(f, "test-740-seal-fate-eye-convert-drag-live.js",
    'const CONVERSION_FLAGS = ["succubusFork", "assassinLatex", "demonPoker",',
    'const CONVERSION_FLAGS = ["__x", "assassinLatex", "demonPoker",'),
  noS3Flags: f => rep(f, "test-740-seal-fate-eye-convert-drag-live.js",
    '"emilTentacleTrap", "elranaBag", "armyOrder", "ailengBet",', '"elranaBag", "armyOrder", "ailengBet",'),
  noS4: f => rep(f, "test-740-seal-fate-eye-convert-drag-live.js",
    'ck("S4 点主动技能', 'void 0; ck("X4'),
  noS5: f => rep(f, "test-740-seal-fate-eye-convert-drag-live.js",
    'ck("S5 全程零 JS 错误', 'void 0; ck("X5'),
  noCatalog: f => rep(f, "qa-test-catalog.js",
    '"test-740-seal-fate-eye-convert-drag-live.js",', '"test-740-x-live.js",'),
  noCheckCatalog: f => rep(f, "qa-test-catalog.js",
    '"check-740-seal-fate-eye-convert-drag.js",', '"check-740-x.js",'),
  noTimeout: f => rep(f, "qa-test-catalog.js",
    '"test-740-seal-fate-eye-convert-drag-live.js": 1200,', '"test-740-x-live.js": 1200,'),
  noDiary: f => rep(f, "diary", "## §740 封魔", "## §739 补记"),
  diagLeft: f => { f["diagList"] = "_diag_740_probe.js"; },
};
if (R) { if (!INJECTS[R]) throw new Error("未知 REVERT=" + R); INJECTS[R](F); }
const has = (s, x) => s.includes(x);
let pass = 0; const red = [];
const check = (name, ok, detail) => {
  const id = name.slice(0, name.indexOf(" ")).trim();
  if (ok) pass++; else red.push(id);
  console.log(`${ok ? "✅" : "❌"} ${name}` + (!ok && detail ? `  ← ${JSON.stringify(detail).slice(0, 300)}` : ""));
};
const S = f => F[f] || "";
const L = S("test-740-seal-fate-eye-convert-drag-live.js");
const FLAGS = ["bloodPact", "idolKiss", "crazyShooting", "demonPoker",
  "succubusFork", "assassinLatex", "elranaHeal", "pakikiGlove", "ghoulBreast",
  "emilTentacleTrap", "elranaBag", "armyOrder", "ailengBet",
  "mariaHonorBlessing", "dargalisCarry"];
check("A1 740 实机为真实四项矩阵：封魔×神影手修复/对照、命运邪眼状态牌置灰、6 转换类 + 6 恢复的非转换类 + 3 花色型选牌态、主动禁拖拽及对照、S1~S5 断言齐全",
  ['ck("S1 修复组', 'ck("S1 对照组', 'ck("S2 命运邪眼挂起', 'ck("S2 状态牌不能当改判牌',
    'ck("S3 6 个真转换类', 'ck("S3 741 恢复 6 个非转换类', 'ck("S3 3 个花色型', 'ck("S3 置灰只针对状态牌', 'ck("S4 点主动技能',
    'ck("S4 未选中主动', 'ck("S5 全程零 JS 错误'].every(x => has(L, x))
  && FLAGS.every(f => has(L, '"' + f + '"'))
  && has(L, '"emilTentacleTrap", "elranaBag", "armyOrder", "ailengBet",')
  && has(L, 'const CONVERSION_FLAGS = ["succubusFork", "assassinLatex", "demonPoker",')
  && has(L, 'const RESTORED_FLAGS = ["bloodPact", "elranaHeal", "elranaBag", "ailengBet",')
  && has(L, "window.BattleStatusCards.apply(st,")
  && has(L, "window.EmilFateEye.offer(window.state, B, status")
  && has(L, "window.BattleSystem.canSelectHandCost(E, b.selectedSkillCard, stun, b, si)")
  && has(L, 'new PointerEvent("pointerdown"')
  && has(L, "for (const control of [false, true])")
  && has(L, "const drag = async (active)"),
  { flags: FLAGS.filter(f => !has(L, '"' + f + '"')),
    s1: has(L, 'ck("S1 修复组'), s3: has(L, 'ck("S3 15 个转换类'),
    s4: has(L, 'ck("S4 点主动技能'), s5: has(L, 'ck("S5 全程零 JS 错误') });
check("A2 产品源码 6 文件 8 处锚点：封魔跳过摸牌不询问 + settle 纵深、命运邪眼可见牌排状态牌、741 转换代价收窄判据、UI 置灰、主动禁拖拽、elranaHeal 补判",
  has(S("chelsea-draw-phase.js"), "    if (unit.skipDrawPhase) return false;")
  && has(S("chelsea-draw-phase.js"), "if (unit.skipDrawPhase) { b.locked = false; return true; }")
  && has(S("emil-core.js"), "!window.BattleStatusCardRegistry?.isStatus?.(c)")
  && has(S("battle-card-playability-cost.js"),
    "if (CONVERSION_COST_FLAGS.some(flag => skillCard?.[flag])")
  && has(S("ui-hand-view.js"),
    "const fateEyePickable = modes.fateEye && !card._pendingDraw && !isStatusCard;")
  && has(S("ui-hand-view.js"), "|| modes.fateEye && isStatusCard,")
  && has(S("battle-drag-actions.js"), "|| state.battle?.selectedSkillCard\n")
  && has(S("battle-combat-targeting.js"),
    "if (!selected && !canSelectHandCost(actor, b.selectedSkillCard, source, b, cardIndex)) return false; b.selectedCardIndex = selected ? null : cardIndex;")
  && has(S("battle-status-card-registry.js"), "若结果为红色，跳过摸牌阶段，且本回合无法摸牌"),
  { seal: has(S("chelsea-draw-phase.js"), "    if (unit.skipDrawPhase) return false;"),
    settle: has(S("chelsea-draw-phase.js"), "if (unit.skipDrawPhase) { b.locked = false; return true; }"),
    visible: has(S("emil-core.js"), "!window.BattleStatusCardRegistry?.isStatus?.(c)"),
    cost: has(S("battle-card-playability-cost.js"), "if (CONVERSION_COST_FLAGS.some(flag => skillCard?.[flag])"),
    grey: has(S("ui-hand-view.js"), "const fateEyePickable = modes.fateEye && !card._pendingDraw && !isStatusCard;"),
    disabled: has(S("ui-hand-view.js"), "|| modes.fateEye && isStatusCard,"),
    drag: has(S("battle-drag-actions.js"), "|| state.battle?.selectedSkillCard\n"),
    heal: has(S("battle-combat-targeting.js"), "if (!selected && !canSelectHandCost(actor, b.selectedSkillCard, source, b, cardIndex))") });
check("A3 catalog 登记两项与 timeout、开发日记 §740、AGENTS/英文契约回执、无 740 临时诊断残留",
  has(S("qa-test-catalog.js"), '"test-740-seal-fate-eye-convert-drag-live.js",')
  && has(S("qa-test-catalog.js"), '"check-740-seal-fate-eye-convert-drag.js",')
  && has(S("qa-test-catalog.js"), '"test-740-seal-fate-eye-convert-drag-live.js": 1200')
  && has(F.diary, "## §740 封魔")
  && has(F.agents, "740 封魔")
  && has(F.settings, "740 seal")
  && !F.diagList,
  { catalog: has(S("qa-test-catalog.js"), '"check-740-seal-fate-eye-convert-drag.js",'),
    diary: has(F.diary, "## §740 封魔"), diag: F.diagList });
console.log(`\n740 封魔/命运邪眼/转换类置灰/主动禁拖拽 护栏  ${pass} / ${pass + red.length}` + (red.length ? `  RED=[${red.join(", ")}]` : ""));
if (R) {
  const want = { A1: ["noS1", "noS2", "noS3", "noS3Flags", "noS4", "noS5"],
    A2: ["noSealGuard", "noSettleGuard", "noVisibleFilter", "noCostStatus",
      "noFateEyeGrey", "noFateEyeDisabled", "noDragGuard", "noElranaHealCost"],
    A3: ["noCatalog", "noCheckCatalog", "noTimeout", "noDiary", "diagLeft"] };
  const expect = Object.entries(want).find(([, ks]) => ks.includes(R))?.[0];
  const ok = red.length === 1 && red[0] === expect;
  console.log(ok ? "PRECISE_OK" : `PRECISE_FAIL want=${expect}`);
  if (!ok) process.exitCode = 1;
} else if (red.length) process.exitCode = 1;
