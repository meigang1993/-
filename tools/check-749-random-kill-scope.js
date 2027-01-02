// 749 护栏：魔之连杀改「随机杀」（既非单体杀也非全体杀）单一真相源、
// 内联单体/全体判据同步排除、魔刀阿波罗括号描述删除、交付物与 bundle 齐全。
// 静态契约 + REVERT 反向矩阵（PRECISE_OK 要求每组只打红对应分组）。
const fs = require("fs"), path = require("path");
const ROOT = path.resolve(__dirname, "..");
const R = process.env.REVERT;
const F = {};
const SRC = path.join(ROOT, "src", "original");
for (const fn of fs.readdirSync(SRC).filter(x => x.endsWith(".js")))
  F[fn] = fs.readFileSync(path.join(SRC, fn), "utf8");
for (const fn of ["test-749-random-kill-scope-live.js",
  "check-749-random-kill-scope.js", "qa-test-catalog.js"])
  F[fn] = fs.readFileSync(path.join(ROOT, "tools", fn), "utf8");
F.diary = fs.readFileSync(path.join(ROOT, "docs", "开发日记.md"), "utf8");
F.agents = fs.readFileSync(path.join(ROOT, ".ohmyagent", "AGENTS.md"), "utf8");
F.settings = fs.readFileSync(path.join(ROOT, "docs", "original", "game-settings.md"), "utf8");
F.cardDoc = fs.readFileSync(path.join(ROOT, "docs", "04-卡牌.txt"), "utf8");
F.materialDoc = fs.readFileSync(path.join(ROOT, "docs", "12-新副本素材-废墟沙城.txt"), "utf8");
F.designDoc = fs.readFileSync(path.join(ROOT, "docs", "废墟沙城怪物设计最新版本.txt"), "utf8");
F.charDoc = fs.readFileSync(path.join(ROOT, "docs", "03-角色与角色技能.txt"), "utf8");
F.monsterDoc = fs.readFileSync(path.join(ROOT, "docs", "05-怪物与怪物技能与饰品.txt"), "utf8");
F.startup = fs.readFileSync(path.join(ROOT, "publish", "bundles", "startup.min.js"), "utf8");
F.rules = fs.readFileSync(path.join(ROOT, "publish", "bundles", "battle-rules.min.js"), "utf8");
F.skills = fs.readFileSync(path.join(ROOT, "publish", "bundles", "battle-skills.min.js"), "utf8");
F.diagList = fs.readdirSync(path.join(ROOT, "tools")).filter(x => /^_diag_749/.test(x)).join(",");
const rep = (f, name, a, b) => {
  if (!f[name].includes(a)) throw new Error("注入锚点缺失 " + name + " :: " + a.slice(0, 100));
  f[name] = f[name].replace(a, b);
};
const INJECTS = {
  noRandomPredicate: f => rep(f, "card-utils.js",
    "  const isRandomTargetCard = card => !!card?.randomTarget;  //", "  void 0;  //"),
  noRandomExport: f => rep(f, "card-utils.js",
    "isSingleTargetCard, isRandomTargetCard,", "isSingleTargetCard,"),
  noRandomGroup: f => rep(f, "card-utils.js",
    "  const isGroupTargetCard = card => !isRandomTargetCard(card) && !!(card?.sweep", "  const isGroupTargetCard = card => !!(card?.sweep"),
  noRandomSingle: f => rep(f, "card-utils.js",
    "&& !isRandomTargetCard(card) && !isGroupTargetCard(card);", "&& !isGroupTargetCard(card);"),
  noRandomScope: f => rep(f, "card-utils.js",
    '  const targetScope = card => isRandomTargetCard(card) ? "random" : isGroupTargetCard(card)',
    "  const targetScope = card => isGroupTargetCard(card)"),
  noDataFlag: f => rep(f, "data-ruins-content.js",
    "chainBySlash: true, randomTarget: true, suits:", "chainBySlash: true, suits:"),
  noChainFlag: f => rep(f, "ruins-card-skills.js",
    "magicDamage: true, virtual: true, randomTarget: true, _chainExtra: true,",
    "magicDamage: true, virtual: true, _chainExtra: true,"),
  noHammer: f => rep(f, "battle-thunder-hammer-response.js",
    "|| card.sweep || card.allTargets || card.aoeLineShown || card.randomTarget",
    "|| card.sweep || card.allTargets || card.aoeLineShown"),
  noMona: f => rep(f, "enemy-kill-hooks.js",
    "|| card.randomTarget || card.monaPiercingSweep) return;", "|| card.monaPiercingSweep) return;"),
  noCadicis: f => rep(f, "cadicis-skill-utils.js",
    "  const isSingleKill = card => isKill(card) && !card.randomTarget",
    "  const isSingleKill = card => isKill(card)"),
  noRocketDesc: f => rep(f, "data-tenri-jamin-content.js",
    "置于你的角色牌上。下一个回合准备阶段", "置于你的角色牌上（存储牌：移出游戏、不计手牌上限、不能使用/打出/弃置）。下一个回合准备阶段"),
  noRocketDocs: f => rep(f, "monsterDoc",
    "置于你的角色牌上。下一个回合准备阶段", "置于你的角色牌上（存储牌：移出游戏、不计手牌上限、不能使用/打出/弃置）。下一个回合准备阶段"),
  noApolloData: f => rep(f, "data-characters-extra.js",
    "扣置于该角色的角色牌上，X为你使用此【杀】前的手牌数；每扣置1张战术牌",
    "扣置于该角色的角色牌上（存储牌：移出游戏，不计入手牌，不能使用、打出或弃置；X为你使用此【杀】前的手牌数）；每扣置1张战术牌"),
  noApolloDoc: f => rep(f, "charDoc",
    "   扣置于该角色的角色牌上，X为你使用此【杀】前的手牌数；",
    "   扣置于该角色的角色牌上（存储牌：移出游戏，不计入手牌，不能使用、打出或弃置；"),
  noA1: f => rep(f, "test-749-random-kill-scope-live.js", 'ck("A1 ', 'void 0; ck("XA1 '),
  noA2: f => rep(f, "test-749-random-kill-scope-live.js", 'ck("A2 ', 'void 0; ck("XA2 '),
  noA3: f => rep(f, "test-749-random-kill-scope-live.js", 'ck("A3 ', 'void 0; ck("XA3 '),
  noB1: f => rep(f, "test-749-random-kill-scope-live.js", 'ck("B1 ', 'void 0; ck("XB1 '),
  noB2: f => rep(f, "test-749-random-kill-scope-live.js", 'ck("B2 ', 'void 0; ck("XB2 '),
  noB3: f => rep(f, "test-749-random-kill-scope-live.js", 'ck("B3 ', 'void 0; ck("XB3 '),
  noC1: f => rep(f, "test-749-random-kill-scope-live.js", 'ck("C1 ', 'void 0; ck("XC1 '),
  noD1: f => rep(f, "test-749-random-kill-scope-live.js", 'ck("D1 ', 'void 0; ck("XD1 '),
  noE1: f => rep(f, "test-749-random-kill-scope-live.js", 'ck("E1 ', 'void 0; ck("XE1 '),
  noE2: f => rep(f, "test-749-random-kill-scope-live.js", 'ck("E2 ', 'void 0; ck("XE2 '),
  noZ: f => rep(f, "test-749-random-kill-scope-live.js", 'ck("Z ', 'void 0; ck("XZ '),
  noClassify: f => rep(f, "test-749-random-kill-scope-live.js",
    "const classify = card =>", "const classifyMissing = card =>"),
  noNanaliScene: f => rep(f, "test-749-random-kill-scope-live.js",
    'fresh({ allies: ["nanali", "manny"] })', 'fresh({ allies: [] })'),
  noRelicScene: f => rep(f, "test-749-random-kill-scope-live.js",
    'g.A.battleRelics = ["迅捷螳螂刀", "格林机枪", "霹雳之锤"];',
    'g.A.battleRelics = [];'),
  noBossScene: f => rep(f, "test-749-random-kill-scope-live.js",
    'W.DemonCastleBossSkills.onSlashResolve(', 'W.DemonCastleBossMissing.onSlashResolve('),
  noCourageScene: f => rep(f, "test-749-random-kill-scope-live.js",
    'g.A.skills = [{ name: "战斗之勇" }];', 'g.A.skills = [];'),
  noCatalog: f => rep(f, "qa-test-catalog.js",
    '"test-749-random-kill-scope-live.js": 1200,', '"test-749-x-live.js": 1200,'),
  noCheckCatalog: f => rep(f, "qa-test-catalog.js",
    '"check-749-random-kill-scope.js",', '"check-749-x.js",'),
  noDiary: f => rep(f, "diary", "## §749 魔之连杀改随机杀", "## §748 补记"),
  noAgents: f => rep(f, "agents", "749 魔之连杀改随机杀", "748 魔之连杀连锁载荷"),
  noSettings: f => rep(f, "settings", "## 749 random-target kill", "## 748 addendum"),
  noCardDoc: f => rep(f, "cardDoc",
    "攻击类别：magic，chainBySlash，randomTarget", "攻击类别：magic，chainBySlash"),
  noMaterialDoc: f => rep(f, "materialDoc",
    "chainBySlash，randomTarget，♣1♦1", "chainBySlash，♣1♦1"),
  noDesignDoc: f => rep(f, "designDoc",
    "（随机杀：既非单体杀也非全体杀）", "（单体杀）"),
  diagLeft: f => { f.diagList = "_diag_749_probe.js"; },
  noBundle: f => { f.startup = f.startup.replace("randomTarget:!0", "void749:!0"); },
  noBundleRules: f => { f.rules = f.rules.split("randomTarget").join("void749Random"); },
  noBundleSkills: f => { f.skills = f.skills.replace("virtual:!0,randomTarget:!0,_chainExtra:!0", "virtual:!0,_chainExtra:!0"); },
};
if (R) { if (!INJECTS[R]) throw new Error("未知 REVERT=" + R); INJECTS[R](F); }
const has = (s, x) => !!s && s.includes(x);
let pass = 0; const red = [];
const check = (name, ok, detail) => {
  const id = name.slice(0, name.indexOf(" ")).trim();
  if (ok) pass++; else red.push(id);
  console.log(`${ok ? "✅" : "❌"} ${name}` + (!ok && detail ? `  ← ${JSON.stringify(detail).slice(0, 400)}` : ""));
};
const S = f => F[f] || "";
const L = S("test-749-random-kill-scope-live.js");
const C = S("card-utils.js");
const ASSERTIONS = ['ck("A1 ', 'ck("A2 ', 'ck("A3 ', 'ck("B1 ', 'ck("B2 ', 'ck("B3 ',
  'ck("C1 ', 'ck("D1 ', 'ck("E1 ', 'ck("E2 ', 'ck("Z '];
check("A1 随机杀单一真相源：isRandomTargetCard 定义与导出、两类判据同步排除、targetScope 返回 random、数据/连锁载荷带 randomTarget、三处内联单体判据补排除、isKillCard 口径不变",
  has(C, "const isRandomTargetCard = card => !!card?.randomTarget;")
  && has(C, "isSingleTargetCard, isRandomTargetCard,")
  && has(C, "const isGroupTargetCard = card => !isRandomTargetCard(card)")
  && has(C, "&& !isRandomTargetCard(card) && !isGroupTargetCard(card);")
  && has(C, 'const targetScope = card => isRandomTargetCard(card) ? "random"')
  && has(C, 'const isKillCard = card => card?.type === "slash" || /杀(?:（[^）]*）)?$/.test(card?.name || "");')
  && has(S("data-ruins-content.js"), "chainBySlash: true, randomTarget: true, suits:")
  && has(S("ruins-card-skills.js"), "magicDamage: true, virtual: true, randomTarget: true, _chainExtra: true,")
  && has(S("battle-thunder-hammer-response.js"), "|| card.randomTarget")
  && has(S("enemy-kill-hooks.js"), "|| card.randomTarget || card.monaPiercingSweep) return;")
  && has(S("cadicis-skill-utils.js"), "const isSingleKill = card => isKill(card) && !card.randomTarget"),
  { predicate: has(C, "const isRandomTargetCard = card => !!card?.randomTarget;"),
    export: has(C, "isSingleTargetCard, isRandomTargetCard,"),
    data: has(S("data-ruins-content.js"), "chainBySlash: true, randomTarget: true, suits:") });
check("A2 749 实机 11 条断言 + 关键场景齐全：真实分类矩阵 / 连锁载荷捕获 / 娜娜莉 / 饰品 / 魔天剑制 / 战斗之勇 / 描述检查 / 零 JS 错误",
  ASSERTIONS.every(x => has(L, x))
  && has(L, "W.BattleSetup().create(") && has(L, "W.BattleSystem.useCard(")
  && has(L, "W.RuinsCardSkills.chainExtraTargets(st, g.A, g.E[0],")
  && has(L, 'g.A.battleRelics = ["迅捷螳螂刀", "格林机枪", "霹雳之锤"]')
  && has(L, "W.DemonCastleBossSkills.onSlashResolve(")
  && has(L, 'g.A.skills = [{ name: "战斗之勇" }]')
  && has(L, "const classify = card =>")
  && has(L, "W.GameData.characters.find(c => c.id === \"nanali\")")
  && has(L, 'fresh({ allies: ["nanali", "manny"] })'),
  { assertions: ASSERTIONS.filter(x => !has(L, x)) });
check("A3 魔刀阿波罗括号描述删除：技能真值源与 docs/03 副本同步、X 定义无括号保留、旧「存储牌：移出游戏」清零",
  has(S("data-characters-extra.js"), "扣置于该角色的角色牌上，X为你使用此【杀】前的手牌数；")
  && has(F.charDoc, "扣置于该角色的角色牌上，X为你使用此【杀】前的手牌数；")
  && !has(S("data-characters-extra.js"), "存储牌：移出游戏")
  && !has(F.charDoc.split("1. 魔刀阿波罗（被动）")[1]?.split("2. 虚弱斩杀")[0] || "", "存储牌：移出游戏")
  && !has(S("data-tenri-jamin-content.js"), "存储牌：移出游戏")
  && !has(F.monsterDoc, "存储牌：移出游戏")
  && !has(F.materialDoc, "存储牌：移出游戏")
  && Object.keys(F).filter(k => k.startsWith("data-") && k.endsWith(".js"))
    .reduce((n, k) => n + (F[k].match(/（X\s*为/g) || []).length, 0) >= 30,
  { data: has(S("data-characters-extra.js"), "扣置于该角色的角色牌上，X为你使用此【杀】前的手牌数；"),
    doc: has(F.charDoc, "扣置于该角色的角色牌上，X为你使用此【杀】前的手牌数；"),
    rocket: has(S("data-tenri-jamin-content.js"), "存储牌：移出游戏") });
check("A4 交付物：catalog 两项与 timeout、日记 §749、AGENTS 回执、英文契约 749 段、文档三处 randomTarget 同源、无诊断残留",
  has(S("qa-test-catalog.js"), '"test-749-random-kill-scope-live.js": 1200')
  && has(S("qa-test-catalog.js"), '"check-749-random-kill-scope.js",')
  && has(F.diary, "## §749 魔之连杀改随机杀")
  && has(F.agents, "749 魔之连杀改随机杀")
  && has(F.settings, "## 749 random-target kill")
  && has(F.cardDoc, "攻击类别：magic，chainBySlash，randomTarget")
  && has(F.materialDoc, "chainBySlash，randomTarget，♣1♦1")
  && has(F.designDoc, "（随机杀：既非单体杀也非全体杀）")
  && !F.diagList,
  { catalog: has(S("qa-test-catalog.js"), '"check-749-random-kill-scope.js",'), diag: F.diagList });
check("D1 重建 bundle 含 749 分类（startup 数据 / battle-rules 判据 / battle-skills 载荷）",
  has(F.startup, "randomTarget:!0")
  && has(F.startup, "isRandomTargetCard")
  && has(F.rules, "||d.randomTarget||") && has(F.rules, "!e.randomTarget&&")
  && has(F.skills, "virtual:!0,randomTarget:!0,_chainExtra:!0"),
  { startup: has(F.startup, "randomTarget:!0"), rules: has(F.rules, "||d.randomTarget||"),
    skills: has(F.skills, "virtual:!0,randomTarget:!0,_chainExtra:!0") });
console.log(`\n749 随机杀分类 / 括号描述删除 护栏  ${pass} / ${pass + red.length}` + (red.length ? `  RED=[${red.join(", ")}]` : ""));
if (R) {
  const want = {
    A1: ["noRandomPredicate", "noRandomExport", "noRandomGroup", "noRandomSingle", "noRandomScope",
      "noDataFlag", "noChainFlag", "noHammer", "noMona", "noCadicis"],
    A2: ["noA1", "noA2", "noA3", "noB1", "noB2", "noB3", "noC1", "noD1", "noE1", "noZ",
      "noClassify", "noNanaliScene", "noRelicScene", "noBossScene", "noCourageScene", "noE2"],
    A3: ["noApolloData", "noApolloDoc", "noRocketDesc", "noRocketDocs"],
    A4: ["noCatalog", "noCheckCatalog", "noDiary", "noAgents", "noSettings", "noCardDoc",
      "noMaterialDoc", "noDesignDoc", "diagLeft"],
    D1: ["noBundle", "noBundleRules", "noBundleSkills"],
  };
  const expect = Object.entries(want).find(([, ks]) => ks.includes(R))?.[0];
  const ok = red.length === 1 && red[0] === expect;
  console.log(ok ? "PRECISE_OK" : `PRECISE_FAIL want=${expect}`);
  if (!ok) process.exitCode = 1;
} else if (red.length) process.exitCode = 1;
