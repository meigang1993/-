// 744 护栏：诺诺卡【模仿之音】实体牌补牌口径 /【偶像之吻】任意牌（排除状态牌）/
// 【萌虎跑跑】按生效后来源交牌 / 伤害来源类技能矩阵复核；实机断言、源码锚点、
// catalog 与三处回执齐全，REVERT 注入精准打红。
const fs = require("fs"), path = require("path");
const ROOT = path.resolve(__dirname, "..");
const R = process.env.REVERT;
const F = {};
const SRC = path.join(ROOT, "src", "original");
for (const fn of fs.readdirSync(SRC).filter(x => x.endsWith(".js")))
  F[fn] = fs.readFileSync(path.join(SRC, fn), "utf8");
for (const fn of ["test-744-nonoka-skills-live.js", "check-744-nonoka-skills.js",
  "qa-test-catalog.js"])
  F[fn] = fs.readFileSync(path.join(ROOT, "tools", fn), "utf8");
F.diary = fs.readFileSync(path.join(ROOT, "docs", "开发日记.md"), "utf8");
F.agents = fs.readFileSync(path.join(ROOT, ".ohmyagent", "AGENTS.md"), "utf8");
F.settings = fs.readFileSync(path.join(ROOT, "docs", "original", "game-settings.md"), "utf8");
F.chars = fs.readFileSync(path.join(ROOT, "docs", "03-角色与角色技能.txt"), "utf8");
F.rebuild = fs.readFileSync(path.join(ROOT, "docs", "deepseek-rebuild", "02-characters.md"), "utf8");
F.battleSkills = fs.readFileSync(path.join(ROOT, "publish", "bundles", "battle-skills.min.js"), "utf8");
F.startup = fs.readFileSync(path.join(ROOT, "publish", "bundles", "startup.min.js"), "utf8");
F.battleUI = fs.readFileSync(path.join(ROOT, "publish", "bundles", "battle-ui.min.js"), "utf8");
F.battleRules = fs.readFileSync(path.join(ROOT, "publish", "bundles", "battle-rules.min.js"), "utf8");
F.diagList = fs.readdirSync(path.join(ROOT, "tools"))
  .filter(x => /^_diag_744/.test(x)).join(",");
const rep = (f, name, a, b) => {
  if (!f[name].includes(a)) throw new Error("注入锚点缺失 " + name + " :: " + a.slice(0, 90));
  f[name] = f[name].replace(a, b);
};
const INJECTS = {
  noEntityGuardPlayed: f => rep(f, "nonoka-loki-skills.js",
    "    if (isEntityCard(card)) triggerMimic(state, actor, deps);\n  }\n  function afterCardResponded",
    "    triggerMimic(state, actor, deps);\n  }\n  function afterCardResponded"),
  noEntityGuardResponded: f => rep(f, "nonoka-loki-skills.js",
    "    if (isEntityCard(card)) triggerMimic(state, actor, deps);\n  }\n  function triggerMimic",
    "    triggerMimic(state, actor, deps);\n  }\n  function triggerMimic"),
  noEntityDesc: f => rep(f, "data-characters-core.js",
    "该角色每使用或打出1张实体牌后", "该角色每使用或打出1张牌后"),
  noAnyCost: f => rep(f, "nonoka-loki-skills.js",
    "|| window.BattleStatusCardRegistry?.isStatus?.(cost)) return true;",
    "|| cost.suit !== \"♥\") return true;"),
  noCostSelect: f => rep(f, "battle-card-playability-cost.js",
    "if (skillCard?.idolKiss) return !window.BattleStatusCardRegistry?.isStatus?.(candidate);",
    "if (skillCard?.idolKiss) return candidate.suit === \"♥\";"),
  noHandGray: f => rep(f, "battle-card-playability-hand.js",
    "if (card.idolKiss && !actor.hand.some(item => !item._pendingDraw && !window.BattleStatusCardRegistry?.isStatus?.(item))) return true;",
    "if (card.idolKiss && !actor.hand.some(item => item.suit === \"♥\" && !item._pendingDraw)) return true;"),
  noAnyNonStatus: f => rep(f, "character-skill-access.js",
    "if (kind === \"anyNonStatus\") return !window.BattleStatusCardRegistry?.isStatus?.(cost);",
    "if (kind === \"anyNonStatus\") return cost.suit === \"♥\";"),
  noAllowKillSource: f => rep(f, "battle-damage-resolution.js",
    "state, window.NonokaLokiSkills?.sourceActor?.(state.battle, actor, card) || actor, target, card)",
    "state, actor, target, card)"),
  noTip: f => rep(f, "ui-selection-tip.js",
    "选择任意一张手牌（状态牌除外），再指定我方其他角色发动偶像之吻", "选择一张♥红桃手牌发动偶像之吻"),
  noSettings: f => rep(f, "settings",
    "【模仿之音】补牌只在该角色使用或打出 1 张实体牌后触发", "【模仿之音】补牌与实体牌无关"),
  noA1: f => rep(f, "test-744-nonoka-skills-live.js", 'ck("A 模仿之音补牌新口径', 'void 0; ck("XA1'),
  noA2: f => rep(f, "test-744-nonoka-skills-live.js", 'ck("A 打出响应牌同口径', 'void 0; ck("XA2'),
  noB1: f => rep(f, "test-744-nonoka-skills-live.js", 'ck("B 偶像之吻弃任意花色', 'void 0; ck("XB1'),
  noB2: f => rep(f, "test-744-nonoka-skills-live.js", 'ck("B 状态牌在 UI', 'void 0; ck("XB2'),
  noB3: f => rep(f, "test-744-nonoka-skills-live.js", 'ck("B 选牌提示不再限定红桃', 'void 0; ck("XB3'),
  noC: f => rep(f, "test-744-nonoka-skills-live.js", 'ck("C 萌虎跑跑修复', 'void 0; ck("XC'),
  noD: f => rep(f, "test-744-nonoka-skills-live.js", 'ck("D 伤害来源类技能矩阵', 'void 0; ck("XD'),
  noE: f => rep(f, "test-744-nonoka-skills-live.js", 'ck("E 零 JS 错误', 'void 0; ck("XE'),
  noRealChain: f => rep(f, "test-744-nonoka-skills-live.js",
    "W.BattleSystem.useCard(st, P, E[1], slash);\n        await sleep(20);\n        playRows.push",
    "void 0;\n        await sleep(20);\n        playRows.push"),
  noStatusGuard: f => rep(f, "test-744-nonoka-skills-live.js",
    'const status = statusOf("slime"), kiss = kissOf(A);',
    'const status = mk("普通状态牌", "♥"), kiss = kissOf(A);'),
  noCatalog: f => rep(f, "qa-test-catalog.js",
    '"test-744-nonoka-skills-live.js",', '"test-744-x-live.js",'),
  noCheckCatalog: f => rep(f, "qa-test-catalog.js",
    '"check-744-nonoka-skills.js",', '"check-744-x.js",'),
  noTimeout: f => rep(f, "qa-test-catalog.js",
    '"test-744-nonoka-skills-live.js": 1200,', '"test-744-x-live.js": 1200,'),
  noDiary: f => rep(f, "diary", "## §744 模仿之音", "## §743 补记"),
  noAgents: f => rep(f, "agents", "744 诺诺卡技能", "743 全量复查"),
  diagLeft: f => { f.diagList = "_diag_744_probe.js"; },
  noBundle: f => { f.startup = f.startup.replace("1张实体牌后", "1张实体牌前"); },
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
const L = S("test-744-nonoka-skills-live.js");
const ASSERTIONS = ['ck("A 模仿之音补牌新口径', 'ck("A 打出响应牌同口径',
  'ck("B 偶像之吻弃任意花色', 'ck("B 状态牌在 UI', 'ck("B 选牌提示不再限定红桃',
  'ck("C 萌虎跑跑修复', 'ck("D 伤害来源类技能矩阵', 'ck("E 零 JS 错误'];
check("A1 744 实机为真实 publish 浏览器矩阵：实体牌/虚拟牌/技能载荷 × 使用/打出 + 任意花色发动 + 状态牌双层排除 + 来源类技能复核 + 8 条断言",
  ASSERTIONS.every(x => has(L, x))
  && has(L, "W.NonokaLokiSkills.afterCardPlayed(st, P, E[1], card, deps)")
  && has(L, "W.NonokaLokiSkills.afterCardResponded(st, P, E[1], card,")
  && has(L, "W.BattleSystem.useCard(st, P, E[1], slash);")
  && has(L, "const status = statusOf(\"slime\"), kiss = kissOf(A);")
  && has(L, "W.UISelectionTip.tip({ battle: b0, pickedCard: aiSkill,")
  && has(L, "W.BattleAISkillEvaluation?.skillCost?.(A0, aiSkill)")
  && has(L, "W.HitwellSkills.resolveHeartbloodCurse(st, P.uid, E[0].uid, {})")
  && has(L, "E[0].mannyWeapon = \"ak47\"")
  && has(L, "E[0].ref = \"gerda\"")
  && has(L, "精灵女神守护之剑认原出牌者"),
  { assertions: ASSERTIONS.filter(x => !has(L, x)) });
check("A2 产品源码锚点：模仿之音实体牌判据（两处转发层）/ 偶像之吻任意牌九处同源 / 萌虎跑跑按生效后来源 / 契约与文档同步",
  // 补牌口径：单一真相源 + 两处转发层守卫
  has(S("nonoka-loki-skills.js"), "const isEntityCard = card => !!window.CardUtils?.isEntityCard?.(card);")
  && (S("nonoka-loki-skills.js").match(/if \(isEntityCard\(card\)\) triggerMimic/g) || []).length === 2
  && has(S("nonoka-loki-skills.js"), "|| window.BattleStatusCardRegistry?.isStatus?.(cost)) return true;")
  && has(S("nonoka-loki-skills.js"), "弃置${cost.suit || \"\"}${cost.name}发动偶像之吻")
  // 描述与文案
  && has(S("data-characters-core.js"), "该角色每使用或打出1张实体牌后")
  && has(S("data-characters-core.js"), "弃置任意一张牌（状态牌除外）")
  && has(S("ui-selection-tip.js"), "选择任意一张手牌（状态牌除外），再指定我方其他角色发动偶像之吻")
  // 选牌态 / 置灰 / 技能访问 / AI
  && has(S("battle-card-playability-cost.js"), "if (skillCard?.idolKiss) return !window.BattleStatusCardRegistry?.isStatus?.(candidate);")
  && has(S("battle-card-playability-hand.js"), "!window.BattleStatusCardRegistry?.isStatus?.(item)")
  && has(S("character-skill-access.js"), 'cost: "anyNonStatus"')
  && has(S("character-skill-access.js"), 'if (kind === "anyNonStatus") return !window.BattleStatusCardRegistry?.isStatus?.(cost);')
  && (S("battle-ai-skill-evaluation.js").match(/isStatus\?\.\(item\)/g) || []).length === 2
  // 伤害来源类 BUG 修复
  && has(S("battle-damage-resolution.js"),
    "state, window.NonokaLokiSkills?.sourceActor?.(state.battle, actor, card) || actor, target, card)")
  // 契约 / 文档
  && has(F.settings, "【模仿之音】补牌只在该角色使用或打出 1 张实体牌后触发")
  && has(F.chars, "该角色每使用或打出1张实体牌后")
  && has(F.rebuild, "使用或打出 1 张实体牌时为友方最少手牌者补牌"),
  { guards: (S("nonoka-loki-skills.js").match(/if \(isEntityCard\(card\)\) triggerMimic/g) || []).length });
check("A3 catalog 登记两项与 timeout、开发日记 §744、AGENTS 回执、无 744 临时诊断残留",
  has(S("qa-test-catalog.js"), '"test-744-nonoka-skills-live.js",')
  && has(S("qa-test-catalog.js"), '"check-744-nonoka-skills.js",')
  && has(S("qa-test-catalog.js"), '"test-744-nonoka-skills-live.js": 1200')
  && has(F.diary, "## §744 模仿之音")
  && has(F.agents, "744 诺诺卡技能")
  && !F.diagList,
  { catalog: has(S("qa-test-catalog.js"), '"check-744-nonoka-skills.js",'),
    diary: has(F.diary, "## §744 模仿之音"), diag: F.diagList });
check("D1 重建 bundle 含 744 新文案（任意牌 / 状态牌除外 / 实体牌补牌口径 / anyNonStatus 代价）",
  has(F.battleSkills, "isEntityCard") && has(F.battleSkills, "偶像之吻")
  && has(F.startup, "状态牌除外") && has(F.startup, "1张实体牌后")
  && has(F.battleUI, "状态牌除外") && has(F.battleRules, "anyNonStatus")
  && has(F.battleRules, "发动偶像之吻"),
  { skills: has(F.battleSkills, "isEntityCard"), startup: has(F.startup, "1张实体牌后"),
    ui: has(F.battleUI, "状态牌除外"), rules: has(F.battleRules, "anyNonStatus") });
console.log(`\n744 诺诺卡技能 + 模仿之音实体牌口径 护栏  ${pass} / ${pass + red.length}` + (red.length ? `  RED=[${red.join(", ")}]` : ""));
if (R) {
  const want = { A1: ["noA1", "noA2", "noB1", "noB2", "noB3", "noC", "noD", "noE", "noRealChain", "noStatusGuard"],
    A2: ["noEntityGuardPlayed", "noEntityGuardResponded", "noEntityDesc", "noAnyCost",
      "noCostSelect", "noHandGray", "noAnyNonStatus", "noAllowKillSource", "noTip", "noSettings"],
    A3: ["noCatalog", "noCheckCatalog", "noTimeout", "noDiary", "noAgents", "diagLeft"],
    D1: ["noBundle"] };
  const expect = Object.entries(want).find(([, ks]) => ks.includes(R))?.[0];
  const ok = red.length === 1 && red[0] === expect;
  console.log(ok ? "PRECISE_OK" : `PRECISE_FAIL want=${expect}`);
  if (!ok) process.exitCode = 1;
} else if (red.length) process.exitCode = 1;
