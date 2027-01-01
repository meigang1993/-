// 734 护栏：希尔德影舞步 × 5 类判定状态牌 × 霸王色抗性 × 命运双路径实机 +
// 神影手「所得【杀】牌不消耗淫气」玩家可见文案静态清点 + REVERT 精准打红。
const fs = require("fs"), path = require("path");
const ROOT = path.resolve(__dirname, "..");
const R = process.env.REVERT;
const F = {};
const SRC = path.join(ROOT, "src", "original");
for (const fn of fs.readdirSync(SRC).filter(x => x.endsWith(".js")))
  F[fn] = fs.readFileSync(path.join(SRC, fn), "utf8");
for (const fn of ["test-734-hilde-shadow-dance-status-stack-live.js", "qa-test-catalog.js"])
  F[fn] = fs.readFileSync(path.join(ROOT, "tools", fn), "utf8");
F["diary"] = fs.readFileSync(path.join(ROOT, "docs", "开发日记.md"), "utf8");
F["agents"] = fs.readFileSync(path.join(ROOT, ".ohmyagent", "AGENTS.md"), "utf8");
F["settings"] = fs.readFileSync(path.join(ROOT, "docs", "original", "game-settings.md"), "utf8");
F["diagList"] = fs.readdirSync(path.join(ROOT, "tools"))
  .filter(x => /^_diag_734/.test(x)).join(",");
const INJECTS = {
  noResistanceCall: f => { f["battle-prepare-sequence.js"] = f["battle-prepare-sequence.js"].replace(
    "window.BattleStatusCards?.resolveResistance?.(state, unit);", "void 0;"); },
  noResistanceSkill: f => { f["battle-setup.js"] = f["battle-setup.js"].replace(
    "skills.push({ ...resistanceSkill });", "void 0;"); },
  noResistanceTrigger: f => { f["battle-status-card-triggers.js"] = f["battle-status-card-triggers.js"].replace(
    'if (!["elite", "boss"].includes(unit?.type)) return false;', "if (false) return false;"); },
  noHildeAi: f => { f["data-ruins-sand-city-enemies.js"] = f["data-ruins-sand-city-enemies.js"].replace(
    'ai: "ruins_hilde" }', 'ai: "ruins_grunt" }'); },
  noShadowText: f => { f["data-ruins-sand-city-enemies.js"] = f["data-ruins-sand-city-enemies.js"].replace(
    "若判定结果为黑色牌，你获得该黑色判定牌", "若判定结果为黑色牌，继续判定"); },
  noAskText: f => { f["ui-hand-controls.js"] = f["ui-hand-controls.js"].replace(
    "各获得其一张手牌，所得【杀】牌不消耗淫气；跳过则摸正常牌数", "各获得其一张手牌；跳过则摸正常牌数"); },
  noSelectText: f => { f["ui-hand-controls.js"] = f["ui-hand-controls.js"].replace(
    "各获得其一张手牌，所得【杀】牌不消耗淫气。</span>", "各获得其一张手牌。</span>"); },
  noSettleText: f => { f["chelsea-draw-phase.js"] = f["chelsea-draw-phase.js"].replace(
    "各获得其一张手牌，所得【杀】牌不消耗淫气。", "各获得其一张手牌。"); },
  noPickerText: f => { f["chelsea-phantom-picker.js"] = f["chelsea-phantom-picker.js"].replace(
    "发动怪盗神影手各获得其一张手牌，所得【杀】牌不消耗淫气。", "发动怪盗神影手各获得其一张手牌。"); },
  noGainText: f => { f["chelsea-skills.js"] = f["chelsea-skills.js"].replace(
    '"所得【杀】牌不消耗淫气。"', '"。"'); },
  noSkillText: f => { f["data-chelsea.js"] = f["data-chelsea.js"].replace(
    "你以此法获得的【杀】牌不消耗淫气", "你以此法获得的牌照常消耗淫气"); },
  noS3: f => { f["test-734-hilde-shadow-dance-status-stack-live.js"] =
    f["test-734-hilde-shadow-dance-status-stack-live.js"].replace('ck("S3 5 类判定状态牌', 'void 0; ck("X3'); },
  noS4: f => { f["test-734-hilde-shadow-dance-status-stack-live.js"] =
    f["test-734-hilde-shadow-dance-status-stack-live.js"].replace('ck("S4 霸王色抗性分支', 'void 0; ck("X4'); },
  noS6: f => { f["test-734-hilde-shadow-dance-status-stack-live.js"] =
    f["test-734-hilde-shadow-dance-status-stack-live.js"].replace('ck("S6 收口后不卡住', 'void 0; ck("X6'); },
  noS8: f => { f["test-734-hilde-shadow-dance-status-stack-live.js"] =
    f["test-734-hilde-shadow-dance-status-stack-live.js"].replace('ck("S8 神影手玩家可见描述', 'void 0; ck("X8'); },
  noCatalog: f => { f["qa-test-catalog.js"] = f["qa-test-catalog.js"].replace(
    '"test-734-hilde-shadow-dance-status-stack-live.js",', '"test-734-x-live.js",'); },
  noCheckCatalog: f => { f["qa-test-catalog.js"] = f["qa-test-catalog.js"].replace(
    '"check-734-hilde-shadow-dance-and-phantom-text.js",', '"check-734-x.js",'); },
  noTimeout: f => { f["qa-test-catalog.js"] = f["qa-test-catalog.js"].replace(
    '"test-734-hilde-shadow-dance-status-stack-live.js": 1200,', '"test-734-x-live.js": 1200,'); },
  noDiary: f => { f["diary"] = f["diary"].replace("## §734 希尔德影舞步", "## §733 补记"); },
  diagLeft: f => { f["diagList"] = "_diag_734_probe.js"; },
};
const EXPECTED = {
  noResistanceCall: ["A1"], noResistanceSkill: ["A1"], noResistanceTrigger: ["A1"],
  noHildeAi: ["A1"], noShadowText: ["A1"],
  noAskText: ["A2"], noSelectText: ["A2"], noSettleText: ["A2"],
  noPickerText: ["A2"], noGainText: ["A2"], noSkillText: ["A2"],
  noS3: ["A3"], noS4: ["A3"], noS6: ["A3"], noS8: ["A3"],
  noCatalog: ["A4"], noCheckCatalog: ["A4"], noTimeout: ["A4"],
  noDiary: ["A4"], diagLeft: ["A4"],
};
if (R) { if (!INJECTS[R]) throw new Error("未知 REVERT=" + R); INJECTS[R](F); }
const has = (s, x) => s.includes(x);
let pass = 0; const red = [];
const check = (name, ok, detail) => {
  const id = name.slice(0, name.indexOf(" ")).trim();
  if (ok) pass++; else red.push(id);
  console.log(`${ok ? "✅" : "❌"} ${name}` + (!ok && detail ? `  ← ${JSON.stringify(detail).slice(0, 240)}` : ""));
};
const S = f => F[f] || "";
const PHRASE = "所得【杀】牌不消耗淫气";
// A1 真实希尔德 elite 与霸王色抗性准备阶段顺序
check("A1 真实希尔德 elite 数据（ruins_hilde / 影舞步黑继续红停止）+ 霸王色抗性技能与 step0 单点调用",
  has(S("data-ruins-sand-city-enemies.js"), 'ai: "ruins_hilde"')
  && has(S("data-ruins-sand-city-enemies.js"), "若判定结果为黑色牌，你获得该黑色判定牌；若判定结果为红色牌则停止")
  && has(S("data-ruins-sand-city-enemies.js"), 'id: "hilde"')
  && has(S("battle-setup.js"), 'name: "霸王色抗性"')
  && has(S("battle-setup.js"), "skills.push({ ...resistanceSkill });")
  && has(S("battle-prepare-sequence.js"), "window.BattleStatusCards?.resolveResistance?.(state, unit);")
  && S("battle-prepare-sequence.js").indexOf("resolveResistance")
    < S("battle-prepare-sequence.js").indexOf("window.EnemySkills?.prepare")
  && has(S("battle-status-card-triggers.js"), 'if (!["elite", "boss"].includes(unit?.type)) return false;'),
  { setup: has(S("battle-setup.js"), 'name: "霸王色抗性"'),
    step0: has(S("battle-prepare-sequence.js"), "resolveResistance?.(state, unit)") });
// A2 5 处玩家可见文案 + 技能文本
check("A2 神影手玩家可见描述 5 处与技能文本同源写明免淫气，偷到杀牌的战报也点名",
  [ "ui-hand-controls.js", "chelsea-draw-phase.js", "chelsea-phantom-picker.js",
    "chelsea-skills.js" ].every(f => has(S(f), PHRASE))
  && (S("ui-hand-controls.js").match(new RegExp(PHRASE, "g")) || []).length === 2
  && has(S("chelsea-skills.js"), `${PHRASE}。`)
  && has(S("data-chelsea.js"), "你以此法获得的【杀】牌不消耗淫气"),
  Object.fromEntries(["ui-hand-controls.js", "chelsea-draw-phase.js",
    "chelsea-phantom-picker.js", "chelsea-skills.js", "data-chelsea.js"]
    .map(f => [f, has(S(f), PHRASE)])));
// A3 实机矩阵与断言
const T = S("test-734-hilde-shadow-dance-status-stack-live.js");
check("A3 734 实机 14 例矩阵（5 状态牌 × 2 抗性分支 × 2 命运路径 + 单状态牌 5 类 × 2）与 S1~S9 断言齐全",
  has(T, "for (const resist of [true, false]) for (const path of [\"改判\", \"不发动\"])")
  && has(T, "for (const k of ALL_STATUS) for (const path of [\"改判\", \"不发动\"])")
  && has(T, 'ck("S1 14 例全部用真实希尔德 elite 数据')
  && has(T, 'ck("S3 5 类判定状态牌')
  && has(T, 'ck("S4 霸王色抗性分支')
  && has(T, 'ck("S6 收口后不卡住')
  && has(T, 'ck("S8 神影手玩家可见描述')
  && has(T, "W.BattleSystem.advanceToInput(st, () => W.render?.());"),
  { s4: has(T, 'ck("S4 霸王色抗性分支'), s8: has(T, 'ck("S8 神影手玩家可见描述') });
// A4 登记与记忆
check("A4 catalog 登记两项与 timeout、开发日记 §734、AGENTS/英文契约回执、无 734 临时诊断残留",
  has(S("qa-test-catalog.js"), '"test-734-hilde-shadow-dance-status-stack-live.js",')
  && has(S("qa-test-catalog.js"), '"check-734-hilde-shadow-dance-and-phantom-text.js"')
  && has(S("qa-test-catalog.js"), '"test-734-hilde-shadow-dance-status-stack-live.js": 1200')
  && has(F.diary, "## §734 希尔德影舞步")
  && has(F.agents, "734 希尔德")
  && has(F.settings, "734 hilde")
  && !F.diagList,
  { catalog: has(S("qa-test-catalog.js"), '"check-734-hilde-shadow-dance-and-phantom-text.js"'),
    diary: has(F.diary, "## §734 希尔德影舞步"), diag: F.diagList });
console.log(`\n734 希尔德影舞步 × 5 类状态牌 × 霸王色抗性 × 神影手文案护栏  ${pass} / ${pass + red.length}` + (red.length ? `  RED=[${red.join(", ")}]` : ""));
if (R) {
  const want = EXPECTED[R];
  const ok = red.length === 1 && red[0] === want[0];
  console.log(ok ? "PRECISE_OK" : `PRECISE_FAIL want=[${want}]`);
  if (!ok) process.exitCode = 1;
} else if (red.length) process.exitCode = 1;
