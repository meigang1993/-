// 741 护栏：全卡牌实际效果 + 选牌态收窄修复的产品锚点 / 专项实机矩阵 / catalog 与回执，
// REVERT 注入精准打红。
const fs = require("fs"), path = require("path");
const ROOT = path.resolve(__dirname, "..");
const R = process.env.REVERT;
const F = {};
const SRC = path.join(ROOT, "src", "original");
for (const fn of fs.readdirSync(SRC).filter(x => x.endsWith(".js")))
  F[fn] = fs.readFileSync(path.join(SRC, fn), "utf8");
for (const fn of ["test-741-card-effects-scope-live.js",
  "check-741-card-effects-scope.js", "qa-test-catalog.js"])
  F[fn] = fs.readFileSync(path.join(ROOT, "tools", fn), "utf8");
F.diary = fs.readFileSync(path.join(ROOT, "docs", "开发日记.md"), "utf8");
F.agents = fs.readFileSync(path.join(ROOT, ".ohmyagent", "AGENTS.md"), "utf8");
F.settings = fs.readFileSync(path.join(ROOT, "docs", "original", "game-settings.md"), "utf8");
F.diagList = fs.readdirSync(path.join(ROOT, "tools"))
  .filter(x => /^_diag_741|^test-741-all-card-effects/.test(x)).join(",");
const rep = (f, name, a, b) => {
  if (!f[name].includes(a)) throw new Error("注入锚点缺失 " + name + " :: " + a.slice(0, 90));
  f[name] = f[name].replace(a, b);
};
const INJECTS = {
  noNarrow: f => rep(f, "battle-card-playability-cost.js",
    'if (CONVERSION_COST_FLAGS.some(flag => skillCard?.[flag])\n      && window.BattleStatusCardRegistry?.isStatus?.(candidate)) return false;',
    'if (window.BattleStatusCardRegistry?.isStatus?.(candidate)) return false;'), // 退回 740 通用早退
  noFlags: f => rep(f, "battle-card-playability-cost.js",
    'const CONVERSION_COST_FLAGS = ["succubusFork", "assassinLatex", "demonPoker",',
    'const CONVERSION_COST_FLAGS = ["__x", "assassinLatex", "demonPoker",'),
  noS1a: f => rep(f, "test-741-card-effects-scope-live.js",
    'ck("S1 全部 72 张图鉴卡牌真实 useCard', 'void 0; ck("X1a'),
  noS1b: f => rep(f, "test-741-card-effects-scope-live.js",
    'ck("S1 全部卡牌实际效果生效', 'void 0; ck("X1b'),
  noS2a: f => rep(f, "test-741-card-effects-scope-live.js",
    'ck("S2 6 个真转换类', 'void 0; ck("X2a'),
  noS2b: f => rep(f, "test-741-card-effects-scope-live.js",
    'ck("S2 741 恢复 6 个非转换类', 'void 0; ck("X2b'),
  noS2c: f => rep(f, "test-741-card-effects-scope-live.js",
    'ck("S2 3 个花色型', 'void 0; ck("X2c'),
  noS3a: f => rep(f, "test-741-card-effects-scope-live.js",
    'ck("S3 741 修复态', 'void 0; ck("X3a'),
  noS3b: f => rep(f, "test-741-card-effects-scope-live.js",
    'ck("S3 740 通用早退对照组', 'void 0; ck("X3b'),
  noS3Skills: f => rep(f, "test-741-card-effects-scope-live.js",
    '{ name: "热血契约", flag: "bloodPact" },', '{ name: "__x", flag: "bloodPact" },'),
  noS5: f => rep(f, "test-741-card-effects-scope-live.js",
    'ck("S5 零 JS 错误', 'void 0; ck("X5'),
  noCatalog: f => rep(f, "qa-test-catalog.js",
    '"test-741-card-effects-scope-live.js",', '"test-741-x-live.js",'),
  noCheckCatalog: f => rep(f, "qa-test-catalog.js",
    '"check-741-card-effects-scope.js",', '"check-741-x.js",'),
  noTimeout: f => rep(f, "qa-test-catalog.js",
    '"test-741-card-effects-scope-live.js": 1200,', '"test-741-x-live.js": 1200,'),
  noDiary: f => rep(f, "diary", "## §741 全卡牌实际效果", "## §740 补记"),
  diagLeft: f => { f.diagList = "_diag_741_probe.js"; },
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
const L = S("test-741-card-effects-scope-live.js");
const ASSERTIONS = ['ck("S1 全部 72 张图鉴卡牌真实 useCard', 'ck("S1 全部卡牌实际效果生效',
  'ck("S2 6 个真转换类', 'ck("S2 741 恢复 6 个非转换类', 'ck("S2 3 个花色型',
  'ck("S3 741 修复态', 'ck("S3 740 通用早退对照组', 'ck("S5 零 JS 错误'];
const FLAGS = ["bloodPact", "idolKiss", "crazyShooting", "demonPoker",
  "succubusFork", "assassinLatex", "elranaHeal", "pakikiGlove", "ghoulBreast",
  "emilTentacleTrap", "elranaBag", "armyOrder", "ailengBet",
  "mariaHonorBlessing", "dargalisCarry"];
check("A1 741 实机为真实全卡牌矩阵：72 张 useCard + 15 选牌态 × 状态牌/普通牌 + 6 技能 UI 置灰对照 + 8 条断言 + 零 JS 错误",
  ASSERTIONS.every(x => has(L, x)) && FLAGS.every(f => has(L, '"' + f + '"'))
  && has(L, "W.BattleSystem.useCard(st, A, target, card)")
  && has(L, "const old740 = (a, s, c, bb, i) =>")
  && has(L, "if (window.BattleStatusCardRegistry?.isStatus?.(c)) return false;")
  && has(L, 'const CONVERSION = ["succubusFork", "assassinLatex", "demonPoker",')
  && has(L, 'const RESTORED = ["bloodPact", "elranaHeal", "elranaBag", "ailengBet",')
  && has(L, '{ name: "热血契约", flag: "bloodPact" }')
  && has(L, 'W.BattleSystem.canSelectHandCost = control ? old740 : realCost')
  && has(L, "statusNode.click()")
  && has(L, 'statusDisabled = !!statusNode?.classList.contains("disabled")'),
  { assertions: ASSERTIONS.filter(x => !has(L, x)), flags: FLAGS.filter(f => !has(L, '"' + f + '"')) });
check("A2 产品源码单点锚点：741 转换类清单 + 收窄判据，740 其余修复锚点不动",
  has(S("battle-card-playability-cost.js"),
    'const CONVERSION_COST_FLAGS = ["succubusFork", "assassinLatex", "demonPoker",')
  && has(S("battle-card-playability-cost.js"),
    "if (CONVERSION_COST_FLAGS.some(flag => skillCard?.[flag])")
  && !has(S("battle-card-playability-cost.js"),
    "if (window.BattleStatusCardRegistry?.isStatus?.(candidate)) return false;")
  && has(S("chelsea-draw-phase.js"), "if (unit.skipDrawPhase) return false;")
  && has(S("emil-core.js"), "!window.BattleStatusCardRegistry?.isStatus?.(c)")
  && has(S("ui-hand-view.js"), "|| modes.fateEye && isStatusCard,")
  && has(S("battle-drag-actions.js"), "|| state.battle?.selectedSkillCard")
  && has(S("battle-combat-targeting.js"),
    "if (!selected && !canSelectHandCost(actor, b.selectedSkillCard, source, b, cardIndex)) return false;"),
  { narrow: has(S("battle-card-playability-cost.js"), "if (CONVERSION_COST_FLAGS.some(flag => skillCard?.[flag])"),
    old740: has(S("battle-card-playability-cost.js"), "if (window.BattleStatusCardRegistry?.isStatus?.(candidate)) return false;") });
check("A3 catalog 登记两项与 timeout、开发日记 §741、AGENTS/英文契约回执、无 741 临时诊断残留",
  has(S("qa-test-catalog.js"), '"test-741-card-effects-scope-live.js",')
  && has(S("qa-test-catalog.js"), '"check-741-card-effects-scope.js",')
  && has(S("qa-test-catalog.js"), '"test-741-card-effects-scope-live.js": 1200')
  && has(F.diary, "## §741 全卡牌实际效果")
  && has(F.agents, "741 收窄修复")
  && has(F.settings, "741 narrowing")
  && !F.diagList,
  { catalog: has(S("qa-test-catalog.js"), '"check-741-card-effects-scope.js",'),
    diary: has(F.diary, "## §741 全卡牌实际效果"), diag: F.diagList });
console.log(`\n741 全卡牌实际效果 + 选牌态收窄 护栏  ${pass} / ${pass + red.length}` + (red.length ? `  RED=[${red.join(", ")}]` : ""));
if (R) {
  const want = { A1: ["noS1a", "noS1b", "noS2a", "noS2b", "noS2c", "noS3a", "noS3b", "noS3Skills", "noS5"],
    A2: ["noNarrow", "noFlags"],
    A3: ["noCatalog", "noCheckCatalog", "noTimeout", "noDiary", "diagLeft"] };
  const expect = Object.entries(want).find(([, ks]) => ks.includes(R))?.[0];
  const ok = red.length === 1 && red[0] === expect;
  console.log(ok ? "PRECISE_OK" : `PRECISE_FAIL want=${expect}`);
  if (!ok) process.exitCode = 1;
} else if (red.length) process.exitCode = 1;
