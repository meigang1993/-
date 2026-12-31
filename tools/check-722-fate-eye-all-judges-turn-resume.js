// 722 护栏：全量判定类状态牌/技能 × 命运邪眼改判或不发动 × 回合推进专项的静态覆盖 +
// 产品续跑链锚点 + 登记 + REVERT 注入精准打红（按 720/721 同口径）。
const fs = require("fs"), path = require("path");
const ROOT = path.resolve(__dirname, "..");
const R = process.env.REVERT;
const F = {};
for (const fn of fs.readdirSync(path.join(ROOT, "src", "original")).filter(x => x.endsWith(".js")))
  F[fn] = fs.readFileSync(path.join(ROOT, "src", "original", fn), "utf8");
for (const fn of ["test-722-fate-eye-all-judges-turn-resume-live.js", "qa-test-catalog.js"])
  F[fn] = fs.readFileSync(path.join(ROOT, "tools", fn), "utf8");
F["diary"] = fs.readFileSync(path.join(ROOT, "docs", "开发日记.md"), "utf8");
F["html"] = fs.readFileSync(path.join(ROOT, "publish", "index.html"), "utf8");
F["pkg"] = fs.readFileSync(path.join(ROOT, "electron-entry", "package.json"), "utf8");
F["diagList"] = fs.readdirSync(path.join(ROOT, "tools")).filter(x => /^diag-722/.test(x)).join(",");
const INJECTS = {
  noS4: f => { f["test-722-fate-eye-all-judges-turn-resume-live.js"] =
    f["test-722-fate-eye-all-judges-turn-resume-live.js"].replace('ck("S4 无「卡住不推进」', 'void 0; ck("S4 移除'); },
  noS6: f => { f["test-722-fate-eye-all-judges-turn-resume-live.js"] =
    f["test-722-fate-eye-all-judges-turn-resume-live.js"].replace('ck("S6 状态牌按判定牌结算', 'void 0; ck("S6 移除'); },
  noS9: f => { f["test-722-fate-eye-all-judges-turn-resume-live.js"] =
    f["test-722-fate-eye-all-judges-turn-resume-live.js"].replace('ck("S9 全库清点', 'void 0; ck("S9 移除'); },
  noPhaseResume: f => { f["battle-turn-start.js"] = f["battle-turn-start.js"].replace(
    "battle._fateEyePhaseResume = drawPhase.pause(state, unit, repeated);", "void 0;"); },
  noPrepareResume: f => { f["battle-prepare-prompts.js"] = f["battle-prepare-prompts.js"].replace(
    "state.battle._fateEyePrepareResume = () => resumePrepare(state, unit, onStep, current, true);", "void 0;"); },
  noFlushPhase: f => { f["emil-fate-eye-intercept.js"] = f["emil-fate-eye-intercept.js"].replace(
    "flushPhaseResume(state);", "void 0;"); },
  noTurnResume: f => { f["battle-turn-input.js"] = f["battle-turn-input.js"].replace(
    "state.battle._fateEyeTurnResume = () => {", "void 0;"); },
  noCatalog: f => { f["qa-test-catalog.js"] = f["qa-test-catalog.js"].replace(
    '"test-722-fate-eye-all-judges-turn-resume-live.js",', '"test-722-x-live.js",'); },
  noCheckCatalog: f => { f["qa-test-catalog.js"] = f["qa-test-catalog.js"].replace(
    '"check-722-fate-eye-all-judges-turn-resume.js",', '"check-722-x.js",'); },
  noDiary: f => { f["diary"] = f["diary"].replace("## §722 全量判定状态牌/技能 × 改判或不发动 × 回合推进复查",
    "## §721 补记"); },
  diagLeft: f => { f["diagList"] = "diag-722-probe.js"; },
};
const EXPECTED = {
  noS4: ["A1"], noS6: ["A1"], noS9: ["A3"],
  noPhaseResume: ["A2"], noPrepareResume: ["A2"], noFlushPhase: ["A2"], noTurnResume: ["A2"],
  noCatalog: ["A4"], noCheckCatalog: ["A4"], noDiary: ["A4"], diagLeft: ["A4"],
};
if (R) { if (!INJECTS[R]) throw new Error("未知 REVERT=" + R); INJECTS[R](F); }
const has = (s, x) => s.includes(x);
let pass = 0; const red = [];
const check = (name, ok) => { if (ok) pass += 1; else red.push(name.slice(0, name.indexOf(" "))); };
const live = F["test-722-fate-eye-all-judges-turn-resume-live.js"];
check("A1 722 实机：5 状态牌×4 花色×双路径 40 例 + 18 技能名×双路径 36 例，10 条推进断言",
  (live.match(/ck\("S\d/g) || []).length === 10
  && has(live, 'ck("S4 无「卡住不推进」')
  && has(live, 'ck("S6 状态牌按判定牌结算')
  && has(live, "for (const [id, name] of STATUS) for (const suit of SUITS)")
  && has(live, "for (const id of SKILLS) for (const mode of")
  && has(live, "await W.BattleSystem.finishDrawPhase(st, E")
  && has(live, "Object.defineProperty(b, \"phase\"")
  && has(live, "const advanced = c => !c.end.prompt && !c.end.locked && closureClean(c)")
  && has(live, "for (let i = 0; i < 200 && (b.fateEyePrompt || b.locked || b.phase < 4)")
  && has(live, '["改判", "不发动"]'));
check("A2 产品续跑链：709 两闭包 + 710 turnResume + flushPhaseResume 消费 + 711/717/720 闭包齐全",
  has(F["battle-turn-start.js"], "battle._fateEyePhaseResume = drawPhase.pause(state, unit, repeated);")
  && has(F["battle-prepare-prompts.js"], "state.battle._fateEyePrepareResume = () => resumePrepare(state, unit, onStep, current, true);")
  && has(F["battle-turn-input.js"], "state.battle._fateEyeTurnResume = () => {")
  && has(F["emil-fate-eye-intercept.js"], "flushPhaseResume(state);")
  && has(F["emil-fate-eye-resume.js"], "const r = b._fateEyePhaseResume;")
  && has(F["emil-fate-eye-resume.js"], "const prep = b._fateEyePrepareResume;")
  && has(F["emil-fate-eye-resume.js"], "const turn = b._fateEyeTurnResume;")
  && has(F["emil-fate-eye-resume.js"], "const endPhase = b._fateEyeEndPhaseResume;")
  && has(F["emil-fate-eye-resume.js"], "const enemyPlay = b._fateEyeEnemyPlayResume;")
  && has(F["battle-damage-lifecycle.js"], "Q.enqueue(state, action);"));
check("A3 全库清点：5 状态牌 key + 18 判定产生点技能名 + 统一判定源 + 技能/卡牌池非空",
  has(live, 'ck("S9 全库清点')
  && has(live, '["stun", "seal", "paralysis", "confusion", "freeze"]')
  && has(live, '"尸鬼术血刺", "人鱼悲歌", "梦", "回归魔眼", "鬼牌狂欢", "吞食", "影舞步"')
  && has(live, '"红缨连鬼斩", "眩晕", "封魔", "麻痹", "混乱", "冰冻"')
  && has(live, "typeof W.BattleStatusCardTriggers?.drawJudge === \"function\"")
  && has(live, "census.skillTotal > 200 && census.cardTotal > 300")
  && (live.match(/"[♠♣♥♦]"/g) || []).length >= 4);
check("A4 722 登记 catalog / 日记 §722、版本戳 html 与 electron 同源、临时诊断脚本不入库",
  has(F["qa-test-catalog.js"], '"test-722-fate-eye-all-judges-turn-resume-live.js",')
  && has(F["qa-test-catalog.js"], '"check-722-fate-eye-all-judges-turn-resume.js",')
  && has(F["diary"], "## §722 全量判定状态牌/技能 × 改判或不发动 × 回合推进复查")
  && (() => {
    const h = (F["html"].match(/20260915-(\d+)/) || [])[1] || "";
    const p = (F["pkg"].match(/"version": "26\.0915\.(\d+)"/) || [])[1] || "";
    return !!h && h === p;
  })()
  && F["diagList"] === "");
check("A5 189 行硬约束：本轮相关模块与两个新护栏均在限内",
  ["battle-turn-start.js", "battle-prepare-prompts.js", "battle-turn-input.js",
    "emil-fate-eye-intercept.js", "emil-fate-eye-resume.js", "battle-damage-lifecycle.js",
    "battle-status-card-triggers.js"]
    .every(fn => F[fn].split("\n").length <= 189));
console.log(`722 全量判定状态牌/技能 × 改判或不发动 × 回合推进护栏  ${pass} / 5`);
if (R) {
  const want = EXPECTED[R] || [];
  const own = red.filter(x => want.includes(x)).length;
  const other = red.filter(x => !want.includes(x));
  console.log(`REVERT=${R} ${own >= 1 && !other.length ? "PRECISE_OK" : "IMPRECISE"} own=${own} other=${other.join(",")}`);
} else {
  console.log(`RED=${JSON.stringify(red)}`);
  if (red.length) process.exitCode = 1;
}
