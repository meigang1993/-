// 732 护栏：连续判定弹窗 × 敌我双方 × 鬼斩同类排查的静态清点 + REVERT 精准打红。
const fs = require("fs"), path = require("path");
const ROOT = path.resolve(__dirname, "..");
const R = process.env.REVERT;
const F = {};
const SRC = path.join(ROOT, "src", "original");
for (const fn of fs.readdirSync(SRC).filter(x => x.endsWith(".js")))
  F[fn] = fs.readFileSync(path.join(SRC, fn), "utf8");
for (const fn of ["test-732-fate-eye-chain-popups-status-stack-live.js", "qa-test-catalog.js"])
  F[fn] = fs.readFileSync(path.join(ROOT, "tools", fn), "utf8");
F["diary"] = fs.readFileSync(path.join(ROOT, "docs", "开发日记.md"), "utf8");
F["agents"] = fs.readFileSync(path.join(ROOT, ".ohmyagent", "AGENTS.md"), "utf8");
F["settings"] = fs.readFileSync(path.join(ROOT, "docs", "original", "game-settings.md"), "utf8");
F["diagList"] = fs.readdirSync(path.join(ROOT, "tools"))
  .filter(x => /^_diag_732/.test(x)).join(",");
const INJECTS = {
  noSnapshot: f => { f["emil-fate-eye-intercept.js"] = f["emil-fate-eye-intercept.js"].replace(
    "const seen = new Set(b.animQueue || []);", "const seen = b.animQueue?.length || 0;"); },
  noAdoptSet: f => { f["emil-fate-eye-preview.js"] = f["emil-fate-eye-preview.js"].replace(
    "mark instanceof Set ? list.filter(e => !mark.has(e))", "list.slice(typeof mark === \"number\" ? mark : 0)"); },
  noAdoptClear: f => { f["emil-fate-eye-preview.js"] = f["emil-fate-eye-preview.js"].replace(
    "} else if (b.judgement?.fateEyeSettled) {", "} else if (false) {"); },
  noHoldBind: f => { f["emil-fate-eye-timing.js"] = f["emil-fate-eye-timing.js"].replace(
    "prompt: rec ? rec.prompt : (battle.fateEyePrompt || null) }", "prompt: null }"); },
  noTimingClear: f => { f["emil-fate-eye-timing.js"] = f["emil-fate-eye-timing.js"].replace(
    "if (b.judgement?.fateEyePending && b.judgement?.fateEyeSettled) b.judgement = null;", "void 0;"); },
  noPauseAdv: f => { f["battle-turn-start-draw-phase.js"] = f["battle-turn-start-draw-phase.js"].replace(
    "      battle._fateEyeAdvanceResume = () =>", "      // battle._fateEyeAdvanceResume = () =>"); },
  noResumeKeep: f => { f["emil-fate-eye-resume.js"] = f["emil-fate-eye-resume.js"].replace(
    "&& !b[d.EYE_PROMPT]) delete b._fateEyeAdvanceResume;", ") delete b._fateEyeAdvanceResume;"); },
  noS4: f => { f["test-732-fate-eye-chain-popups-status-stack-live.js"] =
    f["test-732-fate-eye-chain-popups-status-stack-live.js"].replace('ck("S4 鬼斩同类', 'void 0; ck("X4'); },
  noS6: f => { f["test-732-fate-eye-chain-popups-status-stack-live.js"] =
    f["test-732-fate-eye-chain-popups-status-stack-live.js"].replace('ck("S6 按技能效果停止', 'void 0; ck("X6'); },
  noS8: f => { f["test-732-fate-eye-chain-popups-status-stack-live.js"] =
    f["test-732-fate-eye-chain-popups-status-stack-live.js"].replace('ck("S8 修复通用敌我双方', 'void 0; ck("X8'); },
  noS10: f => { f["test-732-fate-eye-chain-popups-status-stack-live.js"] =
    f["test-732-fate-eye-chain-popups-status-stack-live.js"].replace('ck("S10 技能口径纠偏', 'void 0; ck("X10'); },
  noS11: f => { f["test-732-fate-eye-chain-popups-status-stack-live.js"] =
    f["test-732-fate-eye-chain-popups-status-stack-live.js"].replace('ck("S11 逐帧门控', 'void 0; ck("X11'); },
  noCatalog: f => { f["qa-test-catalog.js"] = f["qa-test-catalog.js"].replace(
    '"test-732-fate-eye-chain-popups-status-stack-live.js",', '"test-732-x-live.js",'); },
  noCheckCatalog: f => { f["qa-test-catalog.js"] = f["qa-test-catalog.js"].replace(
    '"check-732-chain-popups-both-sides.js",', '"check-732-x.js",'); },
  noTimeout: f => { f["qa-test-catalog.js"] = f["qa-test-catalog.js"].replace(
    '"test-732-fate-eye-chain-popups-status-stack-live.js": 300,', '"test-732-x-live.js": 300,'); },
  noDiary: f => { f["diary"] = f["diary"].replace("## §732 连续判定弹窗", "## §731 补记"); },
  diagLeft: f => { f["diagList"] = "_diag_732_probe.js"; },
};
const EXPECTED = {
  noSnapshot: ["A1"], noAdoptSet: ["A2"], noAdoptClear: ["A2"],
  noHoldBind: ["A3"], noTimingClear: ["A3"],
  noPauseAdv: ["A4"], noResumeKeep: ["A4"],
  noS4: ["A5"], noS6: ["A5"], noS8: ["A5"], noS10: ["A5"], noS11: ["A5"],
  noCatalog: ["A6"], noCheckCatalog: ["A6"], noTimeout: ["A6"],
  noDiary: ["A6"], diagLeft: ["A6"],
};
if (R) { if (!INJECTS[R]) throw new Error("未知 REVERT=" + R); INJECTS[R](F); }
const has = (s, x) => s.includes(x);
let pass = 0; const red = [];
const check = (name, ok) => { if (ok) pass += 1; else red.push(name.slice(0, name.indexOf(" "))); };
const live = F["test-732-fate-eye-chain-popups-status-stack-live.js"];
check("A1 732 交接修复：settle 用事件身份快照而非数字下标，resume 同步 drain 后仍能接管本次判定事件",
  has(F["emil-fate-eye-intercept.js"], "const seen = new Set(b.animQueue || []);")
  && has(F["emil-fate-eye-intercept.js"], "adoptJudgementEvent(state, seen);"));
check("A2 预览接管兼容 Set/旧数字 mark，且无本次事件时撤掉已确认预览，不让旧弹窗占位",
  has(F["emil-fate-eye-preview.js"], "mark instanceof Set ? list.filter(e => !mark.has(e))")
  && has(F["emil-fate-eye-preview.js"], "else if (b.judgement?.fateEyeSettled) {")
  && has(F["emil-fate-eye-preview.js"], "evt.fateEyeRevealed = true;"));
check("A3 时序层暂存绑定挂起态身份、跨链丢弃，动画收口先撤已确认旧预览再接管下一张",
  has(F["emil-fate-eye-timing.js"], "__fateEyeHeld")
  && has(F["emil-fate-eye-timing.js"], "prompt: rec ? rec.prompt : (battle.fateEyePrompt || null) }")
  && has(F["emil-fate-eye-timing.js"], "if (rec.prompt && battle.fateEyePrompt !== rec.prompt) return null;")
  && has(F["emil-fate-eye-timing.js"], "if (b.judgement?.fateEyePending && b.judgement?.fateEyeSettled) b.judgement = null;"));
check("A4 判定阶段挂起补登记回合推进续跑，专用闭包驱动中又挂起时保留 adv 到最后一次收口",
  has(F["battle-turn-start-draw-phase.js"], "      battle._fateEyeAdvanceResume = () =>")
  && has(F["emil-fate-eye-resume.js"], "&& !b[d.EYE_PROMPT]) delete b._fateEyeAdvanceResume;"));
check("A5 实机 11 条判据齐备：敌我双方成对、鬼斩三路径、影舞步改判红停止纠偏、逐帧动画门控、逐张牌面/暂存/弹窗消失/turn 自增/零错误",
  ["S1", "S2", "S3", "S4", "S5", "S6", "S7", "S8", "S9", "S10", "S11"]
    .every(s => has(live, `ck("${s} `))
  && has(live, 'ck("S4 鬼斩同类')
  && has(live, 'ck("S8 修复通用敌我双方')
  && has(live, 'ck("S10 技能口径纠偏')
  && has(live, 'ck("S11 逐帧门控')
  && has(live, "out.traces.push")
  && has(live, "SHADOW_RED_PICKS")
  && has(live, '["ally", "enemy"]')
  && has(live, "GHOST_DECK"));
check("A6 catalog / 护栏 / timeout / 三处记忆同步登记，189 行硬约束在位，无 732 临时诊断残留",
  has(F["qa-test-catalog.js"], '"test-732-fate-eye-chain-popups-status-stack-live.js",')
  && has(F["qa-test-catalog.js"], '"check-732-chain-popups-both-sides.js",')
  && has(F["qa-test-catalog.js"], '"test-732-fate-eye-chain-popups-status-stack-live.js": 300,')
  && has(F["diary"], "## §732 连续判定弹窗")
  && has(F["agents"], "732")
  && has(F["settings"], "732")
  && F["diagList"] === ""
  && ["emil-fate-eye-intercept.js", "emil-fate-eye-preview.js",
    "emil-fate-eye-timing.js", "battle-turn-start-draw-phase.js",
    "emil-fate-eye-resume.js"].every(f => F[f].split("\n").length <= 189));
if (R) {
  const exp = EXPECTED[R], ok = exp.length && exp.every(x => red.includes(x))
    && red.length === exp.length;
  console.log(`${ok ? "PRECISE_OK" : "IMPRECISE"} REVERT=${R} RED=[${red}] EXPECT=[${exp}]`);
  process.exit(ok ? 0 : 1);
}
console.log(`732 连续判定弹窗 × 敌我双方 × 鬼斩护栏  ${pass} 通过 / ${red.length} 红项`
  + (red.length ? ` RED=[${red}]` : ""));
process.exit(red.length ? 1 : 0);
