// 743 护栏：虚拟牌类 / 临时牌类技能与饰品效果一致性实机矩阵、742 覆盖锚点、
// catalog 与三处回执，REVERT 注入精准打红。
const fs = require("fs"), path = require("path");
const ROOT = path.resolve(__dirname, "..");
const R = process.env.REVERT;
const F = {};
const SRC = path.join(ROOT, "src", "original");
for (const fn of fs.readdirSync(SRC).filter(x => x.endsWith(".js")))
  F[fn] = fs.readFileSync(path.join(SRC, fn), "utf8");
for (const fn of ["test-743-virtual-temp-card-effects-live.js",
  "check-743-virtual-temp-card-effects.js", "qa-test-catalog.js"])
  F[fn] = fs.readFileSync(path.join(ROOT, "tools", fn), "utf8");
F.diary = fs.readFileSync(path.join(ROOT, "docs", "开发日记.md"), "utf8");
F.agents = fs.readFileSync(path.join(ROOT, ".ohmyagent", "AGENTS.md"), "utf8");
F.settings = fs.readFileSync(path.join(ROOT, "docs", "original", "game-settings.md"), "utf8");
F.diagList = fs.readdirSync(path.join(ROOT, "tools"))
  .filter(x => /^_diag_743/.test(x)).join(",");
const rep = (f, name, a, b) => {
  if (!f[name].includes(a)) throw new Error("注入锚点缺失 " + name + " :: " + a.slice(0, 90));
  f[name] = f[name].replace(a, b);
};
const INJECTS = {
  noVirtualInit: f => rep(f, "battle-combat-attack-flow.js",
    "else if (deps.isKillCard(card) && card.virtual) initRepeats(card);",
    "// 743 reverted"),
  noInitFn: f => rep(f, "battle-combat-attack-flow.js",
    "function initRepeats(card) {", "function initRepeats_unused(card) {"),
  noA1: f => rep(f, "test-743-virtual-temp-card-effects-live.js",
    'ck("A 33 个虚拟/临时牌生成器', 'void 0; ck("XA1'),
  noA2: f => rep(f, "test-743-virtual-temp-card-effects-live.js",
    'ck("A 全部虚拟牌类技能/饰品', 'void 0; ck("XA2'),
  noA3: f => rep(f, "test-743-virtual-temp-card-effects-live.js",
    'ck("A 全部临时牌类技能/饰品', 'void 0; ck("XA3'),
  noB: f => rep(f, "test-743-virtual-temp-card-effects-live.js",
    'ck("B 渴血杀戮 28 张虚拟杀', 'void 0; ck("XB'),
  noC: f => rep(f, "test-743-virtual-temp-card-effects-live.js",
    'ck("C 742 修复覆盖两类生成物', 'void 0; ck("XC'),
  noD: f => rep(f, "test-743-virtual-temp-card-effects-live.js",
    'ck("D 手牌数口径例外登记', 'void 0; ck("XD'),
  noE: f => rep(f, "test-743-virtual-temp-card-effects-live.js",
    'ck("E 741 转换类选牌态收窄回归', 'void 0; ck("XE'),
  noSpecs: f => rep(f, "test-743-virtual-temp-card-effects-live.js",
    "W.MieryulaSkills.slashPool(st)", "[]"),
  noMatrix: f => rep(f, "test-743-virtual-temp-card-effects-live.js",
    "const CL = (b, x) => C.clean(b, x);", "const CL_unused = (b, x) => C.clean(b, x);"),
  noPool: f => rep(f, "test-743-virtual-temp-card-effects-live.js",
    "W.WendySkills.tutorPool(st)", "[]"),
  noControl: f => rep(f, "test-743-virtual-temp-card-effects-live.js",
    "const reverted = FE(\"双重打杀\", { suit: \"♦\", ...BLOOD }); reverted.fixedRepeats = 0;",
    "const reverted = FE(\"双重打杀\", { suit: \"♦\", ...BLOOD });"),
  noCatalog: f => rep(f, "qa-test-catalog.js",
    '"test-743-virtual-temp-card-effects-live.js",', '"test-743-x-live.js",'),
  noCheckCatalog: f => rep(f, "qa-test-catalog.js",
    '"check-743-virtual-temp-card-effects.js",', '"check-743-x.js",'),
  noTimeout: f => rep(f, "qa-test-catalog.js",
    '"test-743-virtual-temp-card-effects-live.js": 1800,', '"test-743-x-live.js": 1800,'),
  noDiary: f => rep(f, "diary", "## §743 全部虚拟牌类", "## §742 补记"),
  diagLeft: f => { f.diagList = "_diag_743_probe.js"; },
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
const L = S("test-743-virtual-temp-card-effects-live.js");
const ASSERTIONS = ['ck("A 33 个虚拟/临时牌生成器', 'ck("A 全部虚拟牌类技能/饰品',
  'ck("A 全部临时牌类技能/饰品', 'ck("B 渴血杀戮 28 张虚拟杀',
  'ck("C 742 修复覆盖两类生成物', 'ck("D 手牌数口径例外登记',
  'ck("E 741 转换类选牌态收窄回归'];
const GENERATORS = ["渴血杀戮", "血色刺伞", "疯狂屠戮", "妖刀村雨", "控神魔眼",
  "神速飞剑", "神速之袭", "刺刀AK47反击", "终焉回旋斩", "无限暗刃", "歼灭模式",
  "机尾机枪", "幻影剑舞", "拷贝魔眼(虚拟杀)", "解答迷惑", "拷贝魔眼(临时)",
  "杀欲窥视", "龙眼双刃斧", "影舞步", "红缨连鬼斩", "淫气改造", "外神之眼",
  "百眼魅魔", "螺旋桨", "偷袭", "混乱", "群尸齐攻"];
check("A1 743 实机为真实全生成物矩阵：33 生成器 + 28 虚拟杀 + 22 临时战术 × 实体原牌基准 + 742 对照 + 7 条断言",
  ASSERTIONS.every(x => has(L, x)) && GENERATORS.every(g => has(L, '"' + g + '"'))
  && has(L, "const FE = (n, x) => C.fromEntity(n, x);")
  && has(L, "const CP = (b, x) => C.copyPlayable(b, x);")
  && has(L, "const CL = (b, x) => C.clean(b, x);")
  && has(L, "W.MieryulaSkills.slashPool(st)")
  && has(L, "W.WendySkills.tutorPool(st)")
  && has(L, "W.BattleSystem.useVirtualKill(st, A, F[0], card)")
  && has(L, "reverted.fixedRepeats = 0")
  && has(L, "const HAND_COUNT = [\"魔之连杀\", \"拼杀\"]")
  && has(L, "matrix.length === 33"),
  { assertions: ASSERTIONS.filter(x => !has(L, x)), gen: GENERATORS.filter(g => !has(L, '"' + g + '"')) });
check("A2 产品源码锚点：742 initRepeats 覆盖虚拟与临时两类（虚拟分支初始化 + spendIntent 复用），741 收窄不动",
  has(S("battle-combat-attack-flow.js"), "function initRepeats(card) {")
  && has(S("battle-combat-attack-flow.js"),
    "else if (deps.isKillCard(card) && card.virtual) initRepeats(card);")
  && has(S("battle-combat-attack-flow.js"), "    initRepeats(card);")
  && has(S("battle-combat-attack-flow.js"),
    "if (deps.isKillCard(card) && !card.virtual) spendIntent(state, actor, card);")
  && has(S("card-utils.js"), "function copyPlayable(card, extra = {})")
  && has(S("card-utils.js"), "function cloneEntity(name, extra = {}) {")
  && has(S("battle-card-playability-cost.js"),
    "const CONVERSION_COST_FLAGS = [\"succubusFork\", \"assassinLatex\", \"demonPoker\","),
  { init: has(S("battle-combat-attack-flow.js"), "function initRepeats(card) {"),
    virtual: has(S("battle-combat-attack-flow.js"), "else if (deps.isKillCard(card) && card.virtual) initRepeats(card);") });
check("A3 catalog 登记两项与 timeout、开发日记 §743、AGENTS/英文契约回执、无 743 临时诊断残留",
  has(S("qa-test-catalog.js"), '"test-743-virtual-temp-card-effects-live.js",')
  && has(S("qa-test-catalog.js"), '"check-743-virtual-temp-card-effects.js",')
  && has(S("qa-test-catalog.js"), '"test-743-virtual-temp-card-effects-live.js": 1800')
  && has(F.diary, "## §743 全部虚拟牌类")
  && has(F.agents, "743 全量复查")
  && has(F.settings, "743 full audit")
  && !F.diagList,
  { catalog: has(S("qa-test-catalog.js"), '"check-743-virtual-temp-card-effects.js",'),
    diary: has(F.diary, "## §743 全部虚拟牌类"), diag: F.diagList });
console.log(`\n743 虚拟/临时牌生成物效果一致性 护栏  ${pass} / ${pass + red.length}` + (red.length ? `  RED=[${red.join(", ")}]` : ""));
if (R) {
  const want = { A1: ["noA1", "noA2", "noA3", "noB", "noC", "noD", "noE", "noSpecs", "noMatrix", "noPool", "noControl"],
    A2: ["noVirtualInit", "noInitFn"],
    A3: ["noCatalog", "noCheckCatalog", "noTimeout", "noDiary", "diagLeft"] };
  const expect = Object.entries(want).find(([, ks]) => ks.includes(R))?.[0];
  const ok = red.length === 1 && red[0] === expect;
  console.log(ok ? "PRECISE_OK" : `PRECISE_FAIL want=${expect}`);
  if (!ok) process.exitCode = 1;
} else if (red.length) process.exitCode = 1;
