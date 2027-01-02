// 747 护栏（748 基线同步：X 改读 card._chainTimes 快照、连锁载荷归位虚拟牌；749 基线同步：随机杀新增 randomTarget 字段）。
// 747 契约：魔之连杀 X（【杀】牌数量）= 逐次随机指定目标的攻击次数（可重复、
// 不被存活敌人数截断）、虚拟牌同口径、卡牌描述四处同源。静态契约 + REVERT 反向矩阵。
const fs = require("fs"), path = require("path");
const ROOT = path.resolve(__dirname, "..");
const R = process.env.REVERT;
const F = {};
const SRC = path.join(ROOT, "src", "original");
for (const fn of fs.readdirSync(SRC).filter(x => x.endsWith(".js")))
  F[fn] = fs.readFileSync(path.join(SRC, fn), "utf8");
for (const fn of ["test-747-chain-slash-attack-count-live.js",
  "check-747-chain-slash-attack-count.js", "qa-test-catalog.js",
  "test-ruins-cards-practical.js", "test-ruins-drop-card-effects-strict.js"])
  F[fn] = fs.readFileSync(path.join(ROOT, "tools", fn), "utf8");
F.diary = fs.readFileSync(path.join(ROOT, "docs", "开发日记.md"), "utf8");
F.agents = fs.readFileSync(path.join(ROOT, ".ohmyagent", "AGENTS.md"), "utf8");
F.settings = fs.readFileSync(path.join(ROOT, "docs", "original", "game-settings.md"), "utf8");
F.cardDoc = fs.readFileSync(path.join(ROOT, "docs", "04-卡牌.txt"), "utf8");
F.materialDoc = fs.readFileSync(path.join(ROOT, "docs", "12-新副本素材-废墟沙城.txt"), "utf8");
F.designDoc = fs.readFileSync(path.join(ROOT, "docs", "废墟沙城怪物设计最新版本.txt"), "utf8");
F.startup = fs.readFileSync(path.join(ROOT, "publish", "bundles", "startup.min.js"), "utf8");
F.skills = fs.readFileSync(path.join(ROOT, "publish", "bundles", "battle-skills.min.js"), "utf8");
F.diagList = fs.readdirSync(path.join(ROOT, "tools")).filter(x => /^_diag_747/.test(x)).join(",");
const rep = (f, name, a, b) => {
  if (!f[name].includes(a)) throw new Error("注入锚点缺失 " + name + " :: " + a.slice(0, 90));
  f[name] = f[name].replace(a, b);
};
const INJECTS = {
  noTimes: f => rep(f, "ruins-card-skills.js", "    const times = card._chainTimes ?? slashCountWithPlayed(actor, card);", "    const times = 0;"),
  noIndependent: f => rep(f, "ruins-card-skills.js", "    for (let i = 0; i < times; i += 1) {", "    if (times > 0) {"),
  noOldCap: f => rep(f, "ruins-card-skills.js",
    "      picks.push(pick);  // 不去重：每一击独立随机指定，可重复打同一目标",
    "      picks.push(pick);\n      if (picks.length >= pool.length) break;"),
  noReroll: f => rep(f, "ruins-card-skills.js",
    "      if (!pick || pick.hp <= 0) {\n        const pool = candidates();\n        pick = pool.length ? sample(state, pool) : null;\n      }",
    "      if (!pick || pick.hp <= 0) pick = null;"),
  noContinuation: f => rep(f, "ruins-card-skills.js",
    "        const rest = [];\n        for (let j = i; j < picks.length; j += 1) {",
    "        const rest = [];\n        for (let j = i; j < 0; j += 1) {"),
  noLogText: f => rep(f, "ruins-card-skills.js",
    "额外随机指定目标攻击${picks.length}次", "额外随机指定${picks.length}个目标"),
  noDesc: f => rep(f, "data-ruins-content.js",
    "额外随机指定目标攻击等量次数，每次造成等同于魔力值的伤害（每次独立随机，可重复指定同一目标）",
    "额外随机指定等量目标"),
  noCardDoc: f => rep(f, "cardDoc", "    额外随机指定目标攻击等量次数", "    额外随机指定等量目标"),
  noMaterialDoc: f => rep(f, "materialDoc",
    "2. 魔之连杀 - 价格1400，slash，magic，chainBySlash，randomTarget，♣1♦1",
    "2. 魔之连杀 - 价格1400，slash，magic，fixedRepeats:2，♣1♦1"),
  noDesignDoc: f => rep(f, "designDoc",
    "额外随机指定目标攻击等量次数", "额外随机指定目标"),
  noA1: f => rep(f, "test-747-chain-slash-attack-count-live.js", 'ck("A 实体', 'void 0; ck("XA1'),
  noA2: f => rep(f, "test-747-chain-slash-attack-count-live.js", 'ck("A 每一次', 'void 0; ck("XA2'),
  noA3: f => rep(f, "test-747-chain-slash-attack-count-live.js", 'ck("B 攻击次数', 'void 0; ck("XA3'),
  noA4: f => rep(f, "test-747-chain-slash-attack-count-live.js", 'ck("C 虚拟【魔之连杀】', 'void 0; ck("XA4'),
  noA5: f => rep(f, "test-747-chain-slash-attack-count-live.js", 'ck("C 虚拟牌', 'void 0; ck("XA5'),
  noA6: f => rep(f, "test-747-chain-slash-attack-count-live.js", 'ck("D 主目标被', 'void 0; ck("XA6'),
  noA7: f => rep(f, "test-747-chain-slash-attack-count-live.js", 'ck("E 卡牌描述同步', 'void 0; ck("XA7'),
  noA8: f => rep(f, "test-747-chain-slash-attack-count-live.js", 'ck("F 零 JS 错误', 'void 0; ck("XA8'),
  noSceneX5: f => rep(f, "test-747-chain-slash-attack-count-live.js",
    'await run("实体-X5-池3-固定随机", { nEnemy: 4, held: 4 });', "      void 0;"),
  noVirtualScene: f => rep(f, "test-747-chain-slash-attack-count-live.js",
    'await run("虚拟-X2-池1", { nEnemy: 2, held: 2, virtual: true });', "      void 0;"),
  noDodgeScene: f => rep(f, "test-747-chain-slash-attack-count-live.js",
    'await run("实体-X2-主目标被闪", { nEnemy: 3, held: 1, mainDodge: true });', "      void 0;"),
  noFixedSample: f => rep(f, "test-747-chain-slash-attack-count-live.js",
    "        calls = []; fixedSample(g);", "        calls = [];"),
  noCatalog: f => rep(f, "qa-test-catalog.js",
    '"test-747-chain-slash-attack-count-live.js": 1200,', '"test-747-x-live.js": 1200,'),
  noCheckCatalog: f => rep(f, "qa-test-catalog.js",
    '"check-747-chain-slash-attack-count.js",', '"check-747-x.js",'),
  noDiary: f => rep(f, "diary", "## §747 魔之连杀", "## §746 补记"),
  noAgents: f => rep(f, "agents", "747 魔之连杀「攻击次数", "746 全怪物 role"),
  noSettings: f => rep(f, "settings", "## 747 magic chain-slash", "## 746 addendum"),
  noOldPractical: f => rep(f, "test-ruins-cards-practical.js",
    'record("魔之连杀-攻击次数=杀牌数", hit.length === 4,',
    'record("魔之连杀-额外目标数=杀牌数", hit.length === 3,'),
  noOldStrict: f => rep(f, "test-ruins-drop-card-effects-strict.js",
    "    hits.length === 3 && !hits.some(h => h.startsWith(\"e0:\"))",
    "    hits.length === 2 && !hits.some(h => h.startsWith(\"e0:\"))"),
  diagLeft: f => { f.diagList = "_diag_747_probe.js"; },
  noBundle: f => { f.startup = f.startup.replace("额外随机指定目标攻击等量次数", "额外随机指定等量目标"); },
};
if (R) { if (!INJECTS[R]) throw new Error("未知 REVERT=" + R); INJECTS[R](F); }
const has = (s, x) => !!s && s.includes(x);
let pass = 0; const red = [];
const check = (name, ok, detail) => {
  const id = name.slice(0, name.indexOf(" ")).trim();
  if (ok) pass++; else red.push(id);
  console.log(`${ok ? "✅" : "❌"} ${name}` + (!ok && detail ? `  ← ${JSON.stringify(detail).slice(0, 300)}` : ""));
};
const S = f => F[f] || "";
const L = S("test-747-chain-slash-attack-count-live.js");
const C = S("ruins-card-skills.js");
const NEW_DESC = "额外随机指定目标攻击等量次数，每次造成等同于魔力值的伤害（每次独立随机，可重复指定同一目标）";
// 卡牌手册第 37 条【魔之连杀】切片：全库另有合法的 fixedRepeats:2（第 20 条双重打杀）。
const entry37 = doc => (doc.split("37. 魔之连杀")[1] || "").split("38. 魅惑术")[0] || "";
const ASSERTIONS = ['ck("A 实体', 'ck("A 每一次', 'ck("B 攻击次数', 'ck("C 虚拟【魔之连杀】',
  'ck("C 虚拟牌', 'ck("D 主目标被', 'ck("E 卡牌描述同步', 'ck("F 零 JS 错误'];
check("A1 主逻辑：X=times 逐次独立随机指定、不去重不截断、目标阵亡重抽、locked 续跑按次数、战报写攻击次数，旧去重/截断写法已撤",
  has(C, "    const times = card._chainTimes ?? slashCountWithPlayed(actor, card);")
  && has(C, "    for (let i = 0; i < times; i += 1) {")
  && has(C, "const candidates = () => foesOf(state, actor).filter(unit => unit !== target && unit.hp > 0);")
  && has(C, "picks.push(pick);  // 不去重：每一击独立随机指定，可重复打同一目标")
  && has(C, "额外随机指定目标攻击${picks.length}次")
  && has(C, "pick = pool.length ? sample(state, pool) : null;")
  && has(C, "        for (let j = i; j < picks.length; j += 1) {")
  && !has(C, "while (picks.length < extra && picks.length < pool.length)")
  && !has(C, "pool.filter(unit => !picks.includes(unit))")
  && has(C, "magicDamage: true, virtual: true, randomTarget: true, _chainExtra: true,")
  && has(S("battle-damage.js"), "window.RuinsCardSkills?.chainAfterResolution?.("),
  { times: has(C, "    const times = card._chainTimes ?? slashCountWithPlayed(actor, card);"), old: has(C, "while (picks.length < extra") });
check("A2 卡牌描述四处同源：卡面真值源 / 卡牌手册 / 素材清单 / 设计稿，旧「fixedRepeats:2 / 连续造成2次 / 额外随机指定等量目标」措辞清零",
  has(S("data-ruins-content.js"), NEW_DESC)
  && has(F.cardDoc, "额外随机指定目标攻击等量次数")
  && has(F.materialDoc, "2. 魔之连杀 - 价格1400，slash，magic，chainBySlash，randomTarget，♣1♦1")
  && has(F.designDoc, NEW_DESC)
  && !has(entry37(F.cardDoc), "fixedRepeats:2")
  && !has(entry37(F.cardDoc), "对其连续造成2次")
  && !has(F.materialDoc, "fixedRepeats:2")
  && !has(S("data-ruins-content.js"), "额外随机指定等量目标\"")
  && !has(F.designDoc, "额外随机指定目标。"),
  { text: has(S("data-ruins-content.js"), NEW_DESC), card: has(F.cardDoc, "额外随机指定目标攻击等量次数") });
check("A3 747 实机为真实 publish 浏览器：8 条断言 + X5 池3 / 虚拟池1 / 被闪 / 固定随机记录候选池场景",
  ASSERTIONS.every(x => has(L, x))
  && has(L, "W.BattleSetup().create(") && has(L, "W.BattleSystem.useCard(")
  && has(L, "W.CardUtils.fromEntity(\"魔之连杀\", BLOOD)")
  && has(L, "W.GameRandom.sample =")
  && has(L, "await run(\"实体-X5-池3-固定随机\", { nEnemy: 4, held: 4 });")
  && has(L, "await run(\"虚拟-X2-池1\", { nEnemy: 2, held: 2, virtual: true });")
  && has(L, "await run(\"实体-X2-主目标被闪\", { nEnemy: 3, held: 1, mainDodge: true });")
  && has(L, "        calls = []; fixedSample(g);")
  && has(L, "第 747 轮") === false,
  { assertions: ASSERTIONS.filter(x => !has(L, x)) });
check("A4 交付物：catalog 两项与 timeout、日记 §747、AGENTS 回执、英文契约 747 段、两处旧 VM 单测口径同步、无诊断残留",
  has(S("qa-test-catalog.js"), '"test-747-chain-slash-attack-count-live.js": 1200')
  && has(S("qa-test-catalog.js"), '"check-747-chain-slash-attack-count.js",')
  && has(F.diary, "## §747 魔之连杀")
  && has(F.agents, "747 魔之连杀「攻击次数")
  && has(F.settings, "## 747 magic chain-slash")
  && has(S("test-ruins-cards-practical.js"), 'record("魔之连杀-攻击次数=杀牌数", hit.length === 4,')
  && has(S("test-ruins-drop-card-effects-strict.js"), "hits.length === 3 && !hits.some(h => h.startsWith(\"e0:\"))")
  && !F.diagList,
  { catalog: has(S("qa-test-catalog.js"), '"check-747-chain-slash-attack-count.js",'), diag: F.diagList });
check("D1 重建 bundle 含 747 新文案与逐次随机逻辑（startup 描述 / battle-skills 战报）",
  has(F.startup, NEW_DESC)
  && has(F.skills, "额外随机指定目标攻击")
  && has(F.skills, "chainBySlash"),
  { startup: has(F.startup, NEW_DESC), skills: has(F.skills, "额外随机指定目标攻击") });
console.log(`\n747 魔之连杀攻击次数 / 虚拟牌 / 描述同源 护栏  ${pass} / ${pass + red.length}` + (red.length ? `  RED=[${red.join(", ")}]` : ""));
if (R) {
  const want = { A1: ["noTimes", "noIndependent", "noOldCap", "noReroll", "noContinuation", "noLogText"],
    A2: ["noDesc", "noCardDoc", "noMaterialDoc", "noDesignDoc"],
    A3: ["noA1", "noA2", "noA3", "noA4", "noA5", "noA6", "noA7", "noA8",
      "noSceneX5", "noVirtualScene", "noDodgeScene", "noFixedSample"],
    A4: ["noCatalog", "noCheckCatalog", "noDiary", "noAgents", "noSettings", "noOldPractical", "noOldStrict", "diagLeft"],
    D1: ["noBundle"] };
  const expect = Object.entries(want).find(([, ks]) => ks.includes(R))?.[0];
  const ok = red.length === 1 && red[0] === expect;
  console.log(ok ? "PRECISE_OK" : `PRECISE_FAIL want=${expect}`);
  if (!ok) process.exitCode = 1;
} else if (red.length) process.exitCode = 1;
