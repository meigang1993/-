// 742 护栏：渴血杀戮 ×【双重打杀】效果/描述一致性修复锚点、专项实机矩阵、
// catalog 与三处回执，REVERT 注入精准打红。
const fs = require("fs"), path = require("path");
const ROOT = path.resolve(__dirname, "..");
const R = process.env.REVERT;
const F = {};
const SRC = path.join(ROOT, "src", "original");
for (const fn of fs.readdirSync(SRC).filter(x => x.endsWith(".js")))
  F[fn] = fs.readFileSync(path.join(SRC, fn), "utf8");
for (const fn of ["test-742-virtual-slash-repeat-counts-live.js",
  "check-742-virtual-slash-repeat-counts.js", "qa-test-catalog.js"])
  F[fn] = fs.readFileSync(path.join(ROOT, "tools", fn), "utf8");
F.diary = fs.readFileSync(path.join(ROOT, "docs", "开发日记.md"), "utf8");
F.agents = fs.readFileSync(path.join(ROOT, ".ohmyagent", "AGENTS.md"), "utf8");
F.settings = fs.readFileSync(path.join(ROOT, "docs", "original", "game-settings.md"), "utf8");
F.diagList = fs.readdirSync(path.join(ROOT, "tools"))
  .filter(x => /^_diag_742/.test(x)).join(",");
const rep = (f, name, a, b) => {
  if (!f[name].includes(a)) throw new Error("注入锚点缺失 " + name + " :: " + a.slice(0, 90));
  f[name] = f[name].replace(a, b);
};
const INJECTS = {
  noVirtualInit: f => rep(f, "battle-combat-attack-flow.js",
    "else if (deps.isKillCard(card) && card.virtual) initRepeats(card);",
    "// 742 reverted"),
  noInitFn: f => rep(f, "battle-combat-attack-flow.js",
    "function initRepeats(card) {", "function initRepeats_unused(card) {"),
  noSpendInit: f => rep(f, "battle-combat-attack-flow.js",
    "    initRepeats(card);", "    card.gatlingRepeats = 1;"),
  noA1: f => rep(f, "test-742-virtual-slash-repeat-counts-live.js",
    'ck("A 渴血杀戮真实 DOM 链', 'void 0; ck("XA1'),
  noA2: f => rep(f, "test-742-virtual-slash-repeat-counts-live.js",
    'ck("A 对照组精确复现旧 BUG', 'void 0; ck("XA2'),
  noB: f => rep(f, "test-742-virtual-slash-repeat-counts-live.js",
    'ck("B 渴血杀戮可选的全部杀牌名', 'void 0; ck("XB'),
  noC: f => rep(f, "test-742-virtual-slash-repeat-counts-live.js",
    'ck("C 描述含「连续2次」', 'void 0; ck("XC'),
  noD: f => rep(f, "test-742-virtual-slash-repeat-counts-live.js",
    'ck("D 741 转换类选牌态收窄回归', 'void 0; ck("XD'),
  noE: f => rep(f, "test-742-virtual-slash-repeat-counts-live.js",
    'ck("E 零 JS 错误', 'void 0; ck("XE'),
  noMatrix: f => rep(f, "test-742-virtual-slash-repeat-counts-live.js",
    'W.MieryulaSkills.useBloodthirstVirtual(st, F[0].uid,',
    'W.MieryulaSkills.useBloodthirstVirtual (st, F[0].uid,'),
  noDomChain: f => rep(f, "test-742-virtual-slash-repeat-counts-live.js",
    'const opt = opts.find(e => e.dataset.mieryulaSlash === "双重打杀");',
    'const opt = null;'),
  noCatalog: f => rep(f, "qa-test-catalog.js",
    '"test-742-virtual-slash-repeat-counts-live.js",', '"test-742-x-live.js",'),
  noCheckCatalog: f => rep(f, "qa-test-catalog.js",
    '"check-742-virtual-slash-repeat-counts.js",', '"check-742-x.js",'),
  noTimeout: f => rep(f, "qa-test-catalog.js",
    '"test-742-virtual-slash-repeat-counts-live.js": 1200,', '"test-742-x-live.js": 1200,'),
  noDiary: f => rep(f, "diary", "## §742 卡牌效果与描述不一致", "## §741 补记"),
  diagLeft: f => { f.diagList = "_diag_742_probe.js"; },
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
const L = S("test-742-virtual-slash-repeat-counts-live.js");
const ASSERTIONS = ['ck("A 渴血杀戮真实 DOM 链', 'ck("A 对照组精确复现旧 BUG',
  'ck("B 渴血杀戮可选的全部杀牌名', 'ck("C 描述含「连续2次」',
  'ck("D 741 转换类选牌态收窄回归', 'ck("E 零 JS 错误'];
check("A1 742 实机为真实矩阵：渴血杀戮 DOM 链 + 28 张杀牌名实体/虚拟段数 + 疯狂刺刀次数基准 + 741 回归 + 6 条断言",
  ASSERTIONS.every(x => has(L, x))
  && has(L, "W.MieryulaSkills.useBloodthirstVirtual(st, F[0].uid,")
  && has(L, 'const opt = opts.find(e => e.dataset.mieryulaSlash === "双重打杀");')
  && has(L, 'document.querySelector(`[data-target="${F[0].uid}"]`)?.click()')
  && has(L, "for (const mode of [\"entity\", \"virtual\"])")
  && has(L, "W.BattleSystem.useVirtualKill(st, A, F[0], c)")
  && has(L, "R.names =") === false
  && has(L, "W.MieryulaSkills?.availableSlashNames?.")
  && has(L, "R.bayonet =")
  && has(L, "R.scopeFlags ="),
  { assertions: ASSERTIONS.filter(x => !has(L, x)) });
check("A2 产品源码单点锚点：initRepeats 抽出 + 虚拟杀牌分支初始化（不扣淫气不加 combo）",
  has(S("battle-combat-attack-flow.js"), "function initRepeats(card) {")
  && has(S("battle-combat-attack-flow.js"),
    "card.gatlingRepeats = card.gatlingRepeats || card.fixedRepeats || 1;")
  && has(S("battle-combat-attack-flow.js"),
    "else if (deps.isKillCard(card) && card.virtual) initRepeats(card);")
  && has(S("battle-combat-attack-flow.js"), "    initRepeats(card);")
  && has(S("battle-combat-attack-flow.js"), "if (deps.isKillCard(card) && !card.virtual) spendIntent(state, actor, card);")
  && has(S("battle-combat-card-playability-cost.js") || S("battle-card-playability-cost.js"),
    "const CONVERSION_COST_FLAGS = [\"succubusFork\", \"assassinLatex\", \"demonPoker\","),
  { init: has(S("battle-combat-attack-flow.js"), "function initRepeats(card) {"),
    virtual: has(S("battle-combat-attack-flow.js"), "else if (deps.isKillCard(card) && card.virtual) initRepeats(card);") });
check("A3 catalog 登记两项与 timeout、开发日记 §741/§742、AGENTS/英文契约回执、无 742 临时诊断残留",
  has(S("qa-test-catalog.js"), '"test-742-virtual-slash-repeat-counts-live.js",')
  && has(S("qa-test-catalog.js"), '"check-742-virtual-slash-repeat-counts.js",')
  && has(S("qa-test-catalog.js"), '"test-742-virtual-slash-repeat-counts-live.js": 1200')
  && has(F.diary, "## §742 卡牌效果与描述不一致")
  && has(F.diary, "## §741 全卡牌实际效果排查")
  && has(F.agents, "742 卡牌效果与描述不一致")
  && has(F.settings, "742 effect-vs-description mismatch")
  && !F.diagList,
  { catalog: has(S("qa-test-catalog.js"), '"check-742-virtual-slash-repeat-counts.js",'),
    diary: has(F.diary, "## §742 卡牌效果与描述不一致"), diag: F.diagList });
console.log(`\n742 效果/描述次数一致性 护栏  ${pass} / ${pass + red.length}` + (red.length ? `  RED=[${red.join(", ")}]` : ""));
if (R) {
  const want = { A1: ["noA1", "noA2", "noB", "noC", "noD", "noE", "noMatrix", "noDomChain"],
    A2: ["noVirtualInit", "noInitFn", "noSpendInit"],
    A3: ["noCatalog", "noCheckCatalog", "noTimeout", "noDiary", "diagLeft"] };
  const expect = Object.entries(want).find(([, ks]) => ks.includes(R))?.[0];
  const ok = red.length === 1 && red[0] === expect;
  console.log(ok ? "PRECISE_OK" : `PRECISE_FAIL want=${expect}`);
  if (!ok) process.exitCode = 1;
} else if (red.length) process.exitCode = 1;
